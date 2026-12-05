import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { useI18n } from '../../lib/i18n'

interface CompletionBannerProps {
  reference: string
  /** 장 완성 등 추가 축하 문구 */
  subtitle?: string
  nextLabel: string
  onNext: () => void
}

export function CompletionBanner({ reference, subtitle, nextLabel, onNext }: CompletionBannerProps) {
  const { t } = useI18n()
  const buttonRef = useRef<HTMLButtonElement>(null)

  // 마지막 빈칸 입력 직후의 Enter가 바로 넘어가지 않도록 잠깐 뒤에 버튼으로 포커스
  useEffect(() => {
    const id = window.setTimeout(() => buttonRef.current?.focus({ preventScroll: true }), 700)
    return () => window.clearTimeout(id)
  }, [])

  return (
    <motion.section
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col items-center gap-4 pt-2 text-center"
    >
      <svg width="54" height="54" viewBox="0 0 60 60" aria-hidden className="text-gold">
        <motion.circle
          cx="30"
          cy="30"
          r="26"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, delay: 0.4, ease: 'easeInOut' }}
        />
        <motion.path
          d="M30 15v30M21 25h18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.9, delay: 1.1, ease: 'easeOut' }}
        />
      </svg>
      <div>
        <h3 className="font-ko text-[clamp(1.2rem,1rem+0.8vw,1.6rem)] font-bold tracking-[0.04em] text-ink">
          {t('complete.title')}
        </h3>
        <p className="smallcaps mt-1 text-xs text-ink-faint">{reference}</p>
        {subtitle && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.2 }}
            className="mt-3 inline-block rounded-full bg-gold/15 px-4 py-1 font-ko text-sm text-rubric"
          >
            ✦ {subtitle}
          </motion.p>
        )}
      </div>
      <button
        ref={buttonRef}
        type="button"
        onClick={onNext}
        className="group inline-flex items-center gap-3 rounded-full bg-ink px-7 py-3 font-ko text-[0.98rem] text-paper shadow-[0_10px_24px_-12px_rgba(43,33,27,0.8)] transition hover:bg-[#3a2c23] focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
      >
        {nextLabel}
        <span className="transition group-hover:translate-x-1" aria-hidden>
          →
        </span>
        <kbd className="hidden rounded border border-paper/30 px-1.5 py-0.5 font-sans text-[0.65rem] text-paper/70 sm:inline">
          {t('complete.enter')}
        </kbd>
      </button>
    </motion.section>
  )
}
