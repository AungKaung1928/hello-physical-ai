import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { AXIS_MAX as XMAX, PARAMS, SPREAD, factor, outsideCount, type DrId } from '../data/spread'

const N = SPREAD.episodes.length
const SPEED = 6 // episodes per second while playing

export function Spread({ t }: { t: Strings }) {
  const c = t.spread
  const [dr, setDr] = useState<DrId>('default')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(N - 1, SPEED)
  const cur = Math.round(cursor)
  const W = 400, left = 112, right = 16, rowH = 56
  const H = PARAMS.length * rowH + 30
  const x = (f: number) => left + (f / XMAX) * (W - left - right)

  return (
    <section id="spread" className="chapter" aria-labelledby="spread-title">
      <h2 id="spread-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="spread-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.drLabel}>
            {(Object.keys(SPREAD.dr) as DrId[]).map((d) => (
              <button key={d} id={`spread-dr-${d}`} aria-pressed={d === dr} onClick={() => setDr(d)}>{c.dr[d]}</button>
            ))}
          </div>
          <button id="spread-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img"
          aria-label={`${c.axis}. ${SPREAD.episodes[cur]}: kp ×${factor('kp', cur).toFixed(2)}, frictionloss ×${factor('frictionloss', cur).toFixed(2)}`}>
          {[0, 1, 2, 3].map((g) => (
            <g key={g}>
              <line x1={x(g)} x2={x(g)} y1={0} y2={H - 22} className={g === 1 ? 'nominal' : 'grid'} />
              <text x={x(g)} y={H - 6} className="tick" textAnchor="middle">×{g}</text>
            </g>
          ))}
          {PARAMS.map((p, r) => {
            const [lo, hi] = SPREAD.dr[dr][p]
            const y = r * rowH + 8
            return (
              <g key={p}>
                <text x={left - 10} y={y + 24} textAnchor="end" className="jname">{p}</text>
                <rect x={x(lo)} y={y + 6} width={x(hi) - x(lo)} height={28} className="band" />
                {SPREAD.episodes.map((ep, i) => i <= cursor && (
                  <circle key={ep} cx={x(factor(p, i))} cy={y + 20} r={i === cur ? 6 : 3.5}
                    className={`dot${i === cur ? ' cur' : ''}${lo <= factor(p, i) && factor(p, i) <= hi ? '' : ' out'}`} />
                ))}
              </g>
            )
          })}
        </svg>
        <p className="override">{c.axis}</p>

        <div className="scrub">
          <input id="spread-cursor" type="range" min={0} max={N - 1} step={0.01} value={cursor} aria-label={`${c.episode} ${SPREAD.episodes[cur]}`}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks"><span>{c.episode} {SPREAD.episodes[0]}</span><span className="on">{c.episode} {SPREAD.episodes[cur]}</span><span>{c.episode} {SPREAD.episodes[N - 1]}</span></div>
        </div>

        <div className="readout">
          <div><span className="k">kp</span><span className="v">×{factor('kp', cur).toFixed(2)}</span></div>
          <div><span className="k">frictionloss</span><span className="v">×{factor('frictionloss', cur).toFixed(2)}</span></div>
          <div><span className="k">{c.outsideLabel}</span><span className="v">{outsideCount(dr)} / {N}</span></div>
        </div>
        <p className="keys">{t.keys}</p>
      </div>

      <p id="spread-note" className="note">{c.note}</p>
      <p className="check">{c.check}</p>
      <p className="lede">{c.limit}</p>
      <p className="src">{t.source}: {SPREAD._source.repo} {SPREAD._source.files.join(', ')} @ {SPREAD._source.commit.slice(0, 7)}</p>
    </section>
  )
}
