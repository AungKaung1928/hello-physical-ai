import raw from './dr_ab.json'
import rawBD from './dr_bd.json'

/** One paired comparison of two DR recipes (left arm a, right arm b) over training seeds. */
export type DrSet = {
  _source: { repo: string; commit: string; files: string[] }
  train_seeds: number[]
  arms: { a: string; b: string }
  cells: Record<string, { a: number[]; b: number[]; diff: number[] }>
  /** Two-sided 5 % critical value of Student's t at (seeds - 1) = 5 degrees of freedom (2.571), rounded as in the source docs/DETAILS.md. */
  t_crit_p05: number
}
/** Arm A (default DR) vs arm B (real-centred DR), 6 seeds. */
export const DRAB = raw as DrSet
/** Arm B vs arm D (real-centred DR + action lag in training), seeds 0-2 of the same B runs. */
export const DRBD = rawBD as DrSet
export const CELLS = Object.keys(DRAB.cells)
/** Fixed y range of the ch 6 slope chart (success rate). The chart does not clamp: a value outside draws off the plot. */
export const AXIS = { min: 0.3, max: 1.0 }
const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length
const sd = (x: number[]) => { const m = mean(x); return Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1)) }
/** Paired right - left (b - a) over training seeds: mean, sample sd, paired t, seeds where the right arm is ahead. */
export function paired(cell: string, set: DrSet = DRAB) {
  const d = set.cells[cell].diff
  const m = mean(d), s = sd(d)
  return { mean: m, sd: s, t: m / (s / Math.sqrt(d.length)), bAhead: d.filter((v) => v > 0).length, n: d.length }
}
