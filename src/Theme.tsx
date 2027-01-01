import { useEffect, useState } from 'react'

export function Theme({ ja }: { ja: boolean }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('study-theme')
      if (saved === 'dark' || saved === 'light') return document.documentElement.dataset.theme || saved
    } catch { /* storage is optional */ }
    return ''
  })
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme
  }, [theme])
  function toggle() {
    const dark = getComputedStyle(document.documentElement).colorScheme === 'dark'
    const next = dark ? 'light' : 'dark'
    setTheme(next)
    try { localStorage.setItem('study-theme', next) } catch { /* private window */ }
  }
  return <button type="button" id="theme" aria-label={ja ? '配色を切り替える' : 'Toggle light and dark'} onClick={toggle}>
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.6"/>
      <path d="M10 2a8 8 0 0 1 0 16Z" fill="currentColor"/>
    </svg>
  </button>
}
