import { useRef } from 'react'
import gsap from 'gsap'
import { site, awards } from '../content'
import { useGsap, useSceneMode } from '../lib/hooks'

const COLORS: [string, string] = ['#ff2e88', '#ffb84a']
const STATS = site.stats

export default function About() {
  const root = useRef<HTMLElement>(null)
  useSceneMode(root, 1, COLORS)

  useGsap(root, () => {
    gsap.fromTo('.manifesto .w', { opacity: 0.12 }, {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: '.manifesto', start: 'top 80%', end: 'bottom 45%', scrub: true },
    })
    gsap.utils.toArray<HTMLElement>('.stat-num').forEach((el) => {
      const target = Number(el.dataset.n)
      const obj = { v: 0 }
      gsap.to(obj, {
        v: target, duration: 2, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 85%' },
        onUpdate: () => { el.textContent = String(Math.round(obj.v)) },
      })
    })
    gsap.from('.reveal-line', {
      scaleX: 0, transformOrigin: 'left', duration: 1.4, ease: 'expo.out', stagger: 0.1,
      scrollTrigger: { trigger: '.about-grid', start: 'top 80%' },
    })
  })

  return (
    <section className="about section" id="about" ref={root}>
      <div className="section-label mono"><span>Prologue</span> Who I am</div>
      <p className="manifesto">
        {site.manifesto.split(' ').map((w, i) => (
          <span className="w" key={i}>{w} </span>
        ))}
      </p>
      <div className="about-grid">
        {STATS.map((s) => (
          <div className="stat" key={s.label}>
            <i className="reveal-line" />
            <div className="stat-value"><span className="stat-num" data-n={s.n}>0</span>{s.suffix}</div>
            <span className="mono muted">{s.label}</span>
          </div>
        ))}
      </div>
      {awards.length > 0 && <ul className="awards">
        {awards.map((a) => (
          <li key={a.name}><i className="reveal-line" /><span>{a.name}</span><span className="mono muted">{a.detail}</span></li>
        ))}
      </ul>}
    </section>
  )
}
