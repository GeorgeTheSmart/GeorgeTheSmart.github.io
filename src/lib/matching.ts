// A small price-time priority limit order book, modelled on Meridian's matching rules.
// Prices are integers in paise (1/100 rupee) so there is no floating-point drift.

export type Side = 'buy' | 'sell'
export type Owner = 'you' | 'bot'
export type OrderType = 'limit' | 'market'

export type Order = { id: number; side: Side; price: number; qty: number; owner: Owner }
export type Trade = {
  id: number
  price: number
  qty: number
  aggressor: Side
  buyer: Owner
  seller: Owner
  restingId: number
  at: number
}
type Level = { price: number; orders: Order[] }

export type DepthRow = { price: number; qty: number; orders: number; mine: number }

export const TICK = 5 // ₹0.05

export const snap = (paise: number) => Math.round(paise / TICK) * TICK

export class OrderBook {
  bids: Level[] = [] // best (highest) first
  asks: Level[] = [] // best (lowest) first
  ltp: number
  messages = 0
  tradeCount = 0
  /** Most recent trades, newest last (capped). */
  log: Trade[] = []
  private nextId = 1
  private nextTrade = 1

  constructor(mid: number) {
    this.ltp = mid
  }

  bestBid() {
    return this.bids[0]?.price
  }
  bestAsk() {
    return this.asks[0]?.price
  }

  /** Submit an order; returns its id, the trades it caused and the quantity left resting. */
  submit(side: Side, type: OrderType, price: number, qty: number, owner: Owner) {
    this.messages++
    const order: Order = { id: this.nextId++, side, price: snap(price), qty, owner }
    const opposite = side === 'buy' ? this.asks : this.bids
    const trades: Trade[] = []

    while (order.qty > 0 && opposite.length) {
      const level = opposite[0]
      const crosses = type === 'market' || (side === 'buy' ? level.price <= order.price : level.price >= order.price)
      if (!crosses) break
      while (order.qty > 0 && level.orders.length) {
        const resting = level.orders[0] // oldest first: time priority
        const q = Math.min(order.qty, resting.qty)
        resting.qty -= q
        order.qty -= q
        trades.push({
          id: this.nextTrade++,
          price: level.price,
          qty: q,
          aggressor: side,
          buyer: side === 'buy' ? owner : resting.owner,
          seller: side === 'sell' ? owner : resting.owner,
          restingId: resting.id,
          at: Date.now(),
        })
        if (resting.qty === 0) level.orders.shift()
      }
      if (!level.orders.length) opposite.shift()
    }

    if (trades.length) {
      this.ltp = trades[trades.length - 1].price
      this.tradeCount += trades.length
      this.log.push(...trades)
      if (this.log.length > 200) this.log.splice(0, this.log.length - 200)
    }
    // Market orders never rest; the unfilled remainder is cancelled (IOC behaviour).
    const resting = type === 'limit' ? order.qty : 0
    if (resting > 0) this.rest(order)
    return { id: order.id, trades, resting, unfilled: type === 'market' ? order.qty : 0 }
  }

  private rest(order: Order) {
    const book = order.side === 'buy' ? this.bids : this.asks
    const better = (a: number, b: number) => (order.side === 'buy' ? a > b : a < b)
    let i = 0
    while (i < book.length && better(book[i].price, order.price)) i++
    if (book[i]?.price === order.price) book[i].orders.push(order)
    else book.splice(i, 0, { price: order.price, orders: [order] })
  }

  cancel(id: number) {
    for (const book of [this.bids, this.asks]) {
      for (let i = 0; i < book.length; i++) {
        const idx = book[i].orders.findIndex((o) => o.id === id)
        if (idx >= 0) {
          book[i].orders.splice(idx, 1)
          if (!book[i].orders.length) book.splice(i, 1)
          this.messages++
          return true
        }
      }
    }
    return false
  }

  /** Remove bot liquidity beyond `keep` levels per side so the book stays readable. */
  trim(keep: number) {
    for (const book of [this.bids, this.asks]) {
      while (book.length > keep) {
        const last = book[book.length - 1]
        last.orders = last.orders.filter((o) => o.owner === 'you')
        if (last.orders.length) break
        book.pop()
      }
    }
  }

  randomBotOrder(): Order | undefined {
    const all = [...this.bids, ...this.asks].flatMap((l) => l.orders.filter((o) => o.owner === 'bot'))
    return all[Math.floor(Math.random() * all.length)]
  }

  depth(side: Side, n: number): DepthRow[] {
    return (side === 'buy' ? this.bids : this.asks).slice(0, n).map((l) => ({
      price: l.price,
      qty: l.orders.reduce((s, o) => s + o.qty, 0),
      orders: l.orders.length,
      mine: l.orders.filter((o) => o.owner === 'you').reduce((s, o) => s + o.qty, 0),
    }))
  }

  openOrders(owner: Owner) {
    return [...this.bids, ...this.asks].flatMap((l) => l.orders.filter((o) => o.owner === owner))
  }
}

export const fmt = (paise: number) => (paise / 100).toFixed(2)
