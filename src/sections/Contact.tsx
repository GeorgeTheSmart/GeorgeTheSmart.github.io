import { useRef, useState } from 'react'
import gsap from 'gsap'
import { site, fullName } from '../content'
import Magnetic from '../components/Magnetic'
import LocalTime from '../components/LocalTime'
import SplitText from '../components/SplitText'
import { useGsap, useSceneMode } from '../lib/hooks'
import { lenis } from '../lib/smooth'

const COLORS: [string, string] = ['#d4ff3a', '#6b5cff']

export default function Contact() {
  const root = useRef<HTMLElement>(null)
  const [copied, setCopied] = useState(false)
  useSceneMode(root, 3, COLORS)

  useGsap(root, () => {
    gsap.from('.contact-title .split-inner', {
      yPercent: 115, duration: 1.3, stagger: 0.03, ease: 'expo.out',
      scrollTrigger: { trigger: '.contact-title', start: 'top 85%' },
    })
  })

  const copy = async () => {
    try { await navigator.clipboard.writeText(site.email); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* ignore */ }
  }

  return (
    <section className="contact" id="contact" ref={root}>
      <div className="section-label mono"><span>✦</span> Your chapter</div>
      <h2 className="contact-title">
        <SplitText text="Let’s build" className="line" />
        <SplitText text="something" className="line serif-line" />
        <SplitText text="intelligent." className="line" />
      </h2>
      <div className="contact-cta">
        <Magnetic strength={0.5}>
          <a className="orb" href={`mailto:${site.email}`} data-cursor="Say hi">
            <span>Start a<br />project</span>
          </a>
        </Magnetic>
        <button className="email mono" onClick={copy} data-cursor={copied ? 'Copied!' : 'Copy'}>
          {site.email} <span className="muted">{copied ? '✓ copied' : '⧉'}</span>
        </button>
      </div>
      <footer className="footer">
        <div className="footer-col">
          <span className="mono muted">Local time</span>
          <LocalTime />
        </div>
        <div className="footer-col socials">
          <span className="mono muted">Socials</span>
          <div>{site.socials.map((s) => <a key={s.label} href={s.href} target="_blank" rel="noreferrer" className="ulink">{s.label}</a>)}</div>
        </div>
        <div className="footer-col right">
          <span className="mono muted">© {new Date().getFullYear()} {fullName}</span>
          <button className="mono ulink" onClick={() => lenis?.scrollTo(0, { duration: 2 })}>Back to top ↑</button>
        </div>
      </footer>
    </section>
  )
}
