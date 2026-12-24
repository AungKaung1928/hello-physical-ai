import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STRINGS } from '../i18n'
import { AXIS_MAX, SMOLVLA, TOL_DEG, err, smokeTotal, still, tolerance, type Where } from './smolvla'

// Sibling source repo on the author's machine; CI has no copy, so the cross-check skips there.
const VLA = join(import.meta.dirname, '../../../ml/so-arm100-vla')
const show = (f: string) => JSON.parse(execFileSync('git', ['-C', VLA, 'show', `${SMOLVLA._source.commit}:${f}`], { encoding: 'utf8' }))
type Cell = { success_rate: number; n_episodes: number }
const count = (cells: Record<string, Cell>, split: string) => {
  const v = Object.entries(cells).filter(([k]) => k.startsWith(split + '/')).map(([, c]) => c)
  return [v.reduce((a, c) => a + c.success_rate * c.n_episodes, 0), v.reduce((a, c) => a + c.n_episodes, 0)]
}
// Run id -> its files in the source repo (run 1 is the unnumbered first fine-tune; run 4 has no weight check).
const FILES: Record<number, { pre: string; smoke: string[]; weights: boolean }> = {
  1: { pre: '', smoke: ['runs/smolvla_ft_smoke_seen.json', 'runs/smolvla_ft_smoke.json'], weights: true },
  2: { pre: 'run2_', smoke: ['runs/smolvla_run2_smoke.json'], weights: true },
  3: { pre: 'run3_', smoke: ['runs/smolvla_run3_smoke.json'], weights: true },
  4: { pre: 'run4_', smoke: ['runs/smolvla_run4_smoke.json'], weights: false },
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
      const cells = Object.assign({}, ...f.smoke.map((s) => read(s).cells))
      expect(r.smoke).toEqual({ training: count(cells, 'seen'), held_out: count(cells, 'combo') })
      const cl = (Object.values(m.closed_loop) as { success: boolean; grasped: boolean; closest_cm: number }[][]).flat()
      expect(r.closed_loop).toEqual({ episodes: cl.length, success: cl.filter((e) => e.success).length, grasped: cl.filter((e) => e.grasped).length,
        closest_cm: [Math.min(...cl.map((e) => e.closest_cm)), Math.max(...cl.map((e) => e.closest_cm))] })
      if (f.weights) {
        const w = Object.entries(read(`runs/smolvla_${f.pre}diag_weights.json`).weights as Record<string, { count: number; changed: number }>)
          .filter(([k]) => k.startsWith('expert/')).map(([, v]) => v).sort((a, b) => b.count - a.count)[0]
        expect(r.expert_changed).toBe(w.changed)
      } else expect(r.expert_changed).toBeNull()
    }
    expect([...SMOLVLA._source.files].sort()).toEqual(used.sort())
  })
  it('pins the numbers on screen', () => {
    expect(SMOLVLA.zero_shot).toEqual({ episodes: 40, successes: 0 })
    expect(SMOLVLA.runs.map((r) => err(r.id, 'lift:red', 'training').toFixed(2))).toEqual(['8.71', '3.74', '3.70', '4.30'])
    expect(SMOLVLA.runs.map((r) => err(r.id, 'lift:red', 'new').toFixed(2))).toEqual(['12.50', '10.51', '9.00', '10.28'])
    expect(still(4, 'lift:red', 'new').toFixed(2)).toBe('12.39')
    expect(SMOLVLA.runs.map((r) => smokeTotal(r.id).join('/'))).toEqual(['3/12', '1/12', '4/12', '2/12'])
    expect(SMOLVLA.runs.map((r) => r.chunks)).toEqual([6, 15, 15, 15])
    expect(SMOLVLA.runs.map((r) => `${r.closed_loop.grasped}/${r.closed_loop.episodes}`)).toEqual(['0/8', '0/8', '0/8', '0/8'])
    expect(SMOLVLA.runs.map((r) => r.expert_changed)).toEqual([0.5453, 1, 1, null])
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
  it('fine-tuning cut the error on training demos for every task, runs 2 to 4 against run 1', () => {
    for (const t of SMOLVLA.tasks) for (const id of [2, 3, 4]) expect(err(id, t, 'training'), `run ${id} ${t}`).toBeLessThan(err(1, t, 'training'))
  })
  it('no run is near the contact tolerance, on training demos or new layouts', () => {
    for (const r of SMOLVLA.runs) for (const t of SMOLVLA.tasks) for (const w of WHERE) expect(err(r.id, t, w)).toBeGreaterThan(2 * TOL_DEG)
  })
  it('on new layouts the last run is closer to holding still than to its own training error, on the three contact tasks', () => {
    for (const t of SMOLVLA.tasks.filter((x) => !x.startsWith('reach'))) {
      const [n, tr, h] = [err(4, t, 'new'), err(4, t, 'training'), still(4, t, 'new')]
      expect(h - n, t).toBeLessThan(n - tr)
    }
  })
  it('no run grasped the cube, and the smoke check is one episode per pair', () => {
    for (const r of SMOLVLA.runs) {
      expect(r.closed_loop.grasped).toBe(0)
      expect([r.smoke.training[1], r.smoke.held_out[1]]).toEqual([9, 3])
    }
  })
  it.each(['en', 'ja'] as const)('%s: names Kaggle as where the training ran, and the check names the toggle', (l) => {
    const c = STRINGS[l].smolvla
    expect(c.intro).toContain('Kaggle')
    expect(c.check).toContain(c.where.new)
  })
  it('run 1 was scored under another MuJoCo version than runs 2 to 4, as the limit text says', () => {
    expect(new Set(SMOLVLA.runs.slice(1).map((r) => r.mujoco)).size).toBe(1)
    expect(SMOLVLA.runs[0].mujoco).not.toBe(SMOLVLA.runs[1].mujoco)
    expect(STRINGS.en.smolvla.limit).toContain('another MuJoCo version')
    expect(STRINGS.ja.smolvla.limit).toContain('別の MuJoCo バージョン')
  })
  it('one description per run', () => {
    expect(STRINGS.en.smolvla.what).toHaveLength(SMOLVLA.runs.length)
  })
})
