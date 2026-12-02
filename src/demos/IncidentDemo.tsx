import { useEffect, useRef, useState } from 'react'

const SERVICES = ['gateway', 'checkout', 'payments', 'orders-db', 'cache'] as const
type Svc = (typeof SERVICES)[number]
type Health = 'ok' | 'warn' | 'down'

type Step = { label: string; detail: string; kind?: 'guard-ok' | 'guard-block' }
type Scenario = {
  id: string
  name: string
  target: Svc
  alerts: string[]
  severity: string
  steps: Step[]
  action: string
}

const SCENARIOS: Scenario[] = [
  {
    id: 'crashloop',
    name: 'Crash-looping pod',
    target: 'checkout',
    alerts: ['KubePodCrashLooping checkout-7d9f', 'HTTP 5xx rate > 8% on /checkout', 'Readiness probe failed: checkout', 'Upstream errors at gateway → checkout'],
    severity: 'P1 · customer-facing',
    steps: [
      { label: 'Correlate', detail: '4 alerts across 2 services grouped into 1 incident. Root signal: checkout pods restarting.' },
      { label: 'Context', detail: 'Logs: "missing env PAYMENTS_URL". Deploy checkout v42 went out 6 min ago.' },
      { label: 'Hypothesis', detail: 'v42 shipped without a required config value. Confidence: high.' },
      { label: 'Guardrails', detail: 'Rollback is reversible ✓  blast radius: 1 service ✓  no data change ✓', kind: 'guard-ok' },
    ],
    action: 'Roll back checkout v42 → v41',
  },
  {
    id: 'pool',
    name: 'DB connection storm',
    target: 'orders-db',
    alerts: ['Postgres connections 98% of max', 'p99 latency 2.4s on /orders', 'Timeouts from payments → orders-db', 'Cache hit rate dropped to 41%'],
    severity: 'P2 · degraded',
    steps: [
      { label: 'Correlate', detail: '4 alerts grouped. Cache misses are flooding orders-db with connections.' },
      { label: 'Context', detail: 'Cache node restarted 9 min ago and is still warming up.' },
      { label: 'Rejected', detail: 'Drafted "restart orders-db". Blocked: restarting a primary database is outside my allowed actions.', kind: 'guard-block' },
      { label: 'Guardrails', detail: 'Alternative is reversible ✓  rate-limited ✓  no data change ✓', kind: 'guard-ok' },
    ],
    action: 'Enable request coalescing and cap the pool at 80%',
  },
  {
    id: 'mem',
    name: 'Memory leak',
    target: 'payments',
    alerts: ['Container memory 93% (payments)', 'OOMKilled: payments-5c1a', 'GC pause > 800ms'],
    severity: 'P2 · at risk',
    steps: [
      { label: 'Correlate', detail: '3 alerts grouped. Memory climbing linearly since the last deploy.' },
      { label: 'Context', detail: 'Heap grows with every webhook retry. Retry queue is not being drained.' },
      { label: 'Hypothesis', detail: 'Leak in the retry handler. Short-term fix buys time for a code fix.' },
      { label: 'Guardrails', detail: 'Rolling restart is reversible ✓  one pod at a time ✓', kind: 'guard-ok' },
    ],
    action: 'Rolling-restart payments and open a ticket for the leak',
  },
]

const now = () => new Date().toLocaleTimeString('en-GB', { hour12: false })

