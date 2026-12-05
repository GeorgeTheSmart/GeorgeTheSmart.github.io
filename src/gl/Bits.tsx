import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { prefersReducedMotion, sceneTarget, scrollState } from '../lib/store'

/** Where the chip is right now, written by the Chip each frame so the bits can gather around it. */
export const chipAnchor = { position: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: 0, swarm: 0, net: 0 }

/** True while a story chapter (or the top of a project page) is on screen. */
export function storyOnScreen() {
  const projectHero = sceneTarget.mode === 4 && scrollState.y < window.innerHeight * 0.55
  return (sceneTarget.mode === 2 || projectHero) && sceneTarget.dive < 0.15
}

/**
 * A choreographed swarm of glowing "bits" around the chip, shown only in the story
 * chapters and at the top of project pages. Each chapter is its own shot:
 *  1 The Model is drawn by NeuralNet instead; the swarm stays out of its way.
 *  2 The Agent: a gyroscope. Inclined orbits precess around the chip while trains
 *    of light race along them, each led by a bright head.
 *  4 Clearpath: an incident radar. A sweep turns over the board, a service goes
 *    red, the agent streams to it, and it flashes green as it is resolved.
 *  3 The Engine: packets streak in along right-angle circuit traces and flare as
 *    they reach the pins.
 * Every few seconds a shockwave leaves the chip and lights the bits as it passes.
 * The structure itself (weights, orbits, traces) is drawn as fine glowing lines, so
 * the light always has a path to travel along.
 * On a change of chapter the swarm bursts outward and spirals into the new shape.
 * Moving bits stretch along their direction of travel, like a long exposure.
 */

const RINGS = 4
const PULSE_EVERY = 3.6
// Clearpath radar: services around the chip, each cycling healthy → incident → triage → resolved
const SERVICES = 8
const INCIDENT_PERIOD = 7.5
const RED = new THREE.Color(1, 0.22, 0.18)
const GREEN = new THREE.Color(0.25, 1, 0.55)
const servicePos = Array.from({ length: SERVICES }, (_, k) => {
  const ang = (k / SERVICES) * Math.PI * 2 + 0.35
  const r = k % 2 ? 2.25 : 1.6
  return new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, 0.12)
})
/** Where a service is in its cycle: 0 healthy, 1 incident, 2 triage, 3 resolved, with progress in that stage. */
function serviceState(k: number, t: number) {
  const ph = ((t / INCIDENT_PERIOD + k * 0.37 + (k % 3) * 0.11) % 1 + 1) % 1
  if (ph < 0.45) return { st: 0, f: ph / 0.45 }
  if (ph < 0.62) return { st: 1, f: (ph - 0.45) / 0.17 }
  if (ph < 0.82) return { st: 2, f: (ph - 0.62) / 0.2 }
  if (ph < 0.92) return { st: 3, f: (ph - 0.82) / 0.1 }
  return { st: 0, f: 1 }
}
/**
 * Visitors can play with the radar: clicking a service in trouble fixes it on the spot,
 * clicking a healthy one breaks it and the agent comes to triage and resolve it.
 */
type Override = { kind: 'fix' | 'break'; t0: number; told: boolean }
const overrides: (Override | null)[] = Array(SERVICES).fill(null)
function serviceAt(k: number, t: number, clock: number) {
  const o = overrides[k]
  if (o) {
    const a = clock - o.t0
    if (o.kind === 'break') {
      if (a < 1.4) return { st: 1, f: a / 1.4 }
      if (a < 3) return { st: 2, f: (a - 1.4) / 1.6 }
      if (a < 3.8) return { st: 3, f: (a - 3) / 0.8 }
      if (a < 9) return { st: 0, f: 1 }
    } else {
      if (a < 0.9) return { st: 3, f: a / 0.9 }
      if (a < 8) return { st: 0, f: 1 }
    }
    overrides[k] = null
  }
  return serviceState(k, t)
}
const STAGE = ['healthy', 'incident', 'triage', 'resolved']
function radarSay(html: string) {
  const el = document.getElementById('radar-readout')
  if (!el) return
  el.innerHTML = html
  el.classList.remove('ping')
  void el.offsetWidth
  el.classList.add('ping')
}

const damp = THREE.MathUtils.damp
const TAU = Math.PI * 2
const Z = new THREE.Vector3(0, 0, 1)
const UP = new THREE.Vector3(0, 1, 0)

