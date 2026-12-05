import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { OrderBook, TICK, fmt, snap, type OrderType, type Side, type Trade } from '../lib/matching'
import { sceneTarget } from '../lib/store'
import { useSceneMode } from '../lib/hooks'

const MERIDIAN: [string, string] = ['#ff5a1f', '#ffd24a']
const MID = 140100 // ₹1,401.00
const LEVELS = 8

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const lots = () => Math.round(rnd(1, 40)) * 5

function seedBook() {
  const book = new OrderBook(MID)
  for (let i = 1; i <= LEVELS + 2; i++) {
    for (let k = 0; k < 1 + Math.floor(Math.random() * 3); k++) {
      book.submit('buy', 'limit', MID - i * TICK, lots(), 'bot')
      book.submit('sell', 'limit', MID + i * TICK, lots(), 'bot')
    }
  }
  book.messages = 0
  return book
}

/** One step of simulated market activity: passive quotes, the odd aggressive order, cancels. */
function botStep(book: OrderBook) {
  const bid = book.bestBid() ?? book.ltp - TICK
  const ask = book.bestAsk() ?? book.ltp + TICK
  const mid = (bid + ask) / 2
  const r = Math.random()
  if (r < 0.62) {
    const side: Side = Math.random() < 0.5 ? 'buy' : 'sell'
    const away = Math.floor(rnd(0, 6)) * TICK
    const price = side === 'buy' ? snap(mid - TICK / 2 - away) : snap(mid + TICK / 2 + away)
    book.submit(side, 'limit', price, lots(), 'bot')
  } else if (r < 0.82) {
    book.submit(Math.random() < 0.5 ? 'buy' : 'sell', 'market', 0, lots(), 'bot')
  } else {
    const o = book.randomBotOrder()
    if (o) book.cancel(o.id)
  }
  // keep both sides populated
  if (!book.bids.length) book.submit('buy', 'limit', book.ltp - TICK, lots(), 'bot')
  if (!book.asks.length) book.submit('sell', 'limit', book.ltp + TICK, lots(), 'bot')
  book.trim(LEVELS + 4)
}

type Tape = Trade & { mine: boolean }

