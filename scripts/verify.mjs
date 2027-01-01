// Headless check of the built app: serves dist/ with vite preview, loads it in Chrome per language,
// asserts the figure moved without a click, no console error, reduced motion shows the still final frame,
// and writes screenshots (1280 and 390 px, light and dark) to verify-out/ (or $VERIFY_OUT).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(process.env.VERIFY_OUT ?? join(ROOT, 'verify-out'))
const PORT = 4318
const BASE = `http://127.0.0.1:${PORT}/`
mkdirSync(OUT, { recursive: true })
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('run npm run build first')

const CHROME = [process.env.CHROME, 'google-chrome', 'chromium', 'chromium-browser', '/mnt/c/Program Files/Google/Chrome/Application/chrome.exe']
  .filter(Boolean).find((c) => (c.includes('/') ? existsSync(c) : spawnSync('which', [c]).status === 0))
if (!CHROME) throw new Error('no Chrome found: set CHROME=/path/to/chrome')
const winPath = (p) => (CHROME.endsWith('.exe') ? spawnSync('wslpath', ['-w', p], { encoding: 'utf8' }).stdout.trim() : p)

function chrome(url, { size = '1280,1000', shot, reduce = false, budget = 2500, browserLang } = {}) {
  // The two swiftshader flags: the home hero and the replay chapter draw with WebGL 2. A current Chrome on a machine with no GPU
  // (the CI runner) gives a page no WebGL context unless software rendering is asked for; the hero check failed there (2026-12-24).
  const args = ['--headless=new', '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--hide-scrollbars',
    `--window-size=${size}`, `--virtual-time-budget=${budget}`, '--enable-logging=stderr', '--v=0']
  if (reduce) args.push('--force-prefers-reduced-motion')
  if (browserLang) args.push(`--accept-lang=${browserLang}`)
  if (shot) args.push(`--screenshot=${winPath(join(OUT, shot))}`)
  else args.push('--dump-dom')
  let r = spawnSync(CHROME, [...args, url], { encoding: 'utf8', timeout: 60_000 })
  // A cold Chrome start returned an empty DOM once in 6 runs (2026-12-07); retry that case once, and say so.
  if (!shot && !r.stdout?.trim()) { console.log(`RETRY empty DOM: ${url}`); r = spawnSync(CHROME, [...args, url], { encoding: 'utf8', timeout: 60_000 }) }
  // Same for a screenshot that was not written: with the 3D scene drawn in software one replay shot ran out of the 60 s on the CI runner (2026-12-24).
  if (shot && !existsSync(join(OUT, shot))) { console.log(`RETRY no screenshot: ${url}`); r = spawnSync(CHROME, [...args, url], { encoding: 'utf8', timeout: 120_000 }) }
  const errors = (r.stderr ?? '').split('\n').filter((l) => /CONSOLE.*(Uncaught|Error)|Uncaught/.test(l))
  return { dom: r.stdout ?? '', errors }
}

const fails = []
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails.push(msg) }
const cursorOf = (dom) => Number((dom.match(/data-cursor="([\d.]+)"/) ?? [])[1] ?? NaN)

