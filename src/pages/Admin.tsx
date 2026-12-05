import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL, backendReady } from '../lib/backend'

/**
 * /admin: the owner's private view of who visited and what they sent.
 * Sign-in is real Supabase auth; the database only returns rows to an email listed
 * in public.admins, so knowing this page's address gets nobody any data.
 */

type Visit = {
  id: string; started_at: string; last_seen: string; ip: string | null; country: string | null; city: string | null
  region: string | null; org: string | null; referrer: string | null; landing: string | null; pages: string[]
  device: string | null; browser: string | null; os: string | null; screen: string | null; lang: string | null; tz: string | null
}
type Message = { id: string; created_at: string; name: string; email: string; body: string; ip: string | null; read: boolean }

const RANGES = { '24h': 1, '7d': 7, '30d': 30, '90d': 90 } as const
type Range = keyof typeof RANGES

const fmtTime = (s: string) => new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const fmtDur = (a: string, b: string) => {
  const s = Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 1000))
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`
}
const host = (r: string | null) => { if (!r) return 'Direct'; try { return new URL(r).hostname.replace(/^www\./, '') } catch { return r } }
function top<T>(rows: T[], key: (r: T) => string, n = 6) {
  const m = new Map<string, number>()
  rows.forEach((r) => m.set(key(r), (m.get(key(r)) ?? 0) + 1))
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
}

export default function Admin() {
  const sb = useMemo<SupabaseClient | null>(() => (backendReady ? createClient(SUPABASE_URL, SUPABASE_KEY) : null), [])
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'; meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    document.title = 'Admin | George A'
    // the owner's own visits are not logged from this browser
    try { localStorage.setItem('owner', '1') } catch { /* storage blocked */ }
    return () => { meta.remove() }
  }, [])

  useEffect(() => {
    if (!sb) { setChecking(false); return }
    sb.auth.getSession().then(({ data }) => { setSession(data.session); setChecking(false) })
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [sb])

  return (
    <main className="admin" id="main" tabIndex={-1}>
      {!sb ? <NotConfigured /> : checking ? <p className="mono muted">Checking your session…</p> : session ? <Dashboard sb={sb} email={session.user.email ?? ''} /> : <Login sb={sb} />}
    </main>
  )
}

function NotConfigured() {
  return (
    <section className="admin-card admin-login">
      <h1 className="admin-title">Admin</h1>
      <p className="muted">The visitor backend is not connected yet. Follow SUPABASE_SETUP.md in the repository, then redeploy.</p>
    </section>
  )
}

function Login({ sb }: { sb: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    const { error } = await sb.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setError('That email and password did not match.')
  }
  return (
    <form className="admin-card admin-login" onSubmit={submit}>
      <h1 className="admin-title">Private</h1>
      <p className="muted">Sign in to see who visited the site.</p>
      <label className="field"><span className="mono">Email</span><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field"><span className="mono">Password</span><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {error && <p className="admin-error" role="alert">{error}</p>}
      <button className="pill" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  )
}

function Dashboard({ sb, email }: { sb: SupabaseClient; email: string }) {
  const [range, setRange] = useState<Range>('7d')
  const [visits, setVisits] = useState<Visit[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'denied' | 'error'>('loading')
  const [open, setOpen] = useState<string | null>(null)
  const [tab, setTab] = useState<'visits' | 'messages'>('visits')

  const load = async () => {
    setState('loading')
    const since = new Date(Date.now() - RANGES[range] * 864e5).toISOString()
    const [v, m, a] = await Promise.all([
      sb.from('visits').select('*').gte('started_at', since).order('started_at', { ascending: false }).limit(2000),
      sb.from('messages').select('*').order('created_at', { ascending: false }).limit(200),
      sb.rpc('is_owner'),
    ])
    if (a.data === false) { setState('denied'); return }
    if (v.error || m.error) { setState('error'); return }
    setVisits(v.data as Visit[]); setMessages(m.data as Message[]); setState('ok')
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [range])

  // fill in city and network for new IPs (looked up from this browser, then saved)
  useEffect(() => {
    const todo = [...new Set(visits.filter((v) => v.ip && !v.city).map((v) => v.ip!))].slice(0, 15)
    if (!todo.length) return
    let stop = false
    ;(async () => {
      for (const ip of todo) {
        if (stop) return
        try {
          const r = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,region,city,connection`).then((x) => x.json())
          if (!r.success) continue
          const patch = { country: r.country ?? null, region: r.region ?? null, city: r.city ?? null, org: r.connection?.org ?? r.connection?.isp ?? null }
          await sb.from('visits').update(patch).eq('ip', ip).is('city', null)
          setVisits((vs) => vs.map((v) => (v.ip === ip ? { ...v, ...patch } : v)))
        } catch { /* lookup failed; try next time */ }
      }
    })()
    return () => { stop = true }
  }, [visits, sb])

  const unread = messages.filter((m) => !m.read).length
  const markRead = async (m: Message) => {
    await sb.from('messages').update({ read: !m.read }).eq('id', m.id)
    setMessages((ms) => ms.map((x) => (x.id === m.id ? { ...x, read: !m.read } : x)))
  }
  const remove = async (m: Message) => {
    if (!confirm(`Delete the message from ${m.name}? This cannot be undone.`)) return
    await sb.from('messages').delete().eq('id', m.id)
    setMessages((ms) => ms.filter((x) => x.id !== m.id))
  }

  const uniqueIps = new Set(visits.map((v) => v.ip ?? v.id)).size
  const pageViews = visits.reduce((n, v) => n + v.pages.length, 0)
  const avgSecs = visits.length ? visits.reduce((n, v) => n + (new Date(v.last_seen).getTime() - new Date(v.started_at).getTime()) / 1000, 0) / visits.length : 0
  const repeat = top(visits.filter((v) => v.ip), (v) => v.ip!, 999).filter(([, n]) => n > 1).length

  return (
    <div className="admin-dash">
      <header className="admin-head">
        <div>
          <span className="mono muted">Signed in as {email}</span>
          <h1 className="admin-title">Visitors</h1>
        </div>
        <div className="admin-actions">
          <div className="admin-seg" role="group" aria-label="Time range">
            {(Object.keys(RANGES) as Range[]).map((r) => <button key={r} className={r === range ? 'on' : ''} onClick={() => setRange(r)}>{r}</button>)}
          </div>
          <button className="admin-btn" onClick={load}>Refresh</button>
          <button className="admin-btn" onClick={() => sb.auth.signOut()}>Sign out</button>
        </div>
      </header>

      {state === 'denied' && <p className="admin-error">This account is not on the admin list. Add its email to public.admins (see SUPABASE_SETUP.md).</p>}
      {state === 'error' && <p className="admin-error">Could not load the data. Check that supabase/schema.sql has been run.</p>}
      {state === 'loading' && <p className="mono muted">Loading…</p>}

      {state === 'ok' && (
        <>
          <section className="admin-kpis">
            <div><b>{visits.length}</b><span className="mono muted">Visits</span></div>
            <div><b>{uniqueIps}</b><span className="mono muted">Unique visitors</span></div>
            <div><b>{pageViews}</b><span className="mono muted">Page views</span></div>
            <div><b>{fmtDur(new Date(0).toISOString(), new Date(avgSecs * 1000).toISOString())}</b><span className="mono muted">Avg. time on site</span></div>
            <div><b>{repeat}</b><span className="mono muted">Returning visitors</span></div>
          </section>

          <section className="admin-tops">
            <TopList title="Came from" rows={top(visits, (v) => host(v.referrer))} total={visits.length} />
            <TopList title="Where" rows={top(visits, (v) => [v.city, v.country].filter(Boolean).join(', ') || 'Unknown')} total={visits.length} />
            <TopList title="Pages" rows={top(visits.flatMap((v) => v.pages.map((p) => ({ p }))), (r) => r.p)} total={pageViews} />
            <TopList title="Device" rows={top(visits, (v) => `${v.device ?? '?'} · ${v.os ?? '?'}`)} total={visits.length} />
          </section>

          <div className="admin-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'visits'} className={tab === 'visits' ? 'on' : ''} onClick={() => setTab('visits')}>Every visit</button>
            <button role="tab" aria-selected={tab === 'messages'} className={tab === 'messages' ? 'on' : ''} onClick={() => setTab('messages')}>Messages{unread ? ` (${unread} new)` : ''}</button>
          </div>

          {tab === 'visits' ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>When</th><th>Where</th><th>IP · network</th><th>Came from</th><th>Device</th><th>Pages</th><th>Time</th></tr></thead>
                <tbody>
                  {visits.map((v) => (
                    <tr key={v.id} onClick={() => setOpen(open === v.id ? null : v.id)} className={open === v.id ? 'open' : ''}>
                      <td>{fmtTime(v.started_at)}</td>
                      <td>{[v.city, v.region, v.country].filter(Boolean).join(', ') || <span className="muted">{v.tz ?? 'Unknown'}</span>}</td>
                      <td className="mono">{v.ip ?? <span className="muted">not stored (privacy signal)</span>}{v.org && <span className="admin-org">{v.org}</span>}</td>
                      <td>{host(v.referrer)}</td>
                      <td>{v.device} · {v.browser} · {v.os}</td>
                      <td>{open === v.id ? <ol className="admin-pages">{v.pages.map((p, i) => <li key={i} className="mono">{p}</li>)}</ol> : <>{v.pages.length} <span className="muted">· {v.pages[v.pages.length - 1]}</span></>}</td>
                      <td>{fmtDur(v.started_at, v.last_seen)}</td>
                    </tr>
                  ))}
                  {!visits.length && <tr><td colSpan={7} className="muted">No visits in this range yet.</td></tr>}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="admin-messages">
              {messages.map((m) => (
                <li key={m.id} className={m.read ? 'read' : ''}>
                  <div className="admin-msg-head">
                    <b>{m.name}</b> <a className="ulink" href={`mailto:${m.email}`}>{m.email}</a>
                    <span className="mono muted">{fmtTime(m.created_at)}{m.ip ? ` · ${m.ip}` : ''}</span>
                  </div>
                  <p>{m.body}</p>
                  <div className="admin-msg-actions">
                    <button className="admin-btn" onClick={() => markRead(m)}>{m.read ? 'Mark unread' : 'Mark read'}</button>
                    <button className="admin-btn danger" onClick={() => remove(m)}>Delete</button>
                  </div>
                </li>
              ))}
              {!messages.length && <li className="muted">No messages yet.</li>}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function TopList({ title, rows, total }: { title: string; rows: [string, number][]; total: number }) {
  return (
    <div className="admin-card">
      <span className="mono muted">{title}</span>
      <ul className="admin-top">
        {rows.map(([k, n]) => (
          <li key={k}><span>{k}</span><b>{n}</b><i style={{ width: `${total ? (n / total) * 100 : 0}%` }} /></li>
        ))}
        {!rows.length && <li className="muted">Nothing yet</li>}
      </ul>
    </div>
  )
}
