import raw from './smolvla.json'

export type Where = 'training' | 'new'
type Err = { chunk: number; first10: number; hold_still: number }
type Run = {
  id: number
  /** Action chunks averaged per (task, where) cell. */
  chunks: number
  /** MuJoCo version the diagnostic of this run was scored under. */
  mujoco: string
  err: Record<string, Record<Where, Err>>
  /** One episode per (task, colour) pair: [successes, episodes]. */
  smoke: { training: number[]; held_out: number[] }
  closed_loop: { episodes: number; success: number; grasped: number; closest_cm: number[] }
  /** Fraction of the action expert's main weights that differ from the pretrained model; null = no weight check was run. */
  expert_changed: number | null
}
export const SMOLVLA = raw as {
  _source: { repo: string; commit: string; files: string[] }
  tasks: string[]
  zero_shot: { episodes: number; successes: number }
  tolerance: { episodes_per_pair: number; sd_deg: number[]; success: Record<string, number[]> }
  runs: Run[]
}
export const run = (id: number) => SMOLVLA.runs.find((r) => r.id === id)!
/** Mean absolute joint error (deg) of one predicted action chunk against the expert. */
export const err = (id: number, task: string, w: Where) => run(id).err[task][w].chunk
/** The same error when the arm does not move at all. */
export const still = (id: number, task: string, w: Where) => run(id).err[task][w].hold_still
/** Smoke check over training and held-out pairs together: [successes, episodes]. */
export const smokeTotal = (id: number) => {
  const { training: t, held_out: h } = run(id).smoke
  return [t[0] + h[0], t[1] + h[1]]
}
/** Offset the dashed line marks, and the expert's replay success at that offset. */
export const TOL_DEG = 1
export const tolerance = (task: string, sd = TOL_DEG) => SMOLVLA.tolerance.success[task][SMOLVLA.tolerance.sd_deg.indexOf(sd)]
/** Right end of the chapter's x axis. The chart clamps at it, so a test keeps every plotted value under it. */
export const AXIS_MAX = 18
