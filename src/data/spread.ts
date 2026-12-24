import raw from './spread.json'

export type DrId = 'default' | 'real_informed'
export type Param = 'kp' | 'frictionloss'
export const SPREAD = raw as {
  _source: { repo: string; commit: string; files: string[] }
  episodes: number[]
  kp: number[]
  frictionloss: number[]
  nominal: Record<Param, number>
  dr: Record<DrId, Record<Param, [number, number]>>
  /** kp refitted per episode on a second public recording (stacking), same method. */
  second: { episodes: number[]; kp: number[] }
}
/** Right end of the ch 3 spread axis (factor of nominal; left end 0). The chart does not clamp. */
export const AXIS_MAX = 3.6
export const PARAMS: Param[] = ['kp', 'frictionloss']
/** Per-episode fit as a factor of the simulator's nominal value (the unit DR ranges use). */
export const factor = (p: Param, i: number) => SPREAD[p][i] / SPREAD.nominal[p]
export const inside = (dr: DrId, i: number) =>
  PARAMS.every((p) => { const [lo, hi] = SPREAD.dr[dr][p]; const f = factor(p, i); return lo <= f && f <= hi })
export const outsideCount = (dr: DrId) => SPREAD.episodes.filter((_, i) => !inside(dr, i)).length
/** Second recording: kp factors, and how many episodes fall below the low end of every DR band. */
export const secondKp = SPREAD.second.kp.map((k) => k / SPREAD.nominal.kp)
export const secondBelow = secondKp.filter((f) => f < Math.min(...Object.values(SPREAD.dr).map((d) => d.kp[0]))).length
