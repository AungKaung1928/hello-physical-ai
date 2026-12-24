import raw from './audit.json'

export type Delay = { shift: number; above_band: number; gap_mean: number; gap_min: number; gap_max: number }
export type Paired = { pairs: number; mean: number; ci95: [number, number]; mean_percent_of_l1: number }
export type AuditSet = {
  id: string
  episodes: number
  /** Episodes the audit rule flags (too short, or idle for most of the episode). */
  flagged: { episode: number; length: number; idle_fraction: number }[]
  /** Held-out mean action error of the linear policy trained on the clean (unflagged) demos. */
  clean_l1: number
  /** Noise band: 2 bootstrap standard deviations of that error. */
  band: number
  /** Error without the flagged demos minus error with them, paired bootstrap. null = nothing was flagged. */
  drop: (Paired & { gap: number }) | null
  delays: Delay[]
  /** Squared error: clean, then one value per delay (one draw). */
  mse: number[]
}
export const AUDIT = raw as {
  _source: { repo: string; commit: string; files: string[] }
  /** The flag rule of the audit: shorter than min_frames, or idle for more than max_idle_fraction of the episode. */
  rule: { min_frames: number; max_idle_fraction: number }
  /** The noise band is this many bootstrap standard deviations. */
  band_std: number
  frac: number
  draws: number
  datasets: AuditSet[]
  nonlinear_drop: Paired & { dataset: string }
  /** Plain gap of the drop test on each of the 5 disjoint held-out splits (the figure and the paired test use the first). */
  drop_splits: { dataset: string; gaps: number[]; null_count: number }
}
export type SetId = string
export const set = (id: SetId) => AUDIT.datasets.find((s) => s.id === id)!
/** Rows of the figure: 0 = drop the flagged demos, then one row per delay. */
export const ROWS = 1 + AUDIT.datasets[0].delays.length
/** Ends of the figure's axis (change in held-out error). The chart does not clamp. */
export const AXIS: [number, number] = [-0.03, 0.17]
export const percent = (s: AuditSet, gap: number) => (100 * gap) / s.clean_l1
export type Verdict = 'inside' | 'some' | 'above'
/** A delay row against the band: above it in every draw, in some draws, or in none. */
export const delayVerdict = (d: Delay): Verdict => (d.above_band === AUDIT.draws ? 'above' : d.above_band > 0 ? 'some' : 'inside')
/** The drop row: above only when the whole 95 % interval is above the band. */
export const dropVerdict = (s: AuditSet): Verdict => (s.drop && s.drop.ci95[0] > s.band ? 'above' : 'inside')
/** Smallest delay that is above the band in every draw. */
export const firstClear = (s: AuditSet) => s.delays.find((d) => delayVerdict(d) === 'above')!.shift
/** Signed number with a fixed count of decimals: +0.0025, -0.0149. */
export const signed = (x: number, d: number) => (x < 0 ? '-' : '+') + Math.abs(x).toFixed(d)
