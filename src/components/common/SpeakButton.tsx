import { motion } from 'framer-motion'
import { speak, stopSpeaking, useSpeaking } from '../../lib/speech'

interface SpeakButtonProps {
  /** 같은 화면의 다른 듣기 버튼과 구분하는 이름 */
  id: string
  text: string
  /** 읽을 언어 (en / ko) */
  lang: string
  label: string
  stopLabel: string
  /** 느리게 (단어 발음용) */
  rate?: number
  className?: string
}

/** 스피커 아이콘 + 글: 누르면 읽고, 읽는 중에 다시 누르면 멈춤 */
export function SpeakButton({ id, text, lang, label, stopLabel, rate, className = '' }: SpeakButtonProps) {
  const playing = useSpeaking() === id
  return (
    <button
      type="button"
      onClick={() => (playing ? stopSpeaking() : speak(id, text, lang, rate))}
      aria-pressed={playing}
      className={`inline-flex items-center gap-1.5 transition-colors ${className}`}
    >
      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden className="shrink-0 overflow-visible">
        <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        {[0, 1].map((i) => (
          <motion.path
            key={i}
            d={i === 0 ? 'M15.2 9.2a4 4 0 0 1 0 5.6' : 'M17.8 6.6a7.6 7.6 0 0 1 0 10.8'}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            animate={playing ? { opacity: [0.25, 1, 0.25] } : { opacity: 1 }}
            transition={playing ? { duration: 1.1, repeat: Infinity, delay: i * 0.25 } : { duration: 0.2 }}
          />
        ))}
      </svg>
      <span>{playing ? stopLabel : label}</span>
    </button>
  )
}
