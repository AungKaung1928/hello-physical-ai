import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AXIS, DRAB, paired } from './drab'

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
