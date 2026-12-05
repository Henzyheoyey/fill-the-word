import type { ReactNode } from 'react'
import type { ParsedVerse, Token } from '../../lib/passage'

type BlankToken = Extract<Token, { kind: 'blank' }>

/** 위쪽: 빈칸이 들어간 학습 언어 본문 (영어 또는 한글) */
export function TargetVerse({
  verses,
  lang,
  renderBlank,
}: {
  verses: ParsedVerse[]
  lang: string
  renderBlank: (token: BlankToken) => ReactNode
}) {
  const style =
    lang === 'ko'
      ? 'ko-text text-[clamp(1.45rem,1rem+1.9vw,2.35rem)] leading-[1.9]'
      : 'scripture text-[clamp(1.6rem,1.05rem+2.25vw,2.8rem)] leading-[1.72] tracking-[0.005em]'
  return (
    <p lang={lang} className={`${style} text-ink`}>
      {verses.map((v, vi) => (
        <span key={v.verse}>
          <span className="verse-num">{v.verse}</span>
          {v.tokens.map((token, i) =>
            token.kind === 'text' ? <span key={i}>{token.value}</span> : <span key={token.id}>{renderBlank(token)}</span>,
          )}
          {vi < verses.length - 1 ? ' ' : null}
        </span>
      ))}
    </p>
  )
}
