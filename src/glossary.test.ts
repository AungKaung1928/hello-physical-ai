import { describe, expect, it } from 'vitest'
import { CHAPTERS } from './App'
import { LANGS, STRINGS, type Lang } from './i18n'

// A term must be explained in the first text that uses it, in reading order (chapters in App order, intro before check).
// Titles and the chapter list are headings, never definitions, so they are left out.
// [term, how its definition looks]: a bracket right after it, or the long name with the short form in brackets.
const B = '[(（]'
const TERMS: Record<Lang, [string, RegExp][]> = {
  en: [['policy', new RegExp(`policy ${B}|policy is`, 'i')], ['ORT', /Runtime \(ORT\)/], ['DR', /randomization \(DR\)/i], ['held-out', /held-out \S+ \(/i]],
  ja: [['方策', new RegExp(`方策${B}`)], ['ORT', /Runtime（ORT）/], ['DR', /ランダム化（DR）/], ['ホールドアウト', /ホールドアウトの\S+?（/]],
  my: [['policy', new RegExp(`policy ${B}|policy ဆိုတာ`, 'i')], ['ORT', /Runtime \(ORT\)/], ['DR', /randomization \(DR\)/i], ['held-out', /held-out \S+ \S+ \(/i]],
}

describe('a term is explained the first time a reader meets it', () => {
  it.each(LANGS)('%s', (l) => {
    const texts = CHAPTERS.flatMap((ch) => {
      const c = STRINGS[l][ch.id as keyof (typeof STRINGS)['en']] as { intro: string; check: string }
      return [c.intro, c.check]
    })
    const bad = TERMS[l].filter(([term, def]) => {
      const first = texts.find((s) => new RegExp(`(?<![A-Za-z])${term}(?![A-Za-z])`, 'i').test(s))
      return !first || !def.test(first)
    }).map(([term]) => term)
    expect(bad).toEqual([])
  })
})
