import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STRINGS } from '../i18n'
import { AXIS_MAX, SMOLVLA, TOL_DEG, err, evalOf, still, run, tolerance, type Where } from './smolvla'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const VLA = join(import.meta.dirname, '../../../ml/so-arm100-vla')
const show = (f: string) => JSON.parse(execFileSync('git', ['-C', VLA, 'show', `${SMOLVLA._source.commit}:${f}`], { encoding: 'utf8' }))
type Cell = { success_rate: number; n_episodes: number; seeds: number[] }
const count = (cells: Record<string, Cell>, prefix: string) => {
  const v = Object.entries(cells).filter(([k]) => k.startsWith(prefix)).map(([, c]) => c)
  const n = (c: Cell) => c.n_episodes * c.seeds.length
  return [Math.round(v.reduce((a, c) => a + c.success_rate * n(c), 0)), v.reduce((a, c) => a + n(c), 0)]
}
// Run id -> its files in the source repo (run 1 is the unnumbered first fine-tune; runs 4 and 5 have no weight check; runs 1 and 2 no evaluation).
const FILES: Record<number, { pre: string; evaluated: boolean; weights: boolean }> = {
  1: { pre: '', evaluated: false, weights: true },
  2: { pre: 'run2_', evaluated: false, weights: true },
  3: { pre: 'run3_', evaluated: true, weights: true },
  4: { pre: 'run4_', evaluated: true, weights: false },
  5: { pre: 'run5_', evaluated: true, weights: false },
}
const WHERE: Where[] = ['training', 'new']

