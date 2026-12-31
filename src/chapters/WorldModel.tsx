import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { MODES, SIGNALS, WM, axisMax, value, type Mode } from '../data/worldmodel'

const N = WM.conditions.length
const SPEED = 1.5 // conditions per second while playing
const TICKS: Record<Mode, number[]> = { abs: [0, 2, 4, 6, 8, 10], rel: [0, 1, 2, 3, 4, 5] }

export function WorldModel({ t }: { t: Strings }) {
  const c = t.worldmodel
  const [mode, setMode] = useState<Mode>('abs')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(N - 1, SPEED)
  const cur = Math.round(cursor)
  const W = 400, left = 112, right = 56, rowH = 44
  const H = N * rowH + 30
  const max = axisMax(mode)
  const x = (v: number) => left + (v / max) * (W - left - right)
  const name = (i: number) => { const k = WM.conditions[i]; return k.friction === null ? c.cond[k.id as 'reach' | 'push'] : k.friction === 1 ? c.cond.trained : `${c.cond.friction} ×${k.friction}` }
  const show = (v: number) => (mode === 'rel' ? '×' : '') + v.toFixed(2)
  const flagged = WM.conditions[cur].flagged
  const summary = SIGNALS.map((s) => `${c.signal[s]} ${show(value(cur, s, mode))}`).join(', ')

  return (
    <section id="worldmodel" className="chapter" aria-labelledby="worldmodel-title">
      <h2 id="worldmodel-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="worldmodel-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.modeLabel}>
            {MODES.map((m) => (
              <button key={m} id={`worldmodel-mode-${m}`} aria-pressed={m === mode} onClick={() => setMode(m)}>{c.mode[m]}</button>
            ))}
          </div>
          <button id="worldmodel-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label={`${c.axis[mode]}. ${name(cur)}: ${summary}`}>
          {TICKS[mode].filter((g) => g <= max).map((g) => (
            <g key={g}>
              <line x1={x(g)} x2={x(g)} y1={0} y2={H - 22} className={mode === 'rel' && g === 1 ? 'nominal' : 'grid'} />
              <text x={x(g)} y={H - 6} className="tick" textAnchor="middle">{mode === 'rel' ? `×${g}` : g}</text>
            </g>
          ))}
          {WM.conditions.map((k, i) => {
            const y = i * rowH + 6
            return (
              <g key={k.id} className={i === cur || i === 0 ? undefined : 'dim'}>
                <text x={left - 10} y={y + 21} textAnchor="end" className="jname">{name(i)}</text>
                {i <= cursor && SIGNALS.map((s, r) => {
                  const v = value(i, s, mode)
                  return (
                    <g key={s}>
                      <rect x={left} y={y + r * 17} width={x(v) - left} height={13} rx={2} className={s === 'err' ? 'bar worst' : 'bar'} />
                      <text x={x(v) + 6} y={y + r * 17 + 11} className="val">{show(v)}</text>
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
        <p className="override">{c.axis[mode]}</p>

        <div className="scrub">
          <input id="worldmodel-cursor" type="range" min={0} max={N - 1} step={0.01} value={cursor} aria-label={`${name(cur)}, ${cur + 1} / ${N}`}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks"><span className="on">{name(cur)}</span><span><i className="key alt" /> {c.signal.err}  <i className="key base" /> {c.signal.dis}</span></div>
        </div>

        <div className="readout">
          <div><span className="k">{c.errVs}</span><span className="v">×{value(cur, 'err', 'rel').toFixed(2)}</span></div>
          <div><span className="k">{c.disVs}</span><span className="v">×{value(cur, 'dis', 'rel').toFixed(2)}</span></div>
          <div><span className="k">{c.flagged}</span><span className="v">{flagged ? `${flagged[0]} / ${flagged[1]}` : c.notRun}</span></div>
        </div>
        <p className="keys">{t.keys}</p>
      </div>

      <p className="lede">{c.residual}</p>
      <p className="check">{c.check}</p>
      <p className="lede">{c.real}</p>
      <p className="lede">{c.rollout}</p>
      <p className="lede">{c.limit}</p>
      <p className="src">{t.source}: {WM._source.repo} {WM._source.files.join(', ')} @ {WM._source.commit.slice(0, 7)}</p>
    </section>
  )
}
