import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { R2S, STAGE_COUNT, errAt, maxErr, mean } from './real2sim'

// The source repo sits next to this one on the author's machine; CI has no copy, so the cross-check skips there.
const SRC = join(import.meta.dirname, '../../../ml/so-arm100-sim')
const KEYS = ['heldout_err_deg_midrange_offsets_defaults', 'heldout_err_deg_fitted_offsets_defaults', 'heldout_err_deg_fitted_all']

describe('real2sim data', () => {
  it.skipIf(!existsSync(SRC))('matches the source JSON at the recorded commit', () => {
    const files = { pickplace: 'runs/real2sim_fit.json', stacking: 'runs/real2sim_transfer.json' } as const
    for (const [set, f] of Object.entries(files) as [keyof typeof files, string][]) {
      const src = JSON.parse(execFileSync('git', ['-C', SRC, 'show', `${R2S._source.commit}:${f}`], { encoding: 'utf8' }))
      expect(R2S.sets[set].stages).toEqual(KEYS.map((k) => src[k]))
      expect(R2S.sets[set].heldout_episodes).toEqual(src.heldout_episodes)
      expect(R2S.sets[set].fitted).toEqual(src.fitted)
      expect(R2S.sets[set].train_episodes).toEqual(src.train_episodes)
      expect(R2S.sets[set].offset_at_bound).toEqual(src.offset_at_bound)
      if (set === 'stacking') expect(src.dynamics_from).toBe(files.pickplace)
    }
  })
  it('pins the numbers on screen', () => {
    expect(R2S.sets.pickplace.stages[2]).toEqual([0.2, 0.287, 0.675, 0.156, 0.152])
    expect(R2S.sets.stacking.stages[2]).toEqual([0.146, 0.452, 0.843, 0.136, 0.134])
    expect(mean(R2S.sets.pickplace.stages[0]).toFixed(3)).toBe('0.370')
    expect(mean(R2S.sets.pickplace.stages[2]).toFixed(3)).toBe('0.294')
    expect(maxErr).toBe(0.926)
  })
  it('the cursor hits measured values exactly at whole stages', () => {
    for (const s of ['pickplace', 'stacking'] as const) for (const i of [0, 1, 2]) expect(errAt(s, i)).toEqual(R2S.sets[s].stages[i])
    expect(errAt('pickplace', 0.5)[1]).toBeCloseTo((0.407 + 0.305) / 2, 9)
  })
  it('a cursor outside 0..2 holds the end stage instead of extrapolating', () => {
    for (const s of ['pickplace', 'stacking'] as const) {
      expect(errAt(s, -0.5)).toEqual(R2S.sets[s].stages[0])
      expect(errAt(s, STAGE_COUNT + 0.5)).toEqual(R2S.sets[s].stages[STAGE_COUNT - 1])
    }
  })
  it('the check question is true: Elbow is the worst joint after the full fit on both tasks', () => {
    for (const s of Object.values(R2S.sets)) expect(R2S.joints[s.stages[2].indexOf(Math.max(...s.stages[2]))]).toBe('Elbow')
  })
  it('the text is true: Elbow offset on its search bound in both fits, held-out episodes not in the fit, one motor fit for both sets', () => {
    const elbow = R2S.joints.indexOf('Elbow')
    for (const s of Object.values(R2S.sets)) {
      expect(s.offset_at_bound[elbow]).toBe(true)
      expect(s.heldout_episodes.filter((e) => s.train_episodes.includes(e))).toEqual([])
    }
    expect(R2S.sets.stacking.fitted).toEqual(R2S.sets.pickplace.fitted)
  })
  it('_source names the files the data came from', () => {
    expect(R2S._source.commit).toMatch(/^[0-9a-f]{40}$/)
    expect(readFileSync(join(import.meta.dirname, 'real2sim.json'), 'utf8')).toContain('runs/real2sim_transfer.json')
  })
})

describe('stage count', () => {
  it('every set has STAGE_COUNT stages, matching the three stage labels', () => {
    for (const s of Object.values(R2S.sets)) expect(s.stages.length).toBe(STAGE_COUNT)
  })
})
