import { useEffect, useRef } from 'react'
import { useParams } from 'react-router-dom'
import gsap from 'gsap'
import { projects, site } from '../content'
import SplitText from '../components/SplitText'
import { TLink } from '../components/Transition'
import { coverStyle } from '../sections/Work'
import { useGsap } from '../lib/hooks'
import { sceneTarget } from '../lib/store'
import NotFound from './NotFound'

export default function Project() {
  const { slug } = useParams()
  const idx = projects.findIndex((p) => p.slug === slug)
  const p = projects[idx]
  const next = projects[(idx + 1) % projects.length]
  const root = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!p) return
    sceneTarget.mode = 4
    sceneTarget.colorA.set(p.palette[0]); sceneTarget.colorB.set(p.palette[1])
    document.title = `${p.title} — Case study`
    return () => { document.title = `${site.firstName} — ${site.role}` }
  }, [p])

  useGsap(root, () => {
    gsap.from('.proj-title .split-inner', { yPercent: 115, duration: 1.4, stagger: 0.035, ease: 'expo.out', delay: 0.9 })
    gsap.from('.proj-meta > div', { y: 30, opacity: 0, duration: 1, stagger: 0.08, ease: 'expo.out', delay: 1.1 })
    gsap.fromTo('.proj-cover', { clipPath: 'inset(30% 10% 30% 10% round 24px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 24px)', ease: 'none',
      scrollTrigger: { trigger: '.proj-cover', start: 'top bottom', end: 'top 20%', scrub: true },
    })
    gsap.to('.proj-cover .cover', {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.proj-cover', start: 'top bottom', end: 'bottom top', scrub: true },
    })
    gsap.utils.toArray<HTMLElement>('.fade-up').forEach((el) =>
      gsap.from(el, { y: 50, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } }),
    )
  }, [slug])

  if (!p) return <NotFound />

  return (
    <main className="project" ref={root} key={p.slug}>
      <section className="proj-hero section">
        <TLink to="/#work" className="mono ulink back" label="Work">← All work</TLink>
        <h1 className="proj-title"><SplitText text={p.title} /></h1>
        <div className="proj-meta">
          <div><span className="mono muted">Client</span><span>{p.client}</span></div>
          <div><span className="mono muted">Role</span><span>{p.role}</span></div>
          <div><span className="mono muted">Year · Status</span><span>{p.year} · {p.status}</span></div>
          <div><span className="mono muted">Stack</span><span>{p.tags.join(', ')}</span></div>
        </div>
      </section>
      <div className="proj-cover section">
        <div className="cover cover-xl" style={coverStyle(p.palette)}>
          <span className="mono">{p.client} — {p.year}</span>
          <strong>{p.summary}</strong>
        </div>
      </div>
      <section className="proj-body section">
        <div className="proj-block fade-up">
          <span className="mono muted">( The challenge )</span>
          <p className="lead">{p.challenge}</p>
        </div>
        <div className="proj-block fade-up">
          <span className="mono muted">( The solution )</span>
          <p className="lead">{p.solution}</p>
        </div>
        <div className="proj-block fade-up">
          <span className="mono muted">( Key features )</span>
          <ul className="features">
            {p.features.map((f, i) => <li key={f}><span className="mono">0{i + 1}</span>{f}</li>)}
          </ul>
        </div>
        <div className="proj-stats">
          {p.stats.map((s) => (
            <div className="stat fade-up" key={s.label}>
              <div className="stat-value">{s.value}</div>
              <span className="mono muted">{s.label}</span>
            </div>
          ))}
        </div>
      </section>
      {p.link && (
        <section className="section proj-cta">
          <a className="pill" href={p.link} target="_blank" rel="noreferrer" data-cursor="Open">View on GitHub ↗</a>
        </section>
      )}
      <section className="proj-next section">
        <span className="mono muted">Next project</span>
        <TLink to={`/work/${next.slug}`} label={next.title} className="next-link" data-cursor="Next">
          {next.title} <span className="arrow">→</span>
        </TLink>
      </section>
    </main>
  )
}
