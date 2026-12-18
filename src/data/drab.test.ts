import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AXIS, DRAB, DRBD, paired } from './drab'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const SRC = join(import.meta.dirname, '../../../ml/so-arm100-rl')
const show = (f: string) => execFileSync('git', ['-C', SRC, 'show', `${DRAB._source.commit}:${f}`], { encoding: 'utf8' })

describe('DR A/B data', () => {
  it.skipIf(!existsSync(SRC))('matches the source file at the recorded commit', () => {
    const src = JSON.parse(show('runs/dr_ab.json'))
    expect(DRAB.train_seeds).toEqual(src.train_seeds)
    expect(DRAB.arms.b).toBe(src.b)
    for (const [k, v] of Object.entries(DRAB.cells)) {
      expect(v).toEqual({ a: src.cells[k].full, b: src.cells[k].centred, diff: src.cells[k].diff })
      expect(paired(k).mean).toBeCloseTo(src.cells[k].diff_mean_sd[0], 9)
      expect(paired(k).sd).toBeCloseTo(src.cells[k].diff_mean_sd[1], 9)
    }
  })
  it.skipIf(!existsSync(SRC))('the source write-up uses the same t and critical value', () => {
    const doc = show('docs/DETAILS.md')
    expect(doc).toContain(`paired t = ${paired('laggy').t.toFixed(2)}`)
    expect(doc).toContain(`under the ${DRAB.t_crit_p05.toFixed(2)} needed`)
  })
  it('pins the numbers on screen', () => {
    const l = paired('laggy')
    expect([l.mean.toFixed(3), l.sd.toFixed(3), l.t.toFixed(2), l.bAhead, l.n]).toEqual(['0.122', '0.188', '1.59', 4, 6])
    expect(paired('nominal').mean.toFixed(3)).toBe('-0.003')
    expect(paired('real_fit').mean.toFixed(3)).toBe('0.012')
  })
  it('the check question is true: no cell reaches the 5 % critical value', () => {
    for (const k of Object.keys(DRAB.cells)) expect(Math.abs(paired(k).t)).toBeLessThan(DRAB.t_crit_p05)
    // laggy: B led on seeds 0 to 3; seeds 4 and 5 both reversed it
    const d = DRAB.cells.laggy.diff
    expect(d.slice(0, 4).every((x) => x > 0)).toBe(true)
    expect(d.slice(4).every((x) => x < 0)).toBe(true)
    expect(d.length).toBe(6)
  })

  it('the t uses the same seeds the chart draws: diff = b - a per training seed', () => {
    for (const [cell, { a, b, diff }] of Object.entries(DRAB.cells)) {
      for (const x of [a, b, diff]) expect(x.length, cell).toBe(DRAB.train_seeds.length)
      diff.forEach((d, i) => expect(d, `${cell} seed ${i}`).toBeCloseTo(b[i] - a[i], 9))
    }
  })
  it('the critical value matches the seed count (two-sided 5 % t, df = seeds - 1)', () => {
    // Runs in CI too (the write-up cross-check above skips there). Standard t table, NIST/SEMATECH e-Handbook 1.3.6.7.2, df 1-10.
    const T = [12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23]
    expect(DRAB.t_crit_p05).toBe(T[DRAB.train_seeds.length - 2])
  })
  it('every per-seed rate fits the fixed chart axis', () => {
    for (const [cell, { a, b }] of Object.entries(DRAB.cells))
      for (const v of [...a, ...b]) {
        expect(v, cell).toBeGreaterThanOrEqual(AXIS.min)
        expect(v, cell).toBeLessThanOrEqual(AXIS.max)
      }
  })
})

// Arm D (real-centred DR + action lag in training) against arm B, same B runs on seeds 0-2.
const showBD = (f: string) => execFileSync('git', ['-C', SRC, 'show', `${DRBD._source.commit}:${f}`], { encoding: 'utf8' })
describe('DR B/D data', () => {
  it.skipIf(!existsSync(SRC))('matches the source file at the recorded commit', () => {
    const src = JSON.parse(showBD('runs/dr_ab_centred_lag_vs_centred.json'))
    expect(DRBD.train_seeds).toEqual(src.train_seeds)
    expect(DRBD.arms).toEqual({ a: src.a, b: src.b })
    for (const [k, v] of Object.entries(DRBD.cells)) {
      expect(v).toEqual({ a: src.cells[k].centred, b: src.cells[k].centred_lag, diff: src.cells[k].diff })
      expect(paired(k, DRBD).mean).toBeCloseTo(src.cells[k].diff_mean_sd[0], 9)
      expect(paired(k, DRBD).sd).toBeCloseTo(src.cells[k].diff_mean_sd[1], 9)
    }
  })
  it.skipIf(!existsSync(SRC))('the source write-up uses the same t and critical value', () => {
    const doc = showBD('docs/DETAILS.md')
    expect(doc).toContain(`paired t = ${paired('laggy', DRBD).t.toFixed(2)}, past the ${DRBD.t_crit_p05.toFixed(2)} critical value`)
  })
  it('B is the same runs in both comparisons: B/D left arm = A/B right arm on the shared seeds', () => {
    for (const [k, v] of Object.entries(DRBD.cells)) expect(v.a, k).toEqual(DRAB.cells[k].b.slice(0, DRBD.train_seeds.length))
    expect(DRBD.train_seeds).toEqual(DRAB.train_seeds.slice(0, DRBD.train_seeds.length))
  })
  it('pins the numbers on screen and the write-up claim: D behind B on every cell in every seed', () => {
    const l = paired('laggy', DRBD)
    expect([l.mean.toFixed(3), l.sd.toFixed(3), l.t.toFixed(2), l.bAhead, l.n]).toEqual(['-0.067', '0.011', '-10.59', 0, 3])
    for (const [k, { diff }] of Object.entries(DRBD.cells)) expect(diff.every((d) => d < 0), k).toBe(true)
  })
  it('diff = b - a per seed, critical value matches the seed count, rates fit the axis', () => {
    const T = [12.71, 4.3, 3.18, 2.78, 2.57]
    expect(DRBD.t_crit_p05).toBe(T[DRBD.train_seeds.length - 2])
    for (const [cell, { a, b, diff }] of Object.entries(DRBD.cells)) {
      diff.forEach((d, i) => expect(d, `${cell} seed ${i}`).toBeCloseTo(b[i] - a[i], 9))
      for (const v of [...a, ...b]) { expect(v, cell).toBeGreaterThanOrEqual(AXIS.min); expect(v, cell).toBeLessThanOrEqual(AXIS.max) }
    }
  })
})
