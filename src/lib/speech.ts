import { useSyncExternalStore } from 'react'

/**
 * 소리 내어 읽기: 기기에 들어 있는 음성(Web Speech API)을 사용.
 * 서버·음성 파일·요금 없이 동작하며, 목소리 품질은 기기마다 다름.
 */

const LOCALE: Record<string, string> = { en: 'en-US', ko: 'ko-KR' }

export const speechSupported =
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

/** 지금 읽고 있는 것의 id (없으면 null) */
let current: string | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const setCurrent = (id: string | null) => {
  current = id
  emit()
}

let voices: SpeechSynthesisVoice[] = []
if (speechSupported) {
  const load = () => {
    voices = window.speechSynthesis.getVoices()
  }
  load()
  window.speechSynthesis.addEventListener?.('voiceschanged', load)
}

/** 맥·아이폰의 장난감 같은 목소리, 기계음 목소리 (성경 읽기에 어울리지 않음) */
const NOVELTY =
  /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|nicky|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i
/** 자연스러운 기본 목소리 (애플·구글·마이크로소프트) */
const PREFERRED = /samantha|ava|allison|susan|alex|google|yuna|유나|heami|sunhi|injoon|jenny|aria|guy/i

/** 언어에 맞는 목소리 중 가장 자연스러운 것 (기기마다 이름이 다름) */
function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const locale = LOCALE[lang] ?? lang
  const matches = voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang.toLowerCase()))
  if (!matches.length) return undefined
  const score = (v: SpeechSynthesisVoice) =>
    (NOVELTY.test(v.name) ? -10 : 0) +
    (/premium|enhanced|natural|neural|online/i.test(v.name) ? 4 : 0) +
    (PREFERRED.test(v.name) ? 3 : 0) +
    (v.lang.replace('_', '-').toLowerCase() === locale.toLowerCase() ? 1 : 0) +
    (v.default ? 0.5 : 0)
  return [...matches].sort((a, b) => score(b) - score(a))[0]
}

/** 긴 구절은 문장 단위로 나눠 읽기 (일부 브라우저는 긴 문장을 중간에 끊음) */
function chunks(text: string): string[] {
  const parts = text.match(/[^.!?;:。]+[.!?;:。]*["'’”)]*\s*/g) ?? [text]
  const out: string[] = []
  for (const p of parts) {
    const s = p.trim()
    if (!s) continue
    if (out.length && (out[out.length - 1] + ' ' + s).length < 160) out[out.length - 1] += ' ' + s
    else out.push(s)
  }
  return out
}

export function stopSpeaking() {
  if (!speechSupported) return
  window.speechSynthesis.cancel()
  setCurrent(null)
}

/** id: 어떤 버튼이 읽고 있는지 표시하기 위한 이름 */
export function speak(id: string, text: string, lang: string, rate = 0.9) {
  if (!speechSupported || !text.trim()) return
  const synth = window.speechSynthesis
  synth.cancel()
  const voice = pickVoice(lang)
  const list = chunks(text)
  list.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part)
    u.lang = voice?.lang ?? LOCALE[lang] ?? lang
    if (voice) u.voice = voice
    u.rate = rate
    if (i === list.length - 1) {
      u.onend = () => current === id && setCurrent(null)
    }
    u.onerror = () => current === id && setCurrent(null)
    synth.speak(u)
  })
  setCurrent(id)
}

/** 지금 읽고 있는 id를 구독 (버튼의 재생/멈춤 표시용) */
export function useSpeaking(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
    () => null,
  )
}
