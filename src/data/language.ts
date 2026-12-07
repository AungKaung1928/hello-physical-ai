import raw from './language.json'

export type Encoder = 'minilm' | 'hash' | 'minilm_nofilm'
export type Split = 'seen' | 'paraphrase' | 'combo'
type Cell = { success_rate: number; success_std_mean: number; by_task: Record<string, number> }
export const LANGUAGE = raw as {
  _source: { repo: string; commit: string; files: string[] }
  encoders: Encoder[]
  splits: Split[]
  n_episodes: number
  n_seeds: number
  cells: Record<`${Encoder}_${Split}`, Cell>
}
export const cell = (e: Encoder, s: Split) => LANGUAGE.cells[`${e}_${s}`]
/** Fraction of the seen-split success kept on a held-out split. */
export const kept = (e: Encoder, s: Split) => cell(e, s).success_rate / cell(e, 'seen').success_rate
