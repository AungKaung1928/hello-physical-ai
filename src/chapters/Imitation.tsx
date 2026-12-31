import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { settings } from '../data/expert'
import { ACT, AXIS, actVsNominal, teacher } from '../data/act'

const SEEDS = teacher('nominal').per_seed.length // the expert has every evaluation seed, ACT only ACT.seeds
const SPEED = 3 // seeds per second while playing
const { min: XMIN, max: XMAX } = AXIS

export function Imitation({ t }: { t: Strings }) {
  const c = t.imitation
  const [phys, setPhys] = useState('laggy')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(SEEDS - 1, SPEED)
  const shown = Math.floor(cursor + 1e-6) + 1
  const W = 400, left = 92, right = 16, rowH = 34
  const H = ACT.physics.length * rowH + 30
  const x = (v: number) => left + ((v - XMIN) / (XMAX - XMIN)) * (W - left - right)
  const v = actVsNominal(phys)

  return (
    <section id="imitation" className="chapter" aria-labelledby="imitation-title">
      <h2 id="imitation-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="imitation-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.physLabel}>
            {ACT.physics.slice(1).map((p) => (
              <button key={p} id={`imitation-phys-${p}`} aria-pressed={p === phys} onClick={() => setPhys(p)}>{p}</button>
            ))}
          </div>
          <button id="imitation-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>
        <p className="mono override">{phys} = {settings(phys, t)}</p>
        <p className="src">{t.seeds.units}</p>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label={`${c.axis}. ${phys}: ACT ${ACT.cells[phys].success_rate.toFixed(2)}, ${c.expert} ${teacher(phys).success_rate.toFixed(2)}`}>
          {[0.3, 0.5, 0.7, 0.9].map((g) => (
            <g key={g}>
              <line x1={x(g)} x2={x(g)} y1={0} y2={H - 22} className="grid" />
              <text x={x(g)} y={H - 6} className="tick" textAnchor="middle">{g.toFixed(1)}</text>
            </g>
          ))}
          {ACT.physics.map((p, r) => {
            const y = r * rowH + 6
            return (
              <g key={p} className={p === phys || p === 'nominal' ? '' : 'dim'}>
                <text x={left - 10} y={y + 15} textAnchor="end" className="jname">{p}</text>
                {[teacher(p), ACT.cells[p]].map((cl, k) => (
                  <g key={k} className={k ? 'alt' : 'base'}>
                    {cl.per_seed.map((s, i) => (k ? ACT.seeds[i] : i) < shown && <circle key={i} cx={x(s)} cy={y + 6 + k * 10} r={3.5} className="seed" />)}
                  </g>
                ))}
              </g>
            )
          })}
        </svg>
        <p className="override">{c.axis}</p>

        <div className="scrub">
          <input id="imitation-cursor" type="range" min={0} max={SEEDS - 1} step={0.01} value={cursor} aria-label={`${c.seeds} ${shown} / ${SEEDS}`}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks"><span className="on">{c.seeds} {shown} / {SEEDS}</span><span><i className="key base" /> {c.expert}  <i className="key alt" /> ACT</span></div>
        </div>

        <div className="readout">
          <div><span className="k">{c.expert} · {phys}</span><span className="v">{teacher(phys).success_rate.toFixed(2)}</span></div>
          <div><span className="k">ACT · {phys}</span><span className="v">{ACT.cells[phys].success_rate.toFixed(2)}</span></div>
          <div><span className="k">{c.drop}</span><span className={`v${v.beyondSpread ? ' outv' : ''}`}>{(v.delta >= 0 ? '+' : '') + v.delta.toFixed(2)} · {v.beyondSpread ? t.seeds.beyond : t.seeds.within}</span></div>
        </div>
        <p className="keys">{t.keys}</p>
      </div>

      <p className="src">{c.note}</p>
      <p className="check">{c.check}</p>
      <p className="src">{t.source}: {ACT._source.repo} {ACT._source.files.join(', ')} @ {ACT._source.commit.slice(0, 7)}</p>
    </section>
  )
}
