import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { projects } from '../content'
import { TLink } from '../components/Transition'
import { useGsap, useSceneMode } from '../lib/hooks'
import { sceneTarget, isTouch, scrollState } from '../lib/store'

const COLORS: [string, string] = ['#2b2bff', '#d4ff3a']

export default function Work() {
  const root = useRef<HTMLElement>(null)
  const preview = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)
  useSceneMode(root, 2, COLORS)

  useGsap(root, () => {
    gsap.utils.toArray<HTMLElement>('.work-row').forEach((row) => {
      gsap.from(row.querySelectorAll('.split-inner, .work-meta > *'), {
        yPercent: 110, opacity: 0, duration: 1.1, stagger: 0.05, ease: 'expo.out',
        scrollTrigger: { trigger: row, start: 'top 88%' },
      })
      gsap.from(row.querySelector('.row-line'), {
        scaleX: 0, transformOrigin: 'left', duration: 1.4, ease: 'expo.out',
        scrollTrigger: { trigger: row, start: 'top 90%' },
      })
    })
  })

  // floating preview follows the cursor, tilts with velocity
  useEffect(() => {
    if (isTouch || !preview.current) return
    const xTo = gsap.quickTo(preview.current, 'x', { duration: 0.7, ease: 'power3' })
    const yTo = gsap.quickTo(preview.current, 'y', { duration: 0.7, ease: 'power3' })
    let lastX = 0
    const move = (e: PointerEvent) => {
      xTo(e.clientX); yTo(e.clientY)
      const vx = e.clientX - lastX; lastX = e.clientX
      gsap.to(preview.current, { rotate: gsap.utils.clamp(-12, 12, vx * 0.4 + scrollState.velocity * 0.1), duration: 0.6 })
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])

  useEffect(() => {
    if (!preview.current) return
    gsap.to(preview.current, { scale: active === null ? 0 : 1, duration: 0.6, ease: 'expo.out' })
    const p = active === null ? COLORS : projects[active].palette
    sceneTarget.colorA.set(p[0]); sceneTarget.colorB.set(p[1])
  }, [active])

  return (
    <section className="work section" id="work" ref={root}>
      <div className="section-head">
        <div className="section-label mono"><span>02</span> Selected work</div>
        <h2 className="big-title">Featured <em className="serif">projects</em></h2>
      </div>
      <ul className="work-list" onMouseLeave={() => setActive(null)}>
        {projects.map((p, i) => (
          <li className={`work-row ${active !== null && active !== i ? 'is-dim' : ''}`} key={p.slug} onMouseEnter={() => setActive(i)}>
            <TLink to={`/work/${p.slug}`} label={p.title} data-cursor="View">
              <i className="row-line" />
              <span className="mono work-idx">0{i + 1}</span>
              <h3 className="work-title">
                {p.title.split('').map((c, ci) => (
                  <span className="split-mask" key={ci}><span className="split-inner">{c === ' ' ? ' ' : c}</span></span>
                ))}
              </h3>
              <div className="work-meta">
                <span className="mono">{p.tags.slice(0, 3).join(' · ')}</span>
                <span className="mono muted">{p.year}</span>
              </div>
              <div className="work-mobile-cover cover" style={coverStyle(p.palette)} />
            </TLink>
          </li>
        ))}
      </ul>
      <div className="work-preview" ref={preview} aria-hidden>
        {projects.map((p, i) => (
          <div key={p.slug} className="cover" style={{ ...coverStyle(p.palette), opacity: active === i ? 1 : 0 }}>
            <span className="mono">{p.client}</span>
            <strong>{p.summary}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}

export function coverStyle([a, b]: [string, string]) {
  return { '--ca': a, '--cb': b } as React.CSSProperties
}
