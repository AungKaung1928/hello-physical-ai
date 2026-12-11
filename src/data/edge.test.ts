import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EDGE, RUNTIMES, ms, periodMs, range } from './edge'

// Sibling source repos on the author's machine; CI has no copy, so the cross-checks skip there.
const VLA = join(import.meta.dirname, '../../../ml/so-arm100-vla')
const SIM = join(import.meta.dirname, '../../../ml/so-arm100-sim')
const show = (repo: string, commit: string, f: string) => execFileSync('git', ['-C', repo, 'show', `${commit}:${f}`], { encoding: 'utf8' })

describe('edge timing data', () => {
  it.skipIf(!existsSync(VLA))('matches the source file at the recorded commit', () => {
    const src = JSON.parse(show(VLA, EDGE._source.commit, 'runs/act_cpp.json'))
    expect(EDGE.cpu).toBe(src.cpu)
    expect(EDGE.threads).toBe(src.threads)
    expect(EDGE.n_time).toBe(src.n_time)
    expect(EDGE.max_abs_cpp_vs_torch).toBe(src.max_abs_cpp_vs_torch)
    expect(EDGE.rounds).toEqual(src.step_ms_rounds.map((r: Record<string, number>) =>
      Object.fromEntries(Object.keys(EDGE.rounds[0]).map((k) => [k, r[k]]))))
  })
  it.skipIf(!existsSync(SIM))('control rate matches the simulator', () => {
    const c = EDGE._source.control_hz_from
    expect(show(SIM, c.commit, c.file)).toMatch(new RegExp(`^CONTROL_HZ = ${EDGE.control_hz}$`, 'm'))
  })
  it('pins the numbers on screen', () => {
    expect(periodMs).toBe(50)
    expect(range('torch', 'p50').map((x) => x.toFixed(2))).toEqual(['1.28', '2.08'])
    expect(range('python_ort', 'p50').map((x) => x.toFixed(2))).toEqual(['0.41', '0.51'])
    expect(range('cpp', 'p50').map((x) => x.toFixed(2))).toEqual(['0.35', '0.44'])
    expect(range('cpp', 'p99').map((x) => x.toFixed(2))).toEqual(['0.66', '2.75'])
  })
  it('p99 is never below p50 (percentile order; catches swapped columns)', () => {
    EDGE.rounds.forEach((_, i) => { for (const r of RUNTIMES) expect(ms(i, r, 'p99'), `round ${i} ${r}`).toBeGreaterThanOrEqual(ms(i, r, 'p50')) })
  })
  it('the check question is true: C++ p99 moves more across rounds than C++ p50', () => {
    const spread = (r: [number, number]) => r[1] / r[0]
    expect(spread(range('cpp', 'p99'))).toBeGreaterThan(3 * spread(range('cpp', 'p50')))
  })
})
