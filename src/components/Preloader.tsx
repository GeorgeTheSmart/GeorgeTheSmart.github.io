import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { sceneTarget, prefersReducedMotion } from '../lib/store'
import { fullName } from '../content'

export default function Preloader({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const counter = { v: 0 }
      // the full count-up only on the first visit of a session; returning visitors get in quicker
      let seen = false
      try { seen = sessionStorage.getItem('seen') === '1'; sessionStorage.setItem('seen', '1') } catch { /* storage blocked */ }
      const len = prefersReducedMotion ? 0.3 : seen ? 0.8 : 2.2
      const ready = document.fonts?.ready ?? Promise.resolve()
      const tl = gsap.timeline({ paused: true })
      tl.to(counter, {
        v: 100,
        duration: len,
        ease: 'power2.inOut',
        onUpdate: () => { if (num.current) num.current.textContent = String(Math.round(counter.v)).padStart(3, '0') },
      })
        .to('.pre-bar i', { scaleX: 1, duration: len, ease: 'power2.inOut' }, 0)
        .to('.pre-name .split-inner', { yPercent: -110, stagger: 0.02, duration: 0.6, ease: 'power3.in' }, '+=0.1')
        .to('.pre-meta', { opacity: 0, duration: 0.3 }, '<')
        .add(() => { gsap.to(sceneTarget, { intro: 1, duration: 2.2, ease: 'elastic.out(1, 0.6)' }); onDone() })
        .to(root.current, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '-=0.1')
        .set(root.current, { display: 'none' })
      ready.then(() => tl.play())
    }, root)
    return () => ctx.revert()
  }, [onDone])

  const name = fullName
  return (
    <div className="preloader" ref={root}>
      <div className="pre-name">
        {name.split('').map((c, i) => (
          <span className="split-mask" key={i}><span className="split-inner">{c === ' ' ? ' ' : c}</span></span>
        ))}
      </div>
      <div className="pre-meta">
        <span className="mono">Loading experience</span>
        <span className="pre-num mono"><span ref={num}>000</span>%</span>
      </div>
      <div className="pre-bar pre-meta"><i /></div>
    </div>
  )
}
