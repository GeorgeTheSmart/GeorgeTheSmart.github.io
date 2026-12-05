import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor, RoundedBox } from '@react-three/drei'
import { EffectComposer, Bloom, ChromaticAberration, Noise, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ChromaticAberrationEffect } from 'postprocessing'
import * as THREE from 'three'
import Bits, { chipAnchor } from './Bits'
import NeuralNet from './NeuralNet'
import { particleFragment, particleVertex } from './shaders'
import { boardFragment, dieFragment, traceFragment, traceVertex, uvVertex, viaFragment, viaVertex } from './chipShaders'
import { pointer, scrollState, sceneTarget, prefersReducedMotion, liteGraphics } from '../lib/store'

type Layout = { x: number; y: number; z: number; s: number }
const LAYOUTS: Layout[] = [
  { x: 1.7, y: 0.0, z: 0, s: 1.0 }, // hero
  { x: -1.9, y: -0.1, z: -0.6, s: 0.72 }, // about
  { x: 2.6, y: 0.2, z: -2.4, s: 0.6 }, // work
  { x: 1.9, y: -0.2, z: -0.8, s: 1.05 }, // contact
  { x: 0, y: 0.55, z: -0.5, s: 0.85 }, // project detail
]

const damp = THREE.MathUtils.damp

/** Push the object back when it would sit behind readable text. */
function depthFor(L: Layout, mobile: boolean) {
  let z = L.z
  if (mobile && sceneTarget.mode !== 0) z -= 3
  if (sceneTarget.mode === 4 && scrollState.y > window.innerHeight * 0.5) z -= 5
  return z
}

const PINS_PER_SIDE = 12
const HALF = 0.72 // half-width of the chip package

/** Manhattan-routed traces fanning out from every pin, with per-vertex distance for pulses. */
function buildTraces() {
  const pos: number[] = []
  const dist: number[] = []
  const len: number[] = []
  const seed: number[] = []
  const vias: number[] = []
  const viaSeed: number[] = []
  const sides = [
    { n: [1, 0], t: [0, 1] },
    { n: [-1, 0], t: [0, -1] },
    { n: [0, 1], t: [-1, 0] },
    { n: [0, -1], t: [1, 0] },
  ]
  const rnd = (a: number, b: number) => a + Math.random() * (b - a)
  for (const { n, t } of sides) {
    for (let i = 0; i < PINS_PER_SIDE; i++) {
      const off = -0.6 + (i / (PINS_PER_SIDE - 1)) * 1.2
      const spread = (i - (PINS_PER_SIDE - 1) / 2) / ((PINS_PER_SIDE - 1) / 2)
      const p0 = [n[0] * (HALF + 0.1) + t[0] * off, n[1] * (HALF + 0.1) + t[1] * off]
      const a = rnd(0.12, 0.45)
      const p1 = [p0[0] + n[0] * a, p0[1] + n[1] * a]
      const b = spread * rnd(0.2, 0.9)
      const p2 = [p1[0] + t[0] * b, p1[1] + t[1] * b]
      const c = rnd(0.35, 1.5)
      const p3 = [p2[0] + n[0] * c, p2[1] + n[1] * c]
      const pts = [p0, p1, p2, p3]
      const s = Math.random()
      let acc = 0
      const total = a + Math.abs(b) + c
      for (let k = 0; k < 3; k++) {
        const A = pts[k], B = pts[k + 1]
        const l = Math.hypot(B[0] - A[0], B[1] - A[1])
        pos.push(A[0], 0, A[1], B[0], 0, B[1])
        dist.push(acc, acc + l)
        len.push(total, total)
        seed.push(s, s)
        acc += l
      }
      vias.push(p3[0], 0.001, p3[1])
      viaSeed.push(s)
    }
  }
  const lines = new THREE.BufferGeometry()
  lines.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  lines.setAttribute('aDist', new THREE.Float32BufferAttribute(dist, 1))
  lines.setAttribute('aLen', new THREE.Float32BufferAttribute(len, 1))
  lines.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1))
  const dots = new THREE.BufferGeometry()
  dots.setAttribute('position', new THREE.Float32BufferAttribute(vias, 3))
  dots.setAttribute('aSeed', new THREE.Float32BufferAttribute(viaSeed, 1))
  return { lines, dots }
}

