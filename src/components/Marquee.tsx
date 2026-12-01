import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { scrollState } from '../lib/store'

/** Infinite marquee whose speed + direction react to scroll velocity. */
export default function Marquee({ items, speed = 60 }: { items: string[]; speed?: number }) {
  const track = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let x = 0
    let dir = -1
    const tick = (_: number, dt: number) => {
      const el = track.current
      if (!el) return
      const v = scrollState.velocity
      if (Math.abs(v) > 0.5) dir = v > 0 ? -1 : 1
      x += dir * (speed + Math.abs(v) * 8) * (dt / 1000)
      const w = el.scrollWidth / 2
      if (x < -w) x += w
      if (x > 0) x -= w
      el.style.transform = `translate3d(${x}px,0,0)`
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [speed])
  const row = items.map((it, i) => (
    <span className="marquee-item" key={i}>{it}<i className="marquee-star">✦</i></span>
  ))
  return (
    <div className="marquee" aria-hidden>
      <div className="marquee-track" ref={track}>{row}{row}</div>
    </div>
  )
}
