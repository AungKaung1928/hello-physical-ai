import { useEffect, useState } from 'react'
import { LANGS, STRINGS, type Lang } from './i18n'
import { Real2Sim } from './chapters/Real2Sim'

function initialLang(): Lang {
  const q = new URLSearchParams(location.search).get('lang')
  if (q && (LANGS as string[]).includes(q)) return q as Lang
  const n = navigator.language.slice(0, 2)
  return (LANGS as string[]).includes(n) ? (n as Lang) : 'en'
}

const LANG_NAME: Record<Lang, string> = { en: 'EN', ja: '日本語', my: 'မြန်မာ' }

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang)
  const t = STRINGS[lang]
  useEffect(() => { document.documentElement.lang = lang; document.title = t.title }, [lang, t.title])
  return (
    <div className="shell">
      <header className="top">
        <div>
          <h1>{t.title}</h1>
          <p className="tagline">{t.tagline}</p>
        </div>
        <div className="langs" role="group" aria-label={t.langLabel}>
          {LANGS.map((l) => (
            <button key={l} id={`lang-${l}`} aria-pressed={l === lang} onClick={() => setLang(l)}>{LANG_NAME[l]}</button>
          ))}
        </div>
      </header>
      <nav aria-label={t.chapters} className="chapters">
        <ol><li><a href="#real2sim" aria-current="page">1 · {t.ch1.nav}</a></li></ol>
      </nav>
      <main><Real2Sim t={t} /></main>
    </div>
  )
}
