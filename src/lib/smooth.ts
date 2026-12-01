import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { scrollState, prefersReducedMotion } from './store'

gsap.registerPlugin(ScrollTrigger)

export let lenis: Lenis | null = null

export function initSmoothScroll() {
  if (lenis) return lenis
  lenis = new Lenis({
    duration: prefersReducedMotion ? 0.1 : 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: !prefersReducedMotion,
  })
  lenis.on('scroll', (l: Lenis) => {
    scrollState.y = l.scroll
    scrollState.progress = l.limit > 0 ? l.scroll / l.limit : 0
    scrollState.velocity = l.velocity
    ScrollTrigger.update()
  })
  gsap.ticker.add((time) => lenis?.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
  return lenis
}

export function scrollToTop(immediate = true) {
  lenis?.scrollTo(0, { immediate, force: true })
  if (!lenis) window.scrollTo(0, 0)
}
