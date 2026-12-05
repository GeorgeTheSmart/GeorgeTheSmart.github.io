import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { chipAnchor, seeded, storyOnScreen } from './Bits'
import { pointer, prefersReducedMotion, sceneTarget } from '../lib/store'

/**
 * Chapter I, The Model: a small feed-forward network you can play with.
 * Glowing neurons in four layers, every weight drawn as a fine line (one colour for
 * positive weights, the other for negative). A forward pass is real arithmetic on
 * those weights: a neuron's light is its activation, and comets of light run along
 * each weight as the signal moves through. When a pass reaches the output layer the
 * winning neuron flares and the readout on the page names it and its confidence.
 *
 * Play with it:
 *  - hover a neuron to fire a pass from it; sweeping across neurons plays them
 *  - click or tap one for a stronger pass
 *  - drag a neuron: the network stretches like a web, the weights under tension glow,
 *    and letting go launches a pass whose strength follows how far you pulled
 * The neurons drift gently on their own, the network leans toward the pointer, and
 * when nobody is playing it runs a pass on random inputs every few seconds.
 */

const LAYERS = [4, 6, 6, 3]
const GAP_X = 1.7
const GAP_Y = 0.62
const HOP = 0.42 // seconds for a signal to cross one layer of weights
const IDLE = 3.4 // seconds between automatic passes once the pointer is idle
const HIT_PX = 34 // how close the pointer must be to a neuron to pick it
const MAX_PASSES = 6
const TRAIL = 4 // dots per comet
const MAX_PULL = 1.3
const OUT_NAMES = ['A', 'B', 'C']

type Edge = { a: number; b: number; w: number; layer: number; len: number }
type Pass = { t0: number; from: number; act: Float32Array; gain: number; done: boolean; src: number }

function build() {
  const r = seeded(77)
  const pos: THREE.Vector3[] = []
  const layer: number[] = []
  const first: number[] = []
  LAYERS.forEach((n, li) => {
    first.push(pos.length)
    for (let k = 0; k < n; k++) {
      pos.push(new THREE.Vector3((li - (LAYERS.length - 1) / 2) * GAP_X, ((n - 1) / 2 - k) * GAP_Y, 0))
      layer.push(li)
    }
  })
  const edges: Edge[] = []
  const into: number[][] = pos.map(() => [])
  const out: number[][] = pos.map(() => [])
  for (let li = 0; li < LAYERS.length - 1; li++) {
    for (let a = first[li]; a < first[li] + LAYERS[li]; a++) {
      for (let b = first[li + 1]; b < first[li + 1] + LAYERS[li + 1]; b++) {
        into[b].push(edges.length)
        out[a].push(edges.length)
        edges.push({ a, b, w: r() * 2 - 1, layer: li, len: pos[a].distanceTo(pos[b]) })
      }
    }
  }
  const neighbours = pos.map((_, n) => [...into[n].map((e) => edges[e].a), ...out[n].map((e) => edges[e].b)])
  const bias = pos.map(() => (r() - 0.5) * 0.4)
  return { pos, layer, first, edges, into, out, neighbours, bias, r }
}
type Net = ReturnType<typeof build>

/** Run the network forward from a set of activations in layer `from`; each later layer is normalised so something always lights. */
function forward(net: Net, act: Float32Array, from: number) {
  for (let li = from + 1; li < LAYERS.length; li++) {
    let max = 0
    for (let n = net.first[li]; n < net.first[li] + LAYERS[li]; n++) {
      let z = net.bias[n]
      for (const e of net.into[n]) z += net.edges[e].w * act[net.edges[e].a]
      act[n] = Math.max(0, Math.tanh(z * 1.4))
      max = Math.max(max, act[n])
    }
    if (max > 0) for (let n = net.first[li]; n < net.first[li] + LAYERS[li]; n++) act[n] /= max
  }
}

/** Light envelope after a signal arrives: a quick rise, then a slow fade. */
const env = (age: number) => (age < 0 ? 0 : (1 - Math.exp(-age * 16)) * Math.exp(-age * 0.85))

