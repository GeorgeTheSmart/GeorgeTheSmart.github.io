// After `vite build`: give every project its own HTML entry with its own title,
// description and share card (link previews do not run JavaScript), and write the
// SPA fallback, sitemap and robots file.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'

const dist = new URL('../dist/', import.meta.url)
const cname = new URL('../public/CNAME', import.meta.url)
const SITE = (process.env.SITE_URL || (existsSync(cname) ? `https://${readFileSync(cname, 'utf8').trim()}` : 'https://georgethesmart.github.io')).replace(/\/$/, '')

const html = readFileSync(new URL('index.html', dist), 'utf8').replaceAll('https://georgethesmart.github.io', SITE)
writeFileSync(new URL('index.html', dist), html)

// the project list lives in src/content.ts; each project's slug, title and summary sit on one line each
const src = readFileSync(new URL('../src/content.ts', import.meta.url), 'utf8')
const projects = [...src.matchAll(/slug: '([^']+)',\s*title: '([^']+)',[\s\S]*?summary: '([^']+)'/g)]
  .map(([, slug, title, summary]) => ({ slug, title, summary }))

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const setMeta = (doc, attr, key, value) =>
  doc.replace(new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`), `$1${esc(value)}$2`)

for (const p of projects) {
  const url = `${SITE}/work/${p.slug}`
  let doc = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(p.title)} | George A</title>`)
  doc = setMeta(doc, 'name', 'description', p.summary)
  doc = setMeta(doc, 'property', 'og:title', `${p.title} | George A`)
  doc = setMeta(doc, 'property', 'og:description', p.summary)
  doc = setMeta(doc, 'property', 'og:url', url)
  doc = setMeta(doc, 'property', 'og:type', 'article')
  doc = setMeta(doc, 'name', 'twitter:title', `${p.title} | George A`)
  doc = setMeta(doc, 'name', 'twitter:description', p.summary)
  doc = doc.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
  mkdirSync(new URL(`work/${p.slug}/`, dist), { recursive: true })
  writeFileSync(new URL(`work/${p.slug}/index.html`, dist), doc)
}

writeFileSync(new URL('404.html', dist), html)
const today = new Date().toISOString().slice(0, 10)
const urls = ['/', ...projects.map((p) => `/work/${p.slug}`), '/privacy']
writeFileSync(new URL('sitemap.xml', dist),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`)
writeFileSync(new URL('robots.txt', dist), `User-agent: *\nDisallow: /admin\nSitemap: ${SITE}/sitemap.xml\n`)
console.log(`postbuild: ${projects.length} project pages, sitemap and robots for ${SITE}`)
