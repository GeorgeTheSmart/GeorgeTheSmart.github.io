import { useRef } from 'react'
import gsap from 'gsap'
import { process, capabilities } from '../content'
import { useGsap, useSceneMode } from '../lib/hooks'

const COLORS: [string, string] = ['#00c2a8', '#6b5cff']

export default function Process() {
  const root = useRef<HTMLElement>(null)
  useSceneMode(root, 1, COLORS)

  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(min-width: 900px)', () => {
      const track = document.querySelector<HTMLElement>('.process-track')!
      const dist = () => track.scrollWidth - window.innerWidth + 80
      gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: '.process-pin', start: 'top top', end: () => `+=${dist()}`,
          pin: true, scrub: 1, invalidateOnRefresh: true,
        },
      })
      gsap.to('.process-progress i', {
        scaleX: 1, ease: 'none',
        scrollTrigger: { trigger: '.process-pin', start: 'top top', end: () => `+=${dist()}`, scrub: true },
      })
    })
    gsap.from('.cap-col', {
      y: 60, opacity: 0, duration: 1.2, stagger: 0.12, ease: 'expo.out',
      scrollTrigger: { trigger: '.caps', start: 'top 80%' },
    })
  })

  return (
    <section className="process" id="process" ref={root}>
      <div className="process-pin">
        <div className="process-head section">
          <div className="section-label mono"><span>Epilogue</span> How I work</div>
          <h2 className="big-title">How the <em className="serif">magic</em> happens</h2>
          <div className="process-progress"><i /></div>
        </div>
        <div className="process-track">
          {process.map((p) => (
            <article className="process-card" key={p.n}>
              <span className="process-n serif">{p.n}</span>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </article>
          ))}
        </div>
      </div>
      <div className="caps section">
        {capabilities.map((c) => (
          <div className="cap-col" key={c.title}>
            <h4 className="mono">{c.title}</h4>
            <ul>{c.items.map((it) => <li key={it}>{it}</li>)}</ul>
          </div>
        ))}
      </div>
    </section>
  )
}
