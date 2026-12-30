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
  it.skipIf(!existsSync(SRC))('matches the source text at the recorded commit', () => {
    const md = show('docs/DETAILS.md').replace(/\s+/g, ' ')
    const { rest, middle } = OFFSETS.rows
    expect(md).toContain(`### Correction ${OFFSETS.date}`)
    expect(md).toContain(`| start pose = \`rest\` keyframe | ${rest.kp.toFixed(1)} |`)
    expect(md).toContain(`| zero = middle of the joint range | ${middle.kp.toFixed(1)} |`)
    expect(md).toContain(`frictionloss ${rest.frictionloss} (\`rest\` keyframe) and ${middle.frictionloss} (middle of the range) for pick-place`)
  })
  it.skipIf(!existsSync(SRC))('chapter 2 draws the arm with the fitted offsets', () => {
    const fit = JSON.parse(show('runs/real2sim_fit.json')).offset_deg as number[]
    fit.forEach((o, i) => expect(REPLAY.rig[i].offset * 180 / Math.PI).toBeCloseTo(o, 2))
  })
  it('the text is true: friction on both sides of the default top, motor gain below both bands', () => {
    const top = SPREAD.dr.default.frictionloss[1]
    expect(refitFriction[0]).toBeGreaterThan(top)
    expect(refitFriction[1]).toBeLessThan(top)
    for (const k of refitKp) for (const d of Object.values(SPREAD.dr)) expect(k).toBeLessThan(d.kp[0])
  })
  it('every note carries its date in both languages', () => {
    for (const s of Object.values(STRINGS)) for (const n of [s.real2sim.note, s.spread.note, s.drab.note]) expect(n).toContain(OFFSETS.date)
  })
})
