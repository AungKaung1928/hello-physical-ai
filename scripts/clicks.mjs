// Clicks every toggle button of every chapter in a real headless Chrome (built dist/ via vite preview, Chrome
// DevTools Protocol, real mouse events), in en and ja, at 1280 and 390 px, and fails when two SVG text labels
// overlap. verify.mjs only sees each chapter's default state; this sees every state a button leads to
// (ch 6 B -> D axis labels overlapped by 1 px and only a click showed it). Also checks the ch 6 B -> D readout.
// Needs Node 22+ (built-in WebSocket) and a Linux Chrome (CHROME=/path, else google-chrome / chromium on PATH).
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 4797, DEBUG = 9237, BASE = `http://127.0.0.1:${PORT}/`
const CHROME = [process.env.CHROME, 'google-chrome', 'chromium', 'chromium-browser'].filter(Boolean)
  .find((c) => (c.includes('/') ? spawnSync(c, ['--version']).status === 0 : spawnSync('which', [c]).status === 0))
if (!CHROME) throw new Error('no Linux Chrome found: set CHROME=/path/to/chrome')
const HASHES = ['real2sim', 'replay', 'spread', 'seeds', 'imitation', 'drab', 'edge', 'language', 'audit', 'worldmodel', 'smolvla', 'scaling']
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (what, f, ms = 15000) => {
  for (const t = Date.now(); ; await sleep(150)) {
    try { const v = await f(); if (v) return v } catch { /* not ready */ }
    if (Date.now() - t > ms) throw new Error(`timeout: ${what}`)
  }
}

const profile = mkdtempSync(join(tmpdir(), 'clicks-'))
const vite = spawn(join(ROOT, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' })
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profile}`, '--window-size=1280,1600', 'about:blank'], { stdio: 'ignore' })
let bad = 0
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) bad++ }

// Pairs of non-empty SVG text labels whose boxes overlap by more than 1 px in both directions.
const OVERLAPS = `(() => { const out = []; for (const svg of document.querySelectorAll('main svg, section svg')) {
  const r = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim()).map((t) => [t.textContent.trim().slice(0, 24), t.getBoundingClientRect()])
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const [a, A] = r[i], [b, B] = r[j]
    if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 1 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 1) out.push(a + ' | ' + b) } }
  return [...new Set(out)] })()`

try {
  await until('preview server', async () => (await fetch(BASE)).ok)
  const target = await until('Chrome debug port', async () => (await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json()).find((t) => t.type === 'page'))
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const pending = new Map()
  ws.onmessage = (m) => { const x = JSON.parse(m.data); if (x.id && pending.has(x.id)) { pending.get(x.id)(x); pending.delete(x.id) } }
  // Chrome can exit before it answers (always possible for Browser.close). A call with no answer would wait for ever
  // and the preview server child keeps Node alive, so a closed socket fails every waiting call and every later one.
  ws.onclose = () => { for (const f of pending.values()) f({ error: { message: 'connection to Chrome closed' } }); pending.clear() }
  const send = (method, params = {}) => new Promise((res, rej) => {
    if (ws.readyState !== WebSocket.OPEN) return rej(new Error(`${method}: connection to Chrome closed`))
    const n = ++id
    pending.set(n, (x) => (x.error ? rej(new Error(`${method}: ${x.error.message}`)) : res(x.result)))
    ws.send(JSON.stringify({ id: n, method, params }))
  })
  const js = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result.value
  const click = async (sel) => {
    const [x, y] = await js(`(() => { const e = document.querySelector('${sel}'); e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] })()`)
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
    await sleep(300)
  }
  const open = async (url, sel) => { await send('Page.navigate', { url }); await until(url, () => js(`!!document.querySelector('${sel}')`)); await sleep(400) }
  await send('Page.enable')
  await send('Runtime.enable')

  for (const width of [1280, 390]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1600, deviceScaleFactor: 1, mobile: false })
    await open(BASE, 'h1')
    check((await js('innerWidth')) === width, `viewport ${width} px`)
    // Home hero: canvas above the fold (phone 844 px, laptop 800 px tall), the box keeps its height while the scene loads,
    // the frame advances, and the link opens chapter 2 (where the hero is gone).
    const heroBox = () => js(`(() => { const h = document.querySelector('#hero .hero-stage'), c = document.querySelector('#hero canvas'); return [Math.round(h.getBoundingClientRect().height), c ? Math.round(c.getBoundingClientRect().bottom) : -1, Number(document.querySelector('#hero').dataset.frame ?? -1)] })()`)
    const before = await heroBox()
    await until('hero scene', () => js(`document.querySelector('#hero canvas')?.dataset.ready === 'true'`), 30000)
    const a = await heroBox()
    await sleep(700)
    const b = await heroBox()
    check(a[1] > 0 && a[1] <= (width === 390 ? 844 : 800), `${width} home: hero canvas above the fold (bottom ${a[1]} px)`)
    check(before[0] === a[0], `${width} home: hero box keeps its height while loading (${before[0]} -> ${a[0]} px)`)
    check(b[2] > a[2] || b[2] < 5, `${width} home: hero frame advances (${a[2]} -> ${b[2]})`)
    await click('#hero-open')
    check((await js(`location.hash + ' ' + !!document.querySelector('#hero')`)) === '#replay false', `${width} home: hero link opens #replay, hero gone there`)
    for (const lang of ['en', 'ja']) {
      for (const h of HASHES) {
        await open(`${BASE}?lang=${lang}#${h}`, `#${h}`)
        const ids = await js(`[...document.querySelectorAll('#${h} .seg button')].map((b) => b.id).filter(Boolean)`)
        const found = new Set((await js(OVERLAPS)).map((o) => `default: ${o}`))
        for (const b of ids) { await click(`#${b}`); for (const o of await js(OVERLAPS)) found.add(`${b}: ${o}`) }
        check(found.size === 0, `${width} ${lang} #${h}: ${ids.length} buttons clicked, no overlapping SVG labels${found.size ? ' -> ' + [...found].slice(0, 4).join(' ; ') : ''}`)
      }
      // Ch 6: the B -> D switch shows D's own comparison, and A -> B brings the first one back.
      await open(`${BASE}?lang=${lang}#drab`, '#drab-pair-bd')
      await click('#drab-pair-bd')
      const t = await js(`document.querySelector('#drab-instrument').innerText`)
      check(t.includes('D − B') && t.includes('-10.59 (|t| ≥ 4.30)') && /0 \/ 3/.test(t), `${width} ${lang}: B → D readout (D − B, t -10.59 vs 4.30, 0 / 3 seeds)`)
      await click('#drab-pair-ab')
      check((await js(`document.querySelector('#drab-instrument').innerText`)).includes('1.59 (|t| < 2.57)'), `${width} ${lang}: A → B readout back (t 1.59 vs 2.57)`)
    }
  }
  await send('Browser.close').catch(() => {}) // graceful shutdown: Chrome flushes and closes its profile
  ws.close()
} catch (e) {
  check(false, e.message)
} finally {
  vite.kill()
  // On the CI runner Chrome's helper processes kept writing the profile after kill (ENOTEMPTY in runs 50226498956,
  // 50227479603). Leftover temp files say nothing about the site, so they are reported, never a failed check.
  const exited = new Promise((r) => (chrome.exitCode !== null ? r() : chrome.once('exit', r)))
  chrome.kill()
  await exited
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
  } catch (e) {
    console.log(`NOTE temp Chrome profile not removed (${e.code}): ${profile}`)
  }
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS')
process.exit(bad ? 1 : 0)