/** Gold-ish pins along the four package edges. */
function Pins() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    let k = 0
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < PINS_PER_SIDE; i++) {
        const off = -0.6 + (i / (PINS_PER_SIDE - 1)) * 1.2
        const horizontal = side < 2
        const sign = side % 2 === 0 ? 1 : -1
        const x = horizontal ? sign * (HALF + 0.06) : off
        const z = horizontal ? off : sign * (HALF + 0.06)
        m.makeRotationY(horizontal ? 0 : Math.PI / 2)
        m.setPosition(x, 0.03, z)
        ref.current.setMatrixAt(k++, m)
      }
    }
    ref.current.instanceMatrix.needsUpdate = true
  }, [])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, PINS_PER_SIDE * 4]}>
      <boxGeometry args={[0.16, 0.025, 0.045]} />
      <meshPhysicalMaterial color="#c9b37a" metalness={1} roughness={0.25} envMapIntensity={1.6} />
    </instancedMesh>
  )
}

/** Small SMD parts scattered on the board. */
function Components() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const count = 22
  // the loose parts give way to the swarm in the story chapters
  useFrame(() => {
    const k = 1 - chipAnchor.swarm
    ref.current.visible = k > 0.02
    ref.current.scale.setScalar(Math.max(0.001, k))
  })
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.2
      const r = 1.35 + Math.random() * 1.1
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.round(Math.random()) * Math.PI / 2)
      const sx = 0.8 + Math.random() * 0.8
      m.compose(new THREE.Vector3(Math.cos(ang) * r, 0.025, Math.sin(ang) * r), q, new THREE.Vector3(sx, 1, 1))
      ref.current.setMatrixAt(i, m)
    }
    ref.current.instanceMatrix.needsUpdate = true
  }, [])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <boxGeometry args={[0.12, 0.05, 0.06]} />
      <meshPhysicalMaterial color="#23252e" metalness={0.4} roughness={0.5} />
    </instancedMesh>
  )
}