export default function Engine({ label = 'Try it' }: { label?: string }) {
  const root = useRef<HTMLElement>(null)
  const intro = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const book = useRef<OrderBook>(null as unknown as OrderBook)
  if (!book.current) book.current = seedBook()
  const active = useRef(false)

  const [, setVersion] = useState(0)
  const [tape, setTape] = useState<Tape[]>([])
  const [flash, setFlash] = useState<Record<number, number>>({})
  const [side, setSide] = useState<Side>('buy')
  const [type, setType] = useState<OrderType>('limit')
  const [price, setPrice] = useState(fmt(MID))
  const [qty, setQty] = useState(100)
  const [note, setNote] = useState('Place an order. You are trading against simulated market makers.')
  const [pos, setPos] = useState({ shares: 0, cash: 0, fills: 0 })

  useSceneMode(root, 2, MERIDIAN)
  useEffect(() => { sceneTarget.chapter = 3 }, [])

  const refresh = useCallback((trades: Trade[]) => {
    if (trades.length) {
      setTape((t) => [...trades.map((x) => ({ ...x, mine: x.buyer === 'you' || x.seller === 'you' })).reverse(), ...t].slice(0, 14))
      const f: Record<number, number> = {}
      trades.forEach((x) => (f[x.price] = Date.now()))
      setFlash((old) => ({ ...old, ...f }))
      // account for the visitor's fills
      const mine = trades.filter((x) => x.buyer === 'you' || x.seller === 'you')
      if (mine.length) {
        setPos((p) => {
          let { shares, cash, fills } = p
          for (const x of mine) {
            if (x.buyer === 'you') { shares += x.qty; cash -= x.qty * x.price }
            if (x.seller === 'you') { shares -= x.qty; cash += x.qty * x.price }
            fills++
          }
          return { shares, cash, fills }
        })
        const passive = mine.filter((x) => x.aggressor !== (x.buyer === 'you' ? 'buy' : 'sell'))
        if (passive.length) {
          const q = passive.reduce((s, x) => s + x.qty, 0)
          setNote(`Your resting order was hit: ${q} filled @ ${fmt(passive[passive.length - 1].price)}.`)
        }
      }
    }
    setVersion((v) => v + 1)
  }, [])

  // scroll: fly into the chip, then reveal the book
  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: root.current,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        const p = self.progress
        sceneTarget.dive = smooth(0.02, 0.34, p) * (1 - smooth(0.9, 1, p))
        if (intro.current) {
          intro.current.style.opacity = String(smooth(0.0, 0.08, p) * (1 - smooth(0.2, 0.3, p)))
          intro.current.style.transform = `translateY(${-p * 80}px)`
        }
        const show = smooth(0.3, 0.42, p) * (1 - smooth(0.9, 0.98, p))
        if (panel.current) {
          panel.current.style.opacity = String(show)
          panel.current.style.transform = `translateY(${(1 - show) * 40}px) scale(${0.96 + show * 0.04})`
          panel.current.style.pointerEvents = show > 0.5 ? 'auto' : 'none'
        }
        active.current = show > 0.2
      },
      onLeave: () => { sceneTarget.dive = 0; active.current = false },
      onLeaveBack: () => { sceneTarget.dive = 0; active.current = false },
    })
    return () => { st.kill(); sceneTarget.dive = 0 }
  }, [])

  // simulated market, only while the book is on screen
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!active.current || document.hidden) return
      const before = book.current.tradeCount
      const n = 1 + Math.floor(Math.random() * 2)
      for (let i = 0; i < n; i++) botStep(book.current)
      const made = book.current.tradeCount - before
      refresh(made > 0 ? book.current.log.slice(-made) : [])
    }, 420)
    return () => window.clearInterval(id)
  }, [refresh])

  const place = (e: React.FormEvent) => {
    e.preventDefault()
    const b = book.current
    const q = Math.max(1, Math.min(5000, Math.round(qty)))
    const p = snap(Math.round(parseFloat(price) * 100))
    if (type === 'limit' && !(p > 0)) { setNote('Enter a valid price.'); return }
    const t0 = performance.now()
    const r = b.submit(side, type, p, q, 'you')
    const us = (performance.now() - t0) * 1000
    const filled = r.trades.reduce((s, x) => s + x.qty, 0)
    const avg = filled ? r.trades.reduce((s, x) => s + x.qty * x.price, 0) / filled : 0
    const speed = us >= 1 ? ` in ${us < 1000 ? us.toFixed(0) + ' µs' : (us / 1000).toFixed(2) + ' ms'}` : ''
    const parts = [`#${r.id} ${side.toUpperCase()} ${q}`]
    if (filled) parts.push(`filled ${filled} @ avg ${fmt(Math.round(avg))}${speed}`)
    if (r.resting) parts.push(`${r.resting} resting @ ${fmt(p)}`)
    if (r.unfilled) parts.push(`${r.unfilled} cancelled (no liquidity)`)
    if (!filled && !r.resting && !r.unfilled) parts.push('nothing to match')
    setNote(parts.join(' · '))
    refresh(r.trades)
  }

  const cancelMine = () => {
    const mine = book.current.openOrders('you')
    mine.forEach((o) => book.current.cancel(o.id))
    setNote(mine.length ? `Cancelled ${mine.length} resting order${mine.length > 1 ? 's' : ''}.` : 'You have no resting orders.')
    refresh([])
  }

  const b = book.current
  const asks = b.depth('sell', LEVELS)
  const bids = b.depth('buy', LEVELS)
  const maxQty = Math.max(1, ...asks.map((r) => r.qty), ...bids.map((r) => r.qty))
  const spread = b.bestAsk() !== undefined && b.bestBid() !== undefined ? b.bestAsk()! - b.bestBid()! : 0
  const pnl = pos.cash + pos.shares * b.ltp
  const openMine = b.openOrders('you').length
  const now = Date.now()

  const row = (r: { price: number; qty: number; mine: number; orders: number }, s: Side) => (
    <button
      type="button"
      key={r.price}
      className={`ob-row ${s} ${now - (flash[r.price] ?? 0) < 700 ? 'is-hit' : ''}`}
      onClick={() => { setPrice(fmt(r.price)); setType('limit'); setSide(s === 'sell' ? 'buy' : 'sell') }}
      aria-label={`${s === 'sell' ? 'Ask' : 'Bid'} ${fmt(r.price)}, quantity ${r.qty}. Click to trade at this price.`}
      data-cursor="Trade"
    >
      <span className="ob-mine">{r.mine ? <i title="Your order" /> : null}</span>
      <span className="ob-qty">{r.qty}</span>
      <span className="ob-price">{fmt(r.price)}</span>
      <span className="ob-bar"><i style={{ width: `${(r.qty / maxQty) * 100}%` }} /></span>
    </button>
  )

  return (
    <section className="engine" id="engine" ref={root} aria-label="The Engine: live order book">
      <div className="engine-sticky">
        <div className="engine-intro" ref={intro}>
          <div className="section-label mono"><span>04</span> {label}</div>
          <h2 className="big-title">Into the <em className="serif">silicon</em></h2>
          <p className="mono muted">Keep scrolling. We are going inside Meridian.</p>
        </div>

        <div className="engine-panel" ref={panel} data-lenis-prevent>
          <header className="ob-head">
            <div>
              <span className="mono muted">Meridian · live book · MRDN</span>
              <h3>Trade against the engine</h3>
            </div>
            <div className="ob-ltp">
              <span className="mono muted">Last</span>
              <strong>{fmt(b.ltp)}</strong>
              <span className="mono muted">Spread {fmt(spread)}</span>
            </div>
          </header>

          <div className="ob-grid">
            <div className="ob-ladder" role="group" aria-label="Order book depth">
              <div className="ob-cols mono muted"><span /><span>Qty</span><span>Price</span><span /></div>
              <div className="ob-side asks">{[...asks].reverse().map((r) => row(r, 'sell'))}</div>
              <div className="ob-spread mono"><span>{fmt(b.ltp)}</span><span className="muted">LTP</span></div>
              <div className="ob-side bids">{bids.map((r) => row(r, 'buy'))}</div>
            </div>

            <div className="ob-right">
              <form className="ob-ticket" onSubmit={place}>
                <div className="ob-seg" role="radiogroup" aria-label="Side">
                  {(['buy', 'sell'] as Side[]).map((s) => (
                    <button type="button" key={s} role="radio" aria-checked={side === s} className={side === s ? `on ${s}` : ''} onClick={() => setSide(s)}>{s}</button>
                  ))}
                </div>
                <div className="ob-seg small" role="radiogroup" aria-label="Order type">
                  {(['limit', 'market'] as OrderType[]).map((t) => (
                    <button type="button" key={t} role="radio" aria-checked={type === t} className={type === t ? 'on' : ''} onClick={() => setType(t)}>{t}</button>
                  ))}
                </div>
                <label className="ob-field">
                  <span className="mono muted">Price</span>
                  <span className="ob-step">
                    <button type="button" aria-label="Lower price by one tick" onClick={() => setPrice(fmt(snap(Math.round(parseFloat(price) * 100)) - TICK))} disabled={type === 'market'}>−</button>
                    <input inputMode="decimal" value={type === 'market' ? 'Market' : price} disabled={type === 'market'} onChange={(e) => setPrice(e.target.value)} />
                    <button type="button" aria-label="Raise price by one tick" onClick={() => setPrice(fmt(snap(Math.round(parseFloat(price) * 100)) + TICK))} disabled={type === 'market'}>+</button>
                  </span>
                </label>
                <label className="ob-field">
                  <span className="mono muted">Quantity</span>
                  <input type="number" min={1} max={5000} step={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
                </label>
                <button type="submit" className={`ob-submit ${side}`} data-cursor="Send">
                  {side === 'buy' ? 'Buy' : 'Sell'} {qty} {type === 'market' ? 'at market' : `@ ${price}`}
                </button>
                <p className="ob-note mono" aria-live="polite">{note}</p>
              </form>

              <div className="ob-you">
                <div><span className="mono muted">Position</span><strong>{pos.shares}</strong></div>
                <div><span className="mono muted">P&amp;L</span><strong className={pnl >= 0 ? 'up' : 'down'}>{pnl >= 0 ? '+' : '−'}₹{fmt(Math.abs(Math.round(pnl)))}</strong></div>
                <div><span className="mono muted">Resting</span><strong>{openMine}</strong></div>
                <button type="button" className="mono ulink" onClick={cancelMine}>Cancel mine</button>
              </div>

              <div className="ob-tape" aria-label="Recent trades">
                <div className="ob-cols mono muted"><span>Price</span><span>Qty</span><span>Side</span></div>
                {tape.length === 0 && <p className="mono muted">Waiting for the first trade…</p>}
                {tape.map((t) => (
                  <div key={t.id} className={`ob-trade ${t.aggressor} ${t.mine ? 'mine' : ''}`}>
                    <span>{fmt(t.price)}</span><span>{t.qty}</span><span>{t.mine ? 'you' : t.aggressor}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <footer className="ob-foot mono muted">
            <span>{b.messages} messages · {b.tradeCount} trades · price-time priority · ₹0.05 tick</span>
            <span>
              A JavaScript miniature of Meridian’s matching rules running in your browser. The real engine is C++20 and handles ~27M messages/s.{' '}
              <a className="ulink" href="https://github.com/GeorgeTheSmart/Meridian" target="_blank" rel="noreferrer">See the code ↗</a>
            </span>
          </footer>
        </div>
      </div>
    </section>
  )
}
