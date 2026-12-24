import { useEffect, useRef, useState } from 'react'
import type { Strings } from '../i18n'
import { GhostArm } from './GhostArm'
import { HERO_DELAY, heroRuns, nextFrame } from './heroLoop'

type Mod = typeof import('../data/replay')
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Ghost Arm on the home screen: the recorded arm and its simulated twin, looping. The episode data and the 3D scene
 * load after the first paint, in their own chunks; the box keeps its size while they load. */
export function HomeHero({ t }: { t: Strings }) {
  const box = useRef<HTMLElement>(null)
  const [mod, setMod] = useState<Mod | null>(null)
  // The hero sits at the top of the home screen, so it starts as on screen; the observer only pauses it once scrolled away.
  const [onScreen, setOnScreen] = useState(true)
  const [tabHidden, setTabHidden] = useState(() => typeof document !== 'undefined' && document.hidden)
  const [frame, setFrame] = useState(0)
  const reduced = reducedMotion()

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
    import('../data/replay').then((m) => { if (live) { setMod(m); if (reducedMotion()) setFrame(m.worstMoment(HERO_DELAY).frame) } })
    return () => { live = false }
  }, [])

  const running = !!mod && heroRuns(onScreen, tabHidden, reduced)
  useEffect(() => {
    if (!mod || !running) return
    const n = mod.REPLAY.real_deg.length
    const id = setInterval(() => setFrame((f) => nextFrame(f, n)), 1000 / mod.REPLAY.fps)
    return () => clearInterval(id)
  }, [mod, running])

  return (
    <section id="hero" className="hero" ref={box} aria-label={t.hero.label} data-frame={mod ? frame : undefined} data-running={running}>
      <div className="hero-stage">
        {mod && (
          <GhostArm r={mod.REPLAY} c={t.replay} frame={frame} delay={HERO_DELAY} peak={false} compact>
            <p className="keys">{t.hero.fallback}</p>
          </GhostArm>
        )}
      </div>
      <p className="hero-caption">
        {t.hero.caption} <a id="hero-open" href="#replay">{t.hero.open}</a>
      </p>
    </section>
  )
}
