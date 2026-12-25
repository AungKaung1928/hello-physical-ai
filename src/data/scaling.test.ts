import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AXIS, SCALING, SCENES, gap, lowSeeds, mean, sd, seeds, seenAtMost, step } from './scaling'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const SRC = join(import.meta.dirname, '../../../ml/so-arm100-il')
type Row = { size: number; seed: number; success: number; val_l1: number }
type Run = { args: Record<string, unknown>; rows: Row[]; summary: { size: number; mean: number; std: number; n: number }[] }
const show = (f: string) => JSON.parse(execFileSync('git', ['-C', SRC, 'show', `${SCALING._source.commit}:${f}`], { encoding: 'utf8' })) as Run
const top = SCALING.sizes.length - 1

describe('scaling data', () => {
  it.skipIf(!existsSync(SRC))('matches the run files at the recorded commit, row by row and against their own summaries', () => {
    const [demo, small, big] = SCALING._source.files.map(show)
    const fresh = [...small.rows, ...big.rows]
    expect(SCALING.sizes).toEqual(demo.args.sizes)
    expect([...(small.args.sizes as number[]), ...(big.args.sizes as number[])]).toEqual(SCALING.sizes)
    const at = (rows: Row[], size: number, seed: number) => rows.filter((r) => r.size === size && r.seed === seed)
    SCALING.sizes.forEach((size, i) => {
      for (let k = 0; k < SCALING.train_seeds; k++) {
        const [d, f] = [at(demo.rows, size, k), at(fresh, size, k)]
        expect([d.length, f.length], `${size} seed ${k}`).toEqual([1, 1])
        expect([seeds('demo_scenes', i)[k], seeds('fresh_scenes', i)[k]], `${size} seed ${k}`).toEqual([d[0].success, f[0].success])
        // the same trained network in both files: its final validation loss is equal to every stored digit
        expect(f[0].val_l1, `${size} seed ${k}`).toBe(d[0].val_l1)
      }
    })
    expect(demo.rows.length + fresh.length).toBe(2 * SCALING.sizes.length * SCALING.train_seeds)
    for (const [s, runs] of [['demo_scenes', [demo]], ['fresh_scenes', [small, big]]] as const)
      for (const sum of runs.flatMap((r) => r.summary)) {
        const v = seeds(s, SCALING.sizes.indexOf(sum.size))
        expect([mean(v), sd(v), v.length].map((x) => x.toFixed(9)), `${s} ${sum.size}`).toEqual([sum.mean, sum.std, sum.n].map((x) => x.toFixed(9)))
      }
  })
  it.skipIf(!existsSync(SRC))('all three runs share task, epochs, episodes and seed count; only the evaluation seed differs', () => {
    const [demo, small, big] = SCALING._source.files.map(show)
    for (const r of [demo, small, big])
      expect([r.args.task, r.args.model, r.args.epochs, r.args.eval_n, r.args.eval_seeds, r.args.seeds]).toEqual([SCALING.task, 'act', SCALING.epochs, SCALING.eval_episodes, 1, SCALING.train_seeds])
    expect(demo.args.first_eval_seed ?? 0).toBe(SCALING.demo_scenes.eval_seed)
    expect([small.args.first_eval_seed, big.args.first_eval_seed]).toEqual([SCALING.fresh_scenes.eval_seed, SCALING.fresh_scenes.eval_seed])
    expect(SCALING.fresh_scenes.eval_seed).not.toBe(SCALING.demo_scenes.eval_seed)
  })
  it.skipIf(!existsSync(SRC))('the source says where the two scene sets come from and that training takes the first demonstrations', () => {
    const text = (f: string) => execFileSync('git', ['-C', SRC, 'show', `${SCALING._source.commit}:${f}`], { encoding: 'utf8' })
    expect(text('scaling.py')).toContain('subset = episodes[:size]')
    const details = text('docs/DETAILS.md')
    expect(details).toContain('demonstration scenes (evaluation seed 0) | fresh scenes (evaluation seed 1)')
    expect(details).toContain('Seeds 1 to 4 share no scene with the demonstrations')
  })
  it('pins the numbers on screen', () => {
    expect(SCALING.sizes).toEqual([10, 25, 50, 100, 200])
    expect(SCALING.sizes.map((_, i) => mean(seeds('fresh_scenes', i)).toFixed(2))).toEqual(['0.06', '0.17', '0.22', '0.33', '0.38'])
    expect(SCALING.sizes.map((_, i) => mean(seeds('demo_scenes', i)).toFixed(2))).toEqual(['0.08', '0.24', '0.30', '0.41', '0.51'])
    expect(SCALING.sizes.map((_, i) => gap(i).toFixed(2))).toEqual(['-0.02', '-0.07', '-0.09', '-0.08', '-0.12'])
    expect([Math.min(...seeds('fresh_scenes', top)), Math.max(...seeds('fresh_scenes', top))]).toEqual([0.08, 0.6])
    expect(sd(seeds('fresh_scenes', top)).toFixed(2)).toBe('0.24')
  })
  it('one row of train_seeds networks per size on both scene sets, every rate on the fixed axis', () => {
    for (const s of SCENES) {
      expect(SCALING[s].success).toHaveLength(SCALING.sizes.length)
      for (const row of SCALING[s].success) {
        expect(row).toHaveLength(SCALING.train_seeds)
        for (const v of row) { expect(v).toBeGreaterThanOrEqual(AXIS.min); expect(v).toBeLessThanOrEqual(AXIS.max) }
      }
    }
  })
  it('the check is true: both means rise at every step, yet no step on fresh scenes is larger than the seed spread next to it', () => {
    for (let i = 1; i <= top; i++) {
      for (const s of SCENES) expect(step(s, i), `${s} ${SCALING.sizes[i]}`).toBeGreaterThan(0)
      expect(step('fresh_scenes', i)).toBeLessThan(sd(seeds('fresh_scenes', i)))
    }
    expect(step('fresh_scenes', top).toFixed(2)).toBe('0.05')
  })
  it('the check is true: every mean is lower on fresh scenes, least at the smallest size and most at the largest', () => {
    const gaps = SCALING.sizes.map((_, i) => gap(i))
    for (const g of gaps) expect(g).toBeLessThan(0)
    expect(Math.max(...gaps)).toBe(gaps[0])
    expect(Math.min(...gaps)).toBe(gaps[top])
    expect([seenAtMost(0), seenAtMost(top)]).toEqual([SCALING.sizes[0], SCALING.eval_episodes])
    expect(SCALING.sizes[SCALING.sizes.findIndex((_, i) => seenAtMost(i) === SCALING.eval_episodes)]).toBe(50)
  })
  it('the limit is true: half of the training seeds stay low on fresh scenes up to the second-largest size', () => {
    expect(lowSeeds(0.18, top - 1)).toEqual([1, 3, 5])
    expect(lowSeeds(0.18, top)).toEqual([3, 5])
  })
})
