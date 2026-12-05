// Tiny mutable stores shared between DOM and WebGL without React re-renders.
import * as THREE from 'three'

export const scrollState = {
  y: 0,
  progress: 0, // 0..1 over the whole page
  velocity: 0,
}

export const pointer = {
  x: 0, // -1..1
  y: 0,
  sx: 0, // smoothed
  sy: 0,
}

/** What the 3D scene should look like right now; DOM sections write, GL reads. */
export const sceneTarget = {
  colorA: new THREE.Color('#6b5cff'),
  colorB: new THREE.Color('#00e1ff'),
  // hero = 0, about = 1, work = 2, contact = 3, project page = 4
  mode: 0,
  intro: 0, // 0 → 1 once the preloader finishes
  chapter: 1, // story chapter on screen: 1 model, 4 agent (Clearpath radar), 3 engine (drives the background network)
  dive: 0, // 0 → 1 as the Engine chapter flies the camera into the chip
}

export const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

/**
 * Weak or data-saving devices get a lighter 3D scene: lower resolution, fewer
 * particles and no glow pass. Save-Data skips the 3D scene altogether.
 */
const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }
export const saveData = !!nav.connection?.saveData || /(^|-)2g$/.test(nav.connection?.effectiveType ?? '')
export const liteGraphics =
  saveData || (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4 ||
  (isTouch && typeof window !== 'undefined' && window.innerWidth < 760)
