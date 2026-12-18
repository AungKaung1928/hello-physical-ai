import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LANGS, STRINGS } from '../i18n'
import { EXPERT, settings } from '../data/expert'
import { Seeds } from './Seeds'
import { Imitation } from './Imitation'
import { Body, DrAB } from './DrAB'
import { ACT } from '../data/act'
import { CELLS, DRBD, paired } from '../data/drab'

// Every chapter with physics buttons says what the selected cell changes, so a reader who lands on it by link sees it too.
describe('physics buttons show the selected cell settings', () => {
  it.each([['seeds', Seeds, 'small'], ['imitation', Imitation, 'laggy'], ['drab', DrAB, 'laggy']] as const)('%s', (_, View, cell) => {
    const html = renderToString(createElement(View, { t: STRINGS.en })).replace(/<!-- -->/g, '')
    expect(html).toContain(`${cell} = ${EXPERT.overrides[cell]}`.replace(/"/g, '&quot;'))
  })
})

describe('nominal has no override, so it says so in words', () => {
  it.each(LANGS)('%s', (l) => {
    expect(EXPERT.overrides.nominal).toBe('{}')
    expect(settings('nominal', STRINGS[l])).toBe(STRINGS[l].noChange)
    expect(settings('laggy', STRINGS[l])).toBe(EXPERT.overrides.laggy)
  })
})

describe('every physics button has a settings entry', () => {
  it.each([['seeds', EXPERT.physics.slice(1)], ['imitation', ACT.physics.slice(1)], ['drab', CELLS]] as const)('%s', (_, keys) => {
    for (const k of keys) expect(EXPERT.overrides[k], k).toBeTypeOf('string')
  })
})

// The B -> D view draws D's own seeds, labels, t threshold and source (DrAB keeps the pair choice above Body).
describe('the B -> D comparison renders from dr_bd.json', () => {
  it.each(LANGS)('%s', (l) => {
    const t = STRINGS[l]
    const html = renderToString(createElement(Body, { t, pair: 'bd', setPair: () => {}, cellId: 'laggy', setCellId: () => {} })).replace(/<!-- -->/g, '')
    const p = paired('laggy', DRBD)
    for (const s of [`B · ${t.drab.armB}`, `D · ${t.drab.armD}`, 'D − B', `D = ${t.drab.dNote}`.replace(/'/g, '&#x27;'), `${p.t.toFixed(2)} (|t| ≥ ${DRBD.t_crit_p05.toFixed(2)})`, DRBD._source.commit.slice(0, 7)])
      expect(html, s).toContain(s)
    expect(html).toContain(`${p.bAhead} / ${DRBD.train_seeds.length}`)
  })
})
