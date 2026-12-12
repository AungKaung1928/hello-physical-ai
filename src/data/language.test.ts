import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AXIS_MAX, LANGUAGE, cell, kept, score, type Encoder, type Split } from './language'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const VLA = join(import.meta.dirname, '../../../ml/so-arm100-vla')
const show = (f: string) => execFileSync('git', ['-C', VLA, 'show', `${LANGUAGE._source.commit}:${f}`], { encoding: 'utf8' })

describe('language split data', () => {
  it.skipIf(!existsSync(VLA))('matches the source files at the recorded commit', () => {
    for (const e of LANGUAGE.encoders) for (const s of LANGUAGE.splits) {
      const src = JSON.parse(show(`runs/eval_policy_${e}_s0_${s}.json`))
      expect(src.split).toBe(s)
      const { cells, ...summary } = cell(e, s)
      expect(summary).toEqual({ success_rate: src.success_rate, success_std_mean: src.success_std_mean, by_task: src.by_task })
      expect(Object.keys(cells)).toEqual(Object.keys(src.cells))
      for (const [k, v] of Object.entries(cells)) expect(v).toEqual({ success_rate: src.cells[k].success_rate, success_std: src.cells[k].success_std })
      expect([src.n_episodes, src.seeds.length]).toEqual([LANGUAGE.n_episodes, LANGUAGE.n_seeds])
    }
  })
  it('pins the numbers on screen', () => {
    expect([LANGUAGE.n_episodes, LANGUAGE.n_seeds]).toEqual([20, 5])
    const r = (e: 'minilm' | 'hash' | 'minilm_nofilm') => LANGUAGE.splits.map((s) => cell(e, s).success_rate.toFixed(3))
    expect(r('minilm')).toEqual(['0.110', '0.097', '0.027'])
    expect(r('hash')).toEqual(['0.092', '0.073', '0.027'])
    expect(r('minilm_nofilm')).toEqual(['0.137', '0.110', '0.033'])
    // score() reproduces the source summary from its cells
    for (const e of LANGUAGE.encoders) for (const sp of LANGUAGE.splits) {
      expect(score(e, sp, 'all').rate).toBeCloseTo(cell(e, sp).success_rate, 12)
      expect(score(e, sp, 'all').sd).toBeCloseTo(cell(e, sp).success_std_mean, 12)
    }
    // combo has no reach cell, so dropping reach leaves it unchanged
    for (const e of LANGUAGE.encoders) expect(score(e, 'combo', 'noReach')).toEqual(score(e, 'combo', 'all'))
    expect(LANGUAGE.splits.map((sp) => score('minilm', sp, 'all').n)).toEqual([9, 9, 3])
    const nr = (e: 'minilm' | 'hash' | 'minilm_nofilm') => LANGUAGE.splits.map((sp) => score(e, sp, 'noReach').rate.toFixed(3))
    expect(nr('minilm')).toEqual(['0.042', '0.027', '0.027'])
    expect(nr('hash')).toEqual(['0.017', '0.018', '0.027'])
    expect(nr('minilm_nofilm')).toEqual(['0.033', '0.027', '0.033'])
    expect(Math.round(kept('minilm', 'all') * 100)).toBe(24)
    expect(Math.round(kept('minilm', 'noReach') * 100)).toBe(64)
  })
})

describe('axis', () => {
  it('every plotted mean + sd fits under the axis end, so the clamp never hides a value', () => {
    for (const e of LANGUAGE.encoders as Encoder[]) for (const s of LANGUAGE.splits as Split[]) for (const t of ['all', 'noReach'] as const) {
      const { rate, sd } = score(e, s, t)
      expect(rate + sd, `${e} ${s} ${t}`).toBeLessThanOrEqual(AXIS_MAX)
    }
  })
})

describe('the kept column', () => {
  it('is a finite percentage for every encoder and task set (seen rate never 0)', () => {
    for (const e of LANGUAGE.encoders as Encoder[]) for (const t of ['all', 'noReach'] as const) {
      expect(score(e, 'seen', t).rate, `${e} ${t}`).toBeGreaterThan(0)
      expect(Number.isFinite(kept(e, t)), `${e} ${t}`).toBe(true)
    }
  })
})

describe('the check question is true', () => {
  it('reach is the easiest task on seen, and combo has no reach cell', () => {
    const t = cell('minilm', 'seen').by_task
    for (const [k, v] of Object.entries(t)) if (k !== 'reach') expect(t.reach, k).toBeGreaterThan(v)
    expect(Object.keys(cell('minilm', 'combo').cells).some((k) => k.startsWith('reach:'))).toBe(false)
  })
  it('hash is higher on combo than on seen without reach, but only inside the seed spread', () => {
    const [seen, combo] = [score('hash', 'seen', 'noReach'), score('hash', 'combo', 'noReach')]
    expect(combo.rate).toBeGreaterThan(seen.rate)
    expect(combo.rate - seen.rate).toBeLessThan(seen.sd + combo.sd)
  })
})