export default function IncidentDemo() {
  const [health, setHealth] = useState<Record<Svc, Health>>(() => Object.fromEntries(SERVICES.map((s) => [s, 'ok'])) as Record<Svc, Health>)
  const [feed, setFeed] = useState<{ t: string; text: string; sev: 'crit' | 'warn' | 'info' }[]>([{ t: now(), text: 'All systems nominal. Agent watching 5 services.', sev: 'info' }])
  const [active, setActive] = useState<Scenario | null>(null)
  const [shown, setShown] = useState(0)
  const [state, setState] = useState<'idle' | 'running' | 'awaiting' | 'resolved'>('idle')
  const [started, setStarted] = useState(0)
  const [mttr, setMttr] = useState<number | null>(null)
  const timers = useRef<number[]>([])

  const clear = () => { timers.current.forEach(window.clearTimeout); timers.current = [] }
  useEffect(() => clear, [])
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)) }

  const inject = (s: Scenario) => {
    clear()
    setActive(s); setShown(0); setState('running'); setMttr(null); setStarted(Date.now())
    const allOk = Object.fromEntries(SERVICES.map((x) => [x, 'ok'])) as Record<Svc, Health>
    setHealth({ ...allOk, ...(s.target === 'checkout' ? { gateway: 'warn' as Health } : {}), [s.target]: 'down' })
    s.alerts.forEach((a, i) => later(250 + i * 380, () => setFeed((f) => [{ t: now(), text: a, sev: (i === 0 ? 'crit' : 'warn') as 'crit' | 'warn' }, ...f].slice(0, 9))))
    const base = 250 + s.alerts.length * 380 + 300
    s.steps.forEach((_, i) => later(base + i * 900, () => setShown(i + 1)))
    later(base + s.steps.length * 900, () => setState('awaiting'))
  }

  const approve = () => {
    if (!active) return
    setState('resolved')
    const secs = Math.round((Date.now() - started) / 1000)
    setMttr(secs)
    setHealth(Object.fromEntries(SERVICES.map((x) => [x, 'ok'])) as Record<Svc, Health>)
    setFeed((f) => [{ t: now(), text: `Resolved: ${active.action}. Human approved.`, sev: 'info' as const }, ...f].slice(0, 9))
  }

  return (
    <div className="demo demo-incident">
      <div className="inc-controls">
        <span className="mono muted">Inject an incident</span>
        {SCENARIOS.map((s) => (
          <button key={s.id} className={active?.id === s.id ? 'on' : ''} onClick={() => inject(s)} disabled={state === 'running'} data-cursor="Break it">{s.name}</button>
        ))}
      </div>
      <div className="inc-grid">
        <div className="inc-cluster">
          <span className="mono muted">Cluster</span>
          <div className="inc-svcs">
            {SERVICES.map((s) => (
              <div key={s} className={`inc-svc ${health[s]}`}><i /><span className="mono">{s}</span><span className="mono muted">{health[s] === 'ok' ? 'healthy' : health[s] === 'warn' ? 'degraded' : 'failing'}</span></div>
            ))}
          </div>
          <span className="mono muted">Alert feed</span>
          <div className="inc-feed" aria-live="polite">
            {feed.map((f, i) => <p key={f.t + f.text + i} className={`mono ${f.sev}`}><span className="muted">{f.t}</span> {f.text}</p>)}
          </div>
        </div>

        <div className="inc-agent">
          <div className="inc-agent-top">
            <span className="mono muted">Clearpath agent</span>
            {active && <span className={`inc-sev mono ${state === 'resolved' ? 'ok' : ''}`}>{state === 'resolved' ? 'Resolved' : active.severity}</span>}
          </div>
          {!active && <p className="muted inc-empty">Pick an incident above. The agent will triage it here, step by step.</p>}
          {active && (
            <ol className="inc-steps">
              {active.steps.slice(0, shown).map((st) => (
                <li key={st.label} className={`in ${st.kind ?? ''}`}><span className="mono">{st.label}</span><p>{st.detail}</p></li>
              ))}
              {state === 'running' && shown < active.steps.length && <li className="inc-thinking mono muted">thinking…</li>}
            </ol>
          )}
          {active && (state === 'awaiting' || state === 'resolved') && (
            <div className="inc-action in">
              <span className="mono muted">Proposed action</span>
              <p>{active.action}</p>
              {state === 'awaiting' ? (
                <button className="pill" onClick={approve} data-cursor="Approve">Approve as on-call engineer</button>
              ) : (
                <p className="mono inc-done">Service healthy again. Time to resolution in this demo: {mttr}s.</p>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="demo-note mono muted">Simulated cluster with scripted scenarios, built to show how Clearpath reasons: correlate, gather context, propose, and check every action against guardrails before a human approves it.</p>
    </div>
  )
}