export function seeded(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

type P = { a: number; b: number; c: number; d: number; trace: number }

function buildTraces(r: () => number) {
  // each trace starts outside the chip and runs in to a pin, with one right-angle bend
  const out: THREE.Vector3[][] = []
  const H = 0.85
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 6; k++) {
      const u = (k - 2.5) * 0.28
      const far = 2.6 + r() * 0.9
      const bend = 1.3 + r() * 0.7
      const shift = (r() - 0.5) * 1.6
      const pts: [number, number][] = [[u + shift, far], [u + shift, bend], [u, bend - Math.abs(shift) * 0.4], [u, H]]
      out.push(pts.map(([x, y]) => {
        const v = side === 0 ? [x, y] : side === 1 ? [y, -x] : side === 2 ? [-x, -y] : [-y, x]
        return new THREE.Vector3(v[0], v[1], 0.03)
      }))
    }
  }
  return out
}

function along(path: THREE.Vector3[], u: number, out: THREE.Vector3) {
  const segs = path.length - 1
  const f = Math.min(0.9999, Math.max(0, u)) * segs
  const i = Math.floor(f)
  return out.copy(path[i]).lerp(path[i + 1], f - i)
}

const PIN_TIP = 0.86
/**
 * Pull a shape in toward the chip for tighter layouts. Traces keep their end on the
 * pins and only their far reach shrinks; everything else scales evenly.
 */
function spread(v: THREE.Vector3, fit: number, keepPins: boolean) {
  if (fit === 1) return v
  if (!keepPins) return v.multiplyScalar(fit)
  const r = Math.hypot(v.x, v.y)
  if (r > PIN_TIP) { const k = (PIN_TIP + (r - PIN_TIP) * fit) / r; v.x *= k; v.y *= k }
  return v
}


