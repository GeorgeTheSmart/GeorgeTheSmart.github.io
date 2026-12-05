import { useLayoutEffect, useRef } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import gsap from 'gsap'
import { arcs, projects } from '../content'
import ProjectCard from '../components/ProjectCard'
import { useGsap, useSceneMode } from '../lib/hooks'
import { sceneTarget } from '../lib/store'

const CHAPTER = { model: 1, agent: 4, metal: 3 } as const

type Arc = (typeof arcs)[number]

function ArcSection({ arc, start }: { arc: Arc; start: number }) {
  const root = useRef<HTMLElement>(null)
  useSceneMode(root, 2, arc.palette)
  useLayoutEffect(() => {
    const set = () => { sceneTarget.chapter = CHAPTER[arc.id] }
    const st = ScrollTrigger.create({ trigger: root.current, start: 'top 55%', end: 'bottom 45%', onEnter: set, onEnterBack: set })
    return () => st.kill()
  }, [arc.id])
  const list = arc.projects.map((s) => projects.find((p) => p.slug === s)!).filter(Boolean)

  useGsap(root, () => {
    gsap.from('.arc-numeral', {
      yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out',
      scrollTrigger: { trigger: root.current, start: 'top 75%' },
    })
    gsap.from('.arc-head > *:not(.arc-numeral)', {
      y: 40, opacity: 0, duration: 1.2, stagger: 0.1, ease: 'expo.out',
      scrollTrigger: { trigger: root.current, start: 'top 70%' },
    })
    gsap.from('.pcard', {
      y: 80, opacity: 0, duration: 1.3, stagger: 0.15, ease: 'expo.out',
      scrollTrigger: { trigger: '.arc-cards', start: 'top 85%' },
    })
  })

  return (
    <section className="arc section" id={`ch-${arc.id}`} ref={root} data-chapter={arc.id}>
      <div className="arc-head">
        <span className="arc-numeral serif" aria-hidden>{arc.numeral}</span>
        <div className="section-label mono"><span>Chapter {arc.numeral}</span> {arc.title}</div>
        <h2 className="big-title">{arc.kicker}</h2>
        <p className="arc-body lead">{arc.body}</p>
      </div>
      <div className={`arc-cards n${list.length}`}>
        {list.map((p, i) => <ProjectCard key={p.slug} p={p} index={start + i} />)}
      </div>
    </section>
  )
}

/** The middle of the home page: three chapters, model to metal. */
export default function Story() {
  let n = 0
  return (
    <div className="story-arcs" id="story">
      {arcs.map((a) => {
        const start = n
        n += a.projects.length
        return <ArcSection key={a.id} arc={a} start={start} />
      })}
    </div>
  )
}
