import { useEffect, useRef } from 'react'
import type { DemoKind } from '../content'

/**
 * A tiny, always-on animation of what each project does, drawn on a 2D canvas.
 * It pauses when off screen and speeds up while the card is hovered.
 */
export default function MiniDemo({ kind, colors, hot }: { kind: DemoKind; colors: [string, string]; hot: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const hotRef = useRef(hot)
  hotRef.current = hot

  useEffect(() => {
    const c = canvas.current!
    const ctx = c.getContext('2d')!
    let raf = 0
    let visible = true
    let t = 0
    let last = performance.now()
    const [A, B] = colors
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      const r = c.getBoundingClientRect()
      c.width = Math.max(1, r.width * dpr)
      c.height = Math.max(1, r.height * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(c)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { last = performance.now(); loop() } })
    io.observe(c)

    // per-kind state
    const rnd = (a: number, b: number) => a + Math.random() * (b - a)
    const alerts = Array.from({ length: 9 }, (_, i) => ({ y: i, sev: Math.random() < 0.25 ? 2 : Math.random() < 0.5 ? 1 : 0, w: rnd(0.35, 0.8), ok: false }))
    const bids = Array.from({ length: 7 }, () => rnd(0.2, 1))
    const asks = Array.from({ length: 7 }, () => rnd(0.2, 1))
    const strat = [0.5, 0.5, 0.5]
    let mastery = 0.2
    const lines = Array.from({ length: 11 }, () => rnd(0.45, 0.95))

    const draw = (dt: number) => {
      const W = c.width, H = c.height
      ctx.clearRect(0, 0, W, H)
      const speed = hotRef.current ? 2.4 : 1
      t += dt * speed
      ctx.lineCap = 'round'

      if (kind === 'ocr') {
        // a page of text; a scan line turns grey lines into bright, read text
        const pad = W * 0.12, top = H * 0.14, gap = (H * 0.72) / lines.length
        const scan = ((t * 0.18) % 1.25) * H
        lines.forEach((w, i) => {
          const y = top + i * gap
          const read = y < scan
          ctx.strokeStyle = read ? A : 'rgba(255,255,255,0.14)'
          ctx.lineWidth = Math.max(2, gap * 0.28)
          ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(pad + (W - pad * 2) * w, y); ctx.stroke()
        })
        const g = ctx.createLinearGradient(0, scan - 30 * dpr, 0, scan)
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, B)
        ctx.fillStyle = g; ctx.globalAlpha = 0.5; ctx.fillRect(0, scan - 30 * dpr, W, 30 * dpr); ctx.globalAlpha = 1
        ctx.fillStyle = B; ctx.fillRect(0, scan, W, 2 * dpr)
      }

      if (kind === 'tutor') {
        // three strategy bars learning values, and a rising mastery curve
        if (Math.random() < dt * 1.5 * speed) {
          const k = Math.floor(Math.random() * 3)
          strat[k] += 0.3 * ((Math.random() < 0.4 + k * 0.15 ? 1 : 0) - strat[k])
          mastery = Math.min(0.95, mastery + 0.02)
          if (mastery >= 0.95) mastery = 0.2
        }
        const bw = W * 0.12, base = H * 0.86
        strat.forEach((v, i) => {
          const x = W * 0.12 + i * bw * 1.5
          ctx.fillStyle = i === strat.indexOf(Math.max(...strat)) ? B : 'rgba(255,255,255,0.18)'
          ctx.fillRect(x, base - v * H * 0.6, bw, v * H * 0.6)
        })
        ctx.strokeStyle = A; ctx.lineWidth = 2.5 * dpr; ctx.beginPath()
        for (let i = 0; i <= 40; i++) {
          const x = W * 0.58 + (i / 40) * W * 0.34
          const y = base - (1 - Math.exp(-(i / 40) * 4 * mastery * 2)) * H * 0.62 + Math.sin(t * 2 + i) * 2 * dpr
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
        }
        ctx.stroke()
        ctx.fillStyle = A; ctx.beginPath(); ctx.arc(W * 0.92, base - (1 - Math.exp(-4 * mastery * 2)) * H * 0.62, 4 * dpr, 0, 7); ctx.fill()
      }

      if (kind === 'incident') {
        // an alert feed scrolling up; red alerts turn green as the agent resolves them
        const row = H / 8
        alerts.forEach((a) => {
          a.y -= dt * 0.9 * speed
          if (a.y < -1) { a.y += alerts.length; a.sev = Math.random() < 0.25 ? 2 : Math.random() < 0.5 ? 1 : 0; a.ok = false; a.w = rnd(0.35, 0.8) }
          if (a.sev === 2 && a.y < 3.2) a.ok = true
          const y = (a.y + 0.6) * row
          const col = a.ok ? '#3ddc84' : a.sev === 2 ? '#ff4d4d' : a.sev === 1 ? '#ffb020' : 'rgba(255,255,255,0.35)'
          ctx.fillStyle = col
          ctx.beginPath(); ctx.arc(W * 0.1, y, 4 * dpr, 0, 7); ctx.fill()
          ctx.strokeStyle = a.ok ? 'rgba(61,220,132,0.5)' : 'rgba(255,255,255,0.16)'
          ctx.lineWidth = Math.max(2, row * 0.18)
          ctx.beginPath(); ctx.moveTo(W * 0.17, y); ctx.lineTo(W * 0.17 + W * 0.72 * a.w, y); ctx.stroke()
        })
        ctx.strokeStyle = A; ctx.globalAlpha = 0.6; ctx.lineWidth = 1 * dpr
        ctx.beginPath(); ctx.moveTo(0, row * 3.8); ctx.lineTo(W, row * 3.8); ctx.stroke(); ctx.globalAlpha = 1
      }

      if (kind === 'orderbook') {
        // depth bars that jitter as orders arrive, meeting at the spread
        const rows = 7, rh = H / (rows * 2 + 1.5), mid = W / 2
        for (let i = 0; i < rows; i++) {
          if (Math.random() < dt * 3 * speed) bids[i] = Math.max(0.08, Math.min(1, bids[i] + rnd(-0.3, 0.3)))
          if (Math.random() < dt * 3 * speed) asks[i] = Math.max(0.08, Math.min(1, asks[i] + rnd(-0.3, 0.3)))
          const ya = H / 2 - (i + 1.2) * rh, yb = H / 2 + (i + 0.2) * rh
          ctx.fillStyle = A; ctx.globalAlpha = 0.85 - i * 0.08
          ctx.fillRect(mid, ya, asks[i] * W * 0.42, rh * 0.72)
          ctx.fillStyle = B
          ctx.fillRect(mid - bids[i] * W * 0.42, yb, bids[i] * W * 0.42, rh * 0.72)
        }
        ctx.globalAlpha = 1
        const pulse = (Math.sin(t * 6) + 1) / 2
        ctx.fillStyle = `rgba(255,255,255,${0.4 + pulse * 0.5})`
        ctx.fillRect(mid - 1 * dpr, H * 0.08, 2 * dpr, H * 0.84)
      }
    }

    const loop = () => {
      cancelAnimationFrame(raf)
      if (!visible) return
      const now = performance.now()
      draw(Math.min(0.05, (now - last) / 1000))
      last = now
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [kind, colors])

  return <canvas ref={canvas} className="mini-demo" aria-hidden />
}
