import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CHAPTERS } from './App'
import { ACT_SEEDS, lowRuns, seedMean, ACT, teacher } from './data/act'
import { AUDIT, firstClear, set as auditSet } from './data/audit'
import { DRAB, DRBD, paired } from './data/drab'
import { EDGE, periodMs, range } from './data/edge'
import { EXPERT, cell as expert } from './data/expert'
import { LANGUAGE, cell as lang, score } from './data/language'
import { R2S, mean } from './data/real2sim'
import { DELAYS, REPLAY, meanErr, worstMoment } from './data/replay'
import { HERO_DELAY } from './chapters/heroLoop'
import { WM, idx, mean as avg, simTransfer, value, wasSimTransfer } from './data/worldmodel'
import { SPREAD, factor, secondBelow, secondKp } from './data/spread'
import { correctedOn, refitFriction, refitKp } from './data/offsets'
import { SMOLVLA, TOL_DEG, err, evalOf, still, tolerance } from './data/smolvla'
import { SCALING, gap, mean as netMean, seeds as nets } from './data/scaling'

// The README chapter paragraphs repeat numbers from the data, so they are held to the same rule as the app text:
// every number is computed from a data file or marked DEF (fixed by definition: chapter index, SO-ARM100 name, p50/p99).
const DEF = (n: number | string) => String(n)
const f = (x: number, d: number) => x.toFixed(d)
const laggySteps = String(JSON.parse(EXPERT.overrides.laggy).latency)
const fric = SPREAD.episodes.map((_, i) => factor('frictionloss', i))
const lag = paired('laggy')
const lagD = paired('laggy', DRBD)
const pp = R2S.sets.pickplace.stages
const fx2 = idx('friction_double')

// docs/ghost-arm.gif: scripts/hero_frames.mjs takes every STEP-th episode frame, scripts/hero_gif.py shows each for FRAME_MS.
const script = (f: string, name: string) => Number(readFileSync(join(import.meta.dirname, '../scripts', f), 'utf8').match(new RegExp(`${name} = (\\d+)`))![1])
const gifSpeed = script('hero_frames.mjs', 'STEP') / REPLAY.fps / (script('hero_gif.py', 'FRAME_MS') / 1000)

const R5 = SMOLVLA.run5
const run5Nums = [R5.id, 4, R5.demos_per_pair.run5, R5.demos_per_pair.run4, ...evalOf(5).training].map(String)
  .concat([R5.minus_run4.difference, ...R5.minus_run4.ci95].map((x) => Math.abs(x).toFixed(3)), '95') // 4 = run index, 95 = the interval's level

