import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { arcs, projects, stories } from '../content'
import SplitText from '../components/SplitText'
import { TLink } from '../components/Transition'
import { useGsap } from '../lib/hooks'
import { sceneTarget } from '../lib/store'
import NotFound from './NotFound'

const Engine = lazy(() => import('../sections/Engine'))
const OcrDemo = lazy(() => import('../demos/OcrDemo'))
const TutorDemo = lazy(() => import('../demos/TutorDemo'))
const IncidentDemo = lazy(() => import('../demos/IncidentDemo'))

export default function Project() {
  const { slug } = useParams()
  const idx = projects.findIndex((p) => p.slug === slug)
  const p = projects[idx]
  const story = p ? stories[p.slug] : undefined
  const arc = p ? arcs.find((a) => a.projects.includes(p.slug)) : undefined
  // follow the overall story order: Model → Agent → Metal, then loop
  const order = arcs.flatMap((a) => a.projects)
  const next = projects.find((x) => x.slug === order[(order.indexOf(p?.slug ?? '') + 1) % order.length]) ?? projects[0]
  const root = useRef<HTMLElement>(null)
  const chaptersRef = useRef<HTMLDivElement>(null)
  const [chapter, setChapter] = useState(0)

  useEffect(() => {
    if (!p) return
    sceneTarget.mode = 4
    sceneTarget.colorA.set(p.palette[0]); sceneTarget.colorB.set(p.palette[1])
    document.title = `${p.title} | George A`
    window.scrollTo(0, 0)
    return () => { document.title = 'George A | Portfolio' }
  }, [p])

  useGsap(root, () => {
    gsap.from('.proj-title .split-inner', { yPercent: 115, duration: 1.4, stagger: 0.035, ease: 'expo.out', delay: 0.9 })
    gsap.from('.proj-meta > div, .proj-lede', { y: 30, opacity: 0, duration: 1, stagger: 0.08, ease: 'expo.out', delay: 1.1 })
    gsap.utils.toArray<HTMLElement>('.story-ch').forEach((el, i) => {
      gsap.from(el.querySelectorAll('.story-kicker, .story-title, .story-body'), {
        y: 60, opacity: 0, duration: 1.2, stagger: 0.12, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 70%' },
      })
      ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom 45%', onToggle: (s) => s.isActive && setChapter(i) })
    })
    gsap.utils.toArray<HTMLElement>('.fade-up').forEach((el) =>
      gsap.from(el, { y: 50, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } }),
    )
    gsap.fromTo('.story-rail-fill', { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: chaptersRef.current, start: 'top 60%', end: 'bottom 60%', scrub: true },
    })
  }, [slug])

  if (!p || !story) return <NotFound />

  const demo =
    story.demo === 'orderbook' ? <Engine label={story.demoTitle} /> :
    story.demo === 'ocr' ? <OcrDemo /> :
    story.demo === 'tutor' ? <TutorDemo /> : <IncidentDemo />

  return (
    <main className="project" ref={root} key={p.slug}>
      <section className="proj-hero section">
        <TLink to="/#story" className="mono ulink back" label="Story">← Back to the story</TLink>
        {arc && <span className="mono proj-arc">Chapter {arc.numeral} · {arc.title}</span>}
        <h1 className="proj-title"><SplitText text={p.title} /></h1>
        <p className="proj-lede">{p.summary}</p>
        <div className="proj-meta">
          <div><span className="mono muted">Domain</span><span>{p.client}</span></div>
          <div><span className="mono muted">Role</span><span>{p.role}</span></div>
          <div><span className="mono muted">Year · Status</span><span>{p.year} · {p.status}</span></div>
          <div><span className="mono muted">Stack</span><span>{p.tags.join(', ')}</span></div>
        </div>
      </section>

      <section className="story section" aria-label={`The story of ${p.title}`}>
        <aside className="story-rail" aria-hidden>
          <div className="story-rail-track"><i className="story-rail-fill" /></div>
          <ol>
            {[...story.chapters.map((c) => c.kicker), 'Try it'].map((k, i) => (
              <li key={k} className={i === chapter ? 'on' : i < chapter ? 'done' : ''}><span className="mono">0{i + 1}</span><span>{k}</span></li>
            ))}
          </ol>
        </aside>
        <div className="story-chapters" ref={chaptersRef}>
          {story.chapters.map((c, i) => (
            <article className="story-ch" key={c.title}>
              <span className="story-num serif">0{i + 1}</span>
              <span className="mono story-kicker">{c.kicker}</span>
              <h2 className="story-title">{c.title}</h2>
              <p className="story-body">{c.body}</p>
            </article>
          ))}
        </div>
      </section>

      {story.demo === 'orderbook' ? (
        <Suspense fallback={null}>{demo}</Suspense>
      ) : (
        <section className="proj-demo section" aria-label={story.demoTitle}>
          <div className="proj-demo-head fade-up">
            <div className="section-label mono"><span>04</span> Try it</div>
            <h2 className="big-title">{story.demoTitle}</h2>
            <p className="lead muted">{story.demoHint}</p>
          </div>
          <div className="proj-demo-stage fade-up">
            <Suspense fallback={<p className="mono muted">Loading demo…</p>}>{demo}</Suspense>
          </div>
        </section>
      )}

      <section className="proj-body section">
        <div className="proj-block fade-up">
          <span className="mono muted">( What it does )</span>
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
        <span className="mono muted">Next in the story</span>
        <TLink to={`/work/${next.slug}`} label={next.title} className="next-link" data-cursor="Next">
          {next.title} <span className="arrow">→</span>
        </TLink>
      </section>
    </main>
  )
}
