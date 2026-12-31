import { useState } from 'react'
import { usePlayhead } from '../usePlayhead'
import type { Strings } from '../i18n'
import { R2S, STAGE_COUNT, errAt, maxErr, mean, type SetId } from '../data/real2sim'

const LAST = STAGE_COUNT - 1
const SPEED = 0.6 // stages per second while playing

export function Real2Sim({ t }: { t: Strings }) {
  const c = t.real2sim
  const [set, setSet] = useState<SetId>('pickplace')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(LAST, SPEED)

  const errs = errAt(set, cursor)
  const worst = errs.indexOf(Math.max(...errs))
  const stageNow = Math.round(cursor)
  const W = 400, rowH = 30, left = 106, barMax = W - left - 52
  const H = R2S.joints.length * rowH + 28
  const scale = barMax / maxErr

  return (
    <section id="real2sim" className="chapter" aria-labelledby="real2sim-title">
      <h2 id="real2sim-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="real2sim-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.setLabel}>
            {(Object.keys(R2S.sets) as SetId[]).map((s) => (
              <button key={s} id={`real2sim-set-${s}`} aria-pressed={s === set} onClick={() => setSet(s)}>{c.sets[s]}</button>
            ))}
          </div>
          <button id="real2sim-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label={`${c.axis}: ${R2S.joints.map((j, i) => `${j} ${errs[i].toFixed(3)}`).join(', ')}`}>
          {[0, 0.25, 0.5, 0.75, 1].map((g) => g <= maxErr && (
            <g key={g}>
              <line x1={left + g * scale} x2={left + g * scale} y1={0} y2={H - 22} className="grid" />
              <text x={left + g * scale} y={H - 6} className="tick" textAnchor="middle">{g}</text>
            </g>
          ))}
          {R2S.joints.map((j, i) => {
            const fixed = R2S.sets[set].stages[LAST][i]
            return (
              <g key={j} transform={`translate(0 ${i * rowH + 6})`}>
                <text x={left - 10} y={15} textAnchor="end" className="jname">{j}</text>
                <rect x={left} y={2} width={errs[i] * scale} height={18} rx={2} className={i === worst ? 'bar worst' : 'bar'} />
                <line x1={left + fixed * scale} x2={left + fixed * scale} y1={0} y2={22} className="target" />
                <text x={left + errs[i] * scale + 6} y={15} className="val">{errs[i].toFixed(3)}</text>
              </g>
            )
          })}
        </svg>
        <p className="override">{c.axis}</p>

        <div className="scrub">
          <input id="real2sim-cursor" type="range" min={0} max={LAST} step={0.01} value={cursor} aria-label={c.stages[stageNow]}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks">{c.stageShort.map((s, i) => <span key={s} className={i === stageNow ? 'on' : ''}>{i} · {s}</span>)}</div>
        </div>

        <div className="readout">
          <div><span className="k">{c.worst}</span><span className="v">{R2S.joints[worst]} {errs[worst].toFixed(3)}°</span></div>
          <div><span className="k">{c.meanLabel}</span><span className="v">{mean(errs).toFixed(3)}°</span></div>
        </div>

        <div className="log">
          <h3>{c.log}</h3>
          <ol>
            {R2S.sets[set].stages.map((s, i) => (
              <li key={i} className={i === stageNow ? 'on' : i < cursor ? 'past' : ''}>
                <span className="mono">{mean(s).toFixed(3)}°</span> {c.stages[i]}
              </li>
            ))}
          </ol>
        </div>
        <p className="keys">{t.keys}</p>
      </div>

      <p id="real2sim-note" className="note">{c.note}</p>
      <p className="check">{c.check}</p>
      <p className="src">{t.source}: {R2S._source.repo} {R2S._source.files.join(', ')} @ {R2S._source.commit.slice(0, 7)}</p>
    </section>
  )
}
