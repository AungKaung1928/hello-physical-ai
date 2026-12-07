// Headless check of the built app: serves dist/ with vite preview, loads it in Chrome per language,
// asserts the figure moved without a click, no console error, reduced motion shows the still final frame,
// and writes screenshots (1280 and 390 px, light and dark) to verify-out/ (or $VERIFY_OUT).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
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

function chrome(url, { size = '1280,1000', shot, reduce = false, budget = 2500 } = {}) {
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', `--window-size=${size}`,
    `--virtual-time-budget=${budget}`, '--enable-logging=stderr', '--v=0']
  if (reduce) args.push('--force-prefers-reduced-motion')
  if (shot) args.push(`--screenshot=${winPath(join(OUT, shot))}`)
  else args.push('--dump-dom')
  let r = spawnSync(CHROME, [...args, url], { encoding: 'utf8', timeout: 60_000 })
  // A cold Chrome start returned an empty DOM once in 6 runs (2026-12-07); retry that case once, and say so.
  if (!shot && !r.stdout?.includes('id="root"')) { console.log(`RETRY empty DOM: ${url}`); r = spawnSync(CHROME, [...args, url], { encoding: 'utf8', timeout: 60_000 }) }
  const errors = (r.stderr ?? '').split('\n').filter((l) => /CONSOLE.*(Uncaught|Error)|Uncaught/.test(l))
  return { dom: r.stdout ?? '', errors }
}

const fails = []
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails.push(msg) }
const cursorOf = (dom) => Number((dom.match(/data-cursor="([\d.]+)"/) ?? [])[1] ?? NaN)

// Headless Chrome will not shrink its window below ~500 px, so the phone check loads the app in a 390 px iframe
// and reports the iframe document's scroll width.
writeFileSync(join(ROOT, 'dist/phone.html'), `<!doctype html><html><body style="margin:0"><iframe id="f" style="width:390px;height:1500px;border:0"></iframe>
<script>f.src='./'+location.search+location.hash;f.onload=()=>setTimeout(()=>{const d=f.contentDocument.documentElement;document.title='PHONE '+d.scrollWidth},500)</script></body></html>`)
const vite = spawn(join(ROOT, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' })
try {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); break } catch { await new Promise((r) => setTimeout(r, 200)) } }
  const HASHES = ['#real2sim', '#spread', '#seeds', '#imitation', '#drab', '#edge']
  const TITLES = { en: 'Physical AI field guide', ja: 'フィジカル AI フィールドガイド', my: 'Physical AI လက်စွဲ' }
  for (const [lang, title] of Object.entries(TITLES)) {
    for (const hash of HASHES) {
    const { dom, errors } = chrome(`${BASE}?lang=${lang}${hash}`, { budget: 1000 })
    check(dom.includes(`<html lang="${lang}"`) && dom.includes(title), `${lang} ${hash}: page renders in ${lang}`)
    const c = cursorOf(dom)
    check(c > 0, `${lang} ${hash}: figure moves within 1 s, no click (cursor ${c})`)
    check(errors.length === 0, `${lang} ${hash}: no console error${errors.length ? ': ' + errors[0] : ''}`)
    }
  }
  const still = chrome(BASE, { reduce: true })
  check(cursorOf(still.dom) === 2, `reduced motion: still frame on the final stage (cursor ${cursorOf(still.dom)})`)
  const still2 = chrome(BASE + '#spread', { reduce: true })
  const still3 = chrome(BASE + '#seeds', { reduce: true })
  check(cursorOf(still3.dom) === 4, `reduced motion #seeds: still frame with all 5 seeds (cursor ${cursorOf(still3.dom)})`)
  check(cursorOf(still2.dom) === 19, `reduced motion #spread: still frame on the last episode (cursor ${cursorOf(still2.dom)})`)
  for (const lang of Object.keys(TITLES)) for (const hash of HASHES) {
    const phone = chrome(`${BASE}phone.html?lang=${lang}${hash}`, { size: '600,1500', budget: 4000 }).dom.match(/PHONE (\d+)/)
    check(phone && Number(phone[1]) <= 390, `390 px ${lang} ${hash}: no horizontal scroll (scrollWidth ${phone?.[1]})`)
  }
  for (const [n, hash] of [['ch1', '#real2sim'], ['ch2', '#spread'], ['ch3', '#seeds'], ['ch4', '#imitation'], ['ch5', '#drab'], ['ch6', '#edge']]) for (const theme of ['light', 'dark']) {
    chrome(`${BASE}?theme=${theme}${hash}`, { size: '1280,1200', shot: `${n}-1280-${theme}.png`, budget: 6000 })
    chrome(`${BASE}phone.html?theme=${theme}${hash}`, { size: '390,1500', shot: `${n}-390-${theme}.png`, budget: 6000 })
    for (const w of ['1280', '390']) check(existsSync(join(OUT, `${n}-${w}-${theme}.png`)), `screenshot ${n}-${w}-${theme}.png`)
  }
} finally {
  vite.kill()
}
if (fails.length) { console.log(`${fails.length} FAIL`); process.exit(1) }
console.log('ALL PASS')
