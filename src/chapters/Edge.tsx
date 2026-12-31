import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { EDGE, RUNTIMES, ms, periodMs, type Stat } from '../data/edge'

const N = EDGE.rounds.length
const SPEED = 2 // rounds per second while playing

export function Edge({ t }: { t: Strings }) {
  const c = t.edge
  const [stat, setStat] = useState<Stat>('p50')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(N - 1, SPEED)
  const cur = Math.round(cursor)
  const W = 400, left = 110, right = 56, rowH = 40
  const H = RUNTIMES.length * rowH + 30
  const max = Math.max(...EDGE.rounds.flatMap((_, i) => RUNTIMES.map((r) => ms(i, r, stat))))
  const x = (v: number) => left + (v / max) * (W - left - right)
  const ticks = [0, 1, 2, 5, 10].filter((g) => g <= max)
  const cpp = ms(cur, 'cpp', stat), torch = ms(cur, 'torch', stat)

  return (
    <section id="edge" className="chapter" aria-labelledby="edge-title">
      <h2 id="edge-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="edge-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.statLabel}>
            {(['p50', 'p99'] as const).map((s) => (
              <button key={s} id={`edge-stat-${s}`} aria-pressed={s === stat} onClick={() => setStat(s)}>{c.stat[s]}</button>
            ))}
          </div>
          <button id="edge-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img"
          aria-label={`${c.axis}, ${c.round} ${cur + 1}: ${RUNTIMES.map((r) => `${c.rt[r]} ${ms(cur, r, stat).toFixed(2)}`).join(', ')}`}>
          {ticks.map((g) => (
            <g key={g}>
              <line x1={x(g)} x2={x(g)} y1={0} y2={H - 22} className="grid" />
              <text x={x(g)} y={H - 6} className="tick" textAnchor="middle">{g}</text>
            </g>
          ))}
          {RUNTIMES.map((r, i) => {
            const v = ms(cur, r, stat), y = i * rowH + 8
            return (
              <g key={r}>
                <text x={left - 10} y={y + 15} textAnchor="end" className="jname">{c.rt[r]}</text>
                <rect x={left} y={y + 2} width={x(v) - left} height={18} rx={2} className={r === 'cpp' ? 'bar worst' : 'bar'} />
                {EDGE.rounds.map((_, k) => k !== cur && <line key={k} x1={x(ms(k, r, stat))} x2={x(ms(k, r, stat))} y1={y + 24} y2={y + 30} className="ghost" />)}
                <text x={x(v) + 6} y={y + 15} className="val">{v.toFixed(2)}</text>
              </g>
            )
          })}
        </svg>
        <p className="override">{c.axis}</p>

        <div className="scrub">
          <input id="edge-cursor" type="range" min={0} max={N - 1} step={0.01} value={cursor} aria-label={`${c.round} ${cur + 1} / ${N}`}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks">{EDGE.rounds.map((_, k) => <span key={k} className={k === cur ? 'on' : ''}>{c.round} {k + 1}</span>)}</div>
        </div>

        <div className="readout">
          <div><span className="k">{c.speedup}</span><span className="v">×{(torch / cpp).toFixed(1)}</span></div>
          <div><span className="k">{c.share}</span><span className="v">{((cpp / periodMs) * 100).toFixed(1)} %</span></div>
          <div><span className="k">{c.parity}</span><span className="v">{EDGE.max_abs_cpp_vs_torch.toExponential(1)} rad</span></div>
        </div>
        <p className="keys">{t.keys}</p>
      </div>

      <p className="check">{c.check}</p>
      <p className="src">{t.source}: {EDGE._source.repo} {EDGE._source.files.join(', ')} @ {EDGE._source.commit.slice(0, 7)}; {EDGE.cpu}</p>
    </section>
  )
}
