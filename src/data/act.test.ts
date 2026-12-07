import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ACT, actVsNominal, teacher } from './act'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const SRC = join(import.meta.dirname, '../../../ml/so-arm100-il')

describe('ACT eval data', () => {
  it.skipIf(!existsSync(SRC))('matches the source files at the recorded commit', () => {
    const show = (f: string) => JSON.parse(execFileSync('git', ['-C', SRC, 'show', `${ACT._source.commit}:${f}`], { encoding: 'utf8' }))
    const a = show('runs/eval_bc_act_lift.json'), b = show('runs/eval_bc_act_lift_realfit.json')
    const r = { ...a.results, ...b.results }
    expect(a.episodes).toBe(ACT.n_episodes)
    for (const [p, v] of Object.entries(ACT.cells)) expect(v).toEqual({ per_seed: r[p].per_seed, success_rate: r[p].success_rate, success_std: r[p].success_std })
  })
  it('pins the numbers on screen', () => {
    expect(ACT.cells.nominal.success_rate.toFixed(2)).toBe('0.77')
    expect(ACT.cells.real_fit.success_rate.toFixed(2)).toBe('0.75')
    expect(ACT.cells.laggy.success_rate.toFixed(2)).toBe('0.65')
    expect(ACT.cells.small.success_rate.toFixed(2)).toBe('0.38')
    expect(teacher('laggy').success_rate.toFixed(2)).toBe('0.92')
  })
  it('the check question is true: real_fit is within the seed spread, laggy and small are not', () => {
    expect(actVsNominal('real_fit').beyondSpread).toBe(false)
    expect(actVsNominal('laggy').beyondSpread).toBe(true)
    expect(actVsNominal('small').beyondSpread).toBe(true)
  })
})