export default function Bits() {
  const { size, camera } = useThree()
  const mobile = size.width < 760
  const count = mobile ? 360 : 900
  const mesh = useRef<THREE.InstancedMesh>(null!)
  const group = useRef<THREE.Group>(null!)
  const plane = useRef<THREE.Group>(null!)

  const data = useMemo(() => {
    const r = seeded(2025)
    const traces = buildTraces(r)
    const params: P[] = Array.from({ length: count }, () => ({
      a: r(), b: r(), c: r(), d: r(),
      trace: Math.floor(r() * traces.length),
    }))
    const cur = params.map(() => new THREE.Vector3())
    const off = params.map(() => new THREE.Vector3())
    const vel = params.map(() => new THREE.Vector3())
    const scale = new Float32Array(count)
    const rings = Array.from({ length: RINGS }, (_, i) => ({
      R: 1.55 + i * 0.32,
      tilt: new THREE.Euler(0.35 + i * 0.5, i * 1.1, 0.2 * i),
      speed: (i % 2 ? -1 : 1) * (0.22 + i * 0.05),
      q: new THREE.Quaternion(),
    }))
    return { traces, params, cur, off, vel, scale, rings }
  }, [count])

  // fine glowing guides: the orbits and the circuit traces
  const guides = useMemo(() => {
    const mk = () => new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    const segs = (pairs: THREE.Vector3[]) => new THREE.BufferGeometry().setFromPoints(pairs)
    const tracePts = data.traces.flatMap((tr) => tr.slice(1).flatMap((pt, k) => [tr[k], pt]))
    const circle = segs(Array.from({ length: 129 }, (_, k) => new THREE.Vector3(Math.cos((k / 128) * TAU), Math.sin((k / 128) * TAU), 0)))
    const traces = new THREE.LineSegments(segs(tracePts), mk())
    traces.userData.src = tracePts.map((v) => v.clone())
    const ringMat = mk()
    const rings = data.rings.map((rg) => {
      const l = new THREE.Line(circle, ringMat)
      l.scale.setScalar(rg.R)
      return l
    })
    // the shockwave itself: a bright ring that leaves the chip, and a softer one trailing it
    const waveMat = mk()
    const wave = new THREE.Line(circle, waveMat)
    const wave2Mat = mk()
    const wave2 = new THREE.Line(circle, wave2Mat)
    const root = new THREE.Group()
    // radar: range rings and crosshair spokes
    const radarMat = mk()
    const radar = new THREE.Group()
    for (const R of [1.2, 1.9, 2.6]) { const l = new THREE.Line(circle, radarMat); l.scale.setScalar(R); radar.add(l) }
    const spokes: THREE.Vector3[] = []
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU
      spokes.push(new THREE.Vector3(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0), new THREE.Vector3(Math.cos(a) * 2.7, Math.sin(a) * 2.7, 0))
    }
    radar.add(new THREE.LineSegments(segs(spokes), radarMat))
    root.add(traces, ...rings, wave, wave2, radar)
    return { root, traces, rings, ringMat, radar, radarMat, wave, waveMat, wave2, wave2Mat, op: [0, 0, 0], fit: -1 }
  }, [data])

  const geo = useMemo(() => new RoundedBoxGeometry(1, 1, 1, 2, 0.22), [])
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.3, envMapIntensity: 1, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 1.05 })
    // glow takes each bit's own colour, so brighter instance colours bloom
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        'vec3 totalEmissiveRadiance = emissive;',
        '#ifdef USE_COLOR\n vec3 totalEmissiveRadiance = emissive * max(vColor.rgb - 0.45, 0.0);\n#else\n vec3 totalEmissiveRadiance = emissive;\n#endif',
      )
    }
    return m
  }, [])

  const tmp = useMemo(() => ({
    obj: new THREE.Object3D(), v: new THREE.Vector3(), w: new THREE.Vector3(), prev: new THREE.Vector3(), dir: new THREE.Vector3(),
    col: new THREE.Color(), a: new THREE.Color(), b: new THREE.Color(), white: new THREE.Color(1, 1, 1), e: new THREE.Euler(),
    shown: 0, shape: 0, fit: 1, burst: 0,
    // radar interaction
    mx: -9999, my: -9999, click: false, lastSay: -10, keyBreak: false, hoverSvc: -1, prevSt: new Int8Array(SERVICES), sp: new THREE.Vector3(),
  }), [])

  useEffect(() => {
    const move = (e: PointerEvent) => { tmp.mx = e.clientX; tmp.my = e.clientY }
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest?.('a, button, input')) return
      tmp.mx = e.clientX; tmp.my = e.clientY; tmp.click = true
    }
    const key = () => { tmp.keyBreak = true }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', down)
    window.addEventListener('radar:break', key)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('radar:break', key)
    }
  }, [tmp])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const t = prefersReducedMotion ? 0 : state.clock.elapsedTime
    // story chapters on the home page, and the top of each project page
    const inStory = storyOnScreen()
    tmp.shown = damp(tmp.shown, inStory ? 1 : 0, 2.2, dt)
    chipAnchor.swarm = tmp.shown
    const { traces, params, cur, off, vel, scale, rings } = data
    if (inStory && tmp.shape !== sceneTarget.chapter) {
      // a new shot: throw the swarm outward, then let it spiral into the new formation
      if (tmp.shape !== 0 && tmp.shown > 0.3) {
        tmp.burst = 1
        for (let i = 0; i < count; i++) {
          tmp.dir.copy(cur[i]).normalize()
          vel[i].addScaledVector(tmp.dir, 2 + params[i].d * 3)
        }
      }
      tmp.shape = sceneTarget.chapter
    }
    tmp.burst = damp(tmp.burst, 0, 1.4, dt)
    const shape = tmp.shape
    const g = group.current
    g.visible = tmp.shown > 0.01
    if (!g.visible) {
      tmp.click = tmp.keyBreak = false
      if (tmp.hoverSvc !== -1) { tmp.hoverSvc = -1; document.documentElement.classList.remove('net-hover') }
      return
    }

    g.position.copy(chipAnchor.position)
    // circuits, orbits and the radar live in the chip's own frame and turn with the board
    g.scale.setScalar(Math.max(0.0001, chipAnchor.scale))
    g.quaternion.slerp(chipAnchor.quat, 1 - Math.exp(-8 * dt))
    // tighter around the chip on project pages, where the title sits close by
    tmp.fit = damp(tmp.fit, sceneTarget.mode === 4 ? 0.6 : 1, 3, dt)
    const fit = tmp.fit
    if (Math.abs(guides.fit - fit) > 0.001) {
      guides.fit = fit
      for (const ln of [guides.traces]) {
        const src = ln.userData.src as THREE.Vector3[]
        const pos = ln.geometry.attributes.position as THREE.BufferAttribute
        src.forEach((v, k) => { spread(tmp.w.copy(v), fit, true); pos.setXYZ(k, tmp.w.x, tmp.w.y, tmp.w.z) })
        pos.needsUpdate = true
      }
      guides.rings.forEach((l, k) => l.scale.setScalar(rings[k].R * fit))
    }

    tmp.a.lerp(sceneTarget.colorA, 1 - Math.exp(-3 * dt))
    tmp.b.lerp(sceneTarget.colorB, 1 - Math.exp(-3 * dt))
    const m = mesh.current

    // the shockwave: a shell leaving the chip every few seconds
    const pAge = (t % PULSE_EVERY) / 1.8
    const pR = pAge * 4.2
    const pOn = pAge < 1 ? 1 - pAge : 0

    // gyroscope orbits slowly precess
    for (let k = 0; k < rings.length; k++) {
      const ring = rings[k]
      tmp.e.set(ring.tilt.x + Math.sin(t * 0.21 + ring.R) * 0.25, ring.tilt.y + t * 0.12 * Math.sign(ring.speed), ring.tilt.z)
      ring.q.setFromEuler(tmp.e)
      guides.rings[k].quaternion.copy(ring.q)
    }

    // guides fade in with their chapter, and swell a little as the shockwave passes
    const swell = 1 + pOn * 0.6
    const targets = [shape === 2 ? 0.34 : 0, shape === 3 ? 0.45 : 0, shape === 4 ? 0.22 : 0]
    for (let k = 0; k < 3; k++) guides.op[k] = damp(guides.op[k], targets[k] * tmp.shown * swell, 3, dt)
    const lines = [guides.ringMat, guides.traces.material, guides.radarMat] as THREE.LineBasicMaterial[]
    lines.forEach((lm, k) => {
      lm.opacity = guides.op[k]
      lm.color.copy(tmp.a).lerp(tmp.b, 0.35).lerp(tmp.white, 0.25)
      lm.visible = guides.op[k] > 0.003
    })

    const wr = Math.max(0.01, pR)
    guides.wave.scale.setScalar(wr)
    const waveOn = shape === 1 ? 0 : tmp.shown // no shockwave over the network
    guides.waveMat.opacity = pOn * pOn * 0.9 * waveOn
    guides.waveMat.color.copy(tmp.a).lerp(tmp.white, 0.5)
    guides.wave2.scale.setScalar(Math.max(0.01, wr * 0.82))
    guides.wave2Mat.opacity = pOn * 0.35 * waveOn
    guides.wave2Mat.color.copy(tmp.b)
    // the wave runs out across the board itself
    guides.wave.scale.multiplyScalar(fit)
    guides.wave2.scale.multiplyScalar(fit)

    guides.radar.scale.setScalar(fit)
    const sweep = t * 1.25
    const clock = state.clock.elapsedTime
    const states = shape === 4 ? servicePos.map((_, k) => serviceAt(k, t, clock)) : null
    if (states) {
      // which service the pointer is on
      plane.current.updateMatrixWorld()
      let best = -1, bestD = 44 * 44
      if (tmp.shown > 0.6) {
        for (let k = 0; k < SERVICES; k++) {
          tmp.sp.copy(servicePos[k]).multiplyScalar(fit).applyMatrix4(plane.current.matrixWorld).project(camera)
          const d2 = ((tmp.sp.x * 0.5 + 0.5) * size.width - tmp.mx) ** 2 + ((-tmp.sp.y * 0.5 + 0.5) * size.height - tmp.my) ** 2
          if (d2 < bestD) { bestD = d2; best = k }
        }
      }
      if (best !== tmp.hoverSvc) { tmp.hoverSvc = best; document.documentElement.classList.toggle('net-hover', best >= 0) }
      const act = (k: number) => {
        const s0 = states[k].st
        overrides[k] = { kind: s0 === 1 || s0 === 2 ? 'fix' : 'break', t0: clock, told: false }
        tmp.lastSay = clock
        if (overrides[k]!.kind === 'fix') radarSay(`<b>Service ${k + 1} fixed by hand</b> · you beat the agent to it`)
        else radarSay(`<b>Incident injected on service ${k + 1}</b> · the agent is on its way`)
      }
      if (tmp.click && best >= 0) act(best)
      if (tmp.keyBreak) {
        const healthy = states.map((s, k) => (s.st === 0 ? k : -1)).filter((k) => k >= 0)
        if (healthy.length) act(healthy[Math.floor(Math.random() * healthy.length)])
      }
      // narrate what the agent does
      for (let k = 0; k < SERVICES; k++) {
        const now = states[k].st
        if (now !== tmp.prevSt[k]) {
          const o = overrides[k]
          if (now === 3 && o?.kind === 'break' && !o.told) { o.told = true; radarSay(`<b>Agent resolved service ${k + 1}</b> · triaged and fixed in 3.0s`) }
          // background incidents are narrated at most every few seconds, and never over the visitor's own
          else if (now === 1 && !o && tmp.shown > 0.6 && clock - tmp.lastSay > 5 && !overrides.some(Boolean)) { tmp.lastSay = clock; radarSay(`<b>Service ${k + 1}: ${STAGE[1]}</b> · agent dispatched`) }
          tmp.prevSt[k] = now
        }
      }
    } else if (tmp.hoverSvc !== -1) { tmp.hoverSvc = -1; document.documentElement.classList.remove('net-hover') }
    tmp.click = false
    tmp.keyBreak = false

    for (let i = 0; i < count; i++) {
      const p = params[i]
      const target = tmp.v
      let tint: THREE.Color | null = null
      let size = 0
      let glow = 0
      let streaky = 1
      if (shape === 1) {
        // chapter I belongs to NeuralNet: the bits tuck away into the chip
        target.set(0, 0, 0)
      } else if (shape === 2) {
        const ring = rings[Math.floor(p.a * RINGS)]
        if (p.d < 0.62) {
          // comets racing around precessing orbits: long trails, white-hot heads
          const train = Math.floor(p.b * 11) / 11
          const inTrain = p.c // 0 tail .. 1 head
          const u = (train + inTrain * 0.1) * TAU + t * ring.speed * TAU * 0.7
          target.set(Math.cos(u) * ring.R, Math.sin(u) * ring.R, 0).applyQuaternion(ring.q)
          size = 0.028 + Math.pow(inTrain, 3) * 0.085
          glow = Math.pow(inTrain, 5) * 4 + 0.35
        } else {
          // the agent at work: sparks shot from the chip out to an orbit and back
          const cyc = (t * (0.55 + p.b * 0.35) + p.c) % 1
          const out = cyc < 0.5 ? cyc * 2 : (1 - cyc) * 2
          const ease = 1 - Math.pow(1 - out, 3)
          const ang = p.a * TAU * 7 + p.d * 13
          tmp.w.set(Math.cos(ang) * ring.R, Math.sin(ang) * ring.R, 0).applyQuaternion(ring.q)
          target.copy(tmp.w).multiplyScalar(0.12 + ease * 0.88)
          // a flare where each spark touches the orbit
          const touch = Math.exp(-Math.abs(cyc - 0.5) * 18)
          size = 0.035 + touch * 0.06
          glow = 1.6 + touch * 4
        }
      } else if (shape === 4 && states) {
        if (p.a < 0.2) {
          // the sweep: a radial beam with a fading afterglow behind it
          const r = 0.95 + p.b * 1.75
          const lag = p.c * p.c * 1.1
          const ang = sweep - lag
          target.set(Math.cos(ang) * r, Math.sin(ang) * r, 0.04)
          size = 0.03 + (1 - p.c) * 0.04
          glow = Math.pow(1 - p.c, 3) * 3.2 + 0.15
        } else if (p.a < 0.52) {
          // a service: a small cluster of bits whose colour tells its state
          const k = Math.floor(p.b * SERVICES)
          const { st, f } = states[k]
          const jit = st === 1 ? Math.sin(t * 40 + p.c * 20) * 0.03 : 0
          target.copy(servicePos[k]).add(tmp.w.set((p.c - 0.5) * 0.26 + jit, (p.d - 0.5) * 0.26, (p.c * 7 % 1 - 0.5) * 0.18))
          size = 0.06 + p.d * 0.025
          streaky = 0
          // the sweep lights each service as it passes over it
          const d = Math.atan2(servicePos[k].y, servicePos[k].x) - sweep
          const passed = ((d % TAU) + TAU) % TAU
          const lit = Math.exp(-(TAU - passed) * 3) * 1.2
          if (st === 1) { tint = RED; glow = 1.4 + Math.abs(Math.sin(t * 9)) * 2.2; size *= 1.15 }
          else if (st === 2) { tint = RED; glow = 1 + f * 0.5 }
          else if (st === 3) { tint = GREEN; glow = 3.4 * (1 - f) + 0.8 }
          else glow = 0.25 + lit
          if (k === tmp.hoverSvc) { size *= 1.3; glow += 1.2 }
        } else if (p.a < 0.78) {
          // triage: the agent streams from the chip out to the service in trouble
          const k = Math.floor(p.b * SERVICES)
          const { st } = states[k]
          const u = (t * 1.3 + p.c) % 1
          tmp.w.copy(servicePos[k])
          target.copy(tmp.w).multiplyScalar(0.3 + u * 0.66)
          if (st === 2) { size = 0.045; glow = 2.6 }
        } else if (p.a < 0.92) {
          // faint telemetry dots drifting around the range rings
          const R = [1.2, 1.9, 2.6][Math.floor(p.b * 3)]
          const ang = p.c * TAU + t * 0.05 * (p.d - 0.5)
          target.set(Math.cos(ang) * R, Math.sin(ang) * R, 0)
          size = 0.022
          glow = 0.2
          streaky = 0
        }
      } else {
        // packets along circuit traces: a bright head with a slim tail, flaring at the pins
        const u = (p.a + t * (0.17 + p.b * 0.1)) % 1
        along(traces[p.trace], u, target)
        if (p.d < 0.26) {
          size = 0.075 * (u > 0.95 ? (1 - u) / 0.05 : 1)
          glow = 0.6 + (u > 0.8 ? (u - 0.8) / 0.15 * 2 : 0)
        }
      }

      spread(target, fit, shape === 3)

      // shockwave: bits it passes flare and get nudged outward
      if (pOn > 0 && size > 0) {
        const hit = Math.exp(-((target.length() - pR * fit) ** 2) * 10) * pOn
        glow += hit * 3.6
        if (hit > 0.02) target.multiplyScalar(1 + hit * 0.18)
      }

      // each bit rides exactly on its target, plus an offset that decays away:
      // that offset is what makes a reassembling swarm burst out and spiral back in
      const c = cur[i], o3 = off[i], v = vel[i]
      tmp.prev.copy(c)
      if (scale[i] < 0.003) { o3.copy(target).multiplyScalar(-0.92); v.crossVectors(target, UP).multiplyScalar(1.6 + p.d * 1.6) }
      tmp.w.crossVectors(o3, UP).multiplyScalar(tmp.burst * 5 * dt)
      v.add(tmp.w)
      o3.addScaledVector(v, dt)
      v.multiplyScalar(Math.exp(-5 * dt))
      o3.multiplyScalar(Math.exp(-(3 + p.d * 2) * dt))
      c.copy(target).add(o3)

      // staggered so the swarm assembles from the chip outward
      const want = tmp.shown > p.a * 0.85 ? size : 0
      scale[i] = damp(scale[i], want, 6, dt)

      // stretch along the direction of travel, like a long exposure
      const o = tmp.obj
      o.position.copy(c).multiplyScalar(0.35 + 0.65 * tmp.shown)
      tmp.dir.subVectors(c, tmp.prev)
      const step = tmp.dir.length()
      const speed = step < 0.35 ? step / Math.max(dt, 1e-4) : 0 // a jump back to the start is not motion
      const stretch = Math.min(shape === 2 ? 9 : 5, 1 + speed * (shape === 2 ? 2 : 1.4) * streaky)
      if (speed > 0.05 && stretch > 1.2) {
        o.quaternion.setFromUnitVectors(Z, tmp.dir.normalize())
        o.scale.set(scale[i] * 0.5, scale[i] * 0.5, scale[i] * stretch)
      } else {
        o.rotation.set(p.b * 6 + t * (p.c - 0.5) * 0.6, p.c * 6 + t * 0.4 * (p.d - 0.5), p.d * 6)
        o.scale.setScalar(scale[i])
      }
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)

      // palette colour across the swarm, heating toward white as it glows
      if (tint) tmp.col.copy(tint).multiplyScalar(0.7 + glow * 0.8).lerp(tmp.white, Math.min(0.4, glow * 0.1))
      else tmp.col.copy(tmp.a).lerp(tmp.b, p.a).multiplyScalar(0.8 + p.c * 0.3 + glow * 0.8).lerp(tmp.white, Math.min(0.55, glow * 0.18))
      m.setColorAt(i, tmp.col)
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })

  return (
    <group ref={group} visible={false}>
      {/* the shapes are drawn in the x/y plane; this lays that plane onto the board */}
      <group ref={plane} rotation={[-Math.PI / 2, 0, 0]}>
        <primitive object={guides.root} />
        <instancedMesh ref={mesh} args={[geo, mat, count]} frustumCulled={false} />
      </group>
    </group>
  )
}
