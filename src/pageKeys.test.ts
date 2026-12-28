import { describe, expect, it } from 'vitest'
import { pageKey } from './pageKeys'

const IDS = ['a', 'b', 'c']

describe('page keys', () => {
  it('Left / Right walk the chapters and end on the home screen', () => {
    expect([pageKey('ArrowRight', 0, IDS), pageKey('ArrowRight', 2, IDS)]).toEqual(['#b', '#'])
    expect([pageKey('ArrowLeft', 1, IDS), pageKey('ArrowLeft', 0, IDS)]).toEqual(['#a', '#'])
  })
  it('on the home screen Right opens chapter 1 and Left does nothing', () => {
    expect([pageKey('ArrowRight', null, IDS), pageKey('ArrowLeft', null, IDS)]).toEqual(['#a', null])
  })
  it('H goes home and L switches the language, with Caps Lock too', () => {
    expect(['h', 'H', 'l', 'L'].map((k) => pageKey(k, 1, IDS))).toEqual(['#', '#', 'lang', 'lang'])
  })
  it('leaves every other key to the browser', () => {
    expect([' ', 'Enter', 'Tab', 'ArrowUp', 'ArrowDown', '1', 'j'].map((k) => pageKey(k, 1, IDS))).toEqual(Array(7).fill(null))
  })
})
