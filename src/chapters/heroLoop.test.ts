import { describe, expect, it } from 'vitest'
import app from '../App.tsx?raw'
import { CHAPTERS } from '../App'
import index from './ChapterIndex.tsx?raw'
import { PARTS, RESULT } from './ChapterIndex'
import hero from './HomeHero.tsx?raw'
import { DELAYS, REPLAY, gapTrack, worstMoment } from '../data/replay'
import { STRINGS } from '../i18n'
import { HERO_DELAY, HOLD, beatAt, beats, heroRuns, nextTick, restFrame } from './heroLoop'

const n = REPLAY.real_deg.length
const { frame: peak, gap, joint } = worstMoment(HERO_DELAY)
const bs = beats(peak)

describe('home hero loop', () => {
  it('runs only on screen, in a shown tab, while playing', () => {
    expect(heroRuns(true, false, true)).toBe(true)
    expect([heroRuns(false, false, true), heroRuns(true, true, true), heroRuns(true, false, false)]).toEqual([false, false, false])
  })
  it('shows every frame once per loop and waits only on the largest gap and at the end', () => {
    const seen = new Map<number, number>()
    let s = { frame: 0, held: 0 }
    do { seen.set(s.frame, (seen.get(s.frame) ?? 0) + 1); s = nextTick(s, n, peak) } while (s.frame !== 0)
    expect(seen.size).toBe(n)
    for (const [f, k] of seen) expect(k, `frame ${f}`).toBe(f === peak ? HOLD.peak + 1 : f === n - 1 ? HOLD.end + 1 : 1)
  })
  it('uses a delay the episode file has, the one chapter 2 opens on', () => {
    expect(HERO_DELAY).toBe(DELAYS.at(-1))
  })
})

describe('home hero story', () => {
  it('the four steps cover the episode in order, and each links to a chapter', () => {
    expect(bs.map((b) => b.from)).toEqual(bs.map((b) => b.from).sort((a, b) => a - b))
    expect(bs[0].from).toBe(0)
    expect(bs.at(-1)!.from).toBeLessThan(n)
    for (const b of bs) expect(CHAPTERS.map((c) => c.id)).toContain(b.chapter)
    expect(bs[0].chapter).toBe(CHAPTERS[0].id)
  })
  it('the delay step ends on the largest gap, a base rotation, so the view from above shows it', () => {
    expect(beatAt(bs, peak)).toBe(2)
    expect(beatAt(bs, peak + 1)).toBe(3)
    expect(restFrame(bs, 2, n)).toBe(peak)
    expect(restFrame(bs, 3, n)).toBe(n - 1)
    expect(gapTrack(HERO_DELAY)[peak]).toBe(gap)
    expect(Math.max(...gapTrack(HERO_DELAY))).toBe(gap)
    expect(joint).toBe(0)
  })
  it('the simulator was fitted on other episodes than the one shown, as the text says', () => {
    expect(REPLAY.train_episodes.length).toBeGreaterThan(0)
    expect(REPLAY.train_episodes).not.toContain(REPLAY.episode)
  })
  it('has one text per step in both languages', () => {
    for (const l of ['en', 'ja'] as const) expect(STRINGS[l].hero.beats).toHaveLength(bs.length)
  })
})

describe('chapter list on the home screen', () => {
  it('shows a result for every chapter; only chapter 2 waits for its episode file', () => {
    expect(Object.keys(RESULT)).toEqual(CHAPTERS.map((c) => c.id))
    expect(Object.entries(RESULT).filter(([, v]) => v === null).map(([k]) => k)).toEqual(['replay'])
    for (const v of Object.values(RESULT)) if (v) expect(v).not.toMatch(/NaN|undefined/)
  })
  it('has a heading for every part and starts at chapter 1', () => {
    expect(PARTS[0]).toBe(0)
    for (const l of ['en', 'ja'] as const) expect(STRINGS[l].home.parts).toHaveLength(PARTS.length)
  })
  it('pins the numbers on screen', () => {
    expect(Object.values(RESULT)).toEqual(['0.370° → 0.294°', null, '20 / 20', '0.93 → 0.70', '0.75 → 0.64', '4 / 6', '0.35 – 0.44 ms', '0.102 → 0.036', '0.27 %', '×1.50 / ×0.97', '33, 35, 33 / 270', '0.06 → 0.38'])
  })
})

describe('home hero wiring', () => {
  it('the episode data is not imported statically (it stays out of the first chunk)', () => {
    for (const src of [hero, app, index]) expect(src).not.toMatch(/import (?!type)[^\n]*from '\.\.?\/data\/replay'/)
    expect(hero).toContain("import('../data/replay')")
  })
  it('the app shows the hero and the chapter list on the home screen only', () => {
    expect(app).toContain('{home ? <main><HomeHero t={t} /><ChapterIndex t={t} /></main> : <>')
  })
})