describe('SmolVLA fine-tune data', () => {
  it.skipIf(!existsSync(VLA))('matches the source files at the recorded commit', () => {
    const used: string[] = []
    const read = (f: string) => { used.push(f); return show(f) }
    const z = Object.values(read('runs/smolvla_zero_shot.json').cells) as Cell[]
    expect(SMOLVLA.zero_shot).toEqual({ episodes: z.reduce((a, c) => a + c.n_episodes, 0), successes: z.reduce((a, c) => a + c.success_rate * c.n_episodes, 0) })
    const d = read('runs/smolvla_diag_data.json')
    expect(SMOLVLA.tolerance.episodes_per_pair).toBe(d.episodes_per_pair)
    for (const t of SMOLVLA.tasks) SMOLVLA.tolerance.sd_deg.forEach((sd, i) =>
      expect(SMOLVLA.tolerance.success[t][i], `${t} ${sd}`).toBe(d.replay_success_by_chunk_offset_sd_deg[`${t}:distractors`][sd.toFixed(1)]))
    expect(SMOLVLA.runs.map((r) => r.id)).toEqual(Object.keys(FILES).map(Number))
    for (const r of SMOLVLA.runs) {
      const f = FILES[r.id]
      const m = read(`runs/smolvla_${f.pre}diag_model.json`)
      for (const t of SMOLVLA.tasks) for (const w of WHERE) {
        const { chunks, ...e } = m.abs_error_deg[`${t}/${w}`]
        expect({ ...r.err[t][w], joint_peak: e.joint_peak }, `run ${r.id} ${t} ${w}`).toEqual(e)
        expect(chunks).toBe(r.chunks)
      }
      expect(r.mujoco).toBe(m.mujoco)
      if (f.evaluated) {
        const e = read(`runs/smolvla_${f.pre}eval.json`)
        expect(r.eval).toEqual({ training: count(e.cells, 'seen/'), reworded: count(e.cells, 'paraphrase/'), held_out: count(e.cells, 'combo/'),
          by_task: Object.fromEntries(['reach', 'push', 'lift', 'pick_place'].map((t) => [t, count(e.cells, `seen/${t}:`)])),
          episodes_per_pair: e.episodes * e.seeds, scene_overlap: e.training_scene_overlap })
      } else expect(r.eval).toBeNull()
      const cl = (Object.values(m.closed_loop) as { success: boolean; grasped: boolean; closest_cm: number }[][]).flat()
      expect(r.closed_loop).toEqual({ episodes: cl.length, success: cl.filter((e) => e.success).length, grasped: cl.filter((e) => e.grasped).length,
        closest_cm: [Math.min(...cl.map((e) => e.closest_cm)), Math.max(...cl.map((e) => e.closest_cm))] })
      if (f.weights) {
        const w = Object.entries(read(`runs/smolvla_${f.pre}diag_weights.json`).weights as Record<string, { count: number; changed: number }>)
          .filter(([k]) => k.startsWith('expert/')).map(([, v]) => v).sort((a, b) => b.count - a.count)[0]
        expect(r.expert_changed).toBe(w.changed)
      } else expect(r.expert_changed).toBeNull()
    }
    expect(read('runs/smolvla_run5_vs_run4.json')).toMatchObject(SMOLVLA.run5.minus_run4)
    const tr = read('runs/smolvla_train_runs.json')
    const pairs = Object.keys(show('runs/smolvla_run5_eval.json').cells).filter((k) => k.startsWith('seen/')).length
    for (const r of ['run4', 'run5'] as const) {
      expect(SMOLVLA.run5.demos_per_pair[r]).toBe(tr[r].episodes / pairs)
      expect(SMOLVLA.run5.steps[r]).toBe(tr[r].steps)
    }
    expect([...SMOLVLA._source.files].sort()).toEqual(used.sort())
  })
  it('pins the numbers on screen', () => {
    expect(SMOLVLA.zero_shot).toEqual({ episodes: 40, successes: 0 })
    expect(SMOLVLA.runs.map((r) => err(r.id, 'lift:red', 'training').toFixed(2))).toEqual(['8.71', '3.74', '3.70', '4.30', '4.93'])
    expect(SMOLVLA.runs.map((r) => err(r.id, 'lift:red', 'new').toFixed(2))).toEqual(['12.50', '10.51', '9.00', '10.28', '9.51'])
    expect(still(4, 'lift:red', 'new').toFixed(2)).toBe('12.39')
    expect([3, 4].map((id) => [evalOf(id).training, evalOf(id).reworded, evalOf(id).held_out].map((x) => x.join('/')))).toEqual([['33/270', '28/270', '1/90'], ['35/270', '23/270', '3/90']])
    expect(SMOLVLA.runs.map((r) => r.chunks)).toEqual([6, 15, 15, 15, 15])
    expect(SMOLVLA.runs.map((r) => `${r.closed_loop.grasped}/${r.closed_loop.episodes}`)).toEqual(['0/8', '0/8', '0/8', '0/8', '0/8'])
    expect(SMOLVLA.runs.map((r) => r.expert_changed)).toEqual([0.5453, 1, 1, null, null])
    expect([tolerance('lift:red', 0), tolerance('lift:red')]).toEqual([0.95, 0.3])
  })
})

describe('axis', () => {
  it('every plotted error and holding-still tick fits under the axis end, so the clamp never hides a value', () => {
    for (const r of SMOLVLA.runs) for (const t of SMOLVLA.tasks) for (const w of WHERE)
      expect(Math.max(err(r.id, t, w), still(r.id, t, w)), `run ${r.id} ${t} ${w}`).toBeLessThanOrEqual(AXIS_MAX)
    expect(SMOLVLA.tolerance.sd_deg).toContain(TOL_DEG)
  })
})

