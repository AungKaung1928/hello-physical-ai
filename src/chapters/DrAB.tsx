import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { EXPERT } from '../data/expert'
import { AXIS, CELLS, DRAB, paired } from '../data/drab'

const N = DRAB.train_seeds.length
const SPEED = 3 // training seeds per second while playing
const { min: YMIN, max: YMAX } = AXIS

export function DrAB({ t }: { t: Strings }) {
  const c = t.drab
  const [cellId, setCellId] = useState('laggy')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(N - 1, SPEED)
  const shown = Math.floor(cursor + 1e-6) + 1
  const W = 400, H = 240, xa = 110, xb = 330, top = 12, bottom = 28
  const y = (v: number) => top + (1 - (v - YMIN) / (YMAX - YMIN)) * (H - top - bottom)
  const cell = DRAB.cells[cellId]
  const p = paired(cellId)
  const sig = Math.abs(p.t) >= DRAB.t_crit_p05

  return (
    <section id="drab" className="chapter" aria-labelledby="drab-title">
      <h2 id="drab-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="drab-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.physLabel}>
            {CELLS.map((k) => (
              <button key={k} id={`drab-cell-${k}`} aria-pressed={k === cellId} onClick={() => setCellId(k)}>{k}</button>
            ))}
          </div>
          <button id="drab-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>
        <p className="mono override">{cellId} = {EXPERT.overrides[cellId]}</p>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img"
          aria-label={`${c.axis}, ${cellId}: ${cell.diff.slice(0, shown).map((d, i) => `${c.seed} ${DRAB.train_seeds[i]} ${(d >= 0 ? '+' : '') + d.toFixed(3)}`).join(', ')}`}>
          {[0.4, 0.6, 0.8, 1.0].map((g) => (
            <g key={g}>
              <line x1={60} x2={W - 40} y1={y(g)} y2={y(g)} className="grid" />
              <text x={52} y={y(g) + 4} className="tick" textAnchor="end">{g.toFixed(1)}</text>
            </g>
          ))}
          <text x={60} y={H - 8} textAnchor="start" className="jname">A · {c.armA}</text>
          <text x={W - 4} y={H - 8} textAnchor="end" className="jname">B · {c.armB}</text>
          {cell.a.slice(0, shown).map((a, i) => {
            const b = cell.b[i], up = b > a, cur = i === shown - 1
            return (
              <g key={i} className={up ? 'alt' : 'base'}>
                <line x1={xa} x2={xb} y1={y(a)} y2={y(b)} className={`slope${cur ? ' cur' : ''}`} />
                <circle cx={xa} cy={y(a)} r={3.5} className="seed" />
                <circle cx={xb} cy={y(b)} r={3.5} className="seed" />
              </g>
            )
          })}
        </svg>

        <p className="mono override">B − A: {cell.diff.slice(0, shown).map((d, i) => `${c.seed} ${DRAB.train_seeds[i]} ${(d >= 0 ? '+' : '') + d.toFixed(3)}`).join(' · ')}</p>

        <div className="scrub">
          <input id="drab-cursor" type="range" min={0} max={N - 1} step={0.01} value={cursor} aria-label={`${c.seeds} ${shown} / ${N}`}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks"><span className="on">{c.seeds} {shown} / {N}</span><span><i className="key alt" /> {c.bAheadKey}  <i className="key base" /> {c.aAheadKey}</span></div>
        </div>

        <div className="readout">
          <div><span className="k">B − A ({c.meanSd})</span><span className="v">{(p.mean >= 0 ? '+' : '') + p.mean.toFixed(3)} ± {p.sd.toFixed(3)}</span></div>
          <div><span className="k">{c.bAhead}</span><span className="v">{p.bAhead} / {p.n}</span></div>
          <div><span className="k">{c.tLabel}</span><span className={`v${sig ? ' outv' : ''}`}>{p.t.toFixed(2)} {sig ? '≥' : '<'} {DRAB.t_crit_p05.toFixed(2)}</span></div>
        </div>
        <p className="keys">{t.keys}</p>
      </div>

      <p className="check">{c.check}</p>
      <p className="src">{t.source}: {DRAB._source.repo} {DRAB._source.files.join(', ')} @ {DRAB._source.commit.slice(0, 7)}</p>
    </section>
  )
}
