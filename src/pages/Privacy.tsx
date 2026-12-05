import { useEffect } from 'react'
import { TLink } from '../components/Transition'
import { site } from '../content'

/** What the site records about visitors, in plain words. */
export default function Privacy() {
  useEffect(() => { document.title = 'Privacy | George A' }, [])
  return (
    <main className="privacy section" id="main" tabIndex={-1}>
      <TLink to="/" className="mono ulink back" label="Home">← Back home</TLink>
      <h1 className="big-title">Privacy</h1>
      <div className="privacy-body">
        <p className="lead">This is a personal portfolio. To see how people find it and which projects they read, it keeps a simple log of visits. There are no cookies, no ads and no third-party trackers.</p>
        <h2>What is recorded</h2>
        <ul>
          <li>Your IP address, and the approximate city, region, country and network it belongs to.</li>
          <li>The site that linked you here, the pages you viewed and roughly how long you stayed.</li>
          <li>Your device type, browser, operating system, screen size, language and time zone.</li>
          <li>If you use the contact form: your name, email address and message, with your IP address to prevent spam.</li>
        </ul>
        <h2>What is not recorded</h2>
        <p>If your browser sends Global Privacy Control or Do Not Track, your IP address is not stored for the visit. Nothing is used to identify you by name, nothing is sold or shared, and no cookies are set.</p>
        <h2>Why, and for how long</h2>
        <p>The log exists so I can understand who is interested in my work (for example recruiters arriving from LinkedIn) and to protect the contact form from abuse. Only I can read it. Visit records are kept for up to 12 months.</p>
        <h2>Your rights</h2>
        <p>To see, correct or delete anything recorded about you, email <a className="ulink" href={`mailto:${site.email}`}>{site.email}</a>.</p>
      </div>
    </main>
  )
}
