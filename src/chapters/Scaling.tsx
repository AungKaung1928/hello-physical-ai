import { useState } from 'react'
import type { Strings } from '../i18n'
import { usePlayhead } from '../usePlayhead'
import { AXIS, SCALING, SCENES, gap, mean, sd, seeds, type Scenes } from '../data/scaling'

const N = SCALING.sizes.length
const SPEED = 1 // training-set sizes per second while playing
const GRID = [0, 0.2, 0.4, 0.6, 0.8, 1]
const { min: XMIN, max: XMAX } = AXIS

export function Scaling({ t }: { t: Strings }) {
  const c = t.scaling
  const [scenes, setScenes] = useState<Scenes>('fresh_scenes')
  const { cursor, playing, toggle, scrub, onKey } = usePlayhead(N - 1, SPEED)
  const cur = Math.floor(cursor + 1e-6)
  const W = 400, left = 64, right = 16, rowH = 44
  const H = N * rowH + 30
  const x = (v: number) => left + ((v - XMIN) / (XMAX - XMIN)) * (W - left - right)
  const now = seeds(scenes, cur)
  const g = gap(cur)

  return (
    <section id="scaling" className="chapter" aria-labelledby="scaling-title">
      <h2 id="scaling-title">{c.title}</h2>
      <p className="lede">{c.intro}</p>

      <div id="scaling-instrument" className="instrument" tabIndex={0} onKeyDown={onKey} aria-label={c.title} data-cursor={cursor.toFixed(2)}>
        <div className="controls">
          <div className="seg" role="group" aria-label={c.scenesLabel}>
            {SCENES.map((s) => (
              <button key={s} id={`scaling-scenes-${s}`} aria-pressed={s === scenes} onClick={() => setScenes(s)}>{c.scenes[s]}</button>
            ))}
          </div>
          <button id="scaling-play" className="play" onClick={toggle} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img"
          aria-label={`${c.axis}. ${SCALING.sizes[cur]} ${c.demos}: ${SCENES.map((s) => `${c.scenes[s]} ${mean(seeds(s, cur)).toFixed(2)}`).join(', ')}`}>
          {GRID.map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={0} y2={H - 22} className="grid" />
              <text x={x(v)} y={H - 6} className="tick" textAnchor="middle">{v.toFixed(1)}</text>
            </g>
          ))}
          {SCALING.sizes.map((size, r) => r <= cur && (
            <g key={size}>
              <text x={left - 10} y={r * rowH + 24} textAnchor="end" className="jname">{size}</text>
              {SCENES.map((s, k) => {
                const cy = r * rowH + 14 + k * 14, m = mean(seeds(s, r))
                return (
                  <g key={s} className={`${k ? 'alt' : 'base'}${s === scenes ? '' : ' dim'}`}>
                    <line x1={x(m)} x2={x(m)} y1={cy - 6} y2={cy + 6} className="sd" />
                    {seeds(s, r).map((v, i) => <circle key={i} cx={x(v)} cy={cy} r={3.5} className="seed" />)}
                  </g>
                )
              })}
            </g>
          ))}
        </svg>
        <p className="override">{c.axis}</p>

        <div className="scrub">
          <input id="scaling-cursor" type="range" min={0} max={N - 1} step={0.01} value={cursor} aria-label={`${SCALING.sizes[cur]} ${c.demos}`}
            onChange={(e) => scrub(Number(e.target.value))} />
          <div className="ticks">{SCALING.sizes.map((size, k) => <span key={size} className={k <= cur ? 'on' : ''}>{size}</span>)}</div>
          <div className="ticks">
            <span><i className="key base" /> {c.scenes.demo_scenes}</span>
            <span><i className="key alt" /> {c.scenes.fresh_scenes}</span>
            <span>{c.legend}</span>
          </div>
        </div>

        <div className="readout">
          <div><span className="k">{c.demos}</span><span className="v">{SCALING.sizes[cur]}</span></div>
          <div><span className="k">{c.meanOf} · {c.scenes[scenes]}</span><span className="v">{mean(now).toFixed(2)} ± {sd(now).toFixed(2)}</span></div>
          <div><span className="k">{c.range}</span><span className="v">{Math.min(...now).toFixed(2)} – {Math.max(...now).toFixed(2)}</span></div>
          <div><span className="k">{c.gap}</span><span className="v">{(g >= 0 ? '+' : '−') + Math.abs(g).toFixed(2)}</span></div>
        </div>
        <p className="keys">{t.keys}</p>
      </div>

      <p className="check">{c.check}</p>
      <p className="lede">{c.limit}</p>
      <p className="src">{t.source}: {SCALING._source.repo} {SCALING._source.files.join(', ')} @ {SCALING._source.commit.slice(0, 7)}</p>
    </section>
  )
}
