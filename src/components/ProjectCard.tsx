import { useRef, useState } from 'react'
import { stories, type Project } from '../content'
import { TLink } from './Transition'
import MiniDemo from './MiniDemo'
import { isTouch, sceneTarget } from '../lib/store'

/** A project card that tilts toward the pointer, catches light, and runs a live mini-demo. */
export default function ProjectCard({ p, index }: { p: Project; index: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [hot, setHot] = useState(false)
  const story = stories[p.slug]

  const move = (e: React.PointerEvent) => {
    if (isTouch || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    ref.current.style.setProperty('--rx', `${(0.5 - y) * 10}deg`)
    ref.current.style.setProperty('--ry', `${(x - 0.5) * 12}deg`)
    ref.current.style.setProperty('--mx', `${x * 100}%`)
    ref.current.style.setProperty('--my', `${y * 100}%`)
  }
  const enter = () => {
    setHot(true)
    sceneTarget.colorA.set(p.palette[0]); sceneTarget.colorB.set(p.palette[1])
  }
  const leave = () => {
    setHot(false)
    ref.current?.style.setProperty('--rx', '0deg')
    ref.current?.style.setProperty('--ry', '0deg')
  }

  return (
    <TLink to={`/work/${p.slug}`} label={p.title} className="pcard" data-cursor="Read story">
      <span
        ref={ref}
        className={`pcard-inner ${hot ? 'is-hot' : ''}`}
        style={{ '--ca': p.palette[0], '--cb': p.palette[1] } as React.CSSProperties}
        onPointerMove={move}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onFocus={enter}
        onBlur={leave}
      >
        <span className="pcard-top mono">
          <span>0{index + 1}</span>
          <span className={`pcard-status ${/progress|development/i.test(p.status) ? 'live' : ''}`}><i />{p.status}</span>
        </span>
        <span className="pcard-stage">
          <MiniDemo kind={story.demo} colors={p.palette} hot={hot} />
          <span className="pcard-demo-tag mono">{story.demoTitle} ↗</span>
        </span>
        <span className="pcard-body">
          <span className="pcard-title">{p.title}</span>
          <span className="pcard-sum">{p.summary}</span>
          <span className="pcard-tags mono">{p.tags.slice(0, 4).map((t) => <span key={t}>{t}</span>)}</span>
          <span className="pcard-cta mono">Read the story <i>→</i></span>
        </span>
        <span className="pcard-glare" aria-hidden />
      </span>
    </TLink>
  )
}