function Chip() {
  const group = useRef<THREE.Group>(null!)
  const tilt = useRef<THREE.Group>(null!)
  const { viewport, gl, camera, size } = useThree()
  // clicking the chip (outside the story chapters) sends a wave of light out along its traces
  const poke = useMemo(() => ({ click: false, x: 0, y: 0, spin: 0, pop: 0, v: new THREE.Vector3() }), [])
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest?.('a, button, input')) return
      poke.click = true; poke.x = e.clientX; poke.y = e.clientY
    }
    window.addEventListener('pointerdown', down)
    return () => window.removeEventListener('pointerdown', down)
  }, [poke])
  const { lines, dots } = useMemo(buildTraces, [])
  const u = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uColorA: { value: sceneTarget.colorA.clone() },
      uColorB: { value: sceneTarget.colorB.clone() },
      uFade: { value: 1 },
      uWave: { value: 0 },
      uBoost: { value: 0 },
    }),
    [gl],
  )

  useFrame((state, dt) => {
    const g = group.current
    const mobile = viewport.width < 5
    const L = LAYOUTS[sceneTarget.mode] ?? LAYOUTS[0]
    u.uTime.value += prefersReducedMotion ? dt * 0.2 : dt * (1 + Math.min(Math.abs(scrollState.velocity) * 0.01, 2))
    u.uColorA.value.lerp(sceneTarget.colorA, 1 - Math.exp(-3 * dt))
    u.uColorB.value.lerp(sceneTarget.colorB, 1 - Math.exp(-3 * dt))
    // the board's own traces fade while the swarm draws its own around the chip
    u.uFade.value = 1 - chipAnchor.swarm * 0.92

    // dive: 0 = normal layout, 1 = camera right above the die (Engine chapter)
    const dv = sceneTarget.dive
    const mix = THREE.MathUtils.lerp
    const tx = mix(mobile ? 0 : L.x, 0, dv)
    const ty = mix(mobile ? L.y + 0.6 : L.y, -0.02, dv)
    const tz = mix(depthFor(L, mobile), 4.55, dv)
    const wobble = 1 - dv
    const speed = 2.5 + dv * 4
    g.position.x = damp(g.position.x, tx + pointer.sx * 0.15 * wobble, speed, dt)
    g.position.y = damp(g.position.y, ty + (pointer.sy * 0.15 + Math.sin(state.clock.elapsedTime * 0.6) * 0.06) * wobble, speed, dt)
    g.position.z = damp(g.position.z, tz, speed, dt)
    const s = mix(L.s * (mobile ? 0.75 : 1), 1, dv) * sceneTarget.intro * 0.95
    g.scale.setScalar(damp(g.scale.x, s, 3, dt))
    chipAnchor.position.copy(g.position)
    chipAnchor.scale = g.scale.x

    // board tilted toward the camera, slowly turning, leaning with the pointer and scroll;
    // during the dive it turns flat to face the camera and stops spinning
    const t = tilt.current
    const tiltX = mix(0.95 - pointer.sy * 0.25 + scrollState.progress * 0.4, Math.PI / 2, dv)
    t.rotation.x = damp(t.rotation.x, tiltX, 2 + dv * 4, dt)
    t.rotation.z = damp(t.rotation.z, -pointer.sx * 0.2 * wobble, 2, dt)
    if (dv > 0.02) {
      const quarter = Math.PI / 2
      const target = Math.round(t.rotation.y / quarter) * quarter
      t.rotation.y = damp(t.rotation.y, target, 1 + dv * 5, dt)
    } else {
      t.rotation.y += dt * 0.12
    }
    if (poke.click) {
      poke.click = false
      poke.v.copy(g.position).project(camera)
      const px = (poke.v.x * 0.5 + 0.5) * size.width, py = (-poke.v.y * 0.5 + 0.5) * size.height
      const reach = g.scale.x * size.height * 0.16
      if (chipAnchor.swarm < 0.1 && dv < 0.05 && (px - poke.x) ** 2 + (py - poke.y) ** 2 < reach * reach) {
        u.uWave.value = 0.3; u.uBoost.value = 1; poke.spin = 2.4; poke.pop = 1
      }
    }
    u.uWave.value += dt * 2.6
    u.uBoost.value = Math.max(0, u.uBoost.value - dt * 0.55)
    t.rotation.y += poke.spin * dt
    poke.spin = damp(poke.spin, 0, 2.2, dt)
    poke.pop = damp(poke.pop, 0, 5, dt)
    g.scale.multiplyScalar(1 + poke.pop * 0.06)
    chipAnchor.quat.copy(t.quaternion)
    // in chapter I the chip steps aside so the neural network has the stage to itself
    const away = chipAnchor.net
    t.scale.setScalar(Math.max(0.001, 1 - away))
    t.visible = away < 0.99
  })

  return (
    <group ref={group} scale={0}>
      <group ref={tilt}>
        {/* dotted board */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
          <planeGeometry args={[6.5, 6.5]} />
          <shaderMaterial vertexShader={uvVertex} fragmentShader={boardFragment} uniforms={u} transparent depthWrite={false} />
        </mesh>
        {/* traces + vias */}
        <lineSegments geometry={lines}>
          <shaderMaterial vertexShader={traceVertex} fragmentShader={traceFragment} uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </lineSegments>
        <points geometry={dots}>
          <shaderMaterial vertexShader={viaVertex} fragmentShader={viaFragment} uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </points>
        <Components />
        <Pins />
        {/* package */}
        <RoundedBox args={[HALF * 2, 0.16, HALF * 2]} radius={0.035} smoothness={4} position={[0, 0.08, 0]}>
          <meshPhysicalMaterial color="#14151b" metalness={0.5} roughness={0.38} clearcoat={0.6} envMapIntensity={1.2} />
        </RoundedBox>
        {/* metal lid */}
        <RoundedBox args={[1.02, 0.04, 1.02]} radius={0.015} smoothness={3} position={[0, 0.175, 0]}>
          <meshPhysicalMaterial color="#565b6b" metalness={1} roughness={0.32} envMapIntensity={1.2} />
        </RoundedBox>
        {/* glowing die pattern */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.197, 0]}>
          <planeGeometry args={[0.98, 0.98]} />
          <shaderMaterial vertexShader={uvVertex} fragmentShader={dieFragment} uniforms={u} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}

let hasPointer = false
if (typeof window !== 'undefined') window.addEventListener('pointermove', () => { hasPointer = true }, { once: true })

