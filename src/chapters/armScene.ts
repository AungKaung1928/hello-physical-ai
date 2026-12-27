import {
  CylinderGeometry, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial,
  OrthographicCamera, PCFShadowMap, Scene, WebGLRenderer,
} from 'three'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import type { ReplayData } from '../data/replay'
import { armPose } from './armPose'

export async function loadArm(r: ReplayData) {
  const loader = new STLLoader()
  const names = ['Base', ...r.rig.map(j => j.name)]
  return Promise.all(names.map(async name => {
    const parts = name === 'Moving_Jaw' ? [name] : [name, name + '_Motor']
    return Promise.all(parts.map(part => loader.loadAsync('/so100/' + part + '.stl')))
  }))
}

export function createScene(canvas: HTMLCanvasElement, r: ReplayData, parts: Awaited<ReturnType<typeof loadArm>>) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  renderer.shadowMap.enabled = true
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
  const ghost = new MeshStandardMaterial({ color: 0xff7117, transparent: true, opacity: .56 })
  const deck = new Mesh(new CylinderGeometry(.1, .103, .012, 96), new MeshStandardMaterial({ color: 0xc5cedb }))
  deck.rotation.x = Math.PI / 2
  deck.position.z = -.006
  deck.receiveShadow = true
  scene.add(deck)
  const real = armPose(r.rig), sim = armPose(r.rig)
  for (const arm of [real, sim]) {
    scene.add(arm.base)
    const bodies = [arm.base, ...arm.joints.map(j => j.body)]
    parts.forEach((pair, i) => {
      if (arm === sim && i === 0) return
      pair.forEach((geometry, j) => {
        const mesh = new Mesh(geometry, arm === sim ? ghost : j ? motor : shell)
        mesh.castShadow = mesh.receiveShadow = arm === real
        bodies[i].add(mesh)
      })
    })
  }

  let view = 0, startView = 0, target = 0, started = 0, raf = 0
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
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
    update(frame: number, delay: number, overhead: boolean, twin = true) {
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
