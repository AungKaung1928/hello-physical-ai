import raw from './worldmodel.json'

export type CondId = 'trained' | 'friction_half' | 'friction_double' | 'reach' | 'push'
export type Signal = 'err' | 'dis'
export type Mode = 'abs' | 'rel'
export const WM = raw as {
  _source: { repo: string; commit: string; files: string[] }
  unit: string
  members: number
  train_episodes: number
  test_episodes: number
  /** Medians over the test transitions, in rad. friction = factor on the joint friction (null: an unseen task, trained physics).
   * flagged = [episodes flagged, episodes] by the residual test, null where it was not run. */
  conditions: { id: CondId; friction: number | null; err_median: number; dis_median: number; flagged: [number, number] | null }[]
  real: {
    test_episodes: number; seeds: number; k: number; inside_sim_range: number
    transfer_unit: string; transfer_hz: number; transfer_k10_deg: { zero: number[]; sim_mlp: number[] }
    fps: number; twin_mlp_k10_deg: number[]; real_mlp_k10_deg: number[]
    /** Slice 10, error after k steps in deg per split, positions-only state (rollout_prev: with the previous positions too). */
    rollout: Record<'stacking' | 'pickplace', { linear: number[]; one_step: number[]; rollout: number[]; rollout_prev: number[] }>
  }
}
export const SIGNALS: Signal[] = ['err', 'dis']
export const MODES: Mode[] = ['abs', 'rel']
const raw1 = (i: number, s: Signal) => WM.conditions[i][`${s}_median`]
/** Bar value: milliradians, or the factor over the same signal on the training conditions (condition 0). */
export const value = (i: number, s: Signal, m: Mode) => (m === 'abs' ? raw1(i, s) * 1000 : raw1(i, s) / raw1(0, s))
export const axisMax = (m: Mode) => Math.max(...WM.conditions.flatMap((_, i) => SIGNALS.map((s) => value(i, s, m))))
export const idx = (id: CondId) => WM.conditions.findIndex((c) => c.id === id)
export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
