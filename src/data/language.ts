import raw from './language.json'

export type Encoder = 'minilm' | 'hash' | 'minilm_nofilm'
export type Split = 'seen' | 'paraphrase' | 'combo'
export type Tasks = 'all' | 'noReach'
type Rate = { success_rate: number; success_std: number; n_seeds: number }
type Cell = { success_rate: number; success_std_mean: number; by_task: Record<string, number>; cells: Record<string, Rate> }
export const LANGUAGE = raw as {
  _source: { repo: string; commit: string; files: string[] }
  encoders: Encoder[]
  splits: Split[]
  n_episodes: number
  /** Fewest and most evaluation seeds in a cell: seeds whose scenes were also training scenes are left out. */
  n_seeds_range: number[]
  cells: Record<`${Encoder}_${Split}`, Cell>
}
export const cell = (e: Encoder, s: Split) => LANGUAGE.cells[`${e}_${s}`]
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
/** (task, colour) cells of one split; noReach drops reach, which the combo split does not contain. */
export const cells = (e: Encoder, s: Split, t: Tasks) =>
  Object.entries(cell(e, s).cells).filter(([k]) => t === 'all' || !k.startsWith('reach:')).map(([, v]) => v)
/** Split score as the source computes it: mean over cells of the success rate and of the seed std. */
export function score(e: Encoder, s: Split, t: Tasks) {
  const c = cells(e, s, t)
  return { rate: mean(c.map((x) => x.success_rate)), sd: mean(c.map((x) => x.success_std)), n: c.length }
}
/** Fraction of the seen-split success kept on combo. */
export const kept = (e: Encoder, t: Tasks) => score(e, 'combo', t).rate / score(e, 'seen', t).rate
/** Right end of the chapter's x axis. The chart clamps at it, so a test keeps every mean + sd under it. */
export const AXIS_MAX = 0.25