function Particles({ count = 2600 }: { count?: number }) {
  const { gl } = useThree()
  const { positions, seeds } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const seeds = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      // distribute in a thick spherical shell
      const r = 3 + Math.random() * 6
      const th = Math.random() * Math.PI * 2
      const ph = Math.acos(2 * Math.random() - 1)
      positions[i * 3] = r * Math.sin(ph) * Math.cos(th)
      positions[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6
      positions[i * 3 + 2] = r * Math.cos(ph) - 2
      seeds[i] = Math.random()
    }
    return { positions, seeds }
  }, [count])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uSpread: { value: 1 },
      uColor: { value: new THREE.Color('#e9e6ff') },
      uTint: { value: new THREE.Color() },
      uMouse: { value: new THREE.Vector2(9, 9) },
      uAspect: { value: 1 },
    }),
    [gl],
  )
  const points = useRef<THREE.Points>(null!)
  const { size } = useThree()
  useFrame((_, dt) => {
    uniforms.uTime.value += dt
    uniforms.uAspect.value = size.width / size.height
    uniforms.uTint.value.copy(sceneTarget.colorB)
    if (hasPointer) uniforms.uMouse.value.set(pointer.sx, pointer.sy)
    uniforms.uSpread.value = damp(uniforms.uSpread.value, 0.6 + sceneTarget.intro * 0.4, 1.5, dt)
    points.current.rotation.y = scrollState.progress * 1.2 + pointer.sx * 0.05
    points.current.position.y = scrollState.progress * 3
  })
  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aSeed" args={[seeds, 1]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={particleVertex}
        fragmentShader={particleFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

function CameraRig() {
  useFrame((state, dt) => {
    pointer.sx = damp(pointer.sx, pointer.x, 3, dt)
    pointer.sy = damp(pointer.sy, pointer.y, 3, dt)
    const cam = state.camera
    cam.position.x = damp(cam.position.x, pointer.sx * 0.35, 2, dt)
    cam.position.y = damp(cam.position.y, pointer.sy * 0.25, 2, dt)
    cam.lookAt(0, 0, 0)
    scrollState.velocity *= Math.exp(-6 * dt)
  })
  return null
}

function Effects({ high }: { high: boolean }) {
  const ca = useRef<ChromaticAberrationEffect>(null)
  const offset = useMemo(() => new THREE.Vector2(0.0006, 0.0006), [])
  useFrame(() => {
    const v = Math.min(Math.abs(scrollState.velocity) * 0.00012, 0.006)
    offset.set(0.0005 + v, 0.0005 + v * 0.6)
    if (ca.current) ca.current.offset = offset
  })
  return (
    <EffectComposer multisampling={0}>
      <Bloom intensity={high ? 0.5 : 0.36} luminanceThreshold={0.7} luminanceSmoothing={0.25} mipmapBlur />
      <ChromaticAberration ref={ca} offset={offset} radialModulation={false} modulationOffset={0} />
      <Noise opacity={0.035} blendFunction={BlendFunction.OVERLAY} />
      <Vignette eskil={false} offset={0.2} darkness={0.85} />
    </EffectComposer>
  )
}

export default function Scene() {
  // light devices start (and stay) on the cheap path: lower resolution, fewer particles, no glow pass
  const [dpr, setDpr] = useState(liteGraphics ? 1 : 1.5)
  const [high, setHigh] = useState(!liteGraphics)
  return (
    <div className="gl" aria-hidden>
      <Canvas
        dpr={dpr}
        camera={{ position: [0, 0, 6], fov: 40 }}
        gl={{ antialias: false, powerPreference: liteGraphics ? 'low-power' : 'high-performance', alpha: false }}
        onCreated={({ gl }) => gl.setClearColor('#000000')}
      >
        <PerformanceMonitor
          onIncline={() => { if (liteGraphics) return; setDpr(Math.min(window.devicePixelRatio, 2)); setHigh(true) }}
          onDecline={() => { setDpr(1); setHigh(false) }}
        />
        <fog attach="fog" args={['#000000', 6, 16]} />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={2.6} position={[3, 3, 4]} scale={[6, 2, 1]} />
          <Lightformer form="rect" intensity={1.4} color="#7a5cff" position={[-4, -1, 2]} scale={[4, 4, 1]} />
          <Lightformer form="ring" intensity={1.8} color="#d4ff3a" position={[0, -3, -4]} scale={3} />
        </Environment>
        <CameraRig />
        <Bits />
        <NeuralNet />
        <Chip />
        <Particles count={liteGraphics ? 700 : high ? 2600 : 1200} />
        {!liteGraphics && <Effects high={high} />}
      </Canvas>
    </div>
  )
}
