import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import SplitText from '../components/SplitText'
import Marquee from '../components/Marquee'
import { site } from '../content'
import { useGsap, useSceneMode } from '../lib/hooks'

const COLORS: [string, string] = ['#6b5cff', '#00e1ff']

export default function Hero({ ready }: { ready: boolean }) {
  const root = useRef<HTMLElement>(null)
  useSceneMode(root, 0, COLORS)

  useEffect(() => {
    if (!ready || !root.current) return
    const ctx = gsap.context(() => {
      gsap.timeline({ delay: 0.2 })
        .from('.hero-name .split-inner', { yPercent: 115, rotate: 8, duration: 1.4, stagger: 0.045, ease: 'expo.out' })
        .from('.hero-tag .split-inner', { yPercent: 110, duration: 1.1, stagger: 0.04, ease: 'expo.out' }, '-=1.1')
        .from('.hero-fade', { opacity: 0, y: 20, duration: 1, stagger: 0.08, ease: 'power3.out' }, '-=0.8')
    }, root)
    return () => ctx.revert()
  }, [ready])

  useGsap(root, () => {
    gsap.to('.hero-name', {
      yPercent: -35, ease: 'none',
      scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
    })
    gsap.to('.hero-inner', {
      opacity: 0, ease: 'none',
      scrollTrigger: { trigger: root.current, start: '30% top', end: '90% top', scrub: true },
    })
  })

  return (
    <section className="hero" ref={root} style={{ visibility: ready ? 'visible' : 'hidden' }}>
      <div className="hero-inner">
        <div className="hero-top hero-fade">
          <span className="mono">( Portfolio — {new Date().getFullYear()} )</span>
          <span className="mono status"><i className="dot" />{site.available}</span>
        </div>
        <h1 className="hero-name">
          <SplitText text={site.firstName} className="line" />
          {site.lastName && <SplitText text={site.lastName} className="line line-indent" />}
        </h1>
        <div className="hero-bottom">
          <p className="hero-tag serif">
            <SplitText text={site.heroTag.before} by="words" /> <em><SplitText text={site.heroTag.em} by="words" /></em><br />
            <SplitText text={site.heroTag.after} by="words" />
          </p>
          <div className="hero-meta hero-fade">
            <span className="mono">{site.role}</span>
            <span className="mono muted">{site.location}</span>
          </div>
          <div className="scroll-cue hero-fade" aria-hidden>
            <span className="mono">Scroll</span><i />
          </div>
        </div>
      </div>
      <div className="hero-fade hero-marquee">
        <Marquee items={site.marquee} />
      </div>
    </section>
  )
}
