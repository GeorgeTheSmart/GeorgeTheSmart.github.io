import { useEffect, useRef, useState } from 'react'

type Page = { subject: string; text: string; summary: string[]; quiz: { q: string; options: string[]; answer: number } }

const PAGES: Page[] = [
  {
    subject: 'Biology · Chapter 4',
    text: 'Photosynthesis is the process plants use to make their own food. Inside the chloroplasts, chlorophyll absorbs sunlight. The plant combines carbon dioxide from the air with water from the soil to produce glucose, and releases oxygen as a by-product.',
    summary: ['Plants make glucose from carbon dioxide and water.', 'Chlorophyll captures the sunlight that powers it.', 'Oxygen is released as a by-product.'],
    quiz: { q: 'What does the plant release as a by-product?', options: ['Carbon dioxide', 'Oxygen', 'Glucose'], answer: 1 },
  },
  {
    subject: 'Physics · Chapter 2',
    text: "Newton's first law states that an object stays at rest, or keeps moving at a constant speed in a straight line, unless an unbalanced force acts on it. This tendency to resist changes in motion is called inertia.",
    summary: ['Objects keep doing what they are doing unless a force acts.', 'This resistance to change is called inertia.'],
    quiz: { q: 'What is the resistance to a change in motion called?', options: ['Momentum', 'Friction', 'Inertia'], answer: 2 },
  },
  {
    subject: 'Geography · Chapter 7',
    text: 'The water cycle moves water around the Earth. The sun heats oceans and lakes, and water evaporates into vapour. The vapour cools and condenses into clouds, then falls back as precipitation, collecting in rivers and seas to begin again.',
    summary: ['Water evaporates when the sun heats it.', 'Vapour condenses into clouds.', 'It returns as precipitation and the cycle repeats.'],
    quiz: { q: 'What forms when water vapour cools?', options: ['Clouds', 'Rivers', 'Glaciers'], answer: 0 },
  },
]

type Phase = 'idle' | 'scanning' | 'reading' | 'done'

export default function OcrDemo() {
  const [pageIdx, setPageIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('idle')
  const [words, setWords] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const timer = useRef<number>(0)
  const page = PAGES[pageIdx]
  const all = page.text.split(' ')
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

  const reset = (i: number) => {
    window.clearInterval(timer.current)
    if (canSpeak) window.speechSynthesis.cancel()
    setSpeaking(false)
    setPageIdx(i); setPhase('idle'); setWords(0); setPicked(null)
  }

  const scan = () => {
    reset(pageIdx)
    setPhase('scanning')
    window.setTimeout(() => {
      setPhase('reading')
      let n = 0
      timer.current = window.setInterval(() => {
        n += 2
        setWords(n)
        if (n >= all.length) { window.clearInterval(timer.current); setPhase('done') }
      }, 70)
    }, 1300)
  }

  const speak = () => {
    if (!canSpeak) return
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return }
    const u = new SpeechSynthesisUtterance(page.text)
    u.rate = 0.98
    u.onend = () => setSpeaking(false)
    window.speechSynthesis.speak(u)
    setSpeaking(true)
  }

  useEffect(() => () => { window.clearInterval(timer.current); if (canSpeak) window.speechSynthesis.cancel() }, [canSpeak])

  return (
    <div className="demo demo-ocr">
      <div className="ocr-tabs" role="tablist" aria-label="Sample pages">
        {PAGES.map((p, i) => (
          <button key={p.subject} role="tab" aria-selected={i === pageIdx} className={i === pageIdx ? 'on' : ''} onClick={() => reset(i)}>{p.subject}</button>
        ))}
      </div>
      <div className="ocr-grid">
        <div className={`ocr-paper ${phase}`} aria-label="Printed page">
          <span className="ocr-sub">{page.subject}</span>
          <p>{page.text}</p>
          <i className="ocr-scan" aria-hidden />
          {phase === 'idle' && (
            <button className="pill ocr-go" onClick={scan} data-cursor="Scan">Scan this page</button>
          )}
        </div>
        <div className="ocr-out">
          <div className="ocr-block">
            <span className="mono muted">01 · Extracted text</span>
            <p className="ocr-text" aria-live="polite">
              {phase === 'idle' && <span className="muted">Waiting for a page…</span>}
              {phase === 'scanning' && <span className="muted">Detecting text regions…</span>}
              {(phase === 'reading' || phase === 'done') && all.slice(0, words).join(' ')}
              {phase === 'reading' && <i className="caret" />}
            </p>
            {phase === 'done' && canSpeak && (
              <button className="mono ulink" onClick={speak}>{speaking ? '■ Stop reading' : '▶ Read it aloud'}</button>
            )}
          </div>
          {phase === 'done' && (
            <>
              <div className="ocr-block in">
                <span className="mono muted">02 · Summary</span>
                <ul>{page.summary.map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
              <div className="ocr-block in">
                <span className="mono muted">03 · Check understanding</span>
                <p>{page.quiz.q}</p>
                <div className="ocr-opts">
                  {page.quiz.options.map((o, i) => (
                    <button key={o} disabled={picked !== null} onClick={() => setPicked(i)}
                      className={picked === null ? '' : i === page.quiz.answer ? 'right' : i === picked ? 'wrong' : ''}>{o}</button>
                  ))}
                </div>
                {picked !== null && (
                  <p className="mono ocr-fb">{picked === page.quiz.answer ? 'Correct. Moving on to the next concept.' : 'Not quite. EduVision would re-explain this part before moving on.'}</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <p className="demo-note mono muted">Simulated in your browser: the pages, summaries and questions are scripted to show the flow. Read-aloud uses your device’s own voice.</p>
    </div>
  )
}
