import { motion } from 'framer-motion'
import { useI18n } from '../../lib/i18n'
import { LangSwitch } from '../common/LangSwitch'

interface StudyHeaderProps {
  /** "요한복음 3장" — 누르면 장 선택 */
  title: string
  onOpenPicker: () => void
  /** 장 안에서의 위치 (1부터) */
  position: number
  total: number
  /** 장 안에서 완성한 페이지 */
  done: number
  onCloseBook: () => void
}

export function StudyHeader({ title, onOpenPicker, position, total, done, onCloseBook }: StudyHeaderProps) {
  const { t } = useI18n()
  return (
    <header className="sticky top-0 z-20 bg-paper/80 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3.5 sm:px-10">
        {/* 제목 자체가 장 선택 버튼 */}
        <button
          type="button"
          onClick={onOpenPicker}
          aria-haspopup="dialog"
          aria-label={`${title} · ${t('picker.open')}`}
          className="group flex min-w-0 items-baseline gap-2 font-ko text-ink outline-none"
        >
          <span className="relative truncate text-[1.05rem] font-bold tracking-[0.02em] sm:text-lg">
            {title}
            <span className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-gold transition-transform duration-500 group-hover:scale-x-100 group-focus-visible:scale-x-100" />
          </span>
          <span className="text-[0.7rem] text-gold transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden>
            ▾
          </span>
        </button>

        <div className="flex shrink-0 items-baseline gap-4 sm:gap-5">
          {total > 0 && (
            <span className="font-display text-[0.95rem] text-ink-faint lining-nums tabular-nums">
              <span className="text-ink-soft">{position}</span>
              <span className="mx-1 opacity-60">/</span>
              {total}
            </span>
          )}
          <LangSwitch />
          <button
            type="button"
            onClick={onCloseBook}
            className="group relative font-ko text-sm text-ink-soft transition hover:text-ink"
          >
            {t('study.close')}
            <span className="absolute -bottom-0.5 left-0 h-px w-full origin-right scale-x-0 bg-ink/40 transition-transform duration-500 group-hover:origin-left group-hover:scale-x-100" />
          </button>
        </div>
      </div>
      {/* 이 장에서 채운 만큼 */}
      <div className="h-px w-full bg-ink/10">
        <motion.div
          className="h-full origin-left bg-gold"
          initial={false}
          animate={{ scaleX: total ? done / total : 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </header>
  )
}
