import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { AXIS_MAX as XMAX, LANGUAGE, kept, score, type Tasks } from '../data/language'

const SPEED = 1 // splits per second while playing

export function Language({ t }: { t: Strings }) {
  const c = t.language
  const S = LANGUAGE.splits
  const [tasks, setTasks] = useState<Tasks>('all')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(S.length - 1, SPEED)
  const shown = Math.floor(cursor + 1e-6) + 1
  const W = 400, left = 132, right = 16, rowH = 54
  const H = LANGUAGE.encoders.length * rowH + 30
  const x = (v: number) => left + (Math.min(Math.max(v, 0), XMAX) / XMAX) * (W - left - right)

  return (
    <section id="language" className="chapter" aria-labelledby="language-title">
      <h2 id="language-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="language-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.taskLabel}>
            {(['all', 'noReach'] as const).map((k) => (
              <button key={k} id={`language-tasks-${k}`} aria-pressed={k === tasks} onClick={() => setTasks(k)}>{c.tasks[k]}</button>
            ))}
          </div>
          <button id="language-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label={c.axis}>
          {[0, 0.05, 0.1, 0.15, 0.2, 0.25].map((g) => (
            <g key={g}>
              <line x1={x(g)} x2={x(g)} y1={0} y2={H - 22} className="grid" />
              <text x={x(g)} y={H - 6} className="tick" textAnchor="middle">{g.toFixed(2)}</text>
            </g>
          ))}
          {LANGUAGE.encoders.map((e, r) => {
            const y = r * rowH + 8
            return (
              <g key={e}>
                <text x={left - 10} y={y + 24} textAnchor="end" className="jname">{c.enc[e]}</text>
                {S.slice(0, shown).map((s, k) => {
                  const cl = score(e, s, tasks), cy = y + 8 + k * 14
                  return (
                    <g key={s} className={['base', 'alt', 'third'][k]}>
                      <line x1={x(cl.rate - cl.sd)} x2={x(cl.rate + cl.sd)} y1={cy} y2={cy} className="sd" />
                      <circle cx={x(cl.rate)} cy={cy} r={4} className="seed" />
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
        <p className="override">{c.axis}</p>

        <div className="scrub">
          <input id="language-cursor" type="range" min={0} max={S.length - 1} step={0.01} value={cursor} aria-label={c.split[S[shown - 1]]}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks">{S.map((s, k) => <span key={s} className={k < shown ? 'on' : ''}><i className={`key ${['base', 'alt', 'third'][k]}`} /> {c.split[s]}</span>)}</div>
        </div>

        <table className="deltas">
          <thead><tr><th>{c.encLabel}</th>{S.map((s) => <th key={s}>{c.split[s]} ({score('minilm', s, tasks).n})</th>)}<th>{c.kept}</th></tr></thead>
          <tbody>{LANGUAGE.encoders.map((e) => (
            <tr key={e}>
              <td>{c.enc[e]}</td>
              {S.map((s) => <td key={s}>{score(e, s, tasks).rate.toFixed(3)}</td>)}
              <td>{Math.round(kept(e, tasks) * 100)} %</td>
            </tr>
          ))}</tbody>
        </table>
        <p className="keys">{t.keys}</p>
      </div>

      <p className="check">{c.check}</p>
      <p className="src">{t.source}: {LANGUAGE._source.repo} runs/eval_policy_*_s0_*.json, runs/scene_overlap.json @ {LANGUAGE._source.commit.slice(0, 7)}</p>
    </section>
  )
}
