import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ACT, ACT_SEEDS, AXIS, actVsNominal, lowRuns, seedMean, teacher } from './act'
import { EXPERT, vsNominal } from './expert'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const SRC = join(import.meta.dirname, '../../../ml/so-arm100-il')
const SIM = join(import.meta.dirname, '../../../ml/so-arm100-sim')

describe('ACT eval data', () => {
  it.skipIf(!existsSync(SRC))('matches the source files at the recorded commit', () => {
    const show = (f: string) => JSON.parse(execFileSync('git', ['-C', SRC, 'show', `${ACT._source.commit}:${f}`], { encoding: 'utf8' }))
    const a = show('runs/eval_bc_act_lift.json'), b = show('runs/eval_bc_act_lift_realfit.json')
    const r = { ...a.results, ...b.results }
    expect(a.episodes).toBe(ACT.n_episodes)
    // Evaluation seed 0 resets to the scenes of the demonstrations, so the cells hold the other seeds of the same runs.
    expect(ACT.seeds).toEqual([1, 2, 3, 4])
    for (const [p, v] of Object.entries(ACT.cells)) {
      const x = r[p].per_seed.filter((_: number, i: number) => ACT.seeds.includes(r[p].seeds[i]))
      const m = x.reduce((s: number, q: number) => s + q, 0) / x.length
      expect(v.per_seed).toEqual(x)
      expect(v.success_rate).toBeCloseTo(m, 10)
      expect(v.success_std).toBeCloseTo(Math.sqrt(x.reduce((s: number, q: number) => s + (q - m) ** 2, 0) / (x.length - 1)), 10)
    }
  })
  it.skipIf(!existsSync(SRC) || !existsSync(SIM))('student and teacher ran the same cells: task, physics, DR, seeds, episodes, sim version', () => {
    const show = (repo: string, c: string, f: string) => JSON.parse(execFileSync('git', ['-C', repo, 'show', `${c}:${f}`], { encoding: 'utf8' }))
    const r = { ...show(SRC, ACT._source.commit, 'runs/eval_bc_act_lift.json').results, ...show(SRC, ACT._source.commit, 'runs/eval_bc_act_lift_realfit.json').results }
    const e = { ...show(SIM, EXPERT._source.commit, 'runs/expert_success.json').cells, ...show(SIM, EXPERT._source.commit, 'runs/expert_success_realfit.json').cells }
    const keys = ['task', 'physics', 'dr', 'n_episodes', 'so_arm100_sim'] as const
    const pick = (o: Record<string, unknown>) => Object.fromEntries(keys.map((k) => [k, o[k]]))
    for (const p of Object.keys(ACT.cells)) {
      const teacherRun = e[`${ACT.task}/${p}`]
      expect(pick(r[p])).toEqual(pick(teacherRun))
      for (const s of ACT.seeds) for (const run of [r[p], teacherRun]) expect(run.seeds, p).toContain(s)
    }
    // Cells that change the cube need the corrected bench: the one the teacher's numbers come from.
    for (const p of ['heavy', 'small']) expect(r[p].so_arm100_sim_commit).toBe(EXPERT._source.commit)
  })
  it.skipIf(!existsSync(SRC))('the 16 training seeds match the source table', () => {
    const t = JSON.parse(execFileSync('git', ['-C', SRC, 'show', `${ACT_SEEDS._source.commit}:runs/multiseed_table.json`], { encoding: 'utf8' }))
    const arm = (k: number) => t.arms.find((a: { chunk: number }) => a.chunk === k)
    expect(ACT_SEEDS.train_seeds).toEqual(t.seeds)
    expect(ACT_SEEDS.chunk_1).toEqual(arm(1).per_seed)
    expect(ACT_SEEDS.chunk_20).toEqual(arm(20).per_seed)
    expect(seedMean).toBeCloseTo(arm(20).mean, 10)
  })
  it('pins the numbers on screen', () => {
    expect(seedMean.toFixed(2)).toBe('0.48')
    expect([ACT_SEEDS.chunk_20.length, lowRuns.length, Math.max(...lowRuns)]).toEqual([16, 6, 0.32])
    expect(ACT.cells.nominal.success_rate.toFixed(2)).toBe('0.75')
    expect(ACT.cells.real_fit.success_rate.toFixed(2)).toBe('0.73')
    expect(ACT.cells.laggy.success_rate.toFixed(2)).toBe('0.64')
    expect(ACT.cells.small.success_rate.toFixed(2)).toBe('0.41')
    expect(ACT.cells.heavy.success_rate.toFixed(2)).toBe('0.41')
    expect(teacher('laggy').success_rate.toFixed(2)).toBe('0.92')
  })
  it('the check question is true: real_fit is within the seed spread, laggy, heavy and small are not', () => {
    expect(actVsNominal('real_fit').beyondSpread).toBe(false)
    expect(actVsNominal('laggy').beyondSpread).toBe(true)
    for (const p of ['heavy', 'small']) expect(actVsNominal(p).beyondSpread, p).toBe(true)
    // ...while the expert does not drop on laggy
    expect(vsNominal(ACT.task, 'laggy').beyondSpread).toBe(false)
  })
})

describe('seed count', () => {
  it('every cell has the same number of seeds, so the chapter can take it from one cell', () => {
    const n = new Set(Object.values(ACT.cells).map((c) => c.per_seed.length))
    expect(n.size).toBe(1)
  })

  it('every per-seed rate (teacher and ACT) fits the fixed chart axis', () => {
    for (const p of ACT.physics)
      for (const v of [...teacher(p).per_seed, ...ACT.cells[p].per_seed]) {
        expect(v, p).toBeGreaterThanOrEqual(AXIS.min)
        expect(v, p).toBeLessThanOrEqual(AXIS.max)
      }
  })
  it('nominal against itself is no gap (ch 4 expert and ch 5 ACT)', () => {
    expect(vsNominal(ACT.task, 'nominal')).toEqual({ delta: 0, beyondSpread: false })
    expect(actVsNominal('nominal')).toEqual({ delta: 0, beyondSpread: false })
  })
})
