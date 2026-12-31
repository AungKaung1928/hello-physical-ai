import raw from './offsets.json'
import { SPREAD } from './spread'

/** Two new fits of the pick-and-place servo with joint offsets that fit the videos better (so-arm100-sim, correction of 2026-12-31). */
export const OFFSETS = raw
const { rest, middle } = raw.rows
/** Factors of the simulator value, in the order the text names them. */
export const refitFriction = [rest, middle].map((r) => r.frictionloss / SPREAD.nominal.frictionloss)
export const refitKp = [rest, middle].map((r) => r.kp / SPREAD.nominal.kp)
/** How many of the 20 single-episode fits lie above the default friction range. */
export const refitAbove = [rest, middle].map((r) => r.episode_frictionloss.filter((x) => x / SPREAD.nominal.frictionloss > SPREAD.dr.default.frictionloss[1]).length)
export const correctedOn = raw.date.split('-')
