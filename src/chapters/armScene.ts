import {
  Box3, Matrix4, Vector3, CylinderGeometry, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial,
  OrthographicCamera, PCFShadowMap, Scene, WebGLRenderer,
} from 'three'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import type { ReplayData } from '../data/replay'
import { HERO_DELAY, beats, shot } from './heroLoop'
import { armPose } from './armPose'

export async function loadArm(r: ReplayData) {
  const loader = new STLLoader()
  const names = ['Base', ...r.rig.map(j => j.name)]
  return Promise.all(names.map(async name => {
    const parts = name === 'Moving_Jaw' ? [name] : [name, name + '_Motor']
    return Promise.all(parts.map(part => loader.loadAsync('/so100/' + part + '.stl')))
  }))
}

// The home camera is indexed by frame, including through the split and merge.
// Project each link's local bounds for both poses once, outside the render loop.
function homeShots(r: ReplayData, real: ReturnType<typeof armPose>, sim: ReturnType<typeof armPose>, peak: number, narrow: boolean) {
  const delayed = r.sim_by_delay[HERO_DELAY]
  const [, copy, delay] = beats(peak)
  const middle = (r.real_deg[peak][0] + delayed.deg[peak][0]) * Math.PI / 360
  const overhead = r.rig[0].sign * middle + r.rig[0].offset - Math.PI / 2 - .12
  const matrix = new Matrix4(), local = new Box3()
  const shots = r.real_deg.map((angles, frame) => {
    const { split, top } = shot(frame, peak)
    const side = -1.82 - split * (narrow ? 1.01 : .35)
    const az = side + (overhead - side) * top
    const el = .34 + (Math.PI / 2 - .34) * top
    const right = new Vector3(Math.cos(az), Math.sin(az), 0)
    const eye = new Vector3(Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el))
    const up = eye.clone().cross(right)
    const view = new Matrix4().makeBasis(right, up, eye).transpose()
    const bounds = new Box3()
    function include(arm: typeof real, deg: number[], jaw: number) {
      arm.setPose(deg, jaw)
      arm.base.updateMatrixWorld()
      arm.base.traverse(mesh => {
        if (!(mesh instanceof Mesh)) return
        if (mesh.geometry instanceof CylinderGeometry) {
          // A round plinth has the same footprint at every azimuth.
          const radius = mesh.geometry.parameters.radiusBottom
          const height = mesh.geometry.parameters.height
          bounds.expandByPoint(new Vector3(-radius, -radius * Math.sin(el) - height * Math.cos(el), 0))
          bounds.expandByPoint(new Vector3(radius, radius * Math.sin(el), 0))
          return
        }
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
        matrix.multiplyMatrices(view, mesh.matrixWorld)
        bounds.union(local.copy(mesh.geometry.boundingBox).applyMatrix4(matrix))
      })
    }
    include(real, angles, r.real_jaw_deg[frame])
    if (frame >= copy.from) {
      const track = frame < delay.from ? r.sim_by_delay[0] : delayed
      include(sim, track.deg[frame], track.jaw_deg[frame])
    }
    return { bounds, right, eye, up, top, split, twin: frame >= copy.from, delay: frame < delay.from ? 0 : HERO_DELAY }
  })
  // Ease into the next pose's framing. Keep the largest nearby extents, then
  // smooth their envelope. Never crop inside the bounds of the actual frame.
  const envelopes = shots.map((_, i) => {
    const box = new Box3()
    for (const { bounds } of shots.slice(Math.max(0, i - 5), i + 6)) box.union(bounds)
    return box
  })
  return shots.map((s, i) => {
    const box = new Box3(new Vector3(), new Vector3())
    const nearby = envelopes.slice(Math.max(0, i - 6), i + 7)
    for (const other of nearby) {
      box.min.addScaledVector(other.min, 1 / nearby.length)
      box.max.addScaledVector(other.max, 1 / nearby.length)
    }
    return { ...s, bounds: box.union(s.bounds) }
  })
}

