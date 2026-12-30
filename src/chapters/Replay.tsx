import { useEffect, useMemo, useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { GhostArm } from './GhostArm'
import type { ReplayData } from '../data/replay'

type Mod = typeof import('../data/replay')

// The episode JSON is ~315 kB, so it loads with this chapter instead of with the first page.
export function Replay({ t }: { t: Strings }) {
  const [mod, setMod] = useState<Mod | null>(null)
  useEffect(() => { let live = true; import('../data/replay').then((m) => { if (live) setMod(m) }); return () => { live = false } }, [])
  return mod ? <ReplayView t={t} m={mod} /> : <section id="replay" className="chapter"><h2>{t.replay.title}</h2><p className="lede">{t.replay.loading}</p></section>
}

function ReplayView({ t, m }: { t: Strings; m: Mod }) {
  const c = t.replay
  const R: ReplayData = m.REPLAY
  const N = R.real_deg.length
  const [delay, setDelay] = useState(5)
  // Start on the joint with the largest gap, so the dashed marker and the plotted joint agree.
  const [joint, setJoint] = useState(() => m.worstMoment(5).joint)
  const worst = useMemo(() => m.worstMoment(delay), [m, delay])
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(N - 1, R.fps, worst.frame)
  const f = Math.round(cursor)
  const sim = R.sim_by_delay[delay]
  const peak = f === worst.frame
  const jump = () => { setJoint(worst.joint); scrub(worst.frame) }

  // Arm view: side view in the arm's own plane, one scale for every frame and delay.
  const AW = 220, AH = 200, pad = 12
  const ax = useMemo(() => {
    const all = [R.real_arm_mm, ...m.DELAYS.map((d) => R.sim_by_delay[d].arm_mm)].flat()
    let [r0, r1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const fr of all) for (const [r, z] of fr) { r0 = Math.min(r0, r); r1 = Math.max(r1, r); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
    const s = Math.min((AW - 2 * pad) / (r1 - r0), (AH - 2 * pad) / (z1 - z0))
    return (p: [number, number]): [number, number] => [pad + (p[0] - r0) * s, AH - pad - (p[1] - z0) * s]
  }, [R, m])
  const pts = (fr: [number, number][]) => fr.map((p) => ax(p).join(',')).join(' ')
  const trail = pts(R.real_arm_mm.slice(0, f + 1).map((fr) => fr[3]))

  // Joint plot: real vs sim angle of one joint over the whole episode.
  const PW = 400, PH = 150, pl = 52, pb = 22
  const plot = useMemo(() => {
    const realJ = R.real_deg.map((r) => r[joint]), simJ = sim.deg.map((r) => r[joint])
    const lo = Math.min(...realJ, ...simJ), hi = Math.max(...realJ, ...simJ)
    const py = (v: number) => 10 + (1 - (v - lo) / (hi - lo || 1)) * (PH - pb - 10)
    const line = (v: number[]) => v.map((y, i) => `${(pl + (i / (N - 1)) * (PW - pl - 6)).toFixed(1)},${py(y).toFixed(1)}`).join(' ')
    return { realJ, simJ, lo, hi, py, realLine: line(realJ), simLine: line(simJ) }
  }, [R, sim, joint, N])
  const { realJ, simJ, lo, hi, py, realLine, simLine } = plot
  const px = (i: number) => pl + (i / (N - 1)) * (PW - pl - 6)
  const sec = (fr: number) => (fr / R.fps).toFixed(2)
  const gapNow = Math.abs(simJ[f] - realJ[f])
  const lag = m.lagPrediction(f, joint, delay)
  const showBaseLesson = peak && worst.joint === 0 && joint === 0 && delay === 5 && R.episode === 40 && f === 398 && lag.speed >= 3
  const hint = showBaseLesson ? c.peakLesson
    : delay === 0 && worst.joint === 2 ? c.zeroLesson : c.delayHint

  return (
    <section id="replay" className="chapter" aria-labelledby="replay-title">
      <h2 id="replay-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>
      <p id="replay-note" className="note">{c.note}</p>

      <div id="replay-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="arm-legend">
          <span><i className="key real" /> {c.recordedMotion}</span>
          <span><i className="key sim" /> {c.simulatedMotion}</span>
          <span>{c.reconstruction}</span>
        </div>
        <div className="replay-grid">
          <GhostArm r={R} c={c} frame={f} delay={delay} peak={peak && worst.joint === 0} lessonGap={showBaseLesson ? gapNow : undefined}>
            <svg viewBox={`0 0 ${AW} ${AH}`} className="arm" role="img" aria-label={`${c.armLabel}, ${sec(f)} s`}>
              <polyline points={trail} className="trail" />
              <polyline points={pts(R.real_arm_mm[f])} className="link real" />
              <polyline points={pts(sim.arm_mm[f])} className="link sim" />
              {R.real_arm_mm[f].map((p, i) => { const [x, y] = ax(p); return <circle key={i} cx={x} cy={y} r={3} className="jointdot" /> })}
            </svg>
          </GhostArm>
          <div className="replay-detail">
            <div className="delay-summary">
              {c.delayLabel} · {delay} {delay === 1 ? c.frame : c.frames} {delay ? '≈' : '='} {Math.round(delay * 1000 / R.fps)} ms
            </div>
            <div className="gap-readout">
              <p className="gap-label">{c.jointNames[joint]} · {c.gapNow}</p>
              <strong className="gap-value">{gapNow.toFixed(2)}°</strong>
            </div>
            <div className="pose-values">
              <span><i className="key real" /> {c.real} {realJ[f].toFixed(2)}°</span>
              <span><i className="key sim" /> {c.sim} {simJ[f].toFixed(2)}°</span>
            </div>
            <p className="replay-hint" role="status">{hint}</p>
            <div className="lag-estimate"><span>{c.lagPred}</span><strong>{lag.speed.toFixed(2)}° × {delay} = {lag.predicted.toFixed(2)}°</strong></div>
            <div className="chart-label"><span>{c.jointNames[joint]} (°)</span><span>{c.frame} {f}</span></div>
            <svg viewBox={`0 0 ${PW} ${PH}`} className="bars" role="img" aria-label={`${c.jointNames[joint]} · ${c.frame} ${f} · ${c.real} ${realJ[f].toFixed(2)}°, ${c.sim} ${simJ[f].toFixed(2)}°`}>
              <text x={pl - 4} y={py(hi) + 4} className="tick" textAnchor="end">{Math.round(hi)}°</text>
              <text x={pl - 4} y={py(lo)} className="tick" textAnchor="end">{Math.round(lo)}°</text>
              <line x1={px(worst.frame)} x2={px(worst.frame)} y1={0} y2={PH - pb} className="failmark" />
              <polyline points={realLine} className="trace real" />
              <polyline points={simLine} className="trace sim" />
              <line x1={px(f)} x2={px(f)} y1={0} y2={PH - pb} className="cursor" />
              <circle cx={px(f)} cy={py(realJ[f])} r="4" className="sample real" />
              <circle cx={px(f)} cy={py(simJ[f])} r="4" className="sample sim" />
              <text x={pl} y={PH - 4} className="tick">0 s</text>
              <text x={PW - 6} y={PH - 4} className="tick" textAnchor="end">{sec(N - 1)} s</text>
            </svg>

            <button id="replay-peak" onClick={jump}>{c.peak} · {c.jointNames[worst.joint]} {worst.gap.toFixed(2)}°</button>
          </div>
        </div>
        <div className="transport">
          <button id="replay-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
          <input id="replay-cursor" type="range" min={0} max={N - 1} step={1} value={f} aria-label={c.frame} aria-valuetext={`${f} · ${sec(f)} s`} onChange={(e) => scrub(Number(e.target.value))} />
          <span>{sec(f)} s · {c.frame} {f}</span>
        </div>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.delayLabel}>
            <span>{c.delayLabel} ({c.frames} · ms)</span>
            {m.DELAYS.map((d) => (
              <button key={d} id={`replay-delay-${d}`} aria-pressed={d === delay} onClick={() => setDelay(d)}>{d} · {Math.round((d / R.fps) * 1000)} ms</button>
            ))}
          </div>
        </div>

        <div className="controls">
          <div className="seg" role="group" aria-label={c.jointLabel}>
            <span>{c.jointLabel}</span>
            {R.joints.map((j, i) => <button key={j} id={`replay-joint-${j}`} aria-pressed={i === joint} onClick={() => setJoint(i)}>{c.jointNames[i]}</button>)}
          </div>
        </div>
        <div className="readout">
          <div><span className="k">{c.meanErr}</span><span className="v">{m.meanErr(delay).toFixed(3)}°</span></div>
        </div>

        <div className="log">
          <h3>{t.real2sim.log}</h3>
          <ol>
            <li className={f >= 0 ? 'past' : ''}><span className="mono">0.00 s</span> {c.evStart}</li>
            <li className={f >= worst.frame ? 'on' : ''}>
              <button id="replay-jump-worst" className="linkish" onClick={jump}>
                <span className="mono">{sec(worst.frame)} s</span> {c.evWorst} {c.jointNames[worst.joint]} {worst.gap.toFixed(2)}°
              </button>
            </li>
            <li className={f >= N - 1 ? 'past' : ''}><span className="mono">{sec(N - 1)} s</span> {c.evEnd}</li>
          </ol>
        </div>
        <p className="keys">{t.keys}</p>
      </div>

      <p className="check">{c.check}</p>
      <p className="src">{t.source}: {R._source.repo} {R._source.files.join(', ')} @ {R._source.commit.slice(0, 7)}; {R._source.generated_by}; {R._source.dataset_file} sha256 {R._source.dataset_sha256.slice(0, 12)}; mujoco {R._source.mujoco}</p>
    </section>
  )
}
