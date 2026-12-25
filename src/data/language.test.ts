import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STRINGS } from '../i18n'
import { AXIS_MAX, LANGUAGE, cell, kept, score, type Encoder, type Split } from './language'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const VLA = join(import.meta.dirname, '../../../ml/so-arm100-vla')
const show = (f: string) => execFileSync('git', ['-C', VLA, 'show', `${LANGUAGE._source.commit}:${f}`], { encoding: 'utf8' })

describe('language split data', () => {
  it.skipIf(!existsSync(VLA))('matches the source files at the recorded commit', () => {
    const { clean, dropped_seeds } = JSON.parse(show('runs/scene_overlap.json'))
    for (const e of LANGUAGE.encoders) for (const s of LANGUAGE.splits) {
      const src = JSON.parse(show(`runs/eval_policy_${e}_s0_${s}.json`))
      expect(src.split).toBe(s)
      expect(src.n_episodes).toBe(LANGUAGE.n_episodes)
      const { cells, ...summary } = cell(e, s)
      expect(summary).toEqual(clean[e][s])
      expect(Object.keys(cells)).toEqual(Object.keys(src.cells))
      // each cell again from the raw per-seed rates, without the seeds that reuse a training scene
      for (const [k, v] of Object.entries(cells)) {
        const kept = src.cells[k].per_seed.filter((_: number, i: number) => !dropped_seeds[k].includes(src.cells[k].seeds[i])) as number[]
        const m = kept.reduce((p, q) => p + q, 0) / kept.length
        expect(v.n_seeds, k).toBe(kept.length)
        expect(v.success_rate, k).toBeCloseTo(m, 12)
        expect(v.success_std, k).toBeCloseTo(Math.sqrt(kept.reduce((p, q) => p + (q - m) ** 2, 0) / (kept.length - 1)), 12)
      }
    }
  })
  it('pins the numbers on screen', () => {
    expect(LANGUAGE.n_episodes).toBe(20)
    const n = Object.values(LANGUAGE.cells).flatMap((c) => Object.values(c.cells).map((v) => v.n_seeds))
    expect([Math.min(...n), Math.max(...n)]).toEqual(LANGUAGE.n_seeds_range)
    const r = (e: 'minilm' | 'hash' | 'minilm_nofilm') => LANGUAGE.splits.map((s) => cell(e, s).success_rate.toFixed(3))
    expect(r('minilm')).toEqual(['0.102', '0.098', '0.036'])
    expect(r('hash')).toEqual(['0.083', '0.065', '0.029'])
    expect(r('minilm_nofilm')).toEqual(['0.127', '0.099', '0.029'])
    // score() reproduces the source summary from its cells
    for (const e of LANGUAGE.encoders) for (const sp of LANGUAGE.splits) {
      expect(score(e, sp, 'all').rate).toBeCloseTo(cell(e, sp).success_rate, 12)
      expect(score(e, sp, 'all').sd).toBeCloseTo(cell(e, sp).success_std_mean, 12)
    }
    // combo has no reach cell, so dropping reach leaves it unchanged
    for (const e of LANGUAGE.encoders) expect(score(e, 'combo', 'noReach')).toEqual(score(e, 'combo', 'all'))
    expect(LANGUAGE.splits.map((sp) => score('minilm', sp, 'all').n)).toEqual([9, 9, 3])
    const nr = (e: 'minilm' | 'hash' | 'minilm_nofilm') => LANGUAGE.splits.map((sp) => score(e, sp, 'noReach').rate.toFixed(3))
    expect(nr('minilm')).toEqual(['0.044', '0.033', '0.036'])
    expect(nr('hash')).toEqual(['0.015', '0.017', '0.029'])
    expect(nr('minilm_nofilm')).toEqual(['0.026', '0.019', '0.029'])
    expect(Math.round(kept('minilm', 'all') * 100)).toBe(35)
    expect(Math.round(kept('minilm', 'noReach') * 100)).toBe(81)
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
  it.each(['hash', 'minilm_nofilm'] as const)('%s is higher on combo than on seen without reach, but only inside the seed spread', (e) => {
    const [seen, combo] = [score(e, 'seen', 'noReach'), score(e, 'combo', 'noReach')]
    expect(combo.rate).toBeGreaterThan(seen.rate)
    expect(combo.rate - seen.rate).toBeLessThan(seen.sd + combo.sd)
  })
  it('says that each encoder is one training run, as the source file names show', () => {
    // runs/eval_policy_<encoder>_s<training seed>_<split>.json: one training seed per encoder
    for (const e of LANGUAGE.encoders) {
      const seeds = new Set(LANGUAGE._source.files.flatMap((f) => f.match(new RegExp(`eval_policy_${e}_s(\\d+)_`))?.[1] ?? []))
      expect(seeds.size, e).toBe(1)
    }
    expect(STRINGS.en.language.intro).toContain('Each encoder is one training run')
    expect(STRINGS.ja.language.intro).toContain('各エンコーダは学習を一度だけ行った結果')
  })
})
