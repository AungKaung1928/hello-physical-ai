import { describe, expect, it } from 'vitest'
import { CHAPTERS } from './App'
import { STRINGS } from './i18n'
import { ACT, ACT_SEEDS, lowRuns, seedMean, teacher } from './data/act'
import { DRAB, DRBD, paired } from './data/drab'
import { EDGE, periodMs, range } from './data/edge'
import { LANGUAGE, cell, score } from './data/language'
import { EXPERT, vsNominal } from './data/expert'
import { DELAYS, REPLAY } from './data/replay'
import { HERO_DELAY } from './chapters/heroLoop'
import { AUDIT, firstClear, set } from './data/audit'
import { WM, idx, mean, simTransfer, value, wasSimTransfer } from './data/worldmodel'
import { SPREAD, outsideCount, secondBelow, secondKp } from './data/spread'
import { correctedOn, refitAbove, refitFriction, refitKp } from './data/offsets'
import { SMOLVLA, TOL_DEG, err, evalOf, run, still, tolerance } from './data/smolvla'
import { SCALING, gap, lowSeeds, mean as avg, seeds as nets, seenAtMost, step } from './data/scaling'

// Every number in the English text, string by string. Each is either computed from a data file or marked DEF:
// fixed by definition (p50 / p99, mean ± 1 std, the 5 % level, ×1 = the simulator value, stage index, the SO-ARM100 name).
// A new number in a string fails here until it is listed with its source. JA / MY follow through i18n.test.ts parity.
const DEF = (n: number | string) => String(n)
const f = (x: number, d: number) => x.toFixed(d)
const laggySteps = JSON.parse(EXPERT.overrides.laggy).latency as number
const lag = paired('laggy')
const seeds = DRAB.train_seeds
const stack = set('svla_so100_stacking')
const so101 = set('svla_so101_pickplace')
const fx2 = idx('friction_double')
const S = SCALING.sizes, top = S.length - 1, n = String(SCALING.train_seeds), ev = String(SCALING.eval_episodes)
const low = lowSeeds(0.18, top - 1)

const R5 = SMOLVLA.run5
const run5Nums = [R5.id, 4, R5.demos_per_pair.run5, R5.demos_per_pair.run4, ...evalOf(5).training].map(String)
  .concat([R5.minus_run4.difference, ...R5.minus_run4.ci95].map((x) => Math.abs(x).toFixed(3)), '95') // 4 = run index, 95 = the interval's level

const chapterNo = (id: string) => String(CHAPTERS.findIndex((c) => c.id === id) + 1)

