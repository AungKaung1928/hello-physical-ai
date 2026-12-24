// Home-screen Ghost Arm: a compact loop of the chapter 2 replay. Pure pieces, unit-tested in heroLoop.test.ts.

/** Command delay of the simulated twin in the hero, in frames: the delay chapter 2 opens on. */
export const HERO_DELAY = 5

/** The loop runs only while the hero is on screen, the tab is shown and the reader has not asked for reduced motion. */
export const heroRuns = (onScreen: boolean, tabHidden: boolean, reducedMotion: boolean) => onScreen && !tabHidden && !reducedMotion

/** Next frame of an endless loop over n frames. */
export const nextFrame = (frame: number, n: number) => (frame + 1) % n
