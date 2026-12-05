import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { TLink } from './Transition'
import { site } from '../content'
import Magnetic from './Magnetic'
import { scrollState } from '../lib/store'

export default function Nav({ ready }: { ready: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const [pct, setPct] = useState(0)

  useEffect(() => {
    if (ready) gsap.fromTo(ref.current, { yPercent: -120 }, { yPercent: 0, duration: 1.2, ease: 'expo.out', delay: 0.6 })
  }, [ready])

  useEffect(() => {
    // the header stays pinned on every page; it only tracks scroll progress
    const tick = () => {
      setPct(Math.round(scrollState.progress * 100))
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [])

  return (
    <header className="nav" ref={ref}>
      <TLink to="/" className="nav-logo" label="Home">
        <span className="logo-mark" />{site.firstName}<em>{site.logoSuffix}</em>
      </TLink>
      <nav className="nav-links">
        <TLink to="/#story" label="Story">Story</TLink>
        <TLink to="/#about" label="About">About</TLink>
        <TLink to="/#process" label="Process">Process</TLink>
      </nav>
      <div className="nav-right">
        <span className="mono nav-pct">{String(pct).padStart(2, '0')}%</span>
        <Magnetic>
          <TLink to="/#contact" className="pill" label="Contact">Let’s talk</TLink>
        </Magnetic>
      </div>
    </header>
  )
}
