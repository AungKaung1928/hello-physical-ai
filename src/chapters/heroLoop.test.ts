import { describe, expect, it } from 'vitest'
import app from '../App.tsx?raw'
import ghost from './GhostArm.tsx?raw'
import hero from './HomeHero.tsx?raw'
import { DELAYS, REPLAY, worstMoment } from '../data/replay'
import { HERO_DELAY, heroRuns, nextFrame } from './heroLoop'

describe('home hero loop', () => {
  it('runs only on screen, in a shown tab, without reduced motion', () => {
    expect(heroRuns(true, false, false)).toBe(true)
    expect([heroRuns(false, false, false), heroRuns(true, true, false), heroRuns(true, false, true)]).toEqual([false, false, false])
  })
  it('loops over every frame of the episode and wraps to the start', () => {
    const n = REPLAY.real_deg.length
    expect(nextFrame(0, n)).toBe(1)
    expect(nextFrame(n - 1, n)).toBe(0)
  })
  it('uses a delay the episode file has, the one chapter 2 opens on', () => {
    expect(DELAYS).toContain(HERO_DELAY)
    expect(HERO_DELAY).toBe(DELAYS.at(-1))
  })
  it('the reduced-motion still frame is a real frame of the episode', () => {
    const f = worstMoment(HERO_DELAY).frame
    expect(f).toBeGreaterThan(0)
    expect(f).toBeLessThan(REPLAY.real_deg.length)
  })
})

describe('home hero wiring', () => {
  it('the episode data is not imported statically by the hero or the app (it stays out of the first chunk)', () => {
    for (const src of [hero, app]) expect(src).not.toMatch(/import (?!type)[^\n]*from '\.\.?\/data\/replay'/)
    expect(hero).toContain("import('../data/replay')")
  })
  it('the app shows the hero on the home screen only, before the chapter list', () => {
    expect(app).toMatch(/\{home && <HomeHero t=\{t\} \/>\}\s*<nav/)
  })
  it('compact Ghost Arm has no camera buttons, so the hero adds one tab stop only: its link', () => {
    expect(ghost).toContain('{!compact && <div className="seg"')
    expect(hero.match(/<a |<button|tabIndex/g)).toEqual(['<a '])
  })
})
