import { createElement, type ElementType } from 'react'

type Props = { text: string; as?: ElementType; className?: string; by?: 'chars' | 'words' }

/** Splits text into masked words/chars for staggered reveals; keeps an accessible label. */
export default function SplitText({ text, as = 'span', className = '', by = 'chars' }: Props) {
  const words = text.split(' ')
  return createElement(
    as,
    { className: `split ${className}`, 'aria-label': text },
    words.map((w, wi) => (
      <span className="split-word" aria-hidden key={wi}>
        {by === 'words' ? (
          <span className="split-inner">{w}</span>
        ) : (
          w.split('').map((c, ci) => (
            <span className="split-mask" key={ci}>
              <span className="split-inner">{c}</span>
            </span>
          ))
        )}
        {wi < words.length - 1 ? ' ' : null}
      </span>
    )),
  )
}
