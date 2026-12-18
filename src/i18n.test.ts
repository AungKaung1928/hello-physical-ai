import { describe, expect, it } from 'vitest'
import { LANGS, STRINGS } from './i18n'

const leaves = (v: unknown, p = ''): [string, string][] =>
  typeof v === 'string' ? [[p, v]] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => leaves(x, `${p}.${k}`)) : []
// Digits (a lone 1 is ignored: Japanese counters add it for "one") and identifiers like Elbow / MuJoCo must survive translation unchanged.
const tokens = (s: string) => [...(s.match(/\d+(?:\.\d+)?/g) ?? []).filter((d) => d !== '1'), ...(s.match(/\b(?:Elbow|MuJoCo|SO-ARM100|Space)\b/g) ?? [])].sort().join(' ')

describe('i18n', () => {
  const en = leaves(STRINGS.en)
  it.each(LANGS.filter((l) => l !== 'en'))('%s has every key and no extra key', (l) => {
    expect(leaves(STRINGS[l]).map(([p]) => p)).toEqual(en.map(([p]) => p))
  })
  it.each(LANGS.filter((l) => l !== 'en'))('%s keeps numbers and names', (l) => {
    const other = new Map(leaves(STRINGS[l]))
    expect(en.filter(([p, s]) => tokens(s) !== tokens(other.get(p)!)).map(([p]) => p)).toEqual([])
  })
  it('no string is empty or left in English by accident', () => {
    for (const l of LANGS) for (const [p, s] of leaves(STRINGS[l])) expect(s.trim(), `${l}${p}`).not.toBe('')
    const enMap = new Map(en)
    const same = leaves(STRINGS.ja).filter(([p, s]) => s === enMap.get(p) && !/^[\w\s·/:.+-]+$/.test(s)).map(([p]) => p)
    expect(same).toEqual([])
  })
  it('ja stays in plain form (だ/である), no です/ます sentence endings', () => {
    const polite = leaves(STRINGS.ja).filter(([, s]) => /(?:ます|ました|ません|です|でした)(?:[。？、]|$)/.test(s)).map(([p]) => p)
    expect(polite).toEqual([])
  })
})

// A check question that says "switch to X" must name X exactly as the toggle shows it.
describe('check questions name the toggles on screen', () => {
  it.each(LANGS)('%s', (l) => {
    const s = STRINGS[l]
    expect(s.language.check).toContain(s.language.tasks.noReach)
    expect(s.edge.check).toContain(s.edge.stat.p99.split(/ ?[(（]/)[0])
    expect(s.drab.check).toContain('B → D') // DrAB.tsx PAIRS.bd button label
  })
})

// The ch 8 check compares two rates whose gap is inside the seed spread (language.test.ts): the text must say so.
describe('the ch 8 check does not claim beyond the spread', () => {
  it.each([['en', 'inside the seed spread'], ['ja', 'シードのばらつきの範囲内']] as const)('%s', (l, words) => {
    expect(STRINGS[l].language.check).toContain(words)
  })
})
