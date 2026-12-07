import { describe, expect, it } from 'vitest'
import { stepCursor } from './usePlayhead'

describe('stepCursor (Left / Right keys)', () => {
  it('moves to the next or previous whole frame from a fractional cursor', () => {
    expect(stepCursor(0.4, 1, 2)).toBe(1)
    expect(stepCursor(1.6, -1, 2)).toBe(1)
  })
  it('from a whole frame, moves exactly one frame', () => {
    expect(stepCursor(1, 1, 2)).toBe(2)
    expect(stepCursor(1, -1, 2)).toBe(0)
  })
  it('float noise just below or above a whole frame does not skip or stick', () => {
    expect(stepCursor(1 - 1e-9, 1, 4)).toBe(2)
    expect(stepCursor(1 + 1e-9, -1, 4)).toBe(0)
  })
  it('clamps at both ends', () => {
    expect(stepCursor(2, 1, 2)).toBe(2)
    expect(stepCursor(0, -1, 2)).toBe(0)
  })
})
