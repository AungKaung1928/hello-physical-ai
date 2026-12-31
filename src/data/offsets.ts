import raw from './offsets.json'
import { SPREAD } from './spread'

/** Two new fits of the pick-and-place servo with joint offsets that fit the videos better (so-arm100-sim, correction of 2026-12-31). */
export const OFFSETS = raw
const { rest, middle } = raw.rows
/** Factors of the simulator value, in the order the text names them. */
export const refitFriction = [rest, middle].map((r) => r.frictionloss / SPREAD.nominal.frictionloss)
export const refitKp = [rest, middle].map((r) => r.kp / SPREAD.nominal.kp)
export const correctedOn = raw.date.split('-')
