import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { arcs, projects, stories, type Project } from '../content'
import SplitText from '../components/SplitText'
import { TLink } from '../components/Transition'
import { useGsap } from '../lib/hooks'
import { sceneTarget } from '../lib/store'
import NotFound from './NotFound'
import MiniDemo from '../components/MiniDemo'
import { isTouch, prefersReducedMotion } from '../lib/store'

const SHAPE: Record<string, number> = { eduvision: 1, rlt: 1, clearpath: 4, meridian: 3 }

const GLYPHS = '01<>/\\[]{}#*+=_'
/** Decodes a short mono label from noise into its text, left to right. */
function scramble(el: HTMLElement, opts: gsap.TweenVars = {}) {
  const node = el.firstChild
  if (!node || node.nodeType !== 3) return
  const text = (el.dataset.text ??= node.nodeValue ?? '')
  const o = { p: 0 }
  return gsap.to(o, {
    p: 1, duration: 1.2, ease: 'power2.out', ...opts,
    onStart: () => { node.nodeValue = text.replace(/\S/g, '_') },
    onUpdate: () => {
      const n = Math.floor(o.p * text.length)
      node.nodeValue = text.slice(0, n) + text.slice(n).replace(/\S/g, () => GLYPHS[(Math.random() * GLYPHS.length) | 0])
    },
    onComplete: () => { node.nodeValue = text },
  })
}