// Headless Chrome will not shrink its window below ~500 px, so the phone check loads the app in a 390 px iframe
// and reports the iframe document's scroll width plus the chart labels drawn past their SVG's left/right edge
// (ch 4 "frictionloss" lost its first letter at 13 px on 2026-12-08 and only a screenshot showed it).
// Tallest chapter at 390 px ends near 1810 px (logs measured 2026-12-12); a shorter frame cuts the check box off the shots.
const PHONE_H = 2000
writeFileSync(join(ROOT, 'dist/phone.html'), `<!doctype html><html><body style="margin:0"><iframe id="f" style="width:390px;height:${PHONE_H}px;border:0"></iframe>
<script>f.src='./'+location.search+location.hash;f.onload=()=>setTimeout(()=>{const d=f.contentDocument.documentElement;const cut=[...d.querySelectorAll('svg text')].filter((t)=>{const a=t.getBoundingClientRect(),b=t.ownerSVGElement.getBoundingClientRect();return a.width>0&&(a.left<b.left-0.5||a.right>b.right+0.5)}).map((t)=>t.textContent.trim().replace(/\\s+/g,'_'));document.title='PHONE '+d.scrollWidth+' CUT '+cut.length+' '+cut.slice(0,3).join('|')},500)</script></body></html>`)
// Another server on this port would be checked instead of this build.
if (await fetch(BASE).then(() => true, () => false)) throw new Error(`port ${PORT} is taken: stop the other server first`)
const vite = spawn(join(ROOT, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' })
try {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); break } catch { await new Promise((r) => setTimeout(r, 200)) } }
  const HASHES = ['#real2sim', '#replay', '#spread', '#seeds', '#imitation', '#drab', '#edge', '#language', '#audit', '#worldmodel', '#smolvla', '#scaling']
  const TITLES = { en: 'From demonstrations to intelligent robots.', ja: 'デモンストレーションから、賢いロボットへ。' }
  for (const [lang, title] of Object.entries(TITLES)) {
    for (const hash of HASHES) {
    const { dom, errors } = chrome(`${BASE}?lang=${lang}${hash}`, { budget: 1000 })
    check(dom.includes(`<html lang="${lang}"`) && dom.includes(title), `${lang} ${hash}: page renders in ${lang}`)
    const c = cursorOf(dom)
    check(c > 0, `${lang} ${hash}: figure moves within 1 s, no click (cursor ${c})`)
    check(errors.length === 0, `${lang} ${hash}: no console error${errors.length ? ': ' + errors[0] : ''}`)
    }
  }
  // Reduced motion: every chapter opens on its last frame (stage / episode / seed / round), no autoplay.
  // Last step per chapter, read from the same data files the chapters use, so a data refresh cannot leave this table stale.
  const data = (f) => JSON.parse(readFileSync(join(ROOT, 'src/data', f), 'utf8'))
  const lastOf = (xs) => xs.length - 1
  const LAST = {
    '#real2sim': lastOf(data('real2sim.json').sets.pickplace.stages), '#replay': lastOf(data('replay_ep40.json').real_deg),
    '#spread': lastOf(data('spread.json').episodes), '#seeds': lastOf(data('expert.json').cells['lift/nominal'].per_seed),
    '#imitation': lastOf(data('expert.json').cells['lift/nominal'].per_seed), '#drab': lastOf(data('dr_ab.json').train_seeds),
    '#edge': lastOf(data('edge.json').rounds), '#language': lastOf(data('language.json').splits),
    '#audit': data('audit.json').datasets[0].delays.length, // row 0 = drop, then one row per delay
    '#worldmodel': lastOf(data('worldmodel.json').conditions),
    '#smolvla': lastOf(data('smolvla.json').runs),
    '#scaling': lastOf(data('scaling.json').sizes),
  }
  // Home screen (no chapter in the address): the Ghost Arm hero is there, the twin replay is drawn, it moves without a click,
  // and under reduced motion it holds one frame: the largest joint gap at the hero's delay (same rule as data/replay.ts worstMoment).
  const ep = data('replay_ep40.json')
  const heroDelay = Number((readFileSync(join(ROOT, 'src/chapters/heroLoop.ts'), 'utf8').match(/HERO_DELAY = (\d+)/) ?? [])[1])
  let still = { frame: 0, gap: 0 }
  ep.real_deg.forEach((r, f) => r.forEach((v, j) => { const g = Math.abs(ep.sim_by_delay[heroDelay].deg[f][j] - v); if (g > still.gap) still = { frame: f, gap: g } }))
  const heroOf = (dom) => ({ frame: Number((dom.match(/id="hero"[^>]*data-frame="(\d+)"/) ?? [])[1] ?? NaN), ready: /<canvas[^>]*data-ready="true"/.test(dom), link: dom.includes('id="hero-start"') && dom.includes('href="#real2sim"'),
    results: (dom.match(/class="ix-v">[^<–]*\d/g) ?? []).length })
  check(chrome(BASE, { browserLang: 'ja' }).dom.includes('<html lang="en"'), 'a Japanese browser opens the app in English')
  for (const lang of Object.keys(TITLES)) {
    const { dom, errors } = chrome(`${BASE}?lang=${lang}`, { budget: 6000 })
    const h = heroOf(dom)
    check(h.link && h.ready, `${lang} home: Ghost Arm hero with its link to chapter 1, twin replay drawn`)
    check(h.results === HASHES.length, `${lang} home: every chapter is listed with a result (${h.results} of ${HASHES.length})`)
    check(h.frame > 0, `${lang} home: hero moves without a click (frame ${h.frame})`)
    check(errors.length === 0, `${lang} home: no console error${errors.length ? ': ' + errors[0] : ''}`)
  }
  const stillHero = heroOf(chrome(BASE, { reduce: true, budget: 6000 }).dom)
  check(stillHero.frame === still.frame && stillHero.ready, `reduced motion home: hero holds frame ${still.frame} (got ${stillHero.frame})`)
  check(!chrome(BASE + '#real2sim', { budget: 1000 }).dom.includes('id="hero"'), 'a chapter address shows no hero')
  for (const hash of HASHES) {
    const c = cursorOf(chrome(BASE + hash, { reduce: true }).dom)
    check(c === LAST[hash], `reduced motion ${hash}: still frame at the last step (cursor ${c})`)
  }
  for (const lang of Object.keys(TITLES)) for (const hash of ['', ...HASHES]) {
    const phone = chrome(`${BASE}phone.html?lang=${lang}${hash}`, { size: `600,${PHONE_H}`, budget: 4000 }).dom.match(/PHONE (\d+) CUT (\d+) ?([^<]*)/)
    check(phone && Number(phone[1]) <= 390, `390 px ${lang} ${hash || 'home'}: no horizontal scroll (scrollWidth ${phone?.[1]})`)
    check(phone && phone[2] === '0', `390 px ${lang} ${hash || 'home'}: no chart label sticks out of its chart (${phone?.[2]} cut ${phone?.[3] ?? ''})`)
  }
  for (const hash of HASHES) for (const theme of ['light', 'dark']) {
    const n = hash.slice(1)
    chrome(`${BASE}?theme=${theme}${hash}`, { size: '1280,1200', shot: `${n}-1280-${theme}.png`, budget: 6000 })
    chrome(`${BASE}phone.html?theme=${theme}${hash}`, { size: `390,${PHONE_H}`, shot: `${n}-390-${theme}.png`, budget: 6000 })
    for (const w of ['1280', '390']) check(existsSync(join(OUT, `${n}-${w}-${theme}.png`)), `screenshot ${n}-${w}-${theme}.png`)
  }
} finally {
  vite.kill()
}
if (fails.length) { console.log(`${fails.length} FAIL`); process.exit(1) }
console.log('ALL PASS')
