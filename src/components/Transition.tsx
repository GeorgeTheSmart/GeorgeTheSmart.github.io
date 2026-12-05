import { createContext, useCallback, useContext, useRef, type ReactNode, type MouseEvent, type AnchorHTMLAttributes } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { scrollToTop, lenis } from '../lib/smooth'

type Ctx = { go: (to: string, label?: string) => void }
const TransitionCtx = createContext<Ctx>({ go: () => {} })

export function TransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const overlay = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const busy = useRef(false)

  const go = useCallback(
    (to: string, label = '') => {
      if (busy.current) return
      const [path, hash] = to.split('#')
      if ((path || '/') === location.pathname) {
        if (hash) lenis?.scrollTo(`#${hash}`, { offset: -40, duration: 1.6 })
        else lenis?.scrollTo(0, { duration: 1.4 })
        return
      }
      busy.current = true
      if (labelRef.current) labelRef.current.textContent = label
      const panels = overlay.current!.querySelectorAll('.tr-panel')
      gsap.timeline({ onComplete: () => { busy.current = false } })
        .set(overlay.current, { pointerEvents: 'auto' })
        .set([...panels, '.tr-label'], { visibility: 'visible' })
        .fromTo(panels, { yPercent: 100, y: 0 }, { yPercent: 0, duration: 0.8, stagger: 0.06, ease: 'expo.inOut' })
        .fromTo('.tr-label', { yPercent: 110, y: 0 }, { yPercent: 0, duration: 0.6, ease: 'expo.out' }, '-=0.3')
        .add(() => {
          navigate(path || '/')
          scrollToTop()
          requestAnimationFrame(() => {
            ScrollTrigger.refresh()
            if (hash) setTimeout(() => lenis?.scrollTo(`#${hash}`, { immediate: true, offset: -40 }), 50)
          })
        })
        .to('.tr-label', { yPercent: -110, duration: 0.5, ease: 'expo.in' }, '+=0.25')
        .to(panels, { yPercent: -100, duration: 0.9, stagger: 0.06, ease: 'expo.inOut' }, '-=0.1')
        .set(overlay.current, { pointerEvents: 'none' })
        .set([...panels, '.tr-label'], { visibility: 'hidden' })
    },
    [navigate, location.pathname],
  )

  return (
    <TransitionCtx.Provider value={{ go }}>
      {children}
      <div className="transition" ref={overlay} aria-hidden>
        <div className="tr-panel" /><div className="tr-panel" /><div className="tr-panel" />
        <div className="tr-label-wrap"><span className="tr-label" ref={labelRef} /></div>
      </div>
    </TransitionCtx.Provider>
  )
}

export const useTransition = () => useContext(TransitionCtx)

export function TLink({ to, label, children, className, ...rest }: {
  to: string; label?: string; children: ReactNode; className?: string; 'data-cursor'?: string
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick' | 'children' | 'className'>) {
  const { go } = useTransition()
  const onClick = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey) return
    e.preventDefault()
    go(to, label)
  }
  return <a href={to} onClick={onClick} className={className} {...rest}>{children}</a>
}
