import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STRINGS } from '../i18n'
import { AXIS, EXPERT, vsNominal } from './expert'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const SRC = join(import.meta.dirname, '../../../ml/so-arm100-sim')
const show = (f: string) => execFileSync('git', ['-C', SRC, 'show', `${EXPERT._source.commit}:${f}`], { encoding: 'utf8' })

describe('expert success data', () => {
  it.skipIf(!existsSync(SRC))('matches the source files at the recorded commit', () => {
    const src = { ...JSON.parse(show('runs/expert_success.json')).cells, ...JSON.parse(show('runs/expert_success_realfit.json')).cells }
    for (const [k, v] of Object.entries(EXPERT.cells)) {
      expect(v).toEqual({ per_seed: src[k].per_seed, success_rate: src[k].success_rate, success_std: src[k].success_std })
      expect(src[k].n_episodes).toBe(EXPERT.n_episodes)
    }
    const dr = show('so_arm100_sim/dr.py')
    for (const [p, o] of Object.entries(EXPERT.overrides)) expect(dr).toMatch(new RegExp(`"${p}":\\s*${o.replace(/[{}.]/g, '\\$&')},`))
  })
  it.skipIf(!existsSync(SRC))('the intro names every task whose target spot the seed draws: push and pick_place (env.py reset)', () => {
    const reset = show('so_arm100_sim/env.py').split('def reset')[1].split('\n    def ')[0]
    const branch = (kind: string) => reset.split(kind)[1].split(/\n        el(?:if|se)/)[0]
    expect(branch('kind == "push"')).toContain('self.rng.uniform')
    expect(branch('# pick_place')).toContain('self._sample_xy')
    for (const kind of ['kind == "reach"', 'kind == "lift"']) expect(branch(kind)).not.toMatch(/rng|_sample_xy/)
    expect(STRINGS.en.seeds.intro).toContain('for push and pick_place the target spot')
    expect(STRINGS.ja.seeds.intro).toContain('push と pick_place では目標地点')
  })
  it('pins the numbers on screen', () => {
    expect(EXPERT.cells['lift/heavy'].success_rate.toFixed(2)).toBe('0.61')
    expect(EXPERT.cells['lift/small'].success_rate.toFixed(2)).toBe('0.70')
    expect(EXPERT.cells['lift/nominal'].success_rate.toFixed(2)).toBe('0.93')
    expect(EXPERT.cells['pick_place/real_fit'].success_rate.toFixed(2)).toBe('0.97')
    expect(EXPERT.cells['push/nominal'].per_seed).toEqual([0.83, 0.82, 0.7, 0.67, 0.77])
  })
  it('the check question is true: push leaves the seed spread only on heavy, heavy and small drop lift and pick_place, push is weakest on nominal', () => {
    for (const p of EXPERT.physics.slice(1)) expect(vsNominal('push', p).beyondSpread, p).toBe(p === 'heavy')
    for (const t of ['lift', 'pick_place']) for (const p of ['heavy', 'small']) expect(vsNominal(t, p).beyondSpread).toBe(true)
    expect(vsNominal('lift', 'heavy').delta.toFixed(2)).toBe('-0.32')
    expect(vsNominal('lift', 'small').delta.toFixed(2)).toBe('-0.23')
    const nominal = EXPERT.tasks.map((t) => EXPERT.cells[`${t}/nominal`].success_rate)
    expect(EXPERT.tasks[nominal.indexOf(Math.min(...nominal))]).toBe('push')
  })
  it('the check question is true: lift rises beyond the spread on real_fit and weak, whose only shared change is a lower kp', () => {
    for (const p of ['real_fit', 'weak']) {
      const v = vsNominal('lift', p)
      expect(v.beyondSpread && v.delta > 0).toBe(true)
    }
    const o = (p: string) => JSON.parse(EXPERT.overrides[p]) as Record<string, number>
    const shared = Object.keys(o('real_fit')).filter((k) => k in o('weak'))
    expect(shared).toEqual(['kp'])
    expect(o('real_fit').kp).toBeLessThan(1)
    expect(o('weak').kp).toBeLessThan(1)
  })
})

describe('seed count', () => {
  it('every cell has the same number of seeds, so the chapter can take it from one cell', () => {
    const n = new Set(Object.values(EXPERT.cells).map((c) => c.per_seed.length))
    expect(n.size).toBe(1)
  })

  it('every per-seed dot fits the fixed chart axis (the low clamp is for sd bars only)', () => {
    for (const [k, c] of Object.entries(EXPERT.cells))
      for (const v of c.per_seed) {
        expect(v, k).toBeGreaterThanOrEqual(AXIS.min)
        expect(v, k).toBeLessThanOrEqual(AXIS.max)
      }
  })
})
