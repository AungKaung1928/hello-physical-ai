import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { AUDIT, AXIS, ROWS, delayVerdict, dropVerdict, percent, set, signed, type SetId } from '../data/audit'

const SPEED = 0.8 // rows per second while playing

export function Audit({ t }: { t: Strings }) {
  const c = t.audit
  const [id, setId] = useState<SetId>(AUDIT.datasets[0].id)
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(ROWS - 1, SPEED)
  const cur = Math.round(cursor)
  const s = set(id)
  const W = 400, left = 124, right = 16, rowH = 32
  const H = ROWS * rowH + 30
  const x = (g: number) => left + ((g - AXIS[0]) / (AXIS[1] - AXIS[0])) * (W - left - right)
  const name = (r: number) => (r === 0 ? c.rowDrop : c.rowDelay.replace('{n}', String(s.delays[r - 1].shift)))
  const delay = cur > 0 ? s.delays[cur - 1] : null
  const verdict = delay ? delayVerdict(delay) : dropVerdict(s)
  const gap = delay ? delay.gap_mean : s.drop?.mean

  return (
    <section id="audit" className="chapter" aria-labelledby="audit-title">
      <h2 id="audit-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="audit-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.setLabel}>
            {AUDIT.datasets.map((d) => (
              <button key={d.id} id={`audit-set-${d.id}`} aria-pressed={d.id === id} onClick={() => setId(d.id)}>{c.sets[d.id as keyof typeof c.sets]}</button>
            ))}
          </div>
          <button id="audit-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img"
          aria-label={`${c.axis}. ${name(cur)}: ${gap === undefined ? c.noFlag : signed(gap, 4)}`}>
          <rect x={x(-s.band)} y={0} width={x(s.band) - x(-s.band)} height={H - 22} className="band" />
          {[0, 0.05, 0.1, 0.15].map((g) => (
            <g key={g}>
              <line x1={x(g)} x2={x(g)} y1={0} y2={H - 22} className={g === 0 ? 'nominal' : 'grid'} />
              <text x={x(g)} y={H - 6} className="tick" textAnchor="middle">{g === 0 ? '0' : signed(g, 2)}</text>
            </g>
          ))}
          {Array.from({ length: ROWS }, (_, r) => {
            const y = r * rowH + rowH / 2 + 2
            const d = r > 0 ? s.delays[r - 1] : null
            const [lo, hi, mid] = d ? [d.gap_min, d.gap_max, d.gap_mean] : s.drop ? [...s.drop.ci95, s.drop.mean] : [0, 0, 0]
            const v = d ? delayVerdict(d) : dropVerdict(s)
            return (
              <g key={r}>
                <text x={left - 10} y={y + 4} textAnchor="end" className={r === cur ? 'jname' : undefined}>{name(r)}</text>
                {r <= cursor && (d || s.drop) && (
                  <g className={`gap ${v}`}>
                    <line x1={x(lo)} x2={x(hi)} y1={y} y2={y} />
                    <circle cx={x(mid)} cy={y} r={r === cur ? 6 : 4} className={r === cur ? 'cur' : undefined} />
                  </g>
                )}
              </g>
            )
          })}
        </svg>
        <p className="override">{c.axis}</p>

        <div className="scrub">
          <input id="audit-cursor" type="range" min={0} max={ROWS - 1} step={0.01} value={cursor} aria-label={name(cur)}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks"><span>{name(0)}</span><span className="on">{name(cur)}</span><span>{name(ROWS - 1)}</span></div>
        </div>

        <div className="readout">
          <div><span className="k">{delay ? c.gapDraws : c.gapDrop}</span><span className="v">{gap === undefined ? c.noFlag : `${signed(gap, 4)} (${signed(delay ? percent(s, gap) : s.drop!.mean_percent_of_l1, 1)} %)`}</span></div>
          {delay
            ? <div><span className="k">{c.drawsAbove}</span><span className="v">{delay.above_band} / {AUDIT.draws}</span></div>
            : s.drop && <div><span className="k">{c.interval}</span><span className="v">{signed(s.drop.ci95[0], 4)} … {signed(s.drop.ci95[1], 4)}</span></div>}
          {gap !== undefined && <div><span className="k">{c.verdictLabel}</span><span className="v">{c.verdict[verdict]}</span></div>}
          <div><span className="k">{c.bandLabel}</span><span className="v">±{s.band.toFixed(4)}</span></div>
          <div><span className="k">{c.flaggedLabel}</span><span className="v">{s.flagged.length} / {s.episodes}</span></div>
        </div>
        <p className="keys">{t.keys}</p>
      </div>

      <p className="check">{c.check}</p>
      <p className="lede">{c.limit}</p>
      <p className="src">{t.source}: {AUDIT._source.repo} {AUDIT._source.files.join(', ')} @ {AUDIT._source.commit.slice(0, 7)}</p>
    </section>
  )
}
