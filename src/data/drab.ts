import raw from './dr_ab.json'

export const DRAB = raw as {
  _source: { repo: string; commit: string; files: string[] }
  train_seeds: number[]
  arms: { a: string; b: string }
  cells: Record<string, { a: number[]; b: number[]; diff: number[] }>
  /** Two-sided 5 % critical value of Student's t at (seeds - 1) = 5 degrees of freedom (2.571), rounded as in the source docs/DETAILS.md. */
  t_crit_p05: number
}
export const CELLS = Object.keys(DRAB.cells)
/** Fixed y range of the ch 6 slope chart (success rate). The chart does not clamp: a value outside draws off the plot. */
export const AXIS = { min: 0.3, max: 1.0 }
const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length
const sd = (x: number[]) => { const m = mean(x); return Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1)) }
/** Paired B - A over training seeds: mean, sample sd, paired t, seeds where B is ahead. */
export function paired(cell: string) {
  const d = DRAB.cells[cell].diff
  const m = mean(d), s = sd(d)
  return { mean: m, sd: s, t: m / (s / Math.sqrt(d.length)), bAhead: d.filter((v) => v > 0).length, n: d.length }
}