/** "27M" counts up from 0 to 27 and keeps its suffix; words like "Agent" are left as they are. */
/** Under the hood: measured numbers, the architecture as a flow, and honest trade-offs. */
function CaseStudySection({ cs }: { cs: NonNullable<Project['caseStudy']> }) {
  return (
    <section className="case section" aria-label="Under the hood">
      <div className="section-label mono"><span>05</span> Under the hood</div>
      {cs.numbers && (
        <div className="case-block">
          <h2 className="case-title">Measured</h2>
          <dl className="case-numbers">
            {cs.numbers.map((n) => (
              <div key={n.label}>
                <dt className="case-value">{n.value}</dt>
                <dd>{n.label}{n.note && <span className="mono muted">{n.note}</span>}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <div className="case-block">
        <h2 className="case-title">How it fits together</h2>
        <ol className="case-flow">
          {cs.flow.map((f, i) => (
            <li key={f.step}><span className="mono case-step">{String(i + 1).padStart(2, '0')} · {f.step}</span><span>{f.detail}</span></li>
          ))}
        </ol>
      </div>
      {cs.tradeoffs && (
        <div className="case-block">
          <h2 className="case-title">Trade-offs and limits</h2>
          <ul className="case-tradeoffs">{cs.tradeoffs.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      )}
      {cs.source && <a className="mono ulink case-source" href={cs.source} target="_blank" rel="noreferrer">Every number above comes from the project README ↗</a>}
    </section>
  )
}

function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const m = value.match(/^(\d+(?:\.\d+)?)(.*)$/)
    const el = ref.current
    if (!m || !el || prefersReducedMotion) return
    const target = Number(m[1]), suffix = m[2], dec = m[1].includes('.') ? 1 : 0
    const o = { v: 0 }
    el.textContent = `0${suffix}`
    const tw = gsap.to(o, {
      v: target, duration: 1.8, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
      onUpdate: () => { el.textContent = `${o.v.toFixed(dec)}${suffix}` },
    })
    const focus = gsap.fromTo(el, { filter: 'blur(12px)', opacity: 0.25 }, {
      filter: 'blur(0px)', opacity: 1, duration: 1.4, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
    })
    return () => { tw.scrollTrigger?.kill(); tw.kill(); focus.scrollTrigger?.kill(); focus.kill(); gsap.set(el, { clearProps: 'filter,opacity' }); el.textContent = value }
  }, [value])
  return <div className="stat-value" ref={ref}>{value}</div>
}

/** Hovering the next project shows a small live preview of it that trails the cursor. */
function NextLink({ next }: { next: (typeof projects)[number] }) {
  const card = useRef<HTMLDivElement>(null)
  const [hot, setHot] = useState(false)
  const enter = useRef({ x: 0, y: 0 })
  useEffect(() => {
    if (!hot || isTouch) return
    const el = card.current!
    const { x, y } = enter.current
    const pos = { x, y, tx: x, ty: y, init: true }
    const move = (e: PointerEvent) => {
      pos.tx = e.clientX; pos.ty = e.clientY
      if (!pos.init) { pos.x = pos.tx; pos.y = pos.ty; pos.init = true }
    }
    const tick = () => {
      pos.x += (pos.tx - pos.x) * 0.14; pos.y += (pos.ty - pos.y) * 0.14
      const tilt = Math.max(-8, Math.min(8, (pos.tx - pos.x) * 0.08))
      el.style.transform = `translate(${pos.x + 28}px, ${pos.y - 240}px) rotate(${tilt}deg)`
    }
    window.addEventListener('pointermove', move)
    gsap.ticker.add(tick)
    return () => { window.removeEventListener('pointermove', move); gsap.ticker.remove(tick) }
  }, [hot])
  const story = stories[next.slug]
  return (
    <>
      <TLink to={`/work/${next.slug}`} label={next.title} className="next-link" data-cursor="Next"
        onPointerEnter={(e) => { enter.current = { x: e.clientX, y: e.clientY }; setHot(true) }} onPointerLeave={() => setHot(false)}>
        {next.title} <span className="arrow">→</span>
      </TLink>
      {!isTouch && (
        <div className={`next-preview ${hot ? 'on' : ''}`} ref={card} aria-hidden
          style={{ '--ca': next.palette[0], '--cb': next.palette[1] } as React.CSSProperties}>
          <div className="next-preview-stage">{hot && <MiniDemo kind={story.demo} colors={next.palette} hot />}</div>
          <span className="mono">{story.demoTitle}</span>
        </div>
      )}
    </>
  )
}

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
  // follow the overall story order: Model → Agent → Engine, then loop
  const order = arcs.flatMap((a) => a.projects)
  const next = projects.find((x) => x.slug === order[(order.indexOf(p?.slug ?? '') + 1) % order.length]) ?? projects[0]
  const root = useRef<HTMLElement>(null)
  const chaptersRef = useRef<HTMLDivElement>(null)
  const [chapter, setChapter] = useState(0)

  useEffect(() => {
    if (!p) return
    sceneTarget.mode = 4
    sceneTarget.chapter = SHAPE[p.slug] ?? 1
    sceneTarget.colorA.set(p.palette[0]); sceneTarget.colorB.set(p.palette[1])
    document.title = `${p.title} | George A`
    window.scrollTo(0, 0)
    return () => { document.title = 'George A | Portfolio' }
  }, [p])

  useGsap(root, () => {
    gsap.fromTo('.story-rail-fill', { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: chaptersRef.current, start: 'top 60%', end: 'bottom 60%', scrub: true },
    })
    gsap.utils.toArray<HTMLElement>('.story-ch').forEach((el, i) =>
      ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom 45%', onToggle: (s) => s.isActive && setChapter(i) }),
    )
    if (prefersReducedMotion) return

    // ── Opening shot: the title rises out of focus, a hairline cuts across, the details settle in
    const intro = gsap.timeline({ delay: 0.85 })
    intro
      .from('.proj-title .split-inner', {
        yPercent: 115, rotateX: -70, opacity: 0, filter: 'blur(14px)', transformOrigin: '50% 100%',
        duration: 1.7, stagger: 0.045, ease: 'expo.out',
      })
      .add(() => { const a = root.current?.querySelector<HTMLElement>('.proj-arc'); if (a) scramble(a, { duration: 1 }) }, 0.1)
      .from('.proj-lede', { y: 40, opacity: 0, filter: 'blur(8px)', duration: 1.4, ease: 'expo.out' }, 0.45)
      .from('.proj-meta .hero-line', { scaleX: 0, transformOrigin: 'left', duration: 1.8, ease: 'expo.inOut' }, 0.35)
      .from('.proj-meta > div', { y: 24, opacity: 0, filter: 'blur(6px)', duration: 1.1, stagger: 0.09, ease: 'expo.out' }, 0.9)

    // ── As you scroll on, the title falls back out of focus like a camera pulling away
    const out = { trigger: '.proj-hero', start: 'top top', end: 'bottom top', scrub: true }
    gsap.to('.proj-title', { yPercent: -18, scale: 0.92, opacity: 0.12, filter: 'blur(8px)', transformOrigin: 'left bottom', ease: 'none', scrollTrigger: out })
    gsap.to('.proj-lede', { y: -60, opacity: 0.2, ease: 'none', scrollTrigger: out })

    // ── Story chapters: the kicker decodes, the headline is wiped in, the numeral fills as you read
    gsap.utils.toArray<HTMLElement>('.story-ch').forEach((el) => {
      const st = { trigger: el, start: 'top 68%' }
      const kicker = el.querySelector<HTMLElement>('.story-kicker')
      if (kicker) ScrollTrigger.create({ ...st, once: true, onEnter: () => scramble(kicker) })
      gsap.fromTo(el.querySelector('.story-title'),
        { clipPath: 'inset(0% 0% 100% 0%)', y: 70, filter: 'blur(10px)' },
        { clipPath: 'inset(-10% -5% -15% -5%)', y: 0, filter: 'blur(0px)', duration: 1.6, ease: 'expo.out', scrollTrigger: st })
      gsap.from(el.querySelector('.story-body'), { y: 40, opacity: 0, duration: 1.4, delay: 0.15, ease: 'expo.out', scrollTrigger: st })
      const num = el.querySelector('.story-num')
      gsap.fromTo(num, { yPercent: -20, '--fill': '0%' }, {
        yPercent: -80, '--fill': '100%', ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 85%', end: 'bottom 35%', scrub: true },
      })
    })
    // story text brightens word by word as it is read
    gsap.utils.toArray<HTMLElement>('.story-body').forEach((el) =>
      gsap.fromTo(el.querySelectorAll('.sw'), { opacity: 0.16 }, {
        opacity: 1, stagger: 0.08, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 52%', scrub: true },
      }),
    )

    // ── The demo powers on: it tilts up out of the page, opens from a letterbox, then a light passes over it
    const stage = root.current?.querySelector('.proj-demo-stage')
    if (stage) {
      gsap.fromTo(stage,
        { rotateX: 26, scale: 0.84, y: 90, opacity: 0.35, clipPath: 'inset(16% 10% 16% 10% round 24px)' },
        { rotateX: 0, scale: 1, y: 0, opacity: 1, clipPath: 'inset(-2px -2px -2px -2px round 24px)', ease: 'none',
          scrollTrigger: { trigger: stage, start: 'top 98%', end: 'top 30%', scrub: 1 } })
      gsap.fromTo('.stage-sweep b', { xPercent: -130 }, {
        xPercent: 360, duration: 1.8, ease: 'power2.inOut',
        scrollTrigger: { trigger: stage, start: 'top 32%', toggleActions: 'play none none reset' },
      })
      gsap.fromTo('.proj-demo-head .big-title',
        { clipPath: 'inset(0% 0% 100% 0%)', y: 60 },
        { clipPath: 'inset(-10% -5% -15% -5%)', y: 0, duration: 1.5, ease: 'expo.out', scrollTrigger: { trigger: '.proj-demo-head', start: 'top 80%' } })
      gsap.from('.proj-demo-head .lead, .proj-demo-head .section-label', {
        y: 30, opacity: 0, duration: 1.2, stagger: 0.1, delay: 0.2, ease: 'expo.out',
        scrollTrigger: { trigger: '.proj-demo-head', start: 'top 80%' },
      })
    }

    // ── Features and numbers
    gsap.from('.features li .f-line, .proj-stats .f-line', {
      scaleX: 0, transformOrigin: 'left', duration: 1.6, stagger: 0.1, ease: 'expo.inOut',
      scrollTrigger: { trigger: '.proj-body', start: 'top 80%' },
    })
    gsap.from('.features li .f-text', {
      yPercent: 110, duration: 1.2, stagger: 0.1, ease: 'expo.out',
      scrollTrigger: { trigger: '.features', start: 'top 80%' },
    })
    gsap.from('.features li > .mono, .proj-block > .mono', {
      opacity: 0, x: -14, duration: 1, stagger: 0.1, ease: 'expo.out',
      scrollTrigger: { trigger: '.features', start: 'top 80%' },
    })
    gsap.from('.proj-stats .stat > .mono', {
      opacity: 0, y: 16, duration: 1, stagger: 0.12, delay: 0.3, ease: 'expo.out',
      scrollTrigger: { trigger: '.proj-stats', start: 'top 88%' },
    })
    gsap.from('.proj-cta .pill', { y: 30, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.proj-cta', start: 'top 90%' } })

    // ── Closing shot: the next title comes into focus as you reach the end
    const nextLabel = root.current?.querySelector<HTMLElement>('.proj-next > .mono')
    if (nextLabel) ScrollTrigger.create({ trigger: '.proj-next', start: 'top 85%', once: true, onEnter: () => scramble(nextLabel) })
    gsap.fromTo('.next-link',
      { yPercent: 45, scale: 0.9, opacity: 0.1, filter: 'blur(12px)', transformOrigin: 'left bottom' },
      { yPercent: 0, scale: 1, opacity: 1, filter: 'blur(0px)', ease: 'none',
        scrollTrigger: { trigger: '.proj-next', start: 'top 98%', end: 'top 50%', scrub: 1 } })
  }, [slug])

  if (!p || !story) return <NotFound />

  const demo =
    story.demo === 'orderbook' ? <Engine label={story.demoTitle} /> :
    story.demo === 'ocr' ? <OcrDemo /> :
    story.demo === 'tutor' ? <TutorDemo /> : <IncidentDemo />

  return (
    <main className="project" id="main" tabIndex={-1} ref={root} key={p.slug}>
      <section className="proj-hero section">
        <TLink to="/#story" className="mono ulink back" label="Story">← Back to the story</TLink>
        {arc && <span className="mono proj-arc">{`Chapter ${arc.numeral} · ${arc.title}`}</span>}
        <h1 className="proj-title"><SplitText text={p.title} /></h1>
        <p className="proj-lede">{p.summary}</p>
        <div className="proj-meta">
          <i className="hero-line" aria-hidden />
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
              <p className="story-body">{c.body.split(' ').map((w, k) => <span className="sw" key={k}>{w} </span>)}</p>
            </article>
          ))}
        </div>
      </section>

      {story.demo === 'orderbook' ? (
        <Suspense fallback={null}>{demo}</Suspense>
      ) : (
        <section className="proj-demo section" aria-label={story.demoTitle}>
          <div className="proj-demo-head">
            <div className="section-label mono"><span>04</span> Try it</div>
            <h2 className="big-title">{story.demoTitle}</h2>
            <p className="lead muted">{story.demoHint}</p>
          </div>
          <div className="proj-demo-stage" onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
            e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
          }}>
            <Suspense fallback={<p className="mono muted">Loading demo…</p>}>{demo}</Suspense>
            <i className="stage-sweep" aria-hidden><b /></i>
          </div>
        </section>
      )}

      <section className="proj-body section">
        <div className="proj-block">
          <span className="mono muted">( What it does )</span>
          <ul className="features">
            {p.features.map((f, i) => <li key={f}><i className="f-line" aria-hidden /><span className="mono">0{i + 1}</span><span className="f-mask"><span className="f-text">{f}</span></span></li>)}
          </ul>
        </div>
        <div className="proj-stats">
          {p.stats.map((s) => (
            <div className="stat" key={s.label}>
              <i className="f-line" aria-hidden />
              <CountUp value={s.value} />
              <span className="mono muted">{s.label}</span>
            </div>
          ))}
        </div>
      </section>
      {p.caseStudy && <CaseStudySection cs={p.caseStudy} />}
      {p.link && (
        <section className="section proj-cta">
          <a className="pill" href={p.link} target="_blank" rel="noreferrer" data-cursor="Open">View on GitHub ↗</a>
        </section>
      )}
      <section className="proj-next section">
        <span className="mono muted">Next in the story</span>
        <NextLink next={next} />
      </section>
    </main>
  )
}