const EXPECTED: Record<string, string[]> = {
  hero: [DEF(100), String(REPLAY.episode), String(REPLAY.real_deg.length), String(HERO_DELAY), f(worstMoment(HERO_DELAY).gap, 2),
    f(ACT.cells.nominal.success_rate, 2), f(ACT.cells.laggy.success_rate, 2), String(Math.round(gifSpeed))],
  figure: [DEF(1), DEF(1)],
  1: [DEF(1), f(mean(pp[0]), 3), f(mean(pp.at(-1)!), 3), ...correctedOn],
  2: [DEF(2), String(REPLAY.real_deg.length), String(DELAYS[0]), String(DELAYS.at(-1)), f(meanErr(DELAYS[0]), 3), f(meanErr(DELAYS.at(-1)!), 3),
    ...correctedOn, DEF(1), '0.346', '1.541', DEF(100)], // the last two: the values the correction replaces
  3: [DEF(3), String(fric.length), f(Math.min(...fric), 2), f(Math.max(...fric), 2), String(fric.length),
    f(SPREAD.dr.default.frictionloss[1], 1), f(SPREAD.dr.real_informed.frictionloss[1], 1), String(secondBelow), String(secondKp.length),
    ...correctedOn, ...[refitFriction, refitKp].flatMap((r) => [...new Set(r.map((x) => f(x, 2)))])], // one number while both offset sets agree
  4: [DEF(4), String(EXPERT.n_episodes), String(expert('lift', 'nominal').per_seed.length),
    f(expert('lift', 'nominal').success_rate, 2), f(expert('lift', 'heavy').success_rate, 2), f(expert('lift', 'small').success_rate, 2),
    '2026', '12', '28', '0.90', '0.73'], // the correction: its date and the two values it replaces
  5: [DEF(5), f(ACT.cells.nominal.success_rate, 2), f(ACT.cells.real_fit.success_rate, 2), laggySteps,
    f(ACT.cells.laggy.success_rate, 2), f(teacher('laggy').success_rate, 2), String(ACT.seeds.length), String(teacher('nominal').per_seed.length), String(ACT_SEEDS.train_seeds.length), f(seedMean, 2), String(lowRuns.length), f(Math.max(...lowRuns), 2)],
  6: [DEF(6), DEF(3), String(DRAB.train_seeds.length), laggySteps, String(lag.bAhead), String(lag.n), f(lag.mean, 3), f(lag.sd, 3),
    f(lag.t, 2), f(DRAB.t_crit_p05, 2), DEF(5), String(DRBD.train_seeds.length), f(Math.abs(lagD.t), 2), f(DRBD.t_crit_p05, 2)],
  7: [DEF(7), String(EDGE.threads), String(EDGE.rounds.length), ...range('torch', 'p50').map((x) => f(x, 2)),
    ...range('cpp', 'p50').map((x) => f(x, 2)), DEF(1), String(periodMs), DEF(99), ...range('cpp', 'p99').map((x) => f(x, 2)), DEF(99)],
  8: [DEF(8), String(LANGUAGE.n_episodes), ...LANGUAGE.n_seeds_range.map(String),
    ...(['seen', 'paraphrase', 'combo'] as const).map((s) => f(score('minilm', s, 'all').rate, 3)),
    f(lang('minilm', 'seen').by_task.reach, 3), f(score('minilm', 'seen', 'noReach').rate, 3), f(score('minilm', 'combo', 'noReach').rate, 3),
    f(score('hash', 'combo', 'noReach').rate, 3), f(score('hash', 'seen', 'noReach').rate, 3)],
  9: [DEF(9), String(auditSet('svla_so100_stacking').flagged.length), String(auditSet('svla_so100_stacking').episodes),
    f(auditSet('svla_so100_stacking').drop!.mean_percent_of_l1, 2), f(100 * AUDIT.frac, 0), String(firstClear(auditSet('svla_so100_stacking'))), String(AUDIT.draws), String(AUDIT.drop_splits.gaps.length)],
  10: [DEF(10), String(WM.members), String(WM.train_episodes), f(value(fx2, 'err', 'rel'), 2), f(value(fx2, 'dis', 'rel'), 2), ...WM.conditions[fx2].flagged!.map(String),
    f(value(idx('reach'), 'dis', 'rel'), 2), f(value(idx('push'), 'dis', 'rel'), 2), DEF(100), String(WM.real.k), ...[...simTransfer, wasSimTransfer].map((x) => f(avg(x), 2)), ...correctedOn,
    f(avg(WM.real.transfer_k10_deg.zero), 2), f(avg(WM.real.twin_mlp_k10_deg), 3), f(avg(WM.real.real_mlp_k10_deg), 3)],
  12: [DEF(12), ...SCALING.sizes.map(String), String(SCALING.train_seeds), String(SCALING.eval_episodes), String(SCALING.eval_episodes),
    f(netMean(nets('fresh_scenes', 0)), 2), f(netMean(nets('fresh_scenes', SCALING.sizes.length - 1)), 2), String(SCALING.train_seeds), String(SCALING.sizes.at(-1)),
    f(Math.min(...nets('fresh_scenes', SCALING.sizes.length - 1)), 2), f(Math.max(...nets('fresh_scenes', SCALING.sizes.length - 1)), 2),
    f(-gap(0), 2), String(SCALING.sizes[0]), f(-gap(SCALING.sizes.length - 1), 2), String(SCALING.sizes.at(-1))],
  11: [DEF(11), String(SMOLVLA.zero_shot.successes), String(SMOLVLA.zero_shot.episodes), DEF(4), f(err(4, 'lift:red', 'training'), 2),
    f(err(4, 'lift:red', 'new'), 2), f(still(4, 'lift:red', 'new'), 2), String(TOL_DEG), f(tolerance('lift:red'), 2),
    DEF(3), DEF(4), ...[evalOf(3).training[0], ...evalOf(4).training, evalOf(3).reworded[0], ...evalOf(4).reworded, evalOf(3).held_out[0], ...evalOf(4).held_out, evalOf(3).episodes_per_pair].map(String), ...run5Nums],
}

