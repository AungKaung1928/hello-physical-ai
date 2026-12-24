import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AUDIT, AXIS, ROWS, delayVerdict, dropVerdict, firstClear, percent, set, signed } from './audit'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const SRC = join(import.meta.dirname, '../../../robot-demo-audit')
const show = (f: string) => execFileSync('git', ['-C', SRC, 'show', `${AUDIT._source.commit}:${f}`], { encoding: 'utf8' })
type Row = { episode: number; length: number; idle_fraction: number }

describe('audit data', () => {
  it.skipIf(!existsSync(SRC))('matches the run files and the code at the recorded commit', () => {
    for (const s of AUDIT.datasets) {
      const audit = JSON.parse(show(`runs/${s.id}_audit.json`))
      const drop = JSON.parse(show(`runs/${s.id}_drop.json`))
      const draws = JSON.parse(show(`runs/${s.id}_draws.json`))
      const rows = audit.per_episode as Row[]
      expect(s.episodes, s.id).toBe(audit.episodes)
      expect(s.flagged, s.id).toEqual(rows.filter((r) => r.length < AUDIT.rule.min_frames || r.idle_fraction > AUDIT.rule.max_idle_fraction)
        .map(({ episode, length, idle_fraction }) => ({ episode, length, idle_fraction })))
      expect(s.flagged.map((r) => r.episode), s.id).toEqual(drop.dropped ?? [])
      expect(s.clean_l1, s.id).toBe(drop.dose_lag_corrupted[0].l1_mean)
      expect(drop.dose_lag_corrupted[0].frac).toBe(0)
      expect(s.band, s.id).toBe(draws.delay_draws.band)
      expect(s.drop, s.id).toEqual(draws.paired_drop)
      expect(s.delays, s.id).toEqual(draws.delay_draws.rows)
      expect([draws.delay_draws.frac, draws.delay_draws.draws]).toEqual([AUDIT.frac, AUDIT.draws])
      expect(s.mse, s.id).toEqual([drop.shift_sweep.mse_clean, ...drop.shift_sweep.rows.map((r: { mse: number }) => r.mse)])
      expect(drop.shift_sweep.rows.map((r: { shift: number }) => r.shift)).toEqual(s.delays.map((d) => d.shift))
    }
    const { dataset, ...paired } = AUDIT.nonlinear_drop
    expect(paired).toEqual(JSON.parse(show(`runs/${dataset}_nonlinear.json`)).paired_drop)
    const splits = JSON.parse(show(`runs/${AUDIT.drop_splits.dataset}_drop.json`)).held_out_splits
    expect(AUDIT.drop_splits.gaps).toEqual(splits.rows.map((r: { delta_B_minus_A: number }) => r.delta_B_minus_A))
    expect(AUDIT.drop_splits.null_count).toBe(splits.null_count)
    const dropTest = show('drop_test.py')
    expect(dropTest).toContain(`r["length"] < ${AUDIT.rule.min_frames} or r["idle_fraction"] > ${AUDIT.rule.max_idle_fraction}`)
    expect(dropTest).toContain(`SWEEP = (${AUDIT.datasets[0].delays.map((d) => d.shift).join(', ')})`)
    expect(show('draws_check.py')).toContain(`band = ${AUDIT.band_std} * float(boot_l1(`)
    for (const f of AUDIT._source.files) expect(() => show(f), f).not.toThrow()
  })

  it('pins the numbers on screen', () => {
    const s = set('svla_so100_stacking')
    expect(AUDIT.datasets.map((d) => `${d.flagged.length}/${d.episodes}`)).toEqual(['5/56', '2/52', '0/50', '0/50'])
    expect([signed(s.drop!.mean, 4), ...s.drop!.ci95.map((x) => signed(x, 4)), s.drop!.mean_percent_of_l1]).toEqual(['+0.0025', '+0.0003', '+0.0058', 0.27])
    expect(s.band.toFixed(4)).toBe('0.0139')
    expect(s.delays.map((d) => `${d.shift}:${d.above_band}`)).toEqual(['1:0', '2:4', '3:10', '5:10'])
    expect(s.delays.map(delayVerdict)).toEqual(['inside', 'some', 'above', 'above'])
    expect(signed(percent(s, s.delays.at(-1)!.gap_mean), 1)).toBe('+10.7')
    expect(ROWS).toBe(5)
  })

  it('the check question is true', () => {
    const s = set('svla_so100_stacking')
    // Dropping the flagged demos: a loss (whole interval above 0) that stays inside the noise band.
    expect(s.drop!.ci95[0]).toBeGreaterThan(0)
    expect(s.drop!.ci95[1]).toBeLessThan(s.band)
    expect(dropVerdict(s)).toBe('inside')
    expect(firstClear(s)).toBe(3)
    // The flagged demos look the worst: each is under the length rule or idle for nearly the whole episode.
    for (const r of s.flagged) expect(r.length < AUDIT.rule.min_frames || r.idle_fraction > 0.95, String(r.episode)).toBe(true)
    // SO-101: the two shortest delays lower the mean error, inside the band.
    const so101 = set('svla_so101_pickplace')
    expect(so101.delays.filter((d) => d.gap_mean < 0).map((d) => d.shift)).toEqual([1, 2])
    for (const d of so101.delays.slice(0, 2)) expect(delayVerdict(d)).toBe('inside')
  })

  it('the limit is true', () => {
    // Squared error rises with every delay on every recording.
    for (const s of AUDIT.datasets) for (let i = 1; i < s.mse.length; i++) expect(s.mse[i], `${s.id} ${i}`).toBeGreaterThan(s.mse[i - 1])
    // The split shown has the largest gap of the 5, every split is inside the band rule, and one gap is negative.
    const { gaps, null_count } = AUDIT.drop_splits
    expect(Math.max(...gaps)).toBe(gaps[0])
    expect(null_count).toBe(gaps.length)
    expect(gaps.filter((g) => g < 0)).toHaveLength(1)
    expect(gaps.slice(1).map((g) => signed(g, 4))).toEqual(['+0.0010', '+0.0009', '-0.0002', '+0.0019'])
    // The nonlinear policy's paired interval holds 0; the linear one's does not, on both recordings with flagged demos.
    expect(AUDIT.nonlinear_drop.ci95[0]).toBeLessThan(0)
    expect(AUDIT.nonlinear_drop.ci95[1]).toBeGreaterThan(0)
    for (const s of AUDIT.datasets) expect(s.drop === null, s.id).toBe(s.flagged.length === 0)
  })

  it('every recording has the same delay rows, and every bar fits the fixed chart axis', () => {
    for (const s of AUDIT.datasets) {
      expect(s.delays.map((d) => d.shift), s.id).toEqual(AUDIT.datasets[0].delays.map((d) => d.shift))
      expect(s.mse).toHaveLength(ROWS)
      const vs = [-s.band, s.band, ...s.delays.flatMap((d) => [d.gap_min, d.gap_mean, d.gap_max]), ...(s.drop ? [...s.drop.ci95, s.drop.mean] : [])]
      for (const v of vs) { expect(v, s.id).toBeGreaterThanOrEqual(AXIS[0]); expect(v, s.id).toBeLessThanOrEqual(AXIS[1]) }
      for (const d of s.delays) { expect(d.gap_min).toBeLessThanOrEqual(d.gap_mean); expect(d.gap_mean).toBeLessThanOrEqual(d.gap_max) }
    }
  })
})
