import { useEffect, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { lenis } from '../lib/smooth'

const STOPS = [
  { id: 'top', label: 'Prologue', num: '0' },
  { id: 'about', label: 'Who I am', num: '·' },
  { id: 'ch-model', label: 'The Model', num: 'I' },
  { id: 'ch-agent', label: 'The Agent', num: 'II' },
  { id: 'ch-metal', label: 'The Engine', num: 'III' },
  { id: 'process', label: 'How I work', num: 'IV' },
  { id: 'contact', label: 'Your chapter', num: '✦' },
]

/** A fixed table of contents for the home-page story, showing where you are. */
export default function StoryRail() {
  const [active, setActive] = useState(0)

  useEffect(() => {
    const triggers = STOPS.map((s, i) => {
      const el = s.id === 'top' ? document.querySelector('.hero') : document.getElementById(s.id)
      if (!el) return null
      return ScrollTrigger.create({ trigger: el, start: 'top 50%', end: 'bottom 50%', onToggle: (st) => st.isActive && setActive(i) })
    })
    return () => triggers.forEach((t) => t?.kill())
  }, [])

  const go = (id: string) => {
    if (id === 'top') lenis?.scrollTo(0, { duration: 1.6 })
    else lenis?.scrollTo(`#${id}`, { offset: -20, duration: 1.6 })
  }

  return (
    <nav className="story-nav" aria-label="Story chapters">
      {STOPS.map((s, i) => (
        <button key={s.id} className={i === active ? 'on' : i < active ? 'past' : ''} onClick={() => go(s.id)} aria-current={i === active ? 'step' : undefined}>
          <span className="sn-num mono">{s.num}</span>
          <span className="sn-label mono">{s.label}</span>
        </button>
      ))}
    </nav>
  )
}
