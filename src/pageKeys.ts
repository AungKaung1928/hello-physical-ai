import { useEffect } from 'react'

/** Page-wide keys: Left / Right change the chapter in the order of the links at the end of a chapter (past either end
 * is the home screen, from there Right opens chapter 1), H goes home, L switches the language. `at` is the open
 * chapter, null on the home screen. Returns the new address, 'lang', or null for every other key. */
export function pageKey(key: string, at: number | null, ids: readonly string[]): `#${string}` | 'lang' | null {
  const k = key.toLowerCase()
  if (k === 'l') return 'lang'
  if (k === 'h') return at === null ? null : '#'
  if (k === 'arrowright') return at === null ? `#${ids[0]}` : `#${ids[at + 1] ?? ''}`
  if (k === 'arrowleft') return at === null ? null : `#${ids[at - 1] ?? ''}`
  return null
}

/** A figure, slider or list that has the focus keeps its own keys; Escape takes the focus away from it. */
export function usePageKeys(at: number | null, ids: readonly string[], switchLang: () => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      const el = e.target instanceof HTMLElement ? e.target : null
      if (e.key === 'Escape') { if (el?.closest('.instrument, input, select, textarea')) el.blur(); return }
      if (el?.closest('input, select, textarea')) return
      const to = pageKey(e.key, at, ids)
      if (to === 'lang') switchLang()
      else if (to) location.hash = to
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  })
}
