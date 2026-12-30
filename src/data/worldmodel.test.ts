import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MODES, SIGNALS, WM, axisMax, idx, mean, simTransfer, value, wasSimTransfer } from './worldmodel'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const SRC = join(import.meta.dirname, '../../../ml/so-arm100-world-model')
const show = (f: string) => JSON.parse(execFileSync('git', ['-C', SRC, 'show', `${WM._source.commit}:${f}`], { encoding: 'utf8' }))
const fx2 = idx('friction_double')

describe('world model data', () => {
  it.skipIf(!existsSync(SRC))('matches the run files at the recorded commit', () => {
    const s2 = show('runs/slice2_ensemble.json'), s4 = show('runs/slice4_friction.json'), s8 = show('runs/slice8_residual_detector.json')
    expect([WM.members, WM.train_episodes, WM.test_episodes, WM.unit]).toEqual([s2.args.members, s2.args.train, s2.args.test, s2.unit])
    // Slices 2 and 4 score the same ensemble: same training settings, and the same medians on the training conditions.
    for (const k of ['task', 'train', 'test', 'members', 'epochs']) expect(s4.args[k], k).toBe(s2.args[k])
    expect([s4.results.x1.err_median, s4.results.x1.dis_median]).toEqual([s2.ood.in_dist.err_median, s2.ood.in_dist.dis_median])
    expect(s8.args.episodes).toBe(WM.test_episodes)
    for (const c of WM.conditions) {
      const src = c.friction === null ? s2.ood[`${c.id}:red`] : s4.results[`x${c.friction}`]
      expect([c.err_median, c.dis_median], c.id).toEqual([src.err_median, src.dis_median])
      const det = c.friction === null ? undefined : s8.results[`x${c.friction}`]
      expect(c.flagged, c.id).toEqual(det ? [det.episode_alarms, det.episodes] : null)
    }
    const [tr, rest, middle] = ['', '_rest', '_middle'].map((x) => show(`runs/slice5_transfer${x}.json`))
    const tw = show('runs/slice5_twin.json'), re = show('runs/slice5_real.json')
    const r = WM.real
    expect([r.test_episodes, r.seeds, r.k, r.transfer_unit]).toEqual([tr.args.test_eps, tr.args.seeds, tr.args.k, tr.unit])
    const sim = (x: typeof tr) => x.results['sim MLP'].k10
    expect(r.transfer_k10_deg).toEqual({ zero: tr.results.zero.k10, sim_mlp_rest: sim(rest), sim_mlp_middle: sim(middle), sim_mlp_before_correction: sim(tr) })
    expect(r.inside_sim_range).toEqual({ rest: rest.coverage.real_rows_inside_all, middle: middle.coverage.real_rows_inside_all })
    // The three runs differ only in the offsets: same splits, and the same "no motion" error.
    for (const x of [rest, middle]) {
      for (const k of ['seeds', 'test_eps', 'epochs', 'k']) expect(x.args[k], k).toBe(tr.args[k])
      x.results.zero.k10.forEach((v: number, i: number) => expect(v).toBeCloseTo(r.transfer_k10_deg.zero[i], 9))
    }
    expect([r.fps, r.twin_mlp_k10_deg, r.real_mlp_k10_deg]).toEqual([re.fps, tw.results['twin MLP'].k10, re.results.mlp.k10])
    // The text says: some scored episodes were in the servo fit, and without them the twin is still behind.
    const o = show('runs/slice5_twin_fit_overlap.json').results.stacking
    for (const m of ['twin MLP', 'real MLP']) expect(o[m].all, m).toEqual(m === 'twin MLP' ? r.twin_mlp_k10_deg : r.real_mlp_k10_deg)
    o.fit_episodes_in_test.forEach((n: number, i: number) => { expect(n).toBeGreaterThan(0); expect(o['twin MLP'].unseen[i], `split ${i}`).toBeGreaterThan(o['real MLP'].unseen[i]) })
    // The twin and real-trained models share the test split, the number of splits and the rollout length.
    for (const k of ['seeds', 'test_eps', 'k']) { expect(tw.args[k], k).toBe(re.args[k]); expect(tr.args[k], k).toBe(re.args[k]) }
    expect(tw.unit).toContain(`${re.fps} fps`)
    for (const [key, file] of [['stacking', 'runs/slice10_rollout.json'], ['pickplace', 'runs/slice10_rollout_pickplace.json']] as const) {
      const s10 = show(file), q = r.rollout[key]
      expect([q.linear, q.one_step, q.rollout, q.rollout_prev], key).toEqual(
        ['linear q', 'mlp 1-step loss q', 'mlp rollout loss q', 'mlp rollout loss q+prev'].map((n) => s10.results[n].k10))
      // Same splits, rollout length and frame rate as the real-trained model of slice 5.
      for (const k of ['seeds', 'test_eps', 'k', 'epochs']) expect(s10.args[k], k).toBe(re.args[k])
      expect(s10.fps).toBe(re.fps)
    }
  })
  it('pins the numbers on screen', () => {
    expect(WM.conditions.map((c) => c.id)).toEqual(['trained', 'friction_half', 'friction_double', 'reach', 'push'])
    expect(WM.conditions.map((_, i) => SIGNALS.map((s) => value(i, s, 'abs').toFixed(2)))).toEqual(
      [['1.82', '1.06'], ['1.87', '1.11'], ['2.73', '1.03'], ['5.07', '2.60'], ['10.06', '2.97']])
    expect(WM.conditions.map((_, i) => SIGNALS.map((s) => value(i, s, 'rel').toFixed(2)))).toEqual(
      [['1.00', '1.00'], ['1.03', '1.05'], ['1.50', '0.97'], ['2.79', '2.45'], ['5.53', '2.80']])
    expect(WM.conditions.map((c) => c.flagged)).toEqual([[1, 10], [1, 10], [10, 10], null, null])
    const r = WM.real
    expect([...simTransfer.map((x) => mean(x).toFixed(2)), mean(wasSimTransfer).toFixed(2), mean(r.transfer_k10_deg.zero).toFixed(2), mean(r.twin_mlp_k10_deg).toFixed(3), mean(r.real_mlp_k10_deg).toFixed(3)])
      .toEqual(['3.30', '3.14', '13.19', '8.70', '0.770', '0.700'])
  })
  it('the check question is true: friction x2 raises the error and not the disagreement, the unseen tasks raise both', () => {
    expect(value(fx2, 'err', 'rel')).toBeGreaterThan(1.4)
    expect(value(fx2, 'dis', 'rel')).toBeLessThan(1)
    for (const id of ['reach', 'push'] as const) for (const s of SIGNALS) expect(value(idx(id), s, 'rel'), `${id} ${s}`).toBeGreaterThan(2)
    // The residual test flags every friction x2 episode, and one false alarm on the training conditions.
    expect(WM.conditions[fx2].flagged).toEqual([10, 10])
  })
  it('the real-arm text is true', () => {
    const r = WM.real
    // Better than predicting no motion in every split with both sets of zero positions; before the correction, worse in every split.
    for (const xs of simTransfer) xs.forEach((v, i) => expect(v, `split ${i}`).toBeLessThan(r.transfer_k10_deg.zero[i]))
    wasSimTransfer.forEach((v, i) => expect(v, `split ${i}`).toBeGreaterThan(r.transfer_k10_deg.zero[i]))
    // Some real poses inside the simulated training range, not all.
    for (const x of Object.values(r.inside_sim_range)) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(1) }
    expect(r.transfer_unit).toContain(`${r.transfer_hz} Hz`)
    expect(mean(r.twin_mlp_k10_deg)).toBeGreaterThan(mean(r.real_mlp_k10_deg))
    for (const xs of [r.transfer_k10_deg.zero, ...simTransfer, wasSimTransfer, r.twin_mlp_k10_deg, r.real_mlp_k10_deg]) expect(xs).toHaveLength(r.seeds)
  })
  it('the rollout text is true', () => {
    const { stacking: s, pickplace: p } = WM.real.rollout
    for (const q of [s, p]) for (const xs of Object.values(q)) expect(xs).toHaveLength(WM.real.seeds)
    // Stacking: linear beats the 1-step network, the rollout network beats linear in every split.
    expect(mean(s.linear)).toBeLessThan(mean(s.one_step))
    s.rollout.forEach((v, i) => expect(v, `split ${i}`).toBeLessThan(s.linear[i]))
    expect([mean(s.linear), mean(s.one_step), mean(s.rollout)].map((v) => v.toFixed(3))).toEqual(['0.646', '0.710', '0.578'])
    // Pick and place: the gain over linear is smaller than the spread between splits.
    expect([mean(p.linear), mean(p.one_step), mean(p.rollout)].map((v) => v.toFixed(3))).toEqual(['0.416', '0.539', '0.402'])
    const sd = (xs: number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)))
    expect(mean(p.linear) - mean(p.rollout)).toBeLessThan(sd(p.linear) + sd(p.rollout))
    expect(mean(s.linear) - mean(s.rollout)).toBeGreaterThan(sd(s.linear) + sd(s.rollout))
    // Previous positions in the state: worse on both recordings.
    for (const q of [s, p]) expect(mean(q.rollout_prev)).toBeGreaterThan(mean(q.rollout))
  })
  it('every bar fits the chart axis in both scales, and the row on the training conditions is the first one', () => {
    expect(WM.conditions[0].friction).toBe(1)
    for (const m of MODES) {
      expect(axisMax(m)).toBeGreaterThan(0)
      for (let i = 0; i < WM.conditions.length; i++) for (const s of SIGNALS) expect(value(i, s, m)).toBeGreaterThan(0)
    }
  })
})
