import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// WCAG 2.2 contrast (1.4.3 text 4.5:1, 1.4.11 graphics and focus 3:1), computed from the colour tokens in index.css.
const css = readFileSync(join(import.meta.dirname, 'index.css'), 'utf8')
const tokens = (block: string) => Object.fromEntries([...block.matchAll(/--([a-z]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]))
const light = tokens(css.slice(0, css.indexOf('@media')))
const darkBlocks = [...css.matchAll(/:root(?::not\(\[data-theme='light'\]\)|\[data-theme='dark'\])\s*\{([^}]*)\}/g)].map((m) => tokens(m[1]))
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }

describe('colour contrast', () => {
  it('the system-dark and the toggle-dark themes use the same tokens', () => {
    expect(darkBlocks).toHaveLength(2)
    expect(darkBlocks[0]).toEqual(darkBlocks[1])
  })
  for (const [name, t] of [['light', light], ['dark', darkBlocks[0]]] as const)
    for (const bg of ['bg', 'panel']) {
      it(`${name}: text colours reach 4.5:1 on --${bg}`, () => {
        for (const fg of ['text', 'muted', 'worst']) expect(ratio(t[fg], t[bg]), fg).toBeGreaterThanOrEqual(4.5)
      })
      it(`${name}: chart marks and the focus ring reach 3:1 on --${bg}`, () => {
        for (const fg of ['bar', 'focus']) expect(ratio(t[fg], t[bg]), fg).toBeGreaterThanOrEqual(3)
      })
    }
})

describe('dimmed chart rows', () => {
  it('fade the marks only; the row label stays at --muted (opacity 0.35 on text gave 2.2:1)', () => {
    expect(css).not.toMatch(/\.dim\s*\{[^}]*opacity/)
    expect(css).toMatch(/\.dim > :not\(\.jname\)\s*\{[^}]*opacity/)
    expect(css).toMatch(/\.dim \.jname\s*\{[^}]*fill:\s*var\(--muted\)/)
  })
})
