import { ChapterIcon } from './ChapterIcon'
import { useEffect, useState } from 'react'
import { CHAPTERS } from '../App'
import { ACT } from '../data/act'
import { set } from '../data/audit'
import { paired } from '../data/drab'
import { range } from '../data/edge'
import { cell } from '../data/expert'
import { score } from '../data/language'
import { R2S, mean } from '../data/real2sim'
import { SCALING, mean as netMean, seeds } from '../data/scaling'
import { evalOf } from '../data/smolvla'
import { SPREAD, outsideCount } from '../data/spread'
import { idx, value } from '../data/worldmodel'
import type { Strings } from '../i18n'
import { HERO_DELAY } from './heroLoop'

const f = (x: number, d: number) => x.toFixed(d)
const arrow = (a: number, b: number, d: number, unit = '') => `${f(a, d)}${unit} → ${f(b, d)}${unit}`
const fit = R2S.sets.pickplace.stages
const lag = paired('laggy')
const fast = range('cpp', 'p50')
const fx2 = idx('friction_double')

/** One measured result per chapter, computed from the chapter's own data file. Chapter 2's file loads later (null here). */
export const RESULT: Record<(typeof CHAPTERS)[number]['id'], string | null> = {
  real2sim: arrow(mean(fit[0]), mean(fit.at(-1)!), 3, '°'),
  replay: null,
  spread: `${outsideCount('default')} / ${SPREAD.episodes.length}`,
  seeds: arrow(cell('lift', 'nominal').success_rate, cell('lift', 'small').success_rate, 2),
  imitation: arrow(ACT.cells.nominal.success_rate, ACT.cells.laggy.success_rate, 2),
  drab: `${lag.bAhead} / ${lag.n}`,
  edge: `${fast.map((x) => f(x, 2)).join(' – ')} ms`,
  language: arrow(score('minilm', 'seen', 'all').rate, score('minilm', 'combo', 'all').rate, 3),
  audit: `${f(set('svla_so100_stacking').drop!.mean_percent_of_l1, 2)} %`,
  worldmodel: `×${f(value(fx2, 'err', 'rel'), 2)} / ×${f(value(fx2, 'dis', 'rel'), 2)}`,
  smolvla: `${[3, 4, 5].map((r) => evalOf(r).training[0]).join(', ')} / ${evalOf(4).training[1]}`,
  scaling: arrow(netMean(seeds('fresh_scenes', 0)), netMean(seeds('fresh_scenes', SCALING.sizes.length - 1)), 2),
}
/** First chapter (index) of each part. */
export const PARTS = [0, 4, 8]

/** The home screen's chapter list: three parts, one result per chapter. */
export function ChapterIndex({ t }: { t: Strings }) {
  const [gap, setGap] = useState('–')
  useEffect(() => { let live = true; import('../data/replay').then((m) => { if (live) setGap(`${m.worstMoment(HERO_DELAY).gap.toFixed(2)}°`) }); return () => { live = false } }, [])
  return (
    <nav id="index" className="index" aria-label={t.chapters}>
      {PARTS.map((from, p) => (
        <section key={from} aria-labelledby={`part-${p + 1}`}>
          <h2 id={`part-${p + 1}`}>{t.home.parts[p]}</h2>
          <ol start={from + 1}>
            {CHAPTERS.slice(from, PARTS[p + 1]).map((ch, i) => (
              <li key={ch.id}>
                <a id={`nav-${ch.id}`} href={`#${ch.id}`}>
                  <ChapterIcon index={from+i}/>
                  <span className="ix-n">{from + i + 1}</span>
                  <span className="ix-name">{ch.nav(t)}</span>
                  <span className="ix-v">{RESULT[ch.id] ?? gap}</span>
                  <span className="ix-note">{t.home.notes[ch.id]}</span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </nav>
  )
}
