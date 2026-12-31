import raw from './replay_ep40.json'

type Pt = [number, number]
export type ReplayData = {
  _source: { repo: string; commit: string; files: string[]; generated_by: string; dataset_file: string; dataset_sha256: string; mujoco: string }
  episode: number
  fps: number
  joints: string[]
  fitted: Record<string, number>
  /** Episodes the servo values were fitted on. */
  train_episodes: number[]
  rig: { name: string; position: number[]; wxyz: number[]; axis: number[]; offset: number; sign: number }[]
  real_jaw_deg: number[]
  real_deg: number[][]
  real_arm_mm: Pt[][]
  sim_by_delay: Record<string, { jaw_deg: number[]; deg: number[][]; err_deg: number[]; arm_mm: Pt[][] }>
}
export const REPLAY = raw as unknown as ReplayData
export const DELAYS = Object.keys(REPLAY.sim_by_delay).map(Number)
export const meanErr = (d: number) => { const e = REPLAY.sim_by_delay[d].err_deg; return e.reduce((a, b) => a + b, 0) / e.length }
/** Frame with the largest |sim - real| over all arm joints for one delay: the moment the replay is furthest off. */
export function worstMoment(d: number) {
  const sim = REPLAY.sim_by_delay[d].deg
  let best = { frame: 0, joint: 0, gap: 0 }
  REPLAY.real_deg.forEach((r, f) => r.forEach((v, j) => { const g = Math.abs(sim[f][j] - v); if (g > best.gap) best = { frame: f, joint: j, gap: g } }))
  return best
}
/** Largest |sim - real| over the arm joints at every frame, for one delay. */
export const gapTrack = (d: number) => REPLAY.real_deg.map((r, f) => Math.max(...r.map((v, j) => Math.abs(REPLAY.sim_by_delay[d].deg[f][j] - v))))
/** Real joint speed at a frame (deg per frame, backward difference) times the delay: the gap a pure command lag predicts. */
export function lagPrediction(frame: number, joint: number, delay: number) {
  const r = REPLAY.real_deg
  const speed = frame > 0 ? Math.abs(r[frame][joint] - r[frame - 1][joint]) : 0
  return { speed, predicted: speed * delay }
}
