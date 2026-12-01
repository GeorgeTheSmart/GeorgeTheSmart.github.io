# 3D Portfolio

A real-time 3D portfolio site built with Vite, React 19, Three.js / React Three Fiber, GSAP and Lenis.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build → dist/
npm run preview  # serve the build
```

## Make it yours

Everything you'd edit is in **`src/content.ts`**: your name, role, email, time zone, socials, projects (each has a two-color `palette` that tints the 3D scene and its cover), capabilities, process and awards.

## Deploy

`dist/` is a single-page app. On **Vercel** or **Netlify**, import the repo and they detect Vite automatically. Add a SPA rewrite so `/work/*` deep links work:
- Netlify: `public/_redirects` → `/*  /index.html  200`
- Vercel: `vercel.json` → `{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }`

## What's inside

- `src/gl/` holds one persistent WebGL scene: a custom-GLSL iridescent blob with noise displacement and a pointer-reactive bulge, chrome rings lit by an environment built from Lightformers, a GPU-animated particle field, and bloom, scroll-velocity chromatic aberration, grain and vignette. A `PerformanceMonitor` adjusts the pixel ratio and particle count to the device.
- Each section sets a scene "mode" and palette on scroll (`useSceneMode`), so the 3D scene moves between layouts as you go down the page.
- Page transitions use staggered panels. The site also has a preloader, a magnetic cursor with labels, a marquee that follows scroll velocity, a pinned horizontal process section, split-text reveals and live local time.
- It honors `prefers-reduced-motion`, falls back to plain HTML when WebGL is unavailable, and has a touch/mobile layout.
