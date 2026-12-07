import { describe, expect, it } from 'vitest'
import { CHAPTERS } from './App'
import { STRINGS } from './i18n'

describe('chapter cross-references', () => {
  it('the DR A/B intro points at the chapter number of the DR coverage chapter', () => {
    const n = CHAPTERS.findIndex((c) => c.id === 'spread') + 1
    expect(STRINGS.en.drab.intro).toContain(`from chapter ${n}.`)
    expect(STRINGS.ja.drab.intro).toContain(`第 ${n} 章`)
    expect(STRINGS.my.drab.intro).toContain(`အခန်း ${n} မှ`)
  })
})
