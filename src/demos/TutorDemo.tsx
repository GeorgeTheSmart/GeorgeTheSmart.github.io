import { useMemo, useState } from 'react'

type Strategy = 'hint' | 'example' | 'challenge'
const LABEL: Record<Strategy, string> = { hint: 'Give a hint', example: 'Show a worked example', challenge: 'Raise the difficulty' }
const EPS = 0.2
const ALPHA = 0.35

type Q = { text: string; options: number[]; answer: number; level: number; hint: string; example: string }

function makeQuestion(level: number): Q {
  const r = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1))
  let a: number, b: number, c: number, text: string, answer: number, hint: string, example: string
  if (level <= 1) {
    a = r(12, 48); b = r(11, 39); answer = a + b
    text = `${a} + ${b} = ?`
    hint = `Add the tens first (${Math.floor(a / 10) * 10} + ${Math.floor(b / 10) * 10}), then the ones.`
    example = 'e.g. 27 + 15 → 20 + 10 = 30, 7 + 5 = 12, 30 + 12 = 42'
  } else if (level === 2) {
    a = r(6, 14); b = r(3, 9); answer = a * b
    text = `${a} × ${b} = ?`
    hint = `Split it: ${a} × ${b} = ${a} × ${b - 1} + ${a}.`
    example = 'e.g. 12 × 7 → 10 × 7 = 70, 2 × 7 = 14, 70 + 14 = 84'
  } else {
    a = r(3, 9); b = r(4, 12); c = r(5, 20); answer = a * b + c
    text = `${a} × ${b} + ${c} = ?`
    hint = 'Multiply first, then add (order of operations).'
    example = 'e.g. 4 × 6 + 9 → 24 + 9 = 33'
  }
  const opts = new Set([answer])
  while (opts.size < 4) opts.add(answer + r(-12, 12) || answer + 1)
  return { text, options: [...opts].sort(() => Math.random() - 0.5), answer, level, hint, example }
}

export default function TutorDemo() {
  const [level, setLevel] = useState(1)
  const [q, setQ] = useState(() => makeQuestion(1))
  const [values, setValues] = useState<Record<Strategy, number>>({ hint: 0.5, example: 0.5, challenge: 0.5 })
  const [counts, setCounts] = useState<Record<Strategy, number>>({ hint: 0, example: 0, challenge: 0 })
  const [mastery, setMastery] = useState(0.3)
  const [picked, setPicked] = useState<number | null>(null)
  const [pending, setPending] = useState<Strategy | null>(null) // intervention being evaluated
  const [log, setLog] = useState<{ text: string; tone: 'ok' | 'bad' | 'act' }[]>([
    { text: 'Tutor online. I start with a neutral estimate of what you know.', tone: 'act' },
  ])
  const [explore, setExplore] = useState(false)

  const choose = (wasRight: boolean): Strategy => {
    if (wasRight && mastery > 0.55) return 'challenge'
    const pool: Strategy[] = ['hint', 'example']
    if (Math.random() < EPS) { setExplore(true); return pool[Math.floor(Math.random() * pool.length)] }
    setExplore(false)
    return values.hint >= values.example ? 'hint' : 'example'
  }

  const answer = (opt: number) => {
    if (picked !== null) return
    setPicked(opt)
    const right = opt === q.answer
    // knowledge tracing: nudge the mastery estimate
    const m = Math.min(0.98, Math.max(0.02, mastery + (right ? 0.14 : -0.1) * (1 + (q.level - 1) * 0.3)))
    setMastery(m)
    const entries: typeof log = [{ text: `${q.text.replace(' = ?', '')} → you said ${opt}. ${right ? 'Correct.' : `Answer was ${q.answer}.`}`, tone: right ? 'ok' : 'bad' }]
    // reward the previous intervention
    if (pending) {
      const reward = right ? 1 : 0
      setValues((v) => ({ ...v, [pending]: v[pending] + ALPHA * (reward - v[pending]) }))
      entries.push({ text: `Reward for "${LABEL[pending]}": ${right ? '+1' : '0'}. Updating its value.`, tone: 'act' })
    }
    const next = choose(right)
    setCounts((c) => ({ ...c, [next]: c[next] + 1 }))
    setPending(next)
    entries.push({ text: `Next move: ${LABEL[next]}.`, tone: 'act' })
    const newestFirst = [...entries].reverse()
    setLog((l) => [...newestFirst, ...l].slice(0, 8))
  }

  const nextQuestion = () => {
    const lv = pending === 'challenge' ? Math.min(3, level + 1) : mastery < 0.25 ? Math.max(1, level - 1) : level
    setLevel(lv)
    setQ(makeQuestion(lv))
    setPicked(null)
  }

  const support = useMemo(() => {
    if (picked === null || !pending) return null
    if (pending === 'hint') return { title: 'Hint for the next one', body: 'I will give you a hint with the next question.' }
    if (pending === 'example') return { title: 'Worked example', body: 'I will show you a worked example first.' }
    return { title: 'Level up', body: 'You are doing well, so the next question is harder.' }
  }, [picked, pending])

  const best = (Object.keys(values) as Strategy[]).reduce((a, b) => (values[a] >= values[b] ? a : b))

  return (
    <div className="demo demo-tutor">
      <div className="tutor-grid">
        <div className="tutor-card">
          <div className="tutor-top mono muted"><span>Level {level} / 3</span><span>{picked === null ? 'Your turn' : 'Tutor is thinking'}</span></div>
          {pending && picked === null && pending !== 'challenge' && (
            <div className="tutor-help in">
              <span className="mono">{pending === 'hint' ? 'Hint' : 'Worked example'}</span>
              <p>{pending === 'hint' ? q.hint : q.example}</p>
            </div>
          )}
          <p className="tutor-q">{q.text}</p>
          <div className="tutor-opts">
            {q.options.map((o) => (
              <button key={o} onClick={() => answer(o)} disabled={picked !== null}
                className={picked === null ? '' : o === q.answer ? 'right' : o === picked ? 'wrong' : ''}>{o}</button>
            ))}
          </div>
          {support && (
            <div className="tutor-next in">
              <p><strong>{support.title}.</strong> {support.body}</p>
              <button className="pill" onClick={nextQuestion}>Next question →</button>
            </div>
          )}
        </div>

        <div className="tutor-brain">
          <div>
            <span className="mono muted">Mastery estimate</span>
            <div className="tutor-meter"><i style={{ width: `${mastery * 100}%` }} /></div>
          </div>
          <div>
            <span className="mono muted">What the tutor has learned about you (strategy values)</span>
            {(Object.keys(values) as Strategy[]).map((s) => (
              <div className={`tutor-val ${s === best ? 'best' : ''}`} key={s}>
                <span>{LABEL[s]}</span>
                <span className="tutor-bar"><i style={{ width: `${values[s] * 100}%` }} /></span>
                <span className="mono">{values[s].toFixed(2)} · ×{counts[s]}</span>
              </div>
            ))}
            {explore && <p className="mono muted tutor-explore">Exploring: trying a less-tested strategy on purpose (ε = {EPS}).</p>}
          </div>
          <div className="tutor-log" aria-live="polite">
            {log.map((l, i) => <p key={i} className={`mono ${l.tone}`}>{l.text}</p>)}
          </div>
        </div>
      </div>
      <p className="demo-note mono muted">Simplified for the browser: a small ε-greedy learner stands in for the full multi-agent RL tutor, which uses LLMs and RAG.</p>
    </div>
  )
}
