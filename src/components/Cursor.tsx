import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { isTouch, pointer } from '../lib/store'

/** Dot + lagging ring cursor. Elements with data-cursor="label" morph the ring into a label. */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1
    }
    window.addEventListener('pointermove', onMove)
    if (isTouch) return () => window.removeEventListener('pointermove', onMove)

    const xDot = gsap.quickTo(dot.current, 'x', { duration: 0.08 })
    const yDot = gsap.quickTo(dot.current, 'y', { duration: 0.08 })
    const xRing = gsap.quickTo(ring.current, 'x', { duration: 0.45, ease: 'power3' })
    const yRing = gsap.quickTo(ring.current, 'y', { duration: 0.45, ease: 'power3' })
    const move = (e: PointerEvent) => { xDot(e.clientX); yDot(e.clientY); xRing(e.clientX); yRing(e.clientY) }
    const over = (e: Event) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('a, button, [data-cursor]')
      const r = ring.current!
      r.classList.toggle('is-hover', !!t)
      const text = t?.dataset.cursor ?? ''
      r.classList.toggle('is-label', !!text)
      if (label.current) label.current.textContent = text
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerover', over)
    document.documentElement.classList.add('has-cursor')
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerover', over)
    }
  }, [])

  if (isTouch) return null
  return (
    <>
      <div className="cursor-ring" ref={ring}><span ref={label} /></div>
      <div className="cursor-dot" ref={dot} />
    </>
  )
}