describe('the chapter text is true', () => {
  it('fine-tuning cut the error on training demos for every task, runs 2 to 5 against run 1', () => {
    for (const t of SMOLVLA.tasks) for (const id of [2, 3, 4, 5]) expect(err(id, t, 'training'), `run ${id} ${t}`).toBeLessThan(err(1, t, 'training'))
  })
  it('no run is near the contact tolerance, on training demos or new layouts', () => {
    for (const r of SMOLVLA.runs) for (const t of SMOLVLA.tasks) for (const w of WHERE) expect(err(r.id, t, w)).toBeGreaterThan(2 * TOL_DEG)
  })
  it('on new layouts run 4 is closer to holding still than to its own training error, on the three contact tasks', () => {
    for (const t of SMOLVLA.tasks.filter((x) => !x.startsWith('reach'))) {
      const [n, tr, h] = [err(4, t, 'new'), err(4, t, 'training'), still(4, t, 'new')]
      expect(h - n, t).toBeLessThan(n - tr)
    }
  })
  it('success is low: under 1 in 7 on training pairs, most of it reach, and no evaluation scene was trained on', () => {
    for (const id of [3, 4]) {
      const e = evalOf(id)
      expect(e.training[0] / e.training[1]).toBeLessThan(1 / 7)
      expect(e.by_task.reach[0] / e.training[0]).toBeGreaterThan(0.75)
      expect(e.scene_overlap).toBe(0)
      expect(Object.values(e.by_task).reduce((a, [s, n]) => [a[0] + s, a[1] + n], [0, 0])).toEqual(e.training)
    }
    for (const l of ['en', 'ja'] as const) expect(STRINGS[l].smolvla.result).toMatch(/low|低い/)
  })
  it('the two runs differ by a few episodes per row, so the text ranks neither', () => {
    for (const k of ['training', 'reworded', 'held_out'] as const) expect(Math.abs(evalOf(3)[k][0] - evalOf(4)[k][0])).toBeLessThanOrEqual(5)
  })
  it('run 5 against run 4: equal steps, twice the demonstrations, and an interval on both sides of zero', () => {
    const { steps, demos_per_pair: n, minus_run4: m } = SMOLVLA.run5
    const e = evalOf(5)
    for (const t of SMOLVLA.tasks) {
      expect(err(5, t, 'new'), t).toBeLessThan(err(4, t, 'new'))
      expect(still(5, t, 'new'), t).toBe(still(4, t, 'new')) // the same new layouts for both runs
      expect(still(5, t, 'training'), t).not.toBe(still(4, t, 'training')) // each run's own demonstrations
    }
    expect(steps.run5).toBe(steps.run4)
    expect(n.run5).toBe(2 * n.run4)
    expect(m.difference).toBeCloseTo((e.training[0] - evalOf(4).training[0]) / e.training[1], 5)
    expect(m.ci95[0]).toBeLessThan(0)
    expect(m.ci95[1]).toBeGreaterThan(0)
    expect(m.conclusion).toBe('no difference shown')
    expect(e.scene_overlap).toBe(0)
    expect(STRINGS.en.smolvla.more).toContain('no difference is shown')
    expect(STRINGS.ja.smolvla.more).toContain('差は示されなかった')
  })
  it('runs 1 and 2 never grasped the cube in their closed-loop episodes', () => {
    for (const id of [1, 2]) expect(run(id).closed_loop.grasped).toBe(0)
  })
  it.each(['en', 'ja'] as const)('%s: names Kaggle as where the training ran, and the check names the toggle', (l) => {
    const c = STRINGS[l].smolvla
    expect(c.intro).toContain('Kaggle')
    expect(c.check).toContain(c.where.new)
  })
  it('run 1 was scored under another MuJoCo version than runs 2 to 5, as the limit text says', () => {
    expect(new Set(SMOLVLA.runs.slice(1).map((r) => r.mujoco)).size).toBe(1)
    expect(SMOLVLA.runs[0].mujoco).not.toBe(SMOLVLA.runs[1].mujoco)
    expect(STRINGS.en.smolvla.limit).toContain('another MuJoCo version')
    expect(STRINGS.ja.smolvla.limit).toContain('別の MuJoCo バージョン')
  })
  it('one description per run', () => {
    expect(STRINGS.en.smolvla.what).toHaveLength(SMOLVLA.runs.length)
  })
})
