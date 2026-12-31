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
    test_episodes: number; seeds: number; k: number; inside_sim_range: { rest: number; middle: number } // share of real poses, per set of joint zero positions
    transfer_unit: string; transfer_hz: number; transfer_k10_deg: { zero: number[]; sim_mlp_rest: number[]; sim_mlp_middle: number[]; sim_mlp_before_correction: number[] }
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
/** Error after k steps of the simulator-trained model, for the two possible sets of joint zero positions (neither passed the check against the videos). */
export const simTransfer = [WM.real.transfer_k10_deg.sim_mlp_rest, WM.real.transfer_k10_deg.sim_mlp_middle]
export const wasSimTransfer = WM.real.transfer_k10_deg.sim_mlp_before_correction
