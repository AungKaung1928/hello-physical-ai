import raw from './real2sim.json'

export type SetId = 'pickplace' | 'stacking'
export const R2S = raw as {
  _source: { repo: string; commit: string; files: string[] }
  joints: string[]
  sets: Record<SetId, { train_episodes: number[]; offset_at_bound: boolean[]; heldout_episodes: number[]; stages: number[][]; fitted: Record<string, number> }>
}
export const STAGE_COUNT = 3
export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
export const maxErr = Math.max(...Object.values(R2S.sets).flatMap((s) => s.stages.flat()))

/** Per-joint error at a fractional stage cursor (0..2): linear blend between the two measured stages. */
export function errAt(set: SetId, cursor: number): number[] {
  const st = R2S.sets[set].stages
  const c = Math.min(Math.max(cursor, 0), STAGE_COUNT - 1)
  const i = Math.min(Math.floor(c), STAGE_COUNT - 2)
  const f = c - i
  return st[i].map((v, j) => v + (st[i + 1][j] - v) * f)
}
