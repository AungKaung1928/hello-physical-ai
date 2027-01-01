// Records the home-screen Ghost Arm from the built app as PNG frames, for docs/ghost-arm.gif (scripts/hero_gif.py
// turns the frames into the GIF). Serves dist/ with vite preview, opens it in a headless Chrome and moves the hero's own
// scrub bar, STEP episode frames at a time, so each PNG is one known frame of the episode and shows what the page shows.
// Usage: npm run build && node scripts/hero_frames.mjs <out-dir>   (Node 22+, CHROME=/path/to/chrome)
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(process.argv[2] ?? join(ROOT, 'verify-out/hero-frames'))
const STEP = 6 // episode frames between two GIF frames
const PORT = 4821, DEBUG = 9241, BASE = `http://127.0.0.1:${PORT}/`
const CHROME = [process.env.CHROME, 'google-chrome', 'chromium', 'chromium-browser'].filter(Boolean)
  .find((c) => (c.includes('/') ? spawnSync(c, ['--version']).status === 0 : spawnSync('which', [c]).status === 0))
if (!CHROME) throw new Error('no Linux Chrome found: set CHROME=/path/to/chrome')
const ep = JSON.parse(readFileSync(join(ROOT, 'src/data/replay_ep40.json'), 'utf8'))
const N = ep.real_deg.length
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (what, f, ms = 30000) => {
  for (const t = Date.now(); ; await sleep(150)) {
    try { const v = await f(); if (v) return v } catch { /* not ready */ }
    if (Date.now() - t > ms) throw new Error(`timeout: ${what}`)
  }
}

mkdirSync(OUT, { recursive: true })
// Another server on this port would be checked instead of this build.
if (await fetch(BASE).then(() => true, () => false)) throw new Error(`port ${PORT} is taken: stop the other server first`)
const profile = mkdtempSync(join(tmpdir(), 'hero-'))
const vite = spawn(join(ROOT, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' })
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profile}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1000,900', 'about:blank'], { stdio: 'ignore' })
let code = 0
try {
  await until('preview server', async () => (await fetch(BASE)).ok)
  const target = await until('Chrome debug port', async () => (await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json()).find((t) => t.type === 'page'))
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const pending = new Map()
    ws.onmessage = (m) => {
    const x = JSON.parse(m.data)
    if (x.id && pending.has(x.id)) { pending.get(x.id)(x); pending.delete(x.id) }
  }
  ws.onclose = () => { for (const f of pending.values()) f({ error: { message: 'connection to Chrome closed' } }); pending.clear() }
  const send = (method, params = {}) => new Promise((res, rej) => {
    if (ws.readyState !== WebSocket.OPEN) return rej(new Error(`${method}: connection to Chrome closed`))
    const n = ++id
    pending.set(n, (x) => (x.error ? rej(new Error(`${method}: ${x.error.message}`)) : res(x.result)))
    ws.send(JSON.stringify({ id: n, method, params }))
  })
  const js = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result.value
  const frameNow = () => js(`Number(document.querySelector('#hero').dataset.frame)`)

  await send('Page.enable')
  await send('Page.navigate', { url: BASE + '?lang=en' })
  await until('twin replay drawn', () => js(`!!document.querySelector('#hero canvas[data-ready="true"]')`))
  await js("document.querySelector('#peak').click()")
  await until('playback paused', () => js("document.querySelector('#hero').dataset.running === 'false'"))
  const clip = await js(`(() => { const b = document.querySelector('#hero .instrument').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height, scale: 1 } })()`)
  const painted = `new Promise((r) => { setTimeout(r, 500); requestAnimationFrame(() => requestAnimationFrame(r)) })`
  const shots = []
  const shoot = async (f) => {
    await send('Runtime.evaluate', { expression: painted, awaitPromise: true })
    const { data } = await send('Page.captureScreenshot', { format: 'png', clip })
    const name = `f${String(f).padStart(3, '0')}.png`
    writeFileSync(join(OUT, name), Buffer.from(data, 'base64'))
    shots.push({ file: name, frame: f })
  }
  // Show the same replay side by side, overlaid and finally from above at the largest gap.
  const delay = Object.keys(ep.sim_by_delay).at(-1)
  let peak = 0, gap = 0
  ep.real_deg.forEach((r, f) => r.forEach((v, j) => { const g = Math.abs(ep.sim_by_delay[delay].deg[f][j] - v); if (g > gap) [peak, gap] = [f, g] }))
  const wanted = [...new Set([...Array.from({ length: Math.ceil(N / STEP) }, (_, i) => i * STEP), peak, N - 1])].sort((a, b) => a - b)
  for (const f of wanted) {
    const view = f < peak / 2 ? 'split' : f < peak * .85 ? 'overlay' : 'top'
    await js(`document.querySelector('#view-${view}').click()`)
    await js(`(() => { const i = document.querySelector('#hero-cursor'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${f}); i.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    await until(`frame ${f}`, async () => (await frameNow()) === f)
    await until(view, () => js(`document.querySelector('#view-${view}').getAttribute('aria-pressed') === 'true'`))
    await shoot(f)
  }
  writeFileSync(join(OUT, 'frames.json'), JSON.stringify({ episode: ep.episode, episode_frames: N, fps: ep.fps, step: STEP, peak, width: clip.width, height: clip.height, shots }, null, 1))
  console.log(`${shots.length} PNG frames (every ${STEP}th of ${N}, the largest gap at ${peak}) in ${OUT}, ${clip.width} x ${clip.height} px`)
  await send('Browser.close').catch(() => {})
} catch (e) {
  console.error(String(e)); code = 1
} finally {
  chrome.kill(); vite.kill()
  await sleep(300)
  rmSync(profile, { recursive: true, force: true })
}
process.exit(code)
