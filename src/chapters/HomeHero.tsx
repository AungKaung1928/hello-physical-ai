import { Twin, type View } from './Twin'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CHAPTERS } from '../App'
import { ACT } from '../data/act'
import type { Strings } from '../i18n'
import { keyAction } from '../usePlayhead'
import { GhostArm } from './GhostArm'
import { HERO_DELAY, beatAt, beats, heroRuns, nextTick, restFrame, shot, tickDuration, transition, type Tick } from './heroLoop'

type Mod = typeof import('../data/replay')
const modes: View[] = ['split','overlay','top','guide']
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
  const [view, setView] = useState<View>('split')
  const tour = view === 'tour'
  const guide = view === 'guide'
  const [frame, setFrame] = useState(0)
  const clock = useRef<Tick>({ frame: 0, held: 0 })
  const put = useCallback((f: number) => {
    clock.current = { frame: f, held: 0 }
    setFrame(f)
  }, [])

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
  }, [put])

  const story = useMemo(() => {
    if (!mod) return null
    const peak = mod.worstMoment(HERO_DELAY).frame
    const base = [mod.REPLAY.real_deg, mod.REPLAY.sim_by_delay[HERO_DELAY].deg].map(track => track.map(row => row[0]))
    const lo = Math.min(...base.flat()), hi = Math.max(...base.flat())
    const curves = base.map(track => track.map((angle, i) => `${i},${(1 + 36 * (hi - angle) / (hi - lo)).toFixed(2)}`).join(' '))
    return { peak, n: base[0].length, bs: beats(peak), base, curves, error: mod.meanErr(0) }
  }, [mod])
  const running = !!story && heroRuns(onScreen, tabHidden, playing)
  useEffect(() => {
    if (!mod || !story || !running) return
    // Use elapsed time for playback, but render only real episode samples.
    let last = performance.now(), elapsed = 0
    const id = setInterval(() => {
      const now = performance.now()
      elapsed += Math.min(now - last, 100)
      last = now
      let tick = clock.current
      let duration = tickDuration(tick.frame, story.peak, mod.REPLAY.fps)
      while (elapsed >= duration) {
        elapsed -= duration
        tick = nextTick(tick, story.n, story.peak)
        duration = tickDuration(tick.frame, story.peak, mod.REPLAY.fps)
      }
      if (tick.frame !== clock.current.frame) setFrame(tick.frame)
      clock.current = tick
    }, 16)
    return () => clearInterval(id)
  }, [mod, story, running])

  const c = t.hero
  const bs = story?.bs ?? beats(1)
  const at = tour ? (story ? beatAt(bs, frame) : 0) : guide ? 0 : 2
  const beat = bs[at], words = c.beats[at]
  const chapter = CHAPTERS.findIndex((x) => x.id === beat.chapter)
  const lift = [ACT.cells.nominal, ACT.cells.laggy].map((x) => x.success_rate.toFixed(2)).join(' → ')
  const delay = beat.id === 'delay'
  const split = tour && story ? shot(frame, story.peak).split : 0
  const angles = story?.base.map(track => track[frame])
  const value = !story || !angles ? '–' : {
    record: String(story.n),
    copy: `${story.error.toFixed(3)}°`,
    delay: `${Math.abs(angles[0] - angles[1]).toFixed(2)}°`,
    learn: lift,
  }[beat.id]

  const scrub = (f: number) => { setPlaying(false); put(f) }
  const goTo = (i: number) => {
    if (!story) return
    setView('tour')
    if (still || !playing) put(restFrame(bs, i, story.n))
    else put([0, bs[1].from + transition.split, bs[2].from + transition.merge, story.peak + transition.return][i])
  }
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
        <div className="views" role="group" aria-label={t.replay.camera}>
          {modes.map((mode,i) =>
            <button key={mode} id={'view-'+mode} aria-pressed={view===mode} onClick={()=>setView(mode)}>{c.views[i]}</button>)}
          <button id="peak" disabled={!story} onClick={()=>{if (story) {setView('top'); scrub(story.peak)}}}>{c.peak} ↗</button>
        </div>
        <div className="seg hero-steps" role="group" aria-label={c.step}>
          <span>{c.tour}</span>
          {bs.map((b, i) => <button key={b.id} id={`hero-${b.id}`} aria-pressed={tour && i === at} onClick={() => goTo(i)}>{i + 1} · {c.beats[i].short}</button>)}
        </div>
        <div className="hero-stage">
          <div className="hero-panels" style={{ opacity: split }} />
          <div className="hero-labels">
            {[c.recorded, c.simulated].map((name, i) => (i === 0 || beat.twin) && (
              <span key={name}><i className={i ? 'key sim' : 'key real'} />{name}
                {delay && angles && <b>{angles[i].toFixed(2)}°</b>}
              </span>
            ))}
          </div>
          {mod && story && (tour ?
            <GhostArm r={mod.REPLAY} c={t.replay} frame={frame} delay={beat.delay} peak={frame === story.peak} twin={beat.twin} homePeak={story.peak}>
              <p className="keys">{c.fallback}</p>
            </GhostArm> : <Twin r={mod.REPLAY} frame={frame} view={view} label={guide ? c.recorded : c.label}/>
          )}
        </div>
        <div className="hero-text">
          <span className="mode-title">{tour ? c.tour : c.views[modes.indexOf(view)]}</span>
          <div className="hero-stat"><strong>{value}</strong><span>{words.unit}</span></div>
          <div><h2>{words.name}</h2><p>{words.text}</p></div>
        </div>
        <div className="transport">
          <button id="hero-play" className="play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? t.pause : t.play}>{playing ? '❚❚' : '▶'}</button>
          <div className="hero-track">
            {story && delay && <svg role="img" aria-label={c.curves} viewBox={`0 0 ${story.n - 1} 38`} preserveAspectRatio="none">
              {story.curves.map((points, i) => <polyline key={i} points={points} />)}
              <line x1={frame} x2={frame} y1="0" y2="38" />
            </svg>}
            <input id="hero-cursor" type="range" min={0} max={story ? story.n - 1 : 1} step={1} value={frame} aria-label={t.replay.frame} aria-valuetext={`${frame} · ${words.name}`} onChange={(e) => scrub(Number(e.target.value))} />
          </div>
          <span>{t.replay.frame} {frame}</span>
        </div>
      </div>
      <div className="hero-caption"><span>{c.caption}</span>
        <a id="hero-open" href={`#${beat.chapter}`}>{chapter + 1} · {CHAPTERS[chapter].nav(t)} →</a>
      </div>
      <p className="hero-caption"><a id="hero-note" href="#replay">{c.note} →</a></p>
    </section>
  )
}
