import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, Bloom, ChromaticAberration, Noise, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ChromaticAberrationEffect } from 'postprocessing'
import * as THREE from 'three'
import { blobFragment, blobVertex, particleFragment, particleVertex } from './shaders'
import { pointer, scrollState, sceneTarget, prefersReducedMotion } from '../lib/store'

type Layout = { x: number; y: number; z: number; s: number; amp: number }
const LAYOUTS: Layout[] = [
  { x: 1.35, y: 0.05, z: 0, s: 1.0, amp: 0.28 }, // hero
  { x: -1.9, y: -0.1, z: -0.6, s: 0.72, amp: 0.4 }, // about
  { x: 2.6, y: 0.2, z: -2.4, s: 0.6, amp: 0.22 }, // work
  { x: 1.9, y: -0.2, z: -0.8, s: 1.05, amp: 0.34 }, // contact
  { x: 0, y: 0.55, z: -0.5, s: 0.85, amp: 0.3 }, // project detail
]

const damp = THREE.MathUtils.damp

/** Push the object back when it would sit behind readable text. */
function depthFor(L: Layout, mobile: boolean) {
  let z = L.z
  if (mobile && sceneTarget.mode !== 0) z -= 3
  if (sceneTarget.mode === 4 && scrollState.y > window.innerHeight * 0.5) z -= 5
  return z
}

function Blob() {
  const mesh = useRef<THREE.Mesh>(null!)
  const { viewport } = useThree()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAmp: { value: 0.28 },
      uFreq: { value: 0.75 },
      uPointer: { value: new THREE.Vector2() },
      uVelocity: { value: 0 },
      uColorA: { value: sceneTarget.colorA.clone() },
      uColorB: { value: sceneTarget.colorB.clone() },
    }),
    [],
  )

  useFrame((state, dt) => {
    const m = mesh.current
    const u = uniforms
    const mobile = viewport.width < 5
    const L = LAYOUTS[sceneTarget.mode] ?? LAYOUTS[0]
    const intro = sceneTarget.intro

    u.uTime.value += prefersReducedMotion ? dt * 0.2 : dt
    u.uAmp.value = damp(u.uAmp.value, L.amp, 2, dt)
    u.uVelocity.value = damp(u.uVelocity.value, THREE.MathUtils.clamp(scrollState.velocity * 0.02, -1.5, 1.5), 4, dt)
    u.uPointer.value.set(pointer.sx, pointer.sy)
    u.uColorA.value.lerp(sceneTarget.colorA, 1 - Math.exp(-3 * dt))
    u.uColorB.value.lerp(sceneTarget.colorB, 1 - Math.exp(-3 * dt))

    const tx = mobile ? 0 : L.x
    const ty = mobile ? L.y + 0.6 : L.y
    const tz = depthFor(L, mobile)
    m.position.x = damp(m.position.x, tx + pointer.sx * 0.15, 2.5, dt)
    m.position.y = damp(m.position.y, ty + pointer.sy * 0.15 + Math.sin(state.clock.elapsedTime * 0.6) * 0.06, 2.5, dt)
    m.position.z = damp(m.position.z, tz, 2.5, dt)
    const s = L.s * (mobile ? 0.75 : 1) * intro
    m.scale.setScalar(damp(m.scale.x, s, 3, dt))
    m.rotation.y += dt * 0.08
    m.rotation.x = damp(m.rotation.x, pointer.sy * 0.3, 2, dt)
  })

  return (
    <mesh ref={mesh} scale={0}>
      <icosahedronGeometry args={[1.25, 96]} />
      <shaderMaterial vertexShader={blobVertex} fragmentShader={blobFragment} uniforms={uniforms} />
    </mesh>
  )
}

function Rings() {
  const group = useRef<THREE.Group>(null!)
  useFrame((state, dt) => {
    const g = group.current
    const t = state.clock.elapsedTime
    g.rotation.x = Math.sin(t * 0.2) * 0.3 + 1.1 + scrollState.progress * 2
    g.rotation.z += dt * 0.12
    const blobLayout = LAYOUTS[sceneTarget.mode] ?? LAYOUTS[0]
    const mobile = state.viewport.width < 5
    g.position.x = damp(g.position.x, mobile ? 0 : blobLayout.x, 2.2, dt)
    g.position.y = damp(g.position.y, mobile ? blobLayout.y + 0.6 : blobLayout.y, 2.2, dt)
    g.position.z = damp(g.position.z, depthFor(blobLayout, mobile), 2.2, dt)
    const s = blobLayout.s * sceneTarget.intro * (mobile ? 0.75 : 1)
    g.scale.setScalar(damp(g.scale.x, s, 2.5, dt))
  })
  return (
    <group ref={group} scale={0}>
      <mesh>
        <torusGeometry args={[2.05, 0.012, 16, 256]} />
        <meshPhysicalMaterial color="#ffffff" metalness={1} roughness={0.12} envMapIntensity={2} />
      </mesh>
      <mesh rotation={[0.4, 0.2, 0]}>
        <torusGeometry args={[2.4, 0.006, 16, 256]} />
        <meshPhysicalMaterial color="#d4ff3a" emissive="#d4ff3a" emissiveIntensity={1.4} />
      </mesh>
      <mesh rotation={[-0.3, 0.6, 0]}>
        <torusGeometry args={[1.75, 0.04, 32, 256]} />
        <meshPhysicalMaterial color="#cfd3ff" metalness={1} roughness={0.08} clearcoat={1} envMapIntensity={2.5} />
      </mesh>
    </group>
  )
}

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
    }),
    [gl],
  )
  const points = useRef<THREE.Points>(null!)
  useFrame((_, dt) => {
    uniforms.uTime.value += dt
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
      <Bloom intensity={high ? 0.9 : 0.6} luminanceThreshold={0.55} luminanceSmoothing={0.3} mipmapBlur />
      <ChromaticAberration ref={ca} offset={offset} radialModulation={false} modulationOffset={0} />
      <Noise opacity={0.035} blendFunction={BlendFunction.OVERLAY} />
      <Vignette eskil={false} offset={0.2} darkness={0.85} />
    </EffectComposer>
  )
}

export default function Scene() {
  const [dpr, setDpr] = useState(1.5)
  const [high, setHigh] = useState(true)
  return (
    <div className="gl" aria-hidden>
      <Canvas
        dpr={dpr}
        camera={{ position: [0, 0, 6], fov: 40 }}
        gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
        onCreated={({ gl }) => gl.setClearColor('#0a0a0b')}
      >
        <PerformanceMonitor
          onIncline={() => { setDpr(Math.min(window.devicePixelRatio, 2)); setHigh(true) }}
          onDecline={() => { setDpr(1); setHigh(false) }}
        />
        <fog attach="fog" args={['#0a0a0b', 6, 16]} />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={4} position={[3, 3, 4]} scale={[6, 2, 1]} />
          <Lightformer form="rect" intensity={2} color="#7a5cff" position={[-4, -1, 2]} scale={[4, 4, 1]} />
          <Lightformer form="ring" intensity={3} color="#d4ff3a" position={[0, -3, -4]} scale={3} />
        </Environment>
        <CameraRig />
        <Blob />
        <Rings />
        <Particles count={high ? 2600 : 1200} />
        <Effects high={high} />
      </Canvas>
    </div>
  )
}
