import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { initSmoothScroll } from './lib/smooth'
import { TransitionProvider } from './components/Transition'
import Preloader from './components/Preloader'
import Cursor from './components/Cursor'
import Nav from './components/Nav'
import SocialDock from './components/SocialDock'
import Home from './pages/Home'
import Project from './pages/Project'
import NotFound from './pages/NotFound'
import { saveData } from './lib/store'
import { trackPage } from './lib/backend'
import Privacy from './pages/Privacy'

const Scene = lazy(() => import('./gl/Scene'))
const Admin = lazy(() => import('./pages/Admin'))
// the 3D scene is the heaviest download; start it once the page itself has painted
const afterPaint = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 600 }) : setTimeout(r, 200)))

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

export default function App() {
  const [ready, setReady] = useState(false)
  const [scene, setScene] = useState(false)
  useEffect(() => { if (!saveData && hasWebGL()) afterPaint().then(() => setScene(true)) }, [])
  const location = useLocation()
  const onDone = useCallback(() => setReady(true), [])

  useEffect(() => { initSmoothScroll() }, [])
  // visit log (see src/lib/backend.ts and the privacy page)
  useEffect(() => { trackPage(location.pathname) }, [location.pathname])
  useEffect(() => { document.documentElement.classList.toggle('is-loading', !ready) }, [ready])
  useEffect(() => {
    // deep links to a #section on first load
    if (ready && location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView(), 100)
    const id = setTimeout(() => ScrollTrigger.refresh(), 300)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  return (
    <TransitionProvider>
      {scene && <Suspense fallback={null}><Scene /></Suspense>}
      <div className="grain" aria-hidden />
      <Preloader onDone={onDone} />
      <a href="#main" className="skip-link">Skip to content</a>
      <Cursor />
      <Nav ready={ready} />
      <SocialDock ready={ready} />
      <Routes location={location}>
        <Route path="/" element={<Home ready={ready} />} />
        <Route path="/work/:slug" element={<Project />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/admin" element={<Suspense fallback={null}><Admin /></Suspense>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </TransitionProvider>
  )
}
