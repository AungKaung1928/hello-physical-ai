import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STRINGS } from '../i18n'
import { OFFSETS, refitFriction, refitKp } from './offsets'
import { REPLAY } from './replay'
import { SPREAD } from './spread'

const SRC = join(import.meta.dirname, '../../../ml/so-arm100-sim')
const show = (f: string) => execFileSync('git', ['-C', SRC, 'show', `${OFFSETS._source.commit}:${f}`], { encoding: 'utf8' })

describe('correction of the joint offsets', () => {
  it.skipIf(!existsSync(SRC))('matches the source run at the recorded commit', () => {
    const { cells } = JSON.parse(show('runs/zero_offsets_fit.json'))
    for (const [set, row] of Object.entries(OFFSETS.rows)) {
      const { fit, spread } = cells[`pickplace, ${set}`]
      expect([row.kp, row.frictionloss]).toEqual([fit.fitted.kp, fit.fitted.frictionloss])
      expect(row.episode_frictionloss).toEqual(spread.per_episode.map((e: number[]) => e[spread.params.indexOf('frictionloss')]))
    }
  })
  it.skipIf(!existsSync(SRC))('chapter 2 draws the arm with the fitted offsets', () => {
    const fit = JSON.parse(show('runs/real2sim_fit.json')).offset_deg as number[]
    fit.forEach((o, i) => expect(REPLAY.rig[i].offset * 180 / Math.PI).toBeCloseTo(o, 2))
  })
  it('the text is true: friction inside the default range, motor gain below both bands', () => {
    const [low, top] = SPREAD.dr.default.frictionloss
    for (const x of refitFriction) { expect(x).toBeGreaterThan(low); expect(x).toBeLessThan(top) }
    for (const r of Object.values(OFFSETS.rows)) expect(r.episode_frictionloss).toHaveLength(20)
    for (const k of refitKp) for (const d of Object.values(SPREAD.dr)) expect(k).toBeLessThan(d.kp[0])
  })
  it('every note carries its date in both languages', () => {
    for (const s of Object.values(STRINGS)) for (const n of [s.real2sim.note, s.spread.note, s.drab.note]) expect(n).toContain(OFFSETS.date)
  })
})
