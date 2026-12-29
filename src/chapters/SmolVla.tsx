import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { AXIS_MAX as XMAX, SMOLVLA, TOL_DEG, err, still, type Where } from '../data/smolvla'

const SPEED = 1 // runs per second while playing
const WHERE: Where[] = ['training', 'new']
const GRID = [0, 3, 6, 9, 12, 15, 18]

export function SmolVla({ t }: { t: Strings }) {
  const c = t.smolvla
  const R = SMOLVLA.runs
  const [where, setWhere] = useState<Where>('training')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(R.length - 1, SPEED)
  const cur = Math.floor(cursor + 1e-6)
  const W = 400, left = 92, right = 16, rowH = 62
  const H = SMOLVLA.tasks.length * rowH + 30
  const x = (v: number) => left + (Math.min(Math.max(v, 0), XMAX) / XMAX) * (W - left - right)
  const frac = (v: number[]) => `${v[0]} / ${v[1]}`

  return (
    <section id="smolvla" className="chapter" aria-labelledby="smolvla-title">
      <h2 id="smolvla-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="smolvla-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.whereLabel}>
            {WHERE.map((k) => (
              <button key={k} id={`smolvla-where-${k}`} aria-pressed={k === where} onClick={() => setWhere(k)}>{c.where[k]}</button>
            ))}
          </div>
          <button id="smolvla-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label={c.axis}>
          {GRID.map((g) => (
            <g key={g}>
              <line x1={x(g)} x2={x(g)} y1={0} y2={H - 22} className="grid" />
              <text x={x(g)} y={H - 6} className="tick" textAnchor="middle">{g}</text>
            </g>
          ))}
          <line x1={x(TOL_DEG)} x2={x(TOL_DEG)} y1={0} y2={H - 22} className="nominal" />
          {SMOLVLA.tasks.map((task, r) => {
            const y = r * rowH + 6
            return (
              <g key={task}>
                <text x={left - 10} y={y + 28} textAnchor="end" className="jname">{task.split(':')[0]}</text>
                <g className="third"><line x1={x(still(R[cur].id, task, where))} x2={x(still(R[cur].id, task, where))} y1={y} y2={y + 50} className="sd" /></g>
                {R.slice(0, cur + 1).map((rn, k) => (
                  <g key={rn.id} className={k === cur ? 'alt' : 'base'}>
                    <circle cx={x(err(rn.id, task, where))} cy={y + 7 + k * 12} r={4} className="seed" />
                  </g>
                ))}
              </g>
            )
          })}
        </svg>

        <div className="scrub">
          <input id="smolvla-cursor" type="range" min={0} max={R.length - 1} step={0.01} value={cursor} aria-label={`${c.run} ${R[cur].id}`}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks">{R.map((rn, k) => <span key={rn.id} className={k <= cur ? 'on' : ''}>{c.run} {rn.id}</span>)}</div>
          <div className="ticks">
            <span><i className="key base" /> {c.legend.earlier}</span>
            <span><i className="key alt" /> {c.legend.current}</span>
            <span><i className="key third" /> {c.legend.still}</span>
          </div>
        </div>
        <p id="smolvla-what" className="keys">{c.run} {R[cur].id}: {c.what[cur]}</p>

        <table className="deltas">
          <thead><tr><th>{c.run}</th><th>{c.col.train}</th><th>{c.col.reworded}</th><th>{c.col.held}</th><th>{c.col.changed}</th></tr></thead>
          <tbody>{R.map((rn, k) => (
            <tr key={rn.id}>
              <td className={k === cur ? 'out' : ''}>{rn.id}</td>
              <td>{rn.eval ? frac(rn.eval.training) : c.notRun}</td>
              <td>{rn.eval ? frac(rn.eval.reworded) : c.notRun}</td>
              <td>{rn.eval ? frac(rn.eval.held_out) : c.notRun}</td>
              <td>{rn.expert_changed == null ? c.notRun : `${(rn.expert_changed * 100).toFixed(1)} %`}</td>
            </tr>
          ))}
            <tr id="smolvla-run5">
              <td>{SMOLVLA.run5.id}</td>
              <td>{frac(SMOLVLA.run5.eval.training)}</td>
              <td>{frac(SMOLVLA.run5.eval.reworded)}</td>
              <td>{frac(SMOLVLA.run5.eval.held_out)}</td>
              <td>{c.notRun}</td>
            </tr>
          </tbody>
        </table>
        <p id="smolvla-tasks" className="delay-summary">{c.byTask}: {R[cur].eval ? Object.entries(R[cur].eval.by_task).map(([k, v]) => `${k} ${frac(v)}`).join(' · ') : c.notRun}</p>
        <p className="keys">{t.keys}</p>
      </div>

      <p id="smolvla-result">{c.result}</p>
      <p id="smolvla-more">{c.more}</p>
      <p className="check">{c.check}</p>
      <p className="lede">{c.limit}</p>
      <p className="src">{t.source}: {SMOLVLA._source.repo} runs/smolvla_*.json @ {SMOLVLA._source.commit.slice(0, 7)}</p>
    </section>
  )
}
