import raw from './edge.json'

export type Runtime = 'torch' | 'python_ort' | 'cpp'
export type Stat = 'p50' | 'p99'
export const EDGE = raw as {
  _source: { repo: string; commit: string; files: string[]; control_hz_from: { repo: string; commit: string; file: string } }
  cpu: string
  threads: number
  n_time: number
  max_abs_cpp_vs_torch: number
  rounds: Record<`${Runtime}_${Stat}`, number>[]
  control_hz: number
}
export const RUNTIMES: Runtime[] = ['torch', 'python_ort', 'cpp']
export const periodMs = 1000 / EDGE.control_hz
export const ms = (round: number, r: Runtime, s: Stat) => EDGE.rounds[round][`${r}_${s}`]
/** Min and max of one runtime/stat over the rounds. */
export function range(r: Runtime, s: Stat): [number, number] {
  const v = EDGE.rounds.map((_, i) => ms(i, r, s))
  return [Math.min(...v), Math.max(...v)]
}
