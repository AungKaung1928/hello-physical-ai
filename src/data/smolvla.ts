import raw from './smolvla.json'

export type Where = 'training' | 'new'
type Err = { chunk: number; first10: number; hold_still: number }
type Eval = {
  training: number[]; reworded: number[]; held_out: number[]
  /** Training pairs only, split by task. */
  by_task: Record<string, number[]>
  episodes_per_pair: number
  /** Evaluation scenes that also occur in the training log. */
  scene_overlap: number
}
type Run = {
  id: number
  /** Action chunks averaged per (task, where) cell. */
  chunks: number
  /** MuJoCo version the diagnostic of this run was scored under. */
  mujoco: string
  err: Record<string, Record<Where, Err>>
  /** Success on new cube layouts, [successes, episodes]; null = this run was never evaluated. */
  eval: Eval | null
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
  /** Run 4 with more demonstrations. It was evaluated, but its joint error was never measured, so it has no dot in the chart. */
  run5: {
    id: number
    demos_per_pair: { run4: number; run5: number }
    steps: { run4: number; run5: number }
    eval: Eval
    /** Success rate on the training pairs, run 5 minus run 4, with its 95 % interval. */
    minus_run4: { difference: number; ci95: number[]; conclusion: string }
  }
}
export const run = (id: number) => SMOLVLA.runs.find((r) => r.id === id)!
/** Mean absolute joint error (deg) of one predicted action chunk against the expert. */
export const err = (id: number, task: string, w: Where) => run(id).err[task][w].chunk
/** The same error when the arm does not move at all. */
export const still = (id: number, task: string, w: Where) => run(id).err[task][w].hold_still
/** The evaluation of a run that has one. */
export const evalOf = (id: number) => run(id).eval!
/** Offset the dashed line marks, and the expert's replay success at that offset. */
export const TOL_DEG = 1
export const tolerance = (task: string, sd = TOL_DEG) => SMOLVLA.tolerance.success[task][SMOLVLA.tolerance.sd_deg.indexOf(sd)]
/** Right end of the chapter's x axis. The chart clamps at it, so a test keeps every plotted value under it. */
export const AXIS_MAX = 18
