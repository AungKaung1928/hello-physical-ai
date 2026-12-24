import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AXIS_MAX, PARAMS, SPREAD, factor, outsideCount, secondBelow, secondKp } from './spread'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const SRC = join(import.meta.dirname, '../../../ml/so-arm100-sim')
const show = (f: string) => execFileSync('git', ['-C', SRC, 'show', `${SPREAD._source.commit}:${f}`], { encoding: 'utf8' })

describe('spread data', () => {
  it.skipIf(!existsSync(SRC))('matches the source files at the recorded commit', () => {
    const src = JSON.parse(show('runs/real2sim_spread.json'))
    const col = (p: string) => src.per_episode.map((e: number[]) => e[src.params.indexOf(p)])
    expect(SPREAD.episodes).toEqual(src.episodes)
    expect(SPREAD.kp).toEqual(col('kp'))
    expect(SPREAD.frictionloss).toEqual(col('frictionloss'))
    const second = JSON.parse(show('runs/real2sim_spread_stacking.json'))
    expect(SPREAD.second.episodes).toEqual(second.episodes)
    expect(SPREAD.second.kp).toEqual(second.per_episode.map((e: number[]) => e[second.params.indexOf('kp')]))
    expect(second.params).toEqual(src.params)
    const xml = show('so_arm100_sim/assets/trs_so_arm100/so_arm100.xml')
    expect(xml).toContain(`kp="${SPREAD.nominal.kp}"`)
    expect(xml).toContain(`frictionloss="${SPREAD.nominal.frictionloss}"`)
    const dr = show('so_arm100_sim/dr.py')
    expect(dr).toContain(`kp: tuple = (${SPREAD.dr.default.kp.join(', ')})`)
    expect(dr).toContain(`frictionloss: tuple = (${SPREAD.dr.default.frictionloss.map((x) => x.toFixed(1)).join(', ')})`)
    expect(dr).toContain(`return cls(frictionloss=(${SPREAD.dr.real_informed.frictionloss.join(', ')}))`)
  })
  it('pins the numbers on screen', () => {
    const kp = SPREAD.episodes.map((_, i) => factor('kp', i))
    const fl = SPREAD.episodes.map((_, i) => factor('frictionloss', i))
    expect([Math.min(...kp), Math.max(...kp)].map((x) => x.toFixed(2))).toEqual(['0.64', '0.89'])
    expect([Math.min(...fl), Math.max(...fl)].map((x) => x.toFixed(2))).toEqual(['2.13', '2.96'])
    expect(SPREAD.episodes.length).toBe(20)
    expect(outsideCount('default')).toBe(20)
    expect(outsideCount('real_informed')).toBe(0)
  })
  it('the check question is true: every fit sits above the default friction band, and only frictionloss is widened', () => {
    for (let i = 0; i < SPREAD.episodes.length; i++) expect(factor('frictionloss', i)).toBeGreaterThan(SPREAD.dr.default.frictionloss[1])
    expect(SPREAD.dr.real_informed.kp).toEqual(SPREAD.dr.default.kp)
    expect(SPREAD.dr.real_informed.frictionloss[1]).toBeGreaterThan(SPREAD.dr.default.frictionloss[1])
  })

  it('the limit is true: on the second recording kp sits below both DR bands in 19 of 20 episodes (x0.36 to x0.78)', () => {
    expect(SPREAD.second.kp).toHaveLength(SPREAD.second.episodes.length)
    expect([secondBelow, secondKp.length]).toEqual([19, 20])
    expect([Math.min(...secondKp).toFixed(2), Math.max(...secondKp).toFixed(2)]).toEqual(['0.36', '0.78'])
    expect(SPREAD.dr.real_informed.kp).toEqual(SPREAD.dr.default.kp)
  })
  it('one fit per episode per param, and every DR band runs low to high', () => {
    for (const p of PARAMS) {
      expect(SPREAD[p].length, p).toBe(SPREAD.episodes.length)
      for (const [dr, band] of Object.entries(SPREAD.dr)) expect(band[p][0], `${dr} ${p}`).toBeLessThan(band[p][1])
    }
  })
  it('every fitted factor and DR band end fits the fixed chart axis', () => {
    for (const p of PARAMS) {
      const vs = [...SPREAD.episodes.map((_, i) => factor(p, i)), ...Object.values(SPREAD.dr).flatMap((d) => d[p])]
      for (const v of vs) {
        expect(v, p).toBeGreaterThanOrEqual(0)
        expect(v, p).toBeLessThanOrEqual(AXIS_MAX)
      }
    }
  })
})