const readme = readFileSync(join(import.meta.dirname, '../README.md'), 'utf8')
const paras = readme.slice(0, readme.indexOf('## Where the numbers come from')).split(/\n\n+/).filter((p) => /\d/.test(p) && !p.startsWith('[![')) // badges: a link, no result
const key = (p: string) => p.match(/^Chapter (\d+)/)?.[1] ?? (p.startsWith('The home screen:') ? 'hero' : p.startsWith('![') ? 'figure' : 'intro')
const nums = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).sort()

describe('README numbers come from the data', () => {
  it.each(paras.map((p) => [key(p), p]))('paragraph %s', (k, p) => expect(nums(p)).toEqual([...(EXPECTED[k] ?? [])].sort()))
  it('every chapter has a README paragraph', () => {
    expect(paras.map(key).filter((k) => /^\d+$/.test(k))).toEqual(CHAPTERS.map((_, i) => String(i + 1)))
  })
})

describe('README Ghost Arm GIF', () => {
  const gif = readFileSync(join(import.meta.dirname, '../docs/ghost-arm.gif'))
  it('is a GIF GitHub can show inline: at most 720 px wide, under 5 MB', () => {
    expect(gif.subarray(0, 6).toString('latin1')).toBe('GIF89a')
    expect(gif.readUInt16LE(6)).toBeLessThanOrEqual(720)
    expect(gif.length).toBeLessThan(5e6)
  })
  it('plays at about the speed the caption says', () => {
    expect(Math.abs(gifSpeed - Math.round(gifSpeed))).toBeLessThan(0.15)
  })
})

// The hash combo-over-seen gap is inside the seed spread (language.test.ts): the README must not state it bare.
describe('README ch 8 claim stays inside the spread', () => {
  it('says the hash gap is inside the seed spread', () => {
    const md = readFileSync(join(__dirname, '..', 'README.md'), 'utf8').replace(/\s+/g, ' ')
    expect(md).toContain('than on seen (0.015), a gap inside the seed spread')
  })
})

// "Where the numbers come from" must name every run file a data file records, so a reader can find the source.
describe('README source list', () => {
  it('names every run file the data files record', () => {
    for (const d of [R2S, REPLAY, SPREAD, EXPERT, ACT, DRAB, DRBD, EDGE]) for (const file of d._source.files) {
      const name = file.replace(/expert_success\w*\.json/, 'expert_success*.json').replace(/eval_bc_act_lift\w*\.json/, 'eval_bc_act_lift*.json')
      if (name !== 'docs/DETAILS.md' && !name.includes('assets/')) expect(readme, file).toContain(name)
    }
    expect(readme).toContain(EDGE._source.control_hz_from.file)
    expect(readme).toContain(`${EDGE.control_hz} Hz control rate`)
    for (const file of [...WM._source.files, ...SCALING._source.files]) expect(readme, file).toContain(file)
    for (const file of SMOLVLA._source.files) expect(readme, file).toContain(file.replace(/smolvla_(?:run\d_)?diag_(model|weights)\.json$/, 'smolvla_*diag_$1.json')
      .replace(/smolvla_run\d_eval\.json$/, 'smolvla_run*_eval.json'))
    for (const file of LANGUAGE._source.files) expect(readme, file).toContain(file.replace(/eval_policy_\w+_s0_\w+\.json$/, 'eval_policy_*_s0_*.json'))
  })
  it('names every chapter 9 run file and script (robot-demo-audit)', () => {
    for (const file of AUDIT._source.files) expect(readme, file).toContain(file.replace(/^runs\/\w+_(audit|drop|draws)\.json$/, 'runs/*_$1.json'))
  })
  it('names the dataset file chapter 2 was exported from, and counts the fine-tunes as the data does', () => {
    expect(readme).toContain(`\`data/chunk-000/${REPLAY._source.dataset_file}\``)
    const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six']
    expect(readme).toContain(`the ${words[SMOLVLA.runs.length]} fine-tunes behind them`)
  })
})

describe('README run steps', () => {
  it('asks for the Node version that package.json requires and CI installs', () => {
    const root = (f: string) => readFileSync(join(import.meta.dirname, '..', f), 'utf8')
    const node = JSON.parse(root('package.json')).engines.node.match(/^>=(\d+)$/)![1]
    expect(readme).toContain(`Node ${node} or newer`)
    expect(root('.github/workflows/ci.yml')).toContain(`node-version: ${node}\n`)
    for (const script of ['clicks.mjs', 'hero_frames.mjs']) expect(root(`scripts/${script}`), script).toContain(`Node ${node}+`)
  })
})
