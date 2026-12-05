import { motion, useAnimationControls } from 'framer-motion'
import { useEffect, useState, type KeyboardEvent } from 'react'
import type { Blank } from '../../lib/passage'

interface BlankInputProps {
  blank: Blank
  /** 빈칸 언어 (ko면 한글 입력: 조합이 끝났을 때 채점) */
  lang: string
  value: string
  /** 값이 바뀔 때마다 흔들림 1회 */
  shakeSignal: number
  label: string
  /** composing = 한글 등 IME 조합 중 (아직 글자가 확정되지 않음) */
  onChange: (value: string, composing: boolean) => void
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void
  onFocus: () => void
  inputRef: (el: HTMLInputElement | null) => void
}

export function BlankInput({ blank, lang, value, shakeSignal, label, onChange, onKeyDown, onFocus, inputRef }: BlankInputProps) {
  const controls = useAnimationControls()
  const [focused, setFocused] = useState(false)
  const [wrongFlash, setWrongFlash] = useState(false)

  useEffect(() => {
    if (!shakeSignal) return
    setWrongFlash(true)
    controls.start({
      x: [0, -7, 7, -5, 5, -2, 0],
      transition: { duration: 0.45, ease: 'easeOut' },
    })
    const id = window.setTimeout(() => setWrongFlash(false), 900)
    return () => window.clearTimeout(id)
  }, [shakeSignal, controls])

  // 한글 한 글자 ≈ 1em, 영문 한 글자 ≈ 1ch
  const width =
    lang === 'ko' ? `${Math.max(blank.answer.length, 2) * 1.05 + 0.7}em` : `${Math.max(blank.answer.length, 3) + 0.8}ch`

  return (
    <motion.span animate={controls} className="relative inline-block align-baseline" style={{ lineHeight: 1 }}>
      <input
        ref={inputRef}
        value={value}
        lang={lang}
        onChange={(e) => onChange(e.target.value, (e.nativeEvent as InputEvent).isComposing ?? false)}
        onCompositionEnd={(e) => onChange(e.currentTarget.value, false)}
        onKeyDown={onKeyDown}
        onFocus={() => {
          setFocused(true)
          onFocus()
        }}
        onBlur={() => setFocused(false)}
        aria-label={label}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="next"
        inputMode="text"
        className={`blank-input ${lang === 'ko' ? 'ko-text' : 'scripture'}`}
        style={{ width, color: wrongFlash ? 'var(--color-wrong)' : undefined }}
      />
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-x-[0.1em] bottom-[-0.08em] h-[0.07em] min-h-[2px] rounded-full"
        animate={{
          backgroundColor: wrongFlash ? '#a84b3c' : focused ? '#b08636' : 'rgba(43,33,27,0.38)',
          scaleY: focused ? 1.25 : 1,
        }}
        transition={{ duration: 0.25 }}
      />
    </motion.span>
  )
}
