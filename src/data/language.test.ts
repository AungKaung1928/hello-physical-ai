import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANGUAGE, cell, kept } from './language'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const VLA = join(import.meta.dirname, '../../../ml/so-arm100-vla')
const show = (f: string) => execFileSync('git', ['-C', VLA, 'show', `${LANGUAGE._source.commit}:${f}`], { encoding: 'utf8' })

describe('language split data', () => {
  it.skipIf(!existsSync(VLA))('matches the source files at the recorded commit', () => {
    for (const e of LANGUAGE.encoders) for (const s of LANGUAGE.splits) {
      const src = JSON.parse(show(`runs/eval_policy_${e}_s0_${s}.json`))
      expect(src.split).toBe(s)
      expect(cell(e, s)).toEqual({ success_rate: src.success_rate, success_std_mean: src.success_std_mean, by_task: src.by_task })
      expect([src.n_episodes, src.seeds.length]).toEqual([LANGUAGE.n_episodes, LANGUAGE.n_seeds])
    }
  })
  it('pins the numbers on screen', () => {
    expect([LANGUAGE.n_episodes, LANGUAGE.n_seeds]).toEqual([20, 5])
    const r = (e: 'minilm' | 'hash' | 'minilm_nofilm') => LANGUAGE.splits.map((s) => cell(e, s).success_rate.toFixed(3))
    expect(r('minilm')).toEqual(['0.110', '0.097', '0.027'])
    expect(r('hash')).toEqual(['0.092', '0.073', '0.027'])
    expect(r('minilm_nofilm')).toEqual(['0.137', '0.110', '0.033'])
    expect(kept('minilm', 'combo')).toBeLessThan(0.25)
  })
})