const EXPECTED: Record<string, string[]> = {
  '.real2sim.intro': [DEF(100)],
  '.real2sim.stages.0': [DEF(0)],
  '.real2sim.stages.1': [DEF(1)],
  '.real2sim.stages.2': [DEF(2)],
  '.hero.start': [DEF(1)],
  '.hero.beats.2.text': [String(HERO_DELAY)],
  '.hero.beats.3.text': [String(laggySteps), f(teacher('laggy').success_rate, 2)],
  '.hero.caption': [DEF(100), String(REPLAY.episode), DEF(3)], // SO-ARM100, 3D
  '.hero.fallback': [DEF(3)],
  '.replay.intro': [String(REPLAY.episode), f((REPLAY.real_deg.length - 1) / REPLAY.fps, 2), String(REPLAY.fps)],
  '.replay.reconstruction': [DEF(3)],
  '.replay.model': [DEF(100), DEF(3)], // SO-ARM100, 3D
  '.replay.loading3d': [DEF(3)],
  '.replay.fallback': [DEF(3)],
  '.replay.check': [String(DELAYS[0]), String(DELAYS.at(-1))],
  '.replay.peakLesson': [String(DELAYS.at(-1))],
  '.real2sim.note': correctedOn,
  '.hero.note': [chapterNo('replay')],
  '.replay.note': [chapterNo('real2sim')],
  '.drab.note': [...correctedOn, chapterNo('spread')],
  '.spread.note': [...correctedOn, chapterNo('real2sim'), String(outsideCount('default')), ...[refitFriction, refitKp].flatMap((r) => [...new Set(r.map((x) => f(x, 2)))]), ...refitAbove.map(String), DEF(20)],
  '.spread.intro': [String(SPREAD.episodes.length), DEF(1)],
  '.spread.check': [String(outsideCount('default'))],
  '.spread.limit': [String(secondBelow), String(secondKp.length), f(Math.min(...secondKp), 2), f(Math.max(...secondKp), 2)],
  '.seeds.intro': [String(EXPERT.n_episodes), String(EXPERT.cells['lift/nominal'].per_seed.length), DEF(1)],
  '.seeds.check': [f(-vsNominal('lift', 'heavy').delta, 2), f(-vsNominal('lift', 'small').delta, 2)],
  '.imitation.note': [DEF(2026), DEF(12), DEF(28), '0.76', f(ACT.cells.heavy.success_rate, 2)], // 0.76: the value the correction replaces
  '.imitation.intro': [String(ACT.n_episodes), String(EXPERT.cells['lift/nominal'].per_seed.length), String(ACT.seeds.length),
    String(ACT_SEEDS.train_seeds.length), f(seedMean, 2), String(lowRuns.length), f(Math.max(...lowRuns), 2)],
  '.imitation.check': [String(laggySteps), chapterNo('real2sim')],
  '.drab.intro': [String(CHAPTERS.findIndex((c) => c.id === 'spread') + 1), DEF(5)],
  '.drab.tLabel': [DEF(5)],
  '.drab.check': [String(lag.bAhead), String(lag.n), f(lag.mean, 3), f(lag.t, 2), f(DRAB.t_crit_p05, 2),
    String(seeds[0]), String(seeds.at(-3)), String(seeds.at(-2)), String(seeds.at(-1)), f(Math.abs(paired('laggy', DRBD).t), 2)],
  '.edge.intro': [String(EDGE.n_time), String(EDGE.rounds.length), String(EDGE.threads), String(EDGE.control_hz), String(periodMs)],
  '.edge.stat.p50': [DEF(50)],
  '.edge.stat.p99': [DEF(99), DEF(1), DEF(100)],
  '.edge.share': [String(periodMs)],
  '.edge.check': [DEF(99), DEF(99), ...range('cpp', 'p99').map((x) => f(x, 2)), DEF(50), ...range('cpp', 'p50').map((x) => f(x, 2)), DEF(99)],
  '.language.intro': [String(LANGUAGE.n_episodes), ...LANGUAGE.n_seeds_range.map(String), DEF(1)],
  '.language.check': [f(cell('minilm', 'seen').by_task.reach, 3), ...(['seen', 'combo'] as const).map((sp) => f(score('minilm', sp, 'all').rate, 3)),
    ...(['seen', 'combo'] as const).map((sp) => f(score('minilm', sp, 'noReach').rate, 3))],
  '.audit.intro': [String(AUDIT.rule.min_frames), DEF(100), String(stack.flagged.length), String(stack.episodes), f(100 * AUDIT.frac, 0),
    ...stack.delays.map((d) => String(d.shift)), String(AUDIT.draws), String(AUDIT.band_std)],
  '.audit.sets.svla_so101_pickplace': [DEF(101)],
  '.audit.interval': [DEF(95)],
  '.audit.check': [f(stack.drop!.mean_percent_of_l1, 2), String(firstClear(stack)), DEF(101), ...so101.delays.filter((d) => d.gap_mean < 0).map((d) => String(d.shift))],
  '.audit.limit': [...stack.drop!.ci95.map((x) => f(x, 4)), String(stack.drop!.pairs), ...AUDIT.nonlinear_drop.ci95.map((x) => f(Math.abs(x), 4)), DEF(101), DEF(0),
    String(AUDIT.drop_splits.gaps.length), ...AUDIT.drop_splits.gaps.slice(1).map((x) => f(Math.abs(x), 4))],
  '.worldmodel.intro': [String(WM.train_episodes), String(WM.members), String(WM.members), String(WM.conditions.length), String(WM.conditions[fx2].friction)],
  '.worldmodel.residual': [String(WM.conditions[fx2].flagged![1]), String(WM.conditions[fx2].flagged![1])],
  '.worldmodel.check': [String(WM.conditions[fx2].friction), f(value(fx2, 'err', 'rel'), 2), f(value(fx2, 'dis', 'rel'), 2), String(WM.members)],
  '.worldmodel.real': [String(WM.real.test_episodes), DEF(100), String(WM.real.seeds), String(WM.real.k), ...[...simTransfer, wasSimTransfer].map((x) => f(mean(x), 2)),
    ...Object.values(WM.real.inside_sim_range).map((x) => f(100 * x, 0)), ...correctedOn,
    f(mean(WM.real.transfer_k10_deg.zero), 2), f(mean(WM.real.twin_mlp_k10_deg), 3), f(mean(WM.real.real_mlp_k10_deg), 3), String(WM.real.transfer_hz), String(WM.real.fps)],
  '.worldmodel.rollout': [String(WM.real.k), String(WM.real.k), f(mean(WM.real.rollout.stacking.linear), 3), f(mean(WM.real.rollout.stacking.one_step), 3), String(WM.real.k),
    f(mean(WM.real.rollout.stacking.rollout), 3), String(WM.real.seeds), f(mean(WM.real.rollout.pickplace.linear), 3), f(mean(WM.real.rollout.pickplace.one_step), 3),
    f(mean(WM.real.rollout.pickplace.rollout), 3)],
  '.worldmodel.limit': [String(WM.conditions.filter((k) => k.friction === null).length), String(WM.test_episodes)],
  '.smolvla.intro': [String(CHAPTERS.findIndex((c) => c.id === 'language') + 1), String(SMOLVLA.zero_shot.successes), String(SMOLVLA.zero_shot.episodes),
    String(TOL_DEG), String(TOL_DEG), f(tolerance('lift:red', 0), 2), f(tolerance('lift:red'), 2), String(SMOLVLA.tolerance.episodes_per_pair)],
  '.smolvla.check': [DEF(4), f(err(4, 'lift:red', 'training'), 2), f(err(4, 'lift:red', 'new'), 2), f(still(4, 'lift:red', 'new'), 2),
    DEF(3), DEF(4), ...[evalOf(3).training[0], ...evalOf(4).training, evalOf(3).reworded[0], ...evalOf(4).reworded].map(String)], // DEF = run index
  '.smolvla.result': [DEF(3), DEF(4), ...[...evalOf(3).training, ...evalOf(4).training, evalOf(3).reworded[0], ...evalOf(4).reworded, evalOf(3).held_out[0], ...evalOf(4).held_out].map(String)],
  '.smolvla.more': [...run5Nums, DEF(4), String(evalOf(4).training[0]), DEF(4), f(err(5, 'lift:red', 'new'), 2), f(err(4, 'lift:red', 'new'), 2), String(TOL_DEG)],
  '.scaling.intro': [String(CHAPTERS.findIndex((c) => c.id === 'imitation') + 1), ...S.map(String), n, n, String(SCALING.epochs), ev, n, ev, ev],
  '.scaling.check': [f(avg(nets('fresh_scenes', 0)), 2), String(S[0]), f(avg(nets('fresh_scenes', top)), 2), String(S[top]), String(S[top]),
    f(Math.min(...nets('fresh_scenes', top)), 2), f(Math.max(...nets('fresh_scenes', top)), 2), String(S[top - 1]), String(S[top]), f(step('fresh_scenes', top), 2),
    n, String(S[top]), String(S[top - 1]), f(-gap(0), 2), String(S[0]), f(-gap(top), 2), String(S[top]), String(S[0]), String(seenAtMost(0)), ev, String(S.find((_, i) => seenAtMost(i) === SCALING.eval_episodes))],
  '.scaling.limit': [ev, String(S[top - 1]), ...low.map(String), f(Math.max(...low.flatMap((k) => SCALING.fresh_scenes.success.slice(0, top).map((r) => r[k]))), 2),
    String(SCALING.train_seeds - low.length), ev, String(SCALING.epochs)],
  '.smolvla.limit': [DEF(1), DEF(2), String(run(1).closed_loop.episodes), DEF(3), DEF(5), String(evalOf(3).episodes_per_pair), DEF(1), String(run(1).chunks), DEF(2), DEF(5), String(run(2).chunks), DEF(5)],
}

const leaves = (v: unknown, p = ''): [string, string][] =>
  typeof v === 'string' ? [[p, v]] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => leaves(x, `${p}.${k}`)) : []
const nums = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).sort()

describe('no hand-typed numbers in the text', () => {
  const en = leaves(STRINGS.en)
  it.each(en)('%s', (path, s) => expect(nums(s)).toEqual([...(EXPECTED[path] ?? [])].sort()))
  it('every EXPECTED entry names a real string', () => {
    const paths = new Set(en.map(([p]) => p))
    expect(Object.keys(EXPECTED).filter((p) => !paths.has(p))).toEqual([])
  })
})
