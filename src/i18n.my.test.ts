import { describe, expect, it } from 'vitest'
import { STRINGS } from './i18n'

// Burmese register rule from the author's earlier study app (robotics-101 scripts/my-glossary.json, version 2):
// plain spoken Burmese for beginners, never the literary forms below; နဲ့ not နှင့်, က not မှ (from), ကို not သို့.
const BANNED = ['သည်', 'သည့်', '၏', '၌', '၍', 'သော', '၎င်း', 'နှင့်', 'သို့', 'ခြင်း', 'တွင်']
const ALLOW = ['သည်းခံ', 'ဧည့်သည်', 'ကုန်သည်', 'ဆိုသော်လည်း', 'တွင်း']
// Same glossary, tier B: everyday loanwords are written in Burmese script, never in Latin.
const LOANWORDS: Record<string, string> = { remote: 'ရီမုတ်', robot: 'စက်ရုပ်', sensor: 'ဆင်ဆာ', camera: 'ကင်မရာ', computer: 'ကွန်ပျူတာ',
  software: 'ဆော့ဖ်ဝဲ', motor: 'မော်တာ', battery: 'ဘက်ထရီ', simulator: 'ဆင်မျူလေတာ', program: 'ပရိုဂရမ်', code: 'ကုဒ်', laptop: 'လက်ပ်တော့' }

const leaves = (v: unknown, p = ''): [string, string][] =>
  typeof v === 'string' ? [[p, v]] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => leaves(x, `${p}.${k}`)) : []

describe('Burmese register', () => {
  it('uses no literary forms', () => {
    const bad = leaves(STRINGS.my).flatMap(([p, s0]) => {
      const s = ALLOW.reduce((acc, a) => acc.split(a).join(''), s0)
      return BANNED.filter((b) => s.includes(b)).map((b) => `${p}: ${b}`)
    })
    expect(bad).toEqual([])
  })
  it('writes glossary loanwords in Burmese script', () => {
    const bad = leaves(STRINGS.my).flatMap(([p, s]) =>
      Object.entries(LOANWORDS).filter(([en]) => new RegExp(`\\b${en}\\b`, 'i').test(s)).map(([en, my]) => `${p}: ${en} -> ${my}`))
    expect(bad).toEqual([])
  })
  it('uses the same UI verbs as the earlier app', () => {
    expect(STRINGS.my.play).toBe('ဖွင့်')
    expect(STRINGS.my.pause).toBe('ခဏရပ်')
    expect(STRINGS.my.keys).toContain('တစ်ဆင့်ချင်း') // Step
    expect(STRINGS.my.keys).toContain(`Space: ${STRINGS.my.play}`)
  })
})
