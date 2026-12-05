import { useRef, useState } from 'react'
import gsap from 'gsap'
import { site, fullName } from '../content'
import Magnetic from '../components/Magnetic'
import LocalTime from '../components/LocalTime'
import SplitText from '../components/SplitText'
import { useGsap, useSceneMode } from '../lib/hooks'
import { lenis } from '../lib/smooth'
import { backendReady, sendMessage } from '../lib/backend'
import { TLink } from '../components/Transition'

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
      {backendReady && <ContactForm />}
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
          <span className="mono muted">© {new Date().getFullYear()} {fullName} · <TLink to="/privacy" className="ulink" label="Privacy">Privacy</TLink></span>
          <button className="mono ulink" onClick={() => lenis?.scrollTo(0, { duration: 2 })}>Back to top ↑</button>
        </div>
      </footer>
    </section>
  )
}

/** A short message form; it lands on the private /admin page. */
function ContactForm() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (f.get('website')) return // a hidden field only bots fill in
    setState('sending')
    const ok = await sendMessage(String(f.get('name') ?? ''), String(f.get('email') ?? ''), String(f.get('body') ?? ''))
    setState(ok ? 'sent' : 'failed')
    if (ok) e.currentTarget.reset()
  }
  return (
    <form className="contact-form" onSubmit={submit} aria-label="Send a message">
      <span className="mono muted">Or leave a message</span>
      <div className="contact-form-row">
        <label className="field"><span className="mono">Name</span><input name="name" required maxLength={120} autoComplete="name" /></label>
        <label className="field"><span className="mono">Email</span><input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
      </div>
      <label className="field"><span className="mono">Message</span><textarea name="body" required minLength={2} maxLength={4000} rows={4} /></label>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden />
      <div className="contact-form-foot">
        <button className="pill" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send message'}</button>
        <p className="mono muted" role="status">
          {state === 'sent' ? 'Thanks, your message is on its way.' : state === 'failed' ? `That did not go through. Please email ${site.email} instead.` : ''}
        </p>
      </div>
    </form>
  )
}
