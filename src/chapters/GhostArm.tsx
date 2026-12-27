import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ReplayData } from '../data/replay'
import type { Strings } from '../i18n'
import type { createScene } from './armScene'

type Props = {
  r: ReplayData
  c: Strings['replay']
  frame: number
  delay: number
  peak: boolean
  lessonGap?: number
  /** false = the recorded arm alone. */
  twin?: boolean
  /** Home-screen version: no camera buttons, no lesson line. */
  compact?: boolean
  children: ReactNode
}

export function GhostArm({ r, c, frame, delay, peak, lessonGap, twin = true, compact, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [scene, setScene] = useState<ReturnType<typeof createScene>>()
  const [failed, setFailed] = useState(false)
  const [camera, setCamera] = useState<'auto' | 'side' | 'top'>('auto')
  const overhead = camera === 'auto' ? peak : camera === 'top'

  useEffect(() => {
    const el = canvas.current
    if (!el || failed) return
    let cancelled = false
    let viewer: ReturnType<typeof createScene> | undefined
    const fallback = () => { if (!cancelled) setFailed(true) }
    el.addEventListener('webglcontextlost', fallback)
    async function load(element: HTMLCanvasElement) {
      if (!element.getContext('webgl2', { antialias: true, alpha: true })) return fallback()
      const { loadArm, createScene } = await import('./armScene')
      if (cancelled) return
      const parts = await loadArm(r)
      if (cancelled) return
      viewer = createScene(element, r, parts)
      setScene(viewer)
    }
    load(el).catch(fallback)
    return () => {
      cancelled = true
      el.removeEventListener('webglcontextlost', fallback)
      viewer?.dispose()
    }
  }, [r, failed])

  useEffect(() => {
    if (!failed) scene?.update(frame, delay, overhead, twin)
  }, [scene, failed, frame, delay, overhead, twin])

  if (failed) return <div className="arm-fallback">{children}{!compact && <p className="keys">{c.fallback}</p>}</div>
  return (
    <div className={compact ? 'arm-studio compact' : 'arm-studio'}>
      <div className="studio-head">
        <span>SO-ARM100</span>
        {!compact && <div className="seg" role="group" aria-label={c.camera}>
          {(['auto', 'side', 'top'] as const).map(mode =>
            <button key={mode} id={'camera-' + mode} aria-pressed={mode === camera} onClick={() => setCamera(mode)}>{c[mode]}</button>)}
        </div>}
      </div>
      <canvas ref={canvas} role="img" aria-label={c.model} data-ready={!!scene} data-view={overhead ? 'top' : 'side'} />
      {scene && lessonGap !== undefined && <p className="view-lesson" role="status">
        {overhead ? c.fromTop.replace('{gap}', lessonGap.toFixed(2)) : c.fromSide}
      </p>}
      {!scene && <span className="arm-loading">{c.loading3d}</span>}
    </div>
  )
}
