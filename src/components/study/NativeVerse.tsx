import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 한글: 표현 그대로 / 영어: 단어 경계·대소문자 무시 (light ≠ delight) */
function highlight(text: string, terms: string[] | undefined, latin: boolean): ReactNode {
  if (!terms?.length) return text
  const body = terms.map(escapeRe).join('|')
  const re = latin ? new RegExp(`\\b(${body})\\b`, 'gi') : new RegExp(`(${body})`, 'g')
  const lower = terms.map((t) => t.toLowerCase())
  return text.split(re).map((part, i) =>
    i % 2 === 1 && lower.includes(part.toLowerCase()) ? (
      <motion.mark
        key={i}
        className="rounded-[0.15em] bg-no-repeat px-[0.05em] text-ink"
        style={{ backgroundImage: 'linear-gradient(transparent 58%, rgba(214,178,104,0.5) 58%)' }}
        initial={{ backgroundSize: '0% 100%', backgroundColor: 'rgba(0,0,0,0)' }}
        animate={{ backgroundSize: '100% 100%' }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        {part}
      </motion.mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  )
}

/** 아래쪽: 모국어 본문 전체 (한글 또는 영어) */
export function NativeVerse({
  verses,
  lang,
  highlightVerse,
  highlightTerms,
}: {
  verses: { verse: number; text: string }[]
  lang: string
  highlightVerse?: number
  highlightTerms?: string[]
}) {
  return (
    <p
      lang={lang}
      className={`${
        lang === 'ko'
          ? 'ko-text text-[clamp(1.12rem,0.95rem+0.85vw,1.6rem)] leading-[1.95]'
          : 'scripture text-[clamp(1.2rem,1rem+0.9vw,1.75rem)] leading-[1.75]'
      } text-ink-soft`}
    >
      {verses.map((v, i) => (
        <span key={v.verse}>
          <span className="verse-num">{v.verse}</span>
          {highlight(v.text, v.verse === highlightVerse ? highlightTerms : undefined, lang !== 'ko')}
          {i < verses.length - 1 ? ' ' : null}
        </span>
      ))}
    </p>
  )
}
