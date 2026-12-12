import raw from './expert.json'
import type { Strings } from '../i18n'

type Cell = { per_seed: number[]; success_rate: number; success_std: number }
export const EXPERT = raw as {
  _source: { repo: string; commit: string; files: string[] }
  tasks: string[]
  physics: string[]
  n_episodes: number
  overrides: Record<string, string>
  cells: Record<string, Cell>
}
/** Fixed x range of the ch 4 seed chart. x() clamps low only so a mean - sd bar ends at the axis; a seed dot below min would hide there. */
export const AXIS = { min: 0.6, max: 1.0 }
/** What a physics cell changes, in words when it changes nothing (nominal). */
export const settings = (phys: string, t: Strings) => (EXPERT.overrides[phys] === '{}' ? t.noChange : EXPERT.overrides[phys])
export const cell = (task: string, phys: string) => EXPERT.cells[`${task}/${phys}`]
/** Mean minus nominal mean, and whether the gap is wider than the two 1-std seed bands combined. */
export function vsNominal(task: string, phys: string) {
  const a = cell(task, 'nominal'), b = cell(task, phys)
  const delta = b.success_rate - a.success_rate
  return { delta, beyondSpread: Math.abs(delta) > a.success_std + b.success_std }
}