/** A soft round glow, drawn once into a canvas. */
function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.18, 'rgba(255,255,255,0.55)')
  grad.addColorStop(0.45, 'rgba(255,255,255,0.12)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export default function NeuralNet() {
  const { camera, size } = useThree()
  const net = useMemo(build, [])
  const N = net.pos.length
  const E = net.edges.length
  const group = useRef<THREE.Group>(null!)
  const nodes = useRef<THREE.InstancedMesh>(null!)
  const rings = useRef<THREE.InstancedMesh>(null!)
  const halos = useRef<THREE.InstancedMesh>(null!)
  const comets = useRef<THREE.InstancedMesh>(null!)
  const tex = useMemo(glowTexture, [])

  const lines = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(E * 6), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(E * 6), 3))
    const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    const l = new THREE.LineSegments(geo, mat)
    l.frustumCulled = false
    return l
  }, [E])

  const st = useMemo(() => ({
    shown: 0, hovered: -1, lastHover: -1, lastFire: -10, lastInput: -10, mx: -9999, my: -9999,
    down: false, up: false, grab: -1, pull: 0, keyFire: false,
    passes: [] as Pass[], kick: new Float32Array(N),
    // live positions: rest position + a springy offset
    off: net.pos.map(() => new THREE.Vector3()), vel: net.pos.map(() => new THREE.Vector3()), at: net.pos.map((p) => p.clone()),
    grabTo: new THREE.Vector3(), want: new THREE.Vector3(), nb: new THREE.Vector3(),
    ray: new THREE.Raycaster(), plane: new THREE.Plane(), ndc: new THREE.Vector2(), hit: new THREE.Vector3(), normal: new THREE.Vector3(),
    a: new THREE.Color(), b: new THREE.Color(), col: new THREE.Color(), white: new THREE.Color(1, 1, 1),
    v: new THREE.Vector3(), obj: new THREE.Object3D(), sway: new THREE.Quaternion(), eul: new THREE.Euler(),
    glow: new Float32Array(N), near: new Float32Array(N), edgeGlow: new Float32Array(E), edgeAt: new Float32Array(E), edgeHead: new Float32Array(E),
    readout: null as HTMLElement | null,
  }), [net, N, E])

  // pointer: hover picks the nearest neuron on screen; press grabs it, release launches a pass
  useEffect(() => {
    const move = (e: PointerEvent) => { st.mx = e.clientX; st.my = e.clientY; st.lastInput = performance.now() / 1000 }
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest?.('a, button, input')) return
      st.mx = e.clientX; st.my = e.clientY; st.down = true; st.lastInput = performance.now() / 1000
      // on a neuron: keep the browser from selecting text while dragging it
      if (st.hovered >= 0 && e.pointerType === 'mouse') e.preventDefault()
    }
    const up = () => { st.up = true }
    const leave = () => { st.mx = st.my = -9999 }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    document.addEventListener('pointerleave', leave)
    // keyboard and screen-reader users fire a pass with the button under the chapter text
    const key = () => { st.keyFire = true }
    window.addEventListener('net:fire', key)
    return () => {
      window.removeEventListener('net:fire', key)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      document.removeEventListener('pointerleave', leave)
      document.documentElement.classList.remove('net-hover', 'net-grab')
    }
  }, [st])

  const push = (p: Pass) => {
    st.passes.push(p)
    if (st.passes.length > MAX_PASSES) st.passes.shift()
    st.lastFire = p.t0
  }
  const fire = (t: number, node: number, gain: number) => {
    const act = new Float32Array(N)
    act[node] = 1
    forward(net, act, net.layer[node])
    push({ t0: t, from: net.layer[node], act, gain, done: false, src: node })
    st.kick[node] = Math.min(1.5, gain)
  }
  const fireRandom = (t: number, gain = 0.85) => {
    const act = new Float32Array(N)
    for (let n = 0; n < LAYERS[0]; n++) act[n] = net.r() < 0.6 ? 0.35 + net.r() * 0.65 : 0
    if (act.every((x) => x === 0)) act[0] = 1
    forward(net, act, 0)
    push({ t0: t, from: 0, act, gain, done: false, src: -1 })
  }
  /** The pass has reached the outputs: flare the winner and tell the page. */
  const arrive = (ps: Pass) => {
    ps.done = true
    const o0 = net.first[LAYERS.length - 1]
    let best = o0
    let sum = 0
    for (let n = o0; n < N; n++) { sum += Math.exp(ps.act[n] * 3); if (ps.act[n] > ps.act[best]) best = n }
    st.kick[best] = Math.max(st.kick[best], 1.1 * ps.gain)
    const conf = Math.exp(ps.act[best] * 3) / sum
    if (!st.readout) st.readout = document.getElementById('net-readout')
    if (st.readout) {
      const from = ps.src < 0 ? 'random inputs' : `${ps.from === 0 ? 'input' : `layer ${ps.from + 1}`} neuron ${ps.src - net.first[ps.from] + 1}`
      st.readout.innerHTML = `<b>Output ${OUT_NAMES[best - o0]}</b> · ${Math.round(conf * 100)}% confident · from ${from}`
      st.readout.classList.remove('ping')
      void st.readout.offsetWidth
      st.readout.classList.add('ping')
    }
  }

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const t = state.clock.elapsedTime
    const want = storyOnScreen() && sceneTarget.chapter === 1 ? 1 : 0
    st.shown = THREE.MathUtils.damp(st.shown, want, 2.6, dt)
    chipAnchor.net = st.shown
    const g = group.current
    g.visible = st.shown > 0.01
    const root = document.documentElement
    if (!g.visible) {
      if (st.hovered !== -1 || st.grab !== -1) { st.hovered = st.grab = -1; root.classList.remove('net-hover', 'net-grab') }
      st.down = st.up = false
      return
    }

    // sit where the chip is, stand facing the viewer and lean toward the pointer
    const fit = sceneTarget.mode === 4 ? 0.62 : 1
    g.position.copy(chipAnchor.position)
    g.scale.setScalar(Math.max(0.0001, chipAnchor.scale * fit * (0.85 + 0.15 * st.shown)))
    const lean = st.grab >= 0 ? 0.4 : 1 // hold still while a neuron is being dragged
    st.sway.setFromEuler(st.eul.set(-pointer.sy * 0.18 * lean, pointer.sx * 0.3 * lean, 0))
    g.quaternion.slerp(st.sway, 1 - Math.exp(-6 * dt))
    g.updateMatrixWorld()

    // which neuron the pointer is on
    let best = -1
    let bestD = HIT_PX * HIT_PX
    for (let n = 0; n < N; n++) {
      st.v.copy(st.at[n]).applyMatrix4(g.matrixWorld).project(camera)
      const sx = (st.v.x * 0.5 + 0.5) * size.width
      const sy = (-st.v.y * 0.5 + 0.5) * size.height
      const d2 = (sx - st.mx) ** 2 + (sy - st.my) ** 2
      st.near[n] = Math.exp(-d2 / (130 * 130)) * 0.35
      if (d2 < bestD && st.shown > 0.6) { bestD = d2; best = n }
    }
    if (st.grab >= 0) best = st.grab
    if (best !== st.hovered) {
      st.hovered = best
      root.classList.toggle('net-hover', best >= 0)
      // sweeping across the neurons plays them
      if (best >= 0 && st.grab < 0 && best !== st.lastHover && t - st.lastFire > 0.12) fire(t, best, 0.8)
      if (best >= 0) st.lastHover = best
    }

    // press on a neuron grabs it; release launches a pass as strong as the pull
    if (st.down) {
      st.down = false
      if (best >= 0) { st.grab = best; st.pull = 0; root.classList.add('net-grab'); fire(t, best, 0.9) }
    }
    if (st.up) {
      st.up = false
      if (st.grab >= 0) {
        fire(t, st.grab, 0.9 + Math.min(1, st.pull / MAX_PULL) * 0.7)
        st.grab = -1
        root.classList.remove('net-grab')
      }
    }
    if (st.grab >= 0) {
      // follow the pointer across the network's own plane
      st.normal.set(0, 0, 1).applyQuaternion(g.quaternion)
      st.plane.setFromNormalAndCoplanarPoint(st.normal, g.position)
      st.ndc.set((st.mx / size.width) * 2 - 1, -(st.my / size.height) * 2 + 1)
      st.ray.setFromCamera(st.ndc, camera)
      if (st.ray.ray.intersectPlane(st.plane, st.hit)) {
        g.worldToLocal(st.grabTo.copy(st.hit)).sub(net.pos[st.grab])
        if (st.grabTo.length() > MAX_PULL) st.grabTo.setLength(MAX_PULL)
        st.pull = st.grabTo.length()
      }
    }

    if (st.keyFire) { st.keyFire = false; fireRandom(t, 1.3) }
    // nobody playing: run a pass on random inputs now and then
    const idle = performance.now() / 1000 - st.lastInput > 1.5
    if (idle && st.grab < 0 && t - st.lastFire > IDLE && !prefersReducedMotion) fireRandom(t)

    // springs: each neuron drifts gently, is tugged by its neighbours, and the grabbed one follows the pointer
    for (let n = 0; n < N; n++) {
      const off = st.off[n], vel = st.vel[n]
      if (n === st.grab) {
        off.lerp(st.grabTo, 1 - Math.exp(-18 * dt))
        vel.set(0, 0, 0)
      } else {
        st.nb.set(0, 0, 0)
        for (const m of net.neighbours[n]) st.nb.add(st.off[m])
        st.want.copy(st.nb).multiplyScalar(0.32 / net.neighbours[n].length)
        if (!prefersReducedMotion) st.want.add(st.v.set(0, Math.sin(t * 0.8 + n * 1.3) * 0.035, Math.sin(t * 0.6 + n * 2.1) * 0.12))
        vel.addScaledVector(st.v.subVectors(st.want, off), 70 * dt).multiplyScalar(Math.exp(-6 * dt))
        off.addScaledVector(vel, dt)
      }
      st.at[n].copy(net.pos[n]).add(off)
    }

    st.a.lerp(sceneTarget.colorA, 1 - Math.exp(-3 * dt))
    st.b.lerp(sceneTarget.colorB, 1 - Math.exp(-3 * dt))

    // add up what every live pass contributes to each neuron and weight
    const glow = st.glow
    glow.fill(0)
    st.edgeGlow.fill(0)
    st.edgeHead.fill(-1)
    for (let i = st.passes.length - 1; i >= 0; i--) {
      const ps = st.passes[i]
      const age = t - ps.t0
      if (age > 6) { st.passes.splice(i, 1); continue }
      if (!ps.done && age >= (LAYERS.length - 1 - ps.from) * HOP) arrive(ps)
      for (let n = 0; n < N; n++) {
        const li = net.layer[n]
        if (li < ps.from || ps.act[n] === 0) continue
        glow[n] = Math.max(glow[n], ps.act[n] * ps.gain * env(age - (li - ps.from) * HOP))
      }
      for (let k = 0; k < E; k++) {
        const e = net.edges[k]
        if (e.layer < ps.from) continue
        const carried = Math.abs(e.w) * ps.act[e.a] * ps.gain
        if (carried < 0.04) continue
        const local = (age - (e.layer - ps.from) * HOP) / HOP
        if (local < 0) continue
        if (local < 1.35 && carried > st.edgeAt[k] * 0.5 * (st.edgeHead[k] >= 0 ? 1 : 0)) { st.edgeHead[k] = local; st.edgeAt[k] = carried }
        st.edgeGlow[k] = Math.max(st.edgeGlow[k], carried * (local < 1 ? local : env((local - 1) * HOP + 0.06)))
      }
    }

    const show = st.shown
    const h = st.hovered
    const o = st.obj
    const m = nodes.current, rg = rings.current, hl = halos.current
    for (let n = 0; n < N; n++) {
      st.kick[n] = Math.max(0, st.kick[n] - dt * 1.4)
      const kick = st.kick[n]
      const breathe = prefersReducedMotion ? 0 : (Math.sin(t * 1.6 + n * 0.9) * 0.5 + 0.5) * 0.08
      const lit = Math.min(1.8, glow[n] + st.near[n] + breathe + (n === h ? 0.5 : 0) + kick * 0.4)
      o.position.copy(st.at[n])
      o.rotation.set(0, 0, 0)
      o.scale.setScalar((1 + lit * 0.3 + (n === h ? 0.25 : 0) + (n === st.grab ? 0.2 : 0)) * show)
      o.updateMatrix()
      m.setMatrixAt(n, o.matrix)
      // a neuron: a dim solid at rest, heating to white as it fires
      st.col.copy(st.a).multiplyScalar(0.35 + lit * 1.6).lerp(st.white, Math.min(0.7, lit * 0.45))
      m.setColorAt(n, st.col)
      // its outline ring, which bursts outward when it fires hard
      o.scale.setScalar((1 + (1 - Math.min(1, kick)) * Math.min(1, kick) * 3.2 + (n === h ? 0.2 : 0)) * show)
      o.updateMatrix()
      rg.setMatrixAt(n, o.matrix)
      st.col.copy(st.a).lerp(st.white, 0.35).multiplyScalar(0.28 + lit * 0.9 + kick * 1.6)
      rg.setColorAt(n, st.col)
      // a soft halo of light around it
      o.position.z -= 0.01
      o.scale.setScalar((0.55 + lit * 0.75 + kick * 0.5) * show)
      o.updateMatrix()
      hl.setMatrixAt(n, o.matrix)
      st.col.copy(st.a).lerp(st.b, net.layer[n] / (LAYERS.length - 1) * 0.5).multiplyScalar(0.12 + lit * 0.75 + kick * 0.6)
      hl.setColorAt(n, st.col)
    }
    for (const im of [m, rg, hl]) {
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }

    // weights: a faint line in the colour of their sign, lit by the signal they carry and
    // by tension when the network is stretched; the hovered neuron shows all its connections
    const posAttr = lines.geometry.attributes.position as THREE.BufferAttribute
    const colors = lines.geometry.attributes.color as THREE.BufferAttribute
    const cm = comets.current
    for (let k = 0; k < E; k++) {
      const e = net.edges[k]
      const A = st.at[e.a], B = st.at[e.b]
      posAttr.setXYZ(k * 2, A.x, A.y, A.z)
      posAttr.setXYZ(k * 2 + 1, B.x, B.y, B.z)
      const tension = Math.min(1, Math.abs(A.distanceTo(B) - e.len) * 1.6)
      const touch = h >= 0 && (e.a === h || e.b === h) ? 0.45 + Math.abs(e.w) * 0.6 : 0
      const lit = st.edgeGlow[k] * 1.4 + touch + tension * 0.9
      const base = 0.07 + Math.abs(e.w) * 0.12
      st.col.copy(e.w >= 0 ? st.a : st.b).multiplyScalar((base + lit) * show).lerp(st.white, Math.min(0.55, lit * 0.25) * show)
      colors.setXYZ(k * 2, st.col.r, st.col.g, st.col.b)
      colors.setXYZ(k * 2 + 1, st.col.r, st.col.g, st.col.b)
      // a comet riding the weight while its signal is in flight: a bright head and a fading tail
      const u = st.edgeHead[k]
      for (let j = 0; j < TRAIL; j++) {
        const uj = u - j * 0.08
        if (u >= 0 && uj >= 0 && uj <= 1) {
          const s = uj * uj * (3 - 2 * uj)
          o.position.copy(A).lerp(B, s)
          o.scale.setScalar((0.7 + st.edgeAt[k] * 0.8) * (1 - j / TRAIL) * show)
        } else o.scale.setScalar(0)
        o.updateMatrix()
        cm.setMatrixAt(k * TRAIL + j, o.matrix)
        st.col.copy(e.w >= 0 ? st.a : st.b).lerp(st.white, j === 0 ? 0.65 : 0.2).multiplyScalar((1.3 + st.edgeAt[k] * 1.6) * (1 - j / TRAIL))
        cm.setColorAt(k * TRAIL + j, st.col)
      }
    }
    posAttr.needsUpdate = true
    colors.needsUpdate = true
    cm.instanceMatrix.needsUpdate = true
    if (cm.instanceColor) cm.instanceColor.needsUpdate = true
  })

  return (
    <group ref={group} visible={false}>
      <instancedMesh ref={halos} args={[undefined, undefined, N]} frustumCulled={false} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </instancedMesh>
      <primitive object={lines} />
      <instancedMesh ref={comets} args={[undefined, undefined, E * TRAIL]} frustumCulled={false}>
        <sphereGeometry args={[0.04, 14, 10]} />
        <meshBasicMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={rings} args={[undefined, undefined, N]} frustumCulled={false}>
        <ringGeometry args={[0.15, 0.165, 48]} />
        <meshBasicMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={nodes} args={[undefined, undefined, N]} frustumCulled={false}>
        <sphereGeometry args={[0.1, 32, 20]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  )
}
