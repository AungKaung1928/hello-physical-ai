import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { ReplayData } from '../data/replay'
import type { Strings } from '../i18n'
import { shot } from './heroLoop'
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
  /** The home camera uses the peak frame as its time reference. */
  homePeak?: number
  children: ReactNode
}

export function GhostArm({ r, c, frame, delay, peak, lessonGap, twin = true, homePeak, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const [scene, setScene] = useState<ReturnType<typeof createScene>>()
  const [failed, setFailed] = useState(false)
  const [camera, setCamera] = useState<'auto' | 'side' | 'top'>('auto')
  const overhead = homePeak ? shot(frame, homePeak).top === 1 : camera === 'auto' ? peak : camera === 'top'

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
      viewer = createScene(element, r, parts, homePeak && overlay.current ? { peak: homePeak, overlay: overlay.current } : undefined)
      setScene(viewer)
    }
    load(el).catch(fallback)
    return () => {
      cancelled = true
      el.removeEventListener('webglcontextlost', fallback)
      viewer?.dispose()
    }
  }, [r, failed, homePeak])

  useLayoutEffect(() => {
    if (!failed) scene?.update(frame, delay, overhead, twin)
  }, [scene, failed, frame, delay, overhead, twin])

  if (failed) return <div className="arm-fallback">{children}{!homePeak && <p className="keys">{c.fallback}</p>}</div>
  return (
    <div className={homePeak ? 'arm-studio compact' : 'arm-studio'}>
      {!homePeak && <div className="studio-head">
        <span>SO-ARM100</span>
        <div className="seg" role="group" aria-label={c.camera}>
          {(['auto', 'side', 'top'] as const).map(mode =>
            <button key={mode} id={'camera-' + mode} aria-pressed={mode === camera} onClick={() => setCamera(mode)}>{c[mode]}</button>)}
        </div>
      </div>}
      <canvas ref={canvas} role="img" aria-label={c.model} data-ready={!!scene} data-view={overhead ? 'top' : 'side'} />
      {homePeak && <canvas ref={overlay} className="base-angle" hidden={!peak} aria-hidden="true" />}
      {scene && lessonGap !== undefined && <p className="view-lesson" role="status">
        {overhead ? c.fromTop.replace('{gap}', lessonGap.toFixed(2)) : c.fromSide}
      </p>}
      {!scene && <span className="arm-loading">{c.loading3d}</span>}
    </div>
  )
}
