import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { useI18n } from '../../lib/i18n'
import { ConfirmButton } from '../common/ConfirmButton'
import type { ChapterRef } from '../../lib/study'

interface ChapterCompleteProps {
  chapter: ChapterRef
  done: number
  total: number
  /** 다음 장 (없으면 등록된 모든 장을 마친 것) */
  next: ChapterRef | null
  /** 장 안 페이지 수가 아니라 전체 기록 (모두 마쳤을 때) */
  totals: { pages: number; words: number }
  onNext: () => void
  onReview: () => void
  /** 이 장 기록을 지우고 처음부터 */
  onRedo: () => void
  onReset: () => void
  onCloseBook: () => void
}

const ease = [0.22, 1, 0.36, 1] as const

export function ChapterComplete({
  chapter,
  done,
  total,
  next,
  totals,
  onNext,
  onReview,
  onRedo,
  onReset,
  onCloseBook,
}: ChapterCompleteProps) {
  const { t } = useI18n()
  const primary = useRef<HTMLButtonElement>(null)
  const refLabel = (r: ChapterRef) => t('ref', { book: t(`book.${r.book}`), n: r.chapter })
  const allDone = !next

  useEffect(() => {
    const id = window.setTimeout(() => primary.current?.focus({ preventScroll: true }), 700)
    return () => window.clearTimeout(id)
  }, [])

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12, transition: { duration: 0.3 } }}
      transition={{ duration: 0.9, ease }}
      className="mx-auto flex w-full max-w-[44rem] flex-col items-center pt-[6vh] text-center"
    >
      <motion.div
        initial={{ scale: 0.6, opacity: 0, rotate: -12 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ delay: 0.25, type: 'spring', stiffness: 160, damping: 14 }}
        className="text-4xl text-gold"
        aria-hidden
      >
        ✠
      </motion.div>
      <p className="smallcaps mt-6 text-xs text-gold">{allDone ? 'Soli Deo Gloria' : t('complete.chapterEyebrow')}</p>
      <h2 className="mt-3 font-ko text-[clamp(2rem,1.4rem+2.6vw,3.4rem)] leading-tight font-bold tracking-[0.02em] text-ink">
        {allDone ? t('complete.allTitle') : refLabel(chapter)}
      </h2>
      <p className="mt-4 font-ko text-ink-soft">
        {allDone
          ? t('complete.allBody', { pages: totals.pages.toLocaleString(), words: totals.words.toLocaleString() })
          : done === total
            ? t('complete.chapterBodyAll', { total })
            : t('complete.chapterBody', { done, total })}
      </p>

      {/* 다음 장으로: 큰 타이포가 곧 버튼 */}
      {next && (
        <button
          ref={primary}
          type="button"
          onClick={onNext}
          className="group mt-14 flex items-baseline gap-4 font-ko text-[clamp(1.25rem,1rem+1vw,1.75rem)] text-ink outline-none"
        >
          <span className="relative">
            {next.book === chapter.book
              ? t('complete.nextChapter', { ref: refLabel(next) })
              : t('complete.nextBook', { ref: refLabel(next) })}
            <span className="absolute -bottom-1.5 left-0 h-px w-full origin-left scale-x-[0.25] bg-gold transition-transform duration-500 group-hover:scale-x-100 group-focus-visible:scale-x-100" />
          </span>
          <span className="text-gold transition-transform duration-500 group-hover:translate-x-2">⟶</span>
        </button>
      )}

      <div className="mt-12 flex flex-wrap items-baseline justify-center gap-x-8 gap-y-3 font-ko text-sm">
        <button type="button" onClick={onReview} className="text-ink-faint transition hover:text-ink">
          {t('complete.reviewChapter')}
        </button>
        <ConfirmButton label={t('complete.redoChapter')} confirmLabel={t('complete.redoConfirm')} onConfirm={onRedo} />
        <button
          ref={allDone ? primary : undefined}
          type="button"
          onClick={onCloseBook}
          className="text-ink-faint transition hover:text-ink"
        >
          {t('complete.closeBook')}
        </button>
        {allDone && (
          <button type="button" onClick={onReset} className="text-ink-faint transition hover:text-wrong">
            {t('complete.reset')}
          </button>
        )}
      </div>
    </motion.article>
  )
}
