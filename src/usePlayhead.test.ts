import { readdirSync as readdir, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CHAPTERS } from './App'
import { keyAction, stepCursor } from './usePlayhead'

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

describe('keyboard', () => {
  it('Right / Left step, Space toggles, other keys pass through', () => {
    expect([keyAction('ArrowRight'), keyAction('ArrowLeft'), keyAction(' '), keyAction('Tab'), keyAction('Enter')])
      .toEqual([1, -1, 'toggle', null, null])
  })
  it('on the timeline slider Up / Down step a frame like Right / Left; off the slider they are left to the page', () => {
    expect([keyAction('ArrowUp', true), keyAction('ArrowDown', true)]).toEqual([1, -1])
    expect([keyAction('ArrowUp'), keyAction('ArrowDown')]).toEqual([null, null])
    expect([keyAction('ArrowRight', true), keyAction('ArrowLeft', true), keyAction(' ', true), keyAction('Home', true)]).toEqual([1, -1, 'toggle', null])
  })
  it('every chapter instrument is focusable and wired to the shared key handler', () => {
    const dir = join(import.meta.dirname, 'chapters')
    const src = readdir(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')
    for (const { id } of CHAPTERS) expect(src, id).toMatch(new RegExp(`id="${id}-instrument"[^>]*tabIndex=\\{0\\}[^>]*onKeyDown=\\{onKey\\}`))
  })
})
