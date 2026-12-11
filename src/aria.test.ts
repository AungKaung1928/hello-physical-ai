import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Screen readers read aria-label text in the page language, so a template label may hold only translated
// strings (${...}), numbers, symbols and the data ids that also appear untranslated on screen.
const DIR = join(__dirname, 'chapters')
const IDS = new Set(['kp', 'frictionloss', 'nominal', 's'])

describe('aria-label templates', () => {
  it('hold no hand-written English words', () => {
    const bad = readdirSync(DIR).filter((f) => f.endsWith('.tsx')).flatMap((f) =>
      [...readFileSync(join(DIR, f), 'utf8').matchAll(/aria-label=\{`([^`]*)`\}/g)].flatMap((m) =>
        (m[1].replace(/\$\{[^}]*\}/g, ' ').match(/[A-Za-z]{2,}|\b[a-z]\b/g) ?? []).filter((w) => !IDS.has(w) && w !== 'ACT').map((w) => `${f}: ${w}`)))
    expect(bad).toEqual([])
  })
})