export function createScene(canvas: HTMLCanvasElement, r: ReplayData, parts: Awaited<ReturnType<typeof loadArm>>, home?: { overlay: HTMLCanvasElement; peak: number }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  renderer.shadowMap.enabled = !home
  renderer.autoClear = !home
  renderer.shadowMap.type = PCFShadowMap
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, .01, 4)
  camera.up.set(0, 0, 1)
  const key = new DirectionalLight(0xfff6ee, 2.4)
  key.position.set(-.35, -.24, 1.4)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -.55, right: .55, bottom: -.55, top: .55, near: .1, far: 3 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = .0006
  key.shadow.radius = 3
  const rim = new DirectionalLight(0xe3edff, 2)
  rim.position.set(1, .5, .8)
  scene.add(key, rim, new HemisphereLight(0xffffff, 0xb0bbdc, 1.7))
  const shell = new MeshStandardMaterial({ color: 0x2759c9, roughness: .38 })
  const motor = new MeshStandardMaterial({ color: 0x242730, roughness: .55 })
  const ghost = new MeshStandardMaterial({ color: 0xff7117, transparent: !home, opacity: home ? 1 : .56 })
  const deck = new Mesh(new CylinderGeometry(home ? .079 : .1, home ? .082 : .103, .012, 96), new MeshStandardMaterial({ color: 0xc5cedb }))
  deck.rotation.x = Math.PI / 2
  deck.position.z = -.006
  deck.receiveShadow = true
  if (!home) scene.add(deck)
  const real = armPose(r.rig), sim = armPose(r.rig)
  for (const arm of [real, sim]) {
    scene.add(arm.base)
    if (home) arm.base.add(deck.clone())
    const bodies = [arm.base, ...arm.joints.map(j => j.body)]
    parts.forEach((pair, i) => {
      if (!home && arm === sim && i === 0) return
      pair.forEach((geometry, j) => {
        const material = arm === sim && (!home || !j) ? ghost : j ? motor : shell
        const mesh = new Mesh(geometry, material)
        mesh.castShadow = mesh.receiveShadow = arm === real
        bodies[i].add(mesh)
      })
    })
  }

  let frame = 0
  let plans: ReturnType<typeof homeShots> | undefined
  let narrow = false
  function drawHome(w: number, h: number, overlay: HTMLCanvasElement, peak: number) {
    // Both copies are positioned in the camera plane. Their local kinematics stay identical.
    if (!plans || narrow !== (w < 600)) {
      narrow = w < 600
      real.base.position.setScalar(0)
      sim.base.position.setScalar(0)
      plans = homeShots(r, real, sim, peak, narrow)
    }
    const { split, top, eye, up, right, bounds, delay, twin } = plans[frame]
    const track = r.sim_by_delay[delay]
    real.setPose(r.real_deg[frame], r.real_jaw_deg[frame])
    sim.setPose(track.deg[frame], track.jaw_deg[frame])
    sim.base.visible = twin
    const center = bounds.getCenter(new Vector3())
    const size = bounds.getSize(new Vector3())
    const pane = w * (1 - split / 2)
    const scale = Math.min((pane - 14) / (size.x * (1 + .08 * top)), (h - 12) / size.y)
    const x = center.x + top * size.x * .04
    Object.assign(camera, { left: x - w / (2 * scale), right: x + w / (2 * scale),
      bottom: center.y - h / (2 * scale), top: center.y + h / (2 * scale) })
    camera.position.copy(eye).multiplyScalar(1.5)
    camera.up.copy(up)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    const offset = split * w / (4 * scale)
    real.base.position.copy(right).multiplyScalar(-offset)
    sim.base.position.copy(right).multiplyScalar(offset)
    // Give the recording priority at coincident surfaces. Separate depth
    // passes keep the twin visible outside its silhouette without flickering.
    renderer.clear()
    if (sim.base.visible) {
      real.base.visible = false
      renderer.render(scene, camera)
      renderer.clearDepth()
      sim.base.visible = false
      real.base.visible = true
    }
    renderer.render(scene, camera)
    if (frame !== peak) return

    // Project the actual yaw pivot and the two shoulder directions at the top view.
    const pivot = real.joints[0].body.getWorldPosition(new Vector3()).project(camera)
    const ox = (pivot.x + 1) * w / 2, oy = (1 - pivot.y) * h / 2
    const angles = [real, sim].map(arm => {
      const shoulder = arm.joints[1].body.getWorldPosition(new Vector3()).project(camera)
      return Math.atan2((pivot.y - shoulder.y) * h, (shoulder.x - pivot.x) * w)
    })
    const radius = Math.max(0, Math.min(w - ox - 10, size.x * scale * .88)) // a very narrow stage: arc() throws below 0
    const ctx = overlay.getContext('2d')!
    overlay.width = w * 2
    overlay.height = h * 2
    ctx.scale(2, 2)
    ctx.translate(ox, oy)
    ctx.lineWidth = 1.6
    const css = getComputedStyle(overlay)
    angles.forEach((a, i) => {
      const x = radius * Math.cos(a), y = radius * Math.sin(a)
      ctx.strokeStyle = ctx.fillStyle = css.getPropertyValue(i ? '--predicted' : '--logged')
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(x, y)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, y, 3.5, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.setLineDash([])
    ctx.strokeStyle = css.getPropertyValue('--stageink')
    ctx.beginPath()
    ctx.arc(0, 0, radius, Math.min(...angles), Math.max(...angles))
    ctx.stroke()
  }

  let view = 0, startView = 0, target = 0, started = 0, raf = 0
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    if (home) return drawHome(w, h, home.overlay, home.peak)
    const aspect = w / h
    const t = Math.min(1, (performance.now() - started) / 1150)
    view = startView + (target - startView) * t * t * (3 - 2 * t)
    // Swing above the shoulder, keeping the base and jaws in the same frame.
    const yaw = -.8 + view * .88, elevation = .45 + view * (Math.PI / 2 - .451)
    // Fixed framing in metres keeps the base stationary as the arm extends.
    const half = Math.max(.225, .315 / aspect)
    const x = .12 + .04 * view, y = .105 - .025 * view
    Object.assign(camera, { left: x - half * aspect, right: x + half * aspect, top: y + half, bottom: y - half })
    camera.updateProjectionMatrix()
    camera.position.set(-Math.cos(yaw) * Math.cos(elevation), Math.sin(yaw) * Math.cos(elevation), Math.sin(elevation))
    camera.lookAt(0, 0, 0)
    renderer.render(scene, camera)
    if (t < 1 && view !== target && !raf) raf = requestAnimationFrame(() => { raf = 0; draw() })
  }
  const resize = new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    draw()
  })
  resize.observe(canvas)
  return {
    update(next: number, delay: number, overhead: boolean, twin = true) {
      frame = next
      if (home) return draw()
      sim.base.visible = twin
      const track = r.sim_by_delay[delay]
      real.setPose(r.real_deg[frame], r.real_jaw_deg[frame])
      sim.setPose(track.deg[frame], track.jaw_deg[frame])
      if (target !== Number(overhead)) {
        startView = view
        target = Number(overhead)
        started = matchMedia('(prefers-reduced-motion: reduce)').matches ? -Infinity : performance.now()
      }
      draw()
    },
    dispose() {
      resize.disconnect()
      cancelAnimationFrame(raf)
      key.shadow.dispose()
      deck.geometry.dispose()
      for (const mat of [deck.material, shell, motor, ghost]) mat.dispose()
      for (const geometry of parts.flat()) geometry.dispose()
      renderer.dispose()
    },
  }
}
