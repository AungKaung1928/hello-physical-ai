import raw from './scaling.json'

/** Which 50 start scenes a network is scored on: the ones the demonstrations were recorded on, or 50 it never saw. */
export type Scenes = 'demo_scenes' | 'fresh_scenes'
type Scored = { eval_seed: number; /** success[size index][training seed] */ success: number[][] }
export const SCALING = raw as {
  _source: { repo: string; commit: string; files: string[] }
  task: string
  epochs: number
  /** Episodes each network is scored on, per scene set. */
  eval_episodes: number
  /** Number of demonstrations in the training set: always the first `size` recorded ones. */
  sizes: number[]
  train_seeds: number
  demo_scenes: Scored
  fresh_scenes: Scored
}
export const SCENES: Scenes[] = ['demo_scenes', 'fresh_scenes']
/** Fixed x range of the chart (success rate). */
export const AXIS = { min: 0, max: 1 }
export const seeds = (s: Scenes, i: number) => SCALING[s].success[i]
export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
/** Sample standard deviation over training seeds, as the source table reports it. */
export const sd = (v: number[]) => { const m = mean(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)) }
/** Mean on fresh scenes minus mean on demonstration scenes, same networks. */
export const gap = (i: number) => mean(seeds('fresh_scenes', i)) - mean(seeds('demo_scenes', i))
/** Rise of the mean from the size before, on one scene set. */
export const step = (s: Scenes, i: number) => mean(seeds(s, i)) - mean(seeds(s, i - 1))
/** At most this many of the scored demonstration scenes can be in a training set of sizes[i] demonstrations. */
export const seenAtMost = (i: number) => Math.min(SCALING.sizes[i], SCALING.eval_episodes)
/** Training seeds whose network stays at or below `rate` on fresh scenes for every size up to sizes[upTo]. */
export const lowSeeds = (rate: number, upTo: number) =>
  Array.from({ length: SCALING.train_seeds }, (_, k) => k).filter((k) => SCALING.fresh_scenes.success.slice(0, upTo + 1).every((row) => row[k] <= rate))
