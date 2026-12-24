import { useEffect, useRef, useState } from 'react'

/** Arrow-key step: from a fractional cursor, go to the next (d > 0) or previous whole frame, clamped to 0..last. */
export function stepCursor(x: number, d: number, last: number): number {
  const n = d > 0 ? Math.floor(x + 1e-6) + 1 : Math.ceil(x - 1e-6) - 1
  return Math.min(last, Math.max(0, n))
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Shared time cursor 0..last that plays on mount. Reduced motion: still frame at `last`, no autoplay. */
/** Keys every chapter instrument answers: Right / Left step one frame, Space plays or pauses.
 * On the timeline slider itself Up / Down step one frame too: a range input moves on all four arrows, and its own
 * step (0.01 of a frame, for smooth playback) would make Up / Down look dead. Elsewhere Up / Down scroll the page. */
export function keyAction(key: string, onSlider = false): 1 | -1 | 'toggle' | null {
  if (onSlider && (key === 'ArrowUp' || key === 'ArrowDown')) return key === 'ArrowUp' ? 1 : -1
  return key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : key === ' ' ? 'toggle' : null
}

export function usePlayhead(last: number, speed: number, pauseAt = last) {
  const [cursor, setCursor] = useState(() => (reduced() ? last : 0))
  const [playing, setPlaying] = useState(() => !reduced())
  const prev = useRef<number | null>(null)

  // setInterval, not requestAnimationFrame: headless Chrome's virtual time (scripts/verify.mjs) barely runs rAF frames.
  useEffect(() => {
    if (!playing) { prev.current = null; return }
    const id = setInterval(() => {
      const now = performance.now()
      const dt = prev.current == null ? 0 : (now - prev.current) / 1000
      prev.current = now
      setCursor((x) => {
        const n = x + dt * speed
        const stop = x < pauseAt ? pauseAt : last
        if (n >= stop) { setPlaying(false); return stop }
        return n
      })
    }, 16)
    return () => clearInterval(id)
  }, [playing, last, speed, pauseAt])

  const step = (d: number) => { setPlaying(false); setCursor((x) => stepCursor(x, d, last)) }
  const toggle = () => { if (!playing && cursor >= last) setCursor(0); setPlaying((p) => !p) }
  const scrub = (v: number) => { setPlaying(false); setCursor(v) }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === ' ' && e.target instanceof HTMLButtonElement) return
    const a = keyAction(e.key, e.target instanceof HTMLInputElement && e.target.type === 'range')
    if (a === null) return
    e.preventDefault()
    if (a === 'toggle') toggle()
    else step(a)
  }
  return { cursor, playing, toggle, scrub, onKey }
}
