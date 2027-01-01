import { Theme } from './Theme'
import { ChapterIcon } from './chapters/ChapterIcon'
import { useEffect, useState } from 'react'
import { LANGS, STRINGS, type Lang, type Strings } from './i18n'
import { Real2Sim } from './chapters/Real2Sim'
import { Replay } from './chapters/Replay'
import { Spread } from './chapters/Spread'
import { Seeds } from './chapters/Seeds'
import { Imitation } from './chapters/Imitation'
import { DrAB } from './chapters/DrAB'
import { Edge } from './chapters/Edge'
import { Language } from './chapters/Language'
import { Audit } from './chapters/Audit'
import { WorldModel } from './chapters/WorldModel'
import { SmolVla } from './chapters/SmolVla'
import { Scaling } from './chapters/Scaling'
import { HomeHero } from './chapters/HomeHero'
import { ChapterIndex } from './chapters/ChapterIndex'
import { usePageKeys } from './pageKeys'

export const CHAPTERS = [
  { id: 'real2sim', nav: (t: Strings) => t.real2sim.nav, View: Real2Sim },
  { id: 'replay', nav: (t: Strings) => t.replay.nav, View: Replay },
  { id: 'spread', nav: (t: Strings) => t.spread.nav, View: Spread },
  { id: 'seeds', nav: (t: Strings) => t.seeds.nav, View: Seeds },
  { id: 'imitation', nav: (t: Strings) => t.imitation.nav, View: Imitation },
  { id: 'drab', nav: (t: Strings) => t.drab.nav, View: DrAB },
  { id: 'edge', nav: (t: Strings) => t.edge.nav, View: Edge },
  { id: 'language', nav: (t: Strings) => t.language.nav, View: Language },
  { id: 'audit', nav: (t: Strings) => t.audit.nav, View: Audit },
  { id: 'worldmodel', nav: (t: Strings) => t.worldmodel.nav, View: WorldModel },
  { id: 'smolvla', nav: (t: Strings) => t.smolvla.nav, View: SmolVla },
  { id: 'scaling', nav: (t: Strings) => t.scaling.nav, View: Scaling },
] as const
const IDS = CHAPTERS.map((c) => c.id)
const chapterFromHash = () => Math.max(0, CHAPTERS.findIndex((c) => '#' + c.id === location.hash))

// English for everyone; Japanese by the button or a ?lang=ja link, never from the browser language.
function initialLang(): Lang {
  const q = new URLSearchParams(location.search).get('lang')
  return q && (LANGS as string[]).includes(q) ? (q as Lang) : 'en'
}

const LANG_NAME: Record<Lang, string> = { en: 'EN', ja: '日本語' }

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang)
  const [ch, setCh] = useState(chapterFromHash)
  // Home screen = no chapter in the address: the Ghost Arm hero, then every chapter with its result.
  const [home, setHome] = useState(() => location.hash === '')
  const t = STRINGS[lang]
  useEffect(() => { const on = () => { setCh(chapterFromHash()); setHome(location.hash === ''); scrollTo(0, 0) }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on) }, [])
  usePageKeys(home ? null : ch, IDS, () => setLang((l) => LANGS[(LANGS.indexOf(l) + 1) % LANGS.length]))
  useEffect(() => { document.documentElement.lang = lang; document.title = t.title }, [lang, t.title])
  return (
    <div className={home ? 'shell home' : 'shell'}>
      <header className="top">
        <div>
          <h1><a id="home-link" href="#">{t.title}</a></h1>
          <p className="tagline">{t.tagline}</p>
        </div>
        <div className="langs" role="group" aria-label={t.langLabel}>
          {LANGS.map((l) => (
            <button key={l} id={`lang-${l}`} aria-pressed={l === lang} onClick={() => setLang(l)}>{LANG_NAME[l]}</button>
          ))}
          <Theme ja={lang==='ja'} />
        </div>
      </header>
      {home ? <main><HomeHero t={t} /><ChapterIndex t={t} /></main> : <>
      <nav aria-label={t.chapters} className="chapters">
        <select id="chapter-picker" className="chapter-picker" aria-label={t.chapters} value={CHAPTERS[ch].id} onChange={e => { location.hash = e.target.value }}>
          {CHAPTERS.map((c, i) => <option key={c.id} value={c.id}>{i + 1} · {c.nav(t)}</option>)}
        </select>
        <ol>{CHAPTERS.map((c, i) => (
          <li key={c.id}><a id={`nav-${c.id}`} href={`#${c.id}`} aria-current={i === ch ? 'page' : undefined}><ChapterIcon index={i}/><span>{i + 1} · {c.nav(t)}</span></a></li>
        ))}</ol>
      </nav>
      <main>{(() => { const View = CHAPTERS[ch].View; return <View key={CHAPTERS[ch].id} t={t} /> })()}</main>
      <nav className="steps" aria-label={t.nextLabel}>
        {ch > 0 ? <a id="step-prev" aria-keyshortcuts="ArrowLeft" href={`#${CHAPTERS[ch - 1].id}`}>← {ch} · {CHAPTERS[ch - 1].nav(t)}</a> : <a id="step-prev" aria-keyshortcuts="ArrowLeft" href="#">← {t.title}</a>}
        {ch + 1 < CHAPTERS.length ? <a id="step-next" aria-keyshortcuts="ArrowRight" href={`#${CHAPTERS[ch + 1].id}`}>{ch + 2} · {CHAPTERS[ch + 1].nav(t)} →</a> : <a id="step-next" aria-keyshortcuts="ArrowRight" href="#">{t.chapters} →</a>}
      </nav>
      </>}
      <p className="keys page-keys">{t.pageKeys}</p>
    </div>
  )
}
