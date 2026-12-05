import type { LexiconEntry } from '../content/types'

export type Token =
  | { kind: 'text'; value: string }
  | { kind: 'blank'; id: string; answer: string; lexKey: string; index: number }

export interface ParsedVerse {
  verse: number
  tokens: Token[]
}

export interface Blank {
  id: string
  verse: number
  answer: string
  lexKey: string
  /** 페이지 내 순서 (0부터) */
  order: number
  entry?: LexiconEntry
}

/** ⟦answer⟧ 또는 ⟦answer|lexiconKey⟧ (원문의 [ ] 와 겹치지 않는 기호) */
const BLANK_RE = /⟦([^⟧|]+)(?:\|([^⟧]+))?⟧/g

/** "In the ⟦beginning⟧ was..." → 텍스트/빈칸 토큰 */
export function parseVerse(
  scope: string,
  verse: number,
  raw: string,
  startIndex = 0,
): ParsedVerse {
  const tokens: Token[] = []
  let last = 0
  let index = startIndex
  for (const m of raw.matchAll(BLANK_RE)) {
    if (m.index! > last) tokens.push({ kind: 'text', value: raw.slice(last, m.index) })
    const answer = m[1].trim()
    tokens.push({
      kind: 'blank',
      id: `${scope}:${verse}#${index - startIndex}`,
      answer,
      lexKey: (m[2] ?? answer).trim().toLowerCase(),
      index: index++,
    })
    last = m.index! + m[0].length
  }
  if (last < raw.length) tokens.push({ kind: 'text', value: raw.slice(last) })
  return { verse, tokens }
}

/** 모국어 본문처럼 전체를 보여줄 때는 빈칸 표시를 제거 */
export function stripMarkers(raw: string): string {
  return raw.replace(BLANK_RE, (_, answer: string) => answer)
}

export function normalizeAnswer(value: string): string {
  return value.normalize('NFC').trim().toLowerCase().replace(/[’‘`]/g, "'")
}

export function isCorrect(value: string, answer: string): boolean {
  return normalizeAnswer(value) === normalizeAnswer(answer)
}

/** 첫 글자(+공개한 글자) 와 밑줄로 된 패턴: b _ _ _ _ _ _ _ _ */
export function hintPattern(answer: string, revealed: number): string[] {
  const shown = Math.max(1, Math.min(revealed, answer.length))
  return answer.split('').map((ch, i) => (i < shown ? ch : '_'))
}

export const HANGUL_RE = /[ㄱ-ㅎㅏ-ㅣ가-힣]/
export const LATIN_RE = /[A-Za-z]/

/** 빈칸 언어와 다른 문자가 입력됐는지 (한/영 전환 안내용) */
export const wrongScript = (value: string, target: string) => (target === 'ko' ? LATIN_RE : HANGUL_RE).test(value)

const RR_INITIAL = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h']
const RR_MEDIAL = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i']
const RR_FINAL = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't']

/** 한글 → 로마자 발음 (음절별, 국어의 로마자 표기법 기본형): 목자 → mok-ja */
export function romanize(hangul: string): string {
  return Array.from(hangul)
    .map((ch) => {
      const code = ch.charCodeAt(0) - 0xac00
      if (code < 0 || code > 11171) return ch
      const ini = Math.floor(code / 588)
      const med = Math.floor((code % 588) / 28)
      const fin = code % 28
      return RR_INITIAL[ini] + RR_MEDIAL[med] + RR_FINAL[fin]
    })
    .join('-')
}
