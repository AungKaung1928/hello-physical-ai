import { useEffect, useMemo, useRef, useState } from 'react'
import { CHAPTERS } from '../App'
import { ACT } from '../data/act'
import type { Strings } from '../i18n'
import { keyAction } from '../usePlayhead'
import { GhostArm } from './GhostArm'
import { HERO_DELAY, beatAt, beats, heroRuns, nextTick, restFrame, type Tick } from './heroLoop'

type Mod = typeof import('../data/replay')
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** The home figure: a recorded arm, its simulated twin, the gap a late command opens, and what that gap costs a
 * learned policy. The episode data and the 3D scene load after the first paint; the box keeps its size meanwhile. */
export function HomeHero({ t }: { t: Strings }) {
  const box = useRef<HTMLElement>(null)
  const [mod, setMod] = useState<Mod | null>(null)
  // The hero sits at the top of the home screen, so it starts as on screen; the observer only pauses it once scrolled away.
  const [onScreen, setOnScreen] = useState(true)
  const [tabHidden, setTabHidden] = useState(() => typeof document !== 'undefined' && document.hidden)
  const [still] = useState(reducedMotion)
  const [playing, setPlaying] = useState(!still)
  const [{ frame }, setTick] = useState<Tick>({ frame: 0, held: 0 })
  const put = (f: number) => setTick({ frame: f, held: 0 })

  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver !== 'function') return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting))
    io.observe(el)
    const vis = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', vis)
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis) }
  }, [])

  // After the first paint (an effect, and an async import): fetch the episode. Reduced motion shows the frame with
  // the largest gap and stays there.
  useEffect(() => {
    let live = true
    import('../data/replay').then((m) => { if (live) { setMod(m); if (reducedMotion()) put(m.worstMoment(HERO_DELAY).frame) } })
    return () => { live = false }
  }, [])

  const story = useMemo(() => {
    if (!mod) return null
    const peak = mod.worstMoment(HERO_DELAY).frame
    return { peak, n: mod.REPLAY.real_deg.length, bs: beats(peak), gaps: mod.gapTrack(HERO_DELAY) }
  }, [mod])
  const running = !!story && heroRuns(onScreen, tabHidden, playing)
  useEffect(() => {
    if (!mod || !story || !running) return
    const id = setInterval(() => setTick((s) => nextTick(s, story.n, story.peak)), 1000 / mod.REPLAY.fps)
    return () => clearInterval(id)
  }, [mod, story, running])

  const c = t.hero
  const bs = story?.bs ?? beats(1)
  const at = story ? beatAt(bs, frame) : 0
  const beat = bs[at], words = c.beats[at]
  const chapter = CHAPTERS.findIndex((x) => x.id === beat.chapter)
  const lift = [ACT.cells.nominal, ACT.cells.laggy].map((x) => x.success_rate.toFixed(2)).join(' → ')
  const value = !mod || !story ? '–' : { record: String(story.n), copy: `${mod.meanErr(0).toFixed(3)}°`, delay: `${story.gaps[frame].toFixed(2)}°`, learn: lift }[beat.id]

  const scrub = (f: number) => { setPlaying(false); put(f) }
  const goTo = (i: number) => { if (story) put(still ? restFrame(bs, i, story.n) : bs[i].from) }
  const onKey = (e: React.KeyboardEvent) => {
    if (!story || (e.key === ' ' && e.target instanceof HTMLButtonElement) || e.target instanceof HTMLAnchorElement) return
    const a = keyAction(e.key, e.target instanceof HTMLInputElement)
    if (a === null) return
    e.preventDefault()
    if (a === 'toggle') setPlaying((p) => !p)
    else scrub(Math.min(story.n - 1, Math.max(0, frame + a)))
  }

  return (
    <section id="hero" className="hero" ref={box} aria-label={c.label} data-frame={mod ? frame : undefined} data-running={running}>
      <div className="hero-lead">
        <p>{c.lede}</p>
        <a id="hero-start" className="cta" href={`#${CHAPTERS[0].id}`}>{c.start} →</a>
      </div>
      <div className="instrument" tabIndex={0} onKeyDown={onKey} role="group" aria-label={c.label}>
        <div className="arm-legend">
          <span><i className="key real" /> {t.replay.recordedMotion}</span>
          <span className={beat.twin ? undefined : 'off'}><i className="key sim" /> {t.replay.simulatedMotion}</span>
        </div>
        <div className="hero-grid">
          <div className="hero-stage">
            {mod && (
              <GhostArm r={mod.REPLAY} c={t.replay} frame={frame} delay={beat.delay} peak={frame === story?.peak} twin={beat.twin} compact>
                <p className="keys">{c.fallback}</p>
              </GhostArm>
            )}
          </div>
          <div className="hero-text">
            <p className="keys">{c.step} {at + 1} / {bs.length}</p>
            <h2>{words.name}</h2>
            <p className="gap-readout"><strong className="gap-value">{value}</strong> <span className="gap-label">{words.unit}</span></p>
            <p className="hero-say">{words.text}</p>
            <a id="hero-open" href={`#${beat.chapter}`}>{chapter + 1} · {CHAPTERS[chapter].nav(t)}</a>
          </div>
        </div>
        <div className="transport">
          <button id="hero-play" className="play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
          <input id="hero-cursor" type="range" min={0} max={story ? story.n - 1 : 1} step={1} value={frame} aria-label={t.replay.frame} aria-valuetext={`${frame} · ${words.name}`} onChange={(e) => scrub(Number(e.target.value))} />
          <span>{t.replay.frame} {frame}</span>
        </div>
        <div className="seg hero-steps" role="group" aria-label={c.step}>
          {bs.map((b, i) => <button key={b.id} id={`hero-${b.id}`} aria-pressed={i === at} onClick={() => goTo(i)}>{i + 1} · {c.beats[i].short}</button>)}
        </div>
      </div>
      <p className="hero-caption">{c.caption}</p>
    </section>
  )
}
