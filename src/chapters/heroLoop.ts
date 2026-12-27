// Home-screen Ghost Arm: one recorded episode, told in four steps. Pure pieces, unit-tested in heroLoop.test.ts.

/** Command delay of the simulated twin in step 3, in frames: the delay chapter 2 opens on. */
export const HERO_DELAY = 5
/** Ticks the loop waits on the largest gap and on the last frame (one tick = one episode frame, 30 a second). */
export const HOLD = { peak: 90, end: 150 }

export type Beat = { id: 'record' | 'copy' | 'delay' | 'learn'; from: number; delay: number; twin: boolean; chapter: string }

/** The four steps. Step 3 ends on the frame with the largest joint gap, step 4 starts right after it. */
export const beats = (peak: number): Beat[] => [
  { id: 'record', from: 0, delay: 0, twin: false, chapter: 'real2sim' },
  { id: 'copy', from: 110, delay: 0, twin: true, chapter: 'real2sim' },
  { id: 'delay', from: 230, delay: HERO_DELAY, twin: true, chapter: 'replay' },
  { id: 'learn', from: peak + 1, delay: HERO_DELAY, twin: true, chapter: 'imitation' },
]
export const beatAt = (bs: Beat[], frame: number) => bs.findLastIndex((b) => frame >= b.from)

/** Frame a step rests on when nothing moves (reduced motion): its last one. */
export const restFrame = (bs: Beat[], i: number, n: number) => (i + 1 < bs.length ? bs[i + 1].from : n) - 1

/** The loop runs only while it is playing, the hero is on screen and the tab is shown. */
export const heroRuns = (onScreen: boolean, tabHidden: boolean, playing: boolean) => onScreen && !tabHidden && playing

export type Tick = { frame: number; held: number }
/** One tick of the endless loop over n frames: it waits on the largest gap and on the last frame. */
export function nextTick({ frame, held }: Tick, n: number, peak: number): Tick {
  const wait = frame === peak ? HOLD.peak : frame === n - 1 ? HOLD.end : 0
  return held < wait ? { frame, held: held + 1 } : { frame: (frame + 1) % n, held: 0 }
}
