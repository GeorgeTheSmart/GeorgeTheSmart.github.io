import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { TLink } from './Transition'
import { site } from '../content'
import Magnetic from './Magnetic'
import { scrollState } from '../lib/store'

export default function Nav({ ready }: { ready: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const [hidden, setHidden] = useState(false)
  const [pct, setPct] = useState(0)

  useEffect(() => {
    if (ready) gsap.fromTo(ref.current, { yPercent: -120 }, { yPercent: 0, duration: 1.2, ease: 'expo.out', delay: 0.6 })
  }, [ready])

  useEffect(() => {
    let last = 0
    const tick = () => {
      const y = scrollState.y
      if (Math.abs(y - last) > 4) {
        setHidden(y > last && y > 200)
        last = y
      }
      setPct(Math.round(scrollState.progress * 100))
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [])

  return (
    <header className={`nav ${hidden ? 'is-hidden' : ''}`} ref={ref}>
      <TLink to="/" className="nav-logo" label="Home">
        <span className="logo-mark" />{site.firstName}<em>{site.logoSuffix}</em>
      </TLink>
      <nav className="nav-links">
        <TLink to="/#work" label="Work">Work</TLink>
        <TLink to="/#about" label="About">About</TLink>
        <TLink to="/#engine" label="Engine">Engine</TLink>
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
