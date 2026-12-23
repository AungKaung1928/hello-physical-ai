import raw from './act.json'
import { cell as expertCell } from './expert'

type Cell = { per_seed: number[]; success_rate: number; success_std: number }
export const ACT = raw as { _source: { repo: string; commit: string; files: string[] }; task: string; physics: string[]; n_episodes: number; seeds: number[]; cells: Record<string, Cell> }
/** Fixed x range of the ch 5 seed chart (success rate). The chart does not clamp: a value outside draws off the plot. */
export const AXIS = { min: 0.3, max: 1.0 }
export const teacher = (phys: string) => expertCell(ACT.task, phys)
/** ACT under `phys` minus ACT under nominal; a gap counts when the two 1-std seed bands do not touch. */
export function actVsNominal(phys: string) {
  const a = ACT.cells.nominal, b = ACT.cells[phys]
  const delta = b.success_rate - a.success_rate
  return { delta, beyondSpread: Math.abs(delta) > a.success_std + b.success_std }
}
