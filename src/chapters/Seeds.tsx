import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { AXIS, EXPERT, cell, vsNominal, settings } from '../data/expert'

const SEEDS = EXPERT.cells['lift/nominal'].per_seed.length
const SPEED = 3 // seeds per second while playing
const { min: XMIN, max: XMAX } = AXIS

export function Seeds({ t }: { t: Strings }) {
  const c = t.seeds
  const [phys, setPhys] = useState('heavy')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(SEEDS - 1, SPEED)
  const shown = Math.floor(cursor + 1e-6) + 1
  const W = 400, left = 92, right = 16, rowH = 44
  const H = EXPERT.tasks.length * rowH + 30
  const x = (v: number) => left + ((Math.max(v, XMIN) - XMIN) / (XMAX - XMIN)) * (W - left - right)

  return (
    <section id="seeds" className="chapter" aria-labelledby="seeds-title">
      <h2 id="seeds-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="seeds-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.physLabel}>
            {EXPERT.physics.slice(1).map((p) => (
              <button key={p} id={`seeds-phys-${p}`} aria-pressed={p === phys} onClick={() => setPhys(p)}>{p}</button>
            ))}
          </div>
          <button id="seeds-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>
        <p className="mono override">{phys} = {settings(phys, t)}</p>
        <p className="src">{c.units}</p>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label={`${c.axis}. nominal / ${phys}`}>
          {[0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map((g) => (
            <g key={g}>
              <line x1={x(g)} x2={x(g)} y1={0} y2={H - 22} className="grid" />
              <text x={x(g)} y={H - 6} className="tick" textAnchor="middle">{g.toFixed(1)}</text>
            </g>
          ))}
          {EXPERT.tasks.map((task, r) => {
            const y = r * rowH + 8
            return (
              <g key={task}>
                <text x={left - 10} y={y + 18} textAnchor="end" className="jname">{task}</text>
                {(['nominal', phys] as const).map((p, k) => {
                  const cl = cell(task, p), cy = y + 10 + k * 14
                  return (
                    <g key={p} className={k ? 'alt' : 'base'}>
                      {shown === SEEDS && <line x1={x(cl.success_rate - cl.success_std)} x2={x(cl.success_rate + cl.success_std)} y1={cy} y2={cy} className="sd" />}
                      {cl.per_seed.slice(0, shown).map((v, i) => <circle key={i} cx={x(v)} cy={cy} r={3.5} className="seed" />)}
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
        <p className="override">{c.axis}</p>

        <div className="scrub">
          <input id="seeds-cursor" type="range" min={0} max={SEEDS - 1} step={0.01} value={cursor} aria-label={`${c.seeds} ${shown} / ${SEEDS}`}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks"><span className="on">{c.seeds} {shown} / {SEEDS}</span><span><i className="key base" /> nominal  <i className="key alt" /> {phys}</span></div>
        </div>

        <table className="deltas">
          <thead><tr><th>{c.task}</th><th>nominal</th><th>{phys}</th><th>Δ</th><th>{c.verdict}</th></tr></thead>
          <tbody>{EXPERT.tasks.map((task) => {
            const v = vsNominal(task, phys)
            return (
              <tr key={task}>
                <td>{task}</td><td>{cell(task, 'nominal').success_rate.toFixed(2)}</td><td>{cell(task, phys).success_rate.toFixed(2)}</td>
                <td>{(v.delta >= 0 ? '+' : '') + v.delta.toFixed(2)}</td>
                <td className={v.beyondSpread ? 'out' : ''}>{v.beyondSpread ? c.beyond : c.within}</td>
              </tr>
            )
          })}</tbody>
        </table>
        <p className="keys">{t.keys}</p>
      </div>

      <p className="check">{c.check}</p>
      <p className="src">{t.source}: {EXPERT._source.repo} {EXPERT._source.files.join(', ')} @ {EXPERT._source.commit.slice(0, 7)}</p>
    </section>
  )
}
