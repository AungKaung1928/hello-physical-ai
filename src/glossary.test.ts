import { describe, expect, it } from 'vitest'
import { CHAPTERS } from './App'
import { LANGS, STRINGS, type Lang } from './i18n'

// A term must be explained in the first text that uses it, in reading order (chapters in App order, intro before check).
// Titles and the chapter list are headings, never definitions, so they are left out.
// [term, how its definition looks]: a bracket right after it, or the long name with the short form in brackets.
const B = '[(（]'
// Same form in every language (only the bracket width differs).
const SHARED: [string, RegExp][] = [
  ['kp', /\(kp\)|（kp）/], ['frictionloss', new RegExp(`${B}frictionloss:`)], ['ACT', new RegExp(`ACT ?${B}Action Chunking`)], ['FiLM', /FiLM =/], ['Jetson', new RegExp(`Jetson ?${B}`)], ['MiniLM', /MiniLM =/], ['hash', /hash =/], ['MuJoCo', /MuJoCo \(a physics|シミュレータ MuJoCo|ဆင်မျူလေတာ MuJoCo/],
]
const TERMS: Record<Lang, [string, RegExp][]> = {
  en: [['policy', new RegExp(`policy ${B}|policy is`, 'i')], ['ORT', /Runtime \(ORT\)/], ['DR', /randomization \(DR\)/i], ['held-out', /held-out \S+ \(/i], ['cell', /cell \(/i], ['standard error', /standard error \(/i], ['fine-tuned', /fine-tuned \(/], ['nominal', /nominal physics \(/], ['behaviour cloning', /behaviour cloning: /], ...SHARED],
  ja: [['方策', new RegExp(`方策${B}`)], ['ORT', /Runtime（ORT）/], ['DR', /ランダム化（DR）/], ['ホールドアウト', /ホールドアウトの\S+?（/], ['セル', /セル（/], ['標準誤差', /標準誤差（/], ['ファインチューニング', /ファインチューニング（/], ['行動模倣', /行動模倣で学習した: /], ...SHARED],
  my: [['policy', new RegExp(`policy ${B}|policy ဆိုတာ`, 'i')], ['ORT', /Runtime \(ORT\)/], ['DR', /randomization \(DR\)/i], ['held-out', /held-out \S+ \S+ \(/i], ['cell', /cell \S+ \(/i], ['standard error', /standard error \(/i], ['fine-tune', /fine-tune \(/], ['nominal', /nominal physics \(/], ['behaviour cloning', /behaviour cloning \S+ \S+: /], ...SHARED],
}

describe('a term is explained the first time a reader meets it', () => {
  it.each(LANGS)('%s', (l) => {
    const texts = CHAPTERS.flatMap((ch) => {
      const c = STRINGS[l][ch.id as keyof (typeof STRINGS)['en']] as { intro: string; check: string }
      return [c.intro, c.check]
    })
    const bad = TERMS[l].filter(([term, def]) => {
      const first = texts.find((s) => new RegExp(`(?<![A-Za-z])${term}(?![A-Za-z])`, term === term.toLowerCase() ? 'i' : '').test(s))
      return !first || !def.test(first)
    }).map(([term]) => term)
    expect(bad).toEqual([])
  })
})

// p50 / p99 first appear in the edge check, which tells the reader to use the stat toggle: the toggle label is the definition.
describe('the edge stat toggle says what p50 and p99 mean', () => {
  it.each(LANGS)('%s', (l) => {
    const { stat } = STRINGS[l].edge as { stat: { p50: string; p99: string } }
    expect(stat.p50).toMatch(new RegExp(`^p50 ?${B}.+`))
    expect(stat.p99).toMatch(new RegExp(`^p99 ?${B}.+`))
  })
})

// The ch 2 toggle names two DR configs; the intro must say what each one is, under the toggle's own name.
describe('the DR toggle names are explained in the intro', () => {
  it.each(LANGS)('%s', (l) => {
    const { intro, dr } = STRINGS[l].spread as { intro: string; dr: Record<string, string> }
    for (const name of Object.values(dr)) expect(intro).toContain(`${name} =`)
  })
})

// Ch 6 compares two DR arms: the intro names each arm with its legend label, and its "chapter N" points at the spread chapter.
describe('the DR A/B intro matches the legend and the chapter order', () => {
  it.each(LANGS)('%s', (l) => {
    const { intro, armA, armB } = STRINGS[l].drab as { intro: string; armA: string; armB: string }
    expect(intro).toContain(armA)
    expect(intro).toContain(armB)
    const n = intro.match(/chapter (\d)|第 (\d) 章|အခန်း (\d)/)!.slice(1).find(Boolean)
    expect(Number(n)).toBe(CHAPTERS.findIndex((c) => c.id === 'spread') + 1)
  })
})

// Ch 7 shows a parity number under a symbolic label; the intro must say what it measures, under the same label.
describe('the edge parity label is explained in the intro', () => {
  it.each(LANGS)('%s', (l) => {
    const { intro, parity } = STRINGS[l].edge as { intro: string; parity: string }
    expect(intro).toContain(`${parity} =`)
  })
})
