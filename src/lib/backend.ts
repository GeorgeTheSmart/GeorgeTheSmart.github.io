/**
 * The small Supabase backend behind the visit log, the contact form and /admin.
 * Visitors only ever call three database functions with the public key (see
 * supabase/schema.sql); the full client library is loaded only on the admin page.
 * With no project configured every call quietly does nothing.
 */
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''
export const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? ''
export const backendReady = !!(SUPABASE_URL && SUPABASE_KEY)

export async function rpc<T = unknown>(fn: string, args: Record<string, unknown>, keepalive = false): Promise<T | null> {
  if (!backendReady) return null
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      keepalive,
    })
    if (!res.ok) return null
    const text = await res.text()
    return (text ? JSON.parse(text) : null) as T
  } catch {
    return null
  }
}

function describeDevice() {
  const ua = navigator.userAgent
  const device = /iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'Mobile' : 'Desktop'
  const browser =
    /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' :
    /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other'
  const os =
    /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' :
    /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Other'
  return { device, browser, os, ua }
}

const isBot = () => /bot|crawl|spider|slurp|preview|headless|lighthouse/i.test(navigator.userAgent) || (navigator as Navigator & { webdriver?: boolean }).webdriver
const wantsPrivacy = () =>
  (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true || navigator.doNotTrack === '1'

let visitId: string | null = null
let starting: Promise<string | null> | null = null

/** Record a page view: the first one in a tab starts a visit, later ones are appended to it. */
export function trackPage(path: string) {
  if (!backendReady || isBot() || path.startsWith('/admin')) return
  try { if (localStorage.getItem('owner') === '1') return } catch { /* storage blocked */ }
  if (!starting) {
    try { visitId = sessionStorage.getItem('visit') } catch { visitId = null }
    starting = visitId ? Promise.resolve(visitId) : rpc<string>('log_visit', {
      p: {
        path,
        referrer: document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : '',
        ...describeDevice(),
        screen: `${screen.width}x${screen.height}`,
        lang: navigator.language,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        private: wantsPrivacy(),
      },
    }).then((id) => {
      visitId = id
      try { if (id) sessionStorage.setItem('visit', id) } catch { /* storage blocked */ }
      if (id) startHeartbeat()
      return id
    })
    if (visitId) { startHeartbeat(); rpc('log_page', { v: visitId, path }) }
    return
  }
  starting.then((id) => { if (id) rpc('log_page', { v: id, path }) })
}

let beating = false
function startHeartbeat() {
  if (beating) return
  beating = true
  const beat = () => { if (visitId && document.visibilityState === 'visible') rpc('touch_visit', { v: visitId }) }
  setInterval(beat, 30000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && visitId) rpc('touch_visit', { v: visitId }, true)
  })
}

export function sendMessage(name: string, email: string, body: string) {
  return rpc<boolean>('send_message', { p_name: name, p_email: email, p_body: body })
}
