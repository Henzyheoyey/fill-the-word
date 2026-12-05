import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useI18n, useShortName } from '../../lib/i18n'
import { ConfirmButton } from '../common/ConfirmButton'
import { BOOK_ORDERS, bookInfo, chapterStats, type BookOrder, type ChapterRef } from '../../lib/study'

interface ChapterPickerProps {
  current: ChapterRef
  order: BookOrder
  completed: Record<string, 1>
  /** 책별 마지막으로 읽은 장 */
  lastByBook: Record<string, number>
  onPick: (ref: ChapterRef) => void
  /** 지금 장에 기록이 있으면: 그 장을 처음부터 다시 풀기 */
  onRedo?: () => void
  onOrder: (order: BookOrder) => void
  onClose: () => void
}

/** 책 이름과 장 번호만으로 이루어진 타이포그래피 목차 */
export function ChapterPicker({ current, order, completed, lastByBook, onPick, onRedo, onOrder, onClose }: ChapterPickerProps) {
  const { t } = useI18n()
  const [book, setBook] = useState(current.book)
  const info = bookInfo(book)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    // 현재 장으로 포커스
    dialogRef.current?.querySelector<HTMLButtonElement>('[data-current="true"]')?.focus({ preventScroll: true })
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <motion.div
      className="fixed inset-0 z-40 flex justify-center bg-[#1b120c]/35 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
      onClick={onClose}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal
        aria-label={t('picker.open')}
        className="paper-bg relative mt-0 flex h-full w-full max-w-3xl flex-col overflow-y-auto px-7 pt-[max(1.75rem,env(safe-area-inset-top))] pb-10 shadow-[0_30px_80px_rgba(0,0,0,0.35)] sm:mt-6 sm:h-auto sm:max-h-[calc(100dvh-3rem)] sm:rounded-sm sm:px-14 sm:pt-12"
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
        exit={{ y: -16, opacity: 0, transition: { duration: 0.2 } }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-6">
          {/* 책 이름 = 탭 */}
          <div className="flex flex-wrap items-baseline gap-x-7 gap-y-2" role="tablist">
            {BOOK_ORDERS.canonical.map((id) => {
              const active = id === book
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setBook(id)}
                  className={`group relative font-ko text-[clamp(1.6rem,1.2rem+1.6vw,2.4rem)] font-bold tracking-[0.02em] transition-colors ${
                    active ? 'text-ink' : 'text-ink-faint/70 hover:text-ink-soft'
                  }`}
                >
                  {t(`book.${id}`)}
                  <span
                    className={`absolute -bottom-1 left-0 h-[2px] bg-gold transition-all duration-500 ${
                      active ? 'w-full' : 'w-0 group-hover:w-1/3'
                    }`}
                  />
                </button>
              )
            })}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="smallcaps shrink-0 pt-2 text-xs text-ink-faint transition hover:text-ink"
          >
            {t('picker.close')} ✕
          </button>
        </div>

        {/* 장 번호 */}
        <motion.ol
          key={book}
          className="mt-9 grid grid-cols-[repeat(auto-fill,minmax(3.1rem,1fr))] gap-x-1 gap-y-3"
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.006 } } }}
        >
          {Array.from({ length: info?.chapters ?? 0 }, (_, i) => {
            const ref = { book, chapter: i + 1 }
            const { done, total } = chapterStats(ref, completed)
            const isCurrent = current.book === book && current.chapter === ref.chapter
            const state = done === total && total > 0 ? 'done' : done > 0 ? 'partial' : 'none'
            return (
              <motion.li
                key={i}
                variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}
                className="flex justify-center"
              >
                <button
                  type="button"
                  data-current={isCurrent}
                  onClick={() => onPick(ref)}
                  aria-label={`${t('ref', { book: t(`book.${book}`), n: ref.chapter })} · ${done}/${total}`}
                  className={`group relative flex h-12 w-12 flex-col items-center justify-center font-display text-[1.45rem] leading-none font-semibold lining-nums transition-colors outline-none focus-visible:ring-1 focus-visible:ring-gold ${
                    state === 'done' ? 'text-rubric' : state === 'partial' ? 'text-ink' : 'text-ink-faint hover:text-ink'
                  }`}
                >
                  {isCurrent && (
                    <motion.span
                      layoutId="picker-current"
                      className="absolute inset-0 rounded-full border border-gold/70"
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                  <span className="transition-transform group-hover:-translate-y-0.5">{ref.chapter}</span>
                  {/* 완성도: 금색 실선 길이 */}
                  <span className="absolute bottom-1.5 h-px w-5 bg-ink/10">
                    <span
                      className="block h-full bg-gold"
                      style={{ width: `${total ? (done / total) * 100 : 0}%` }}
                    />
                  </span>
                </button>
              </motion.li>
            )
          })}
        </motion.ol>

        <div className="mt-10 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-4 border-t border-ink/10 pt-5">
          <div className="flex items-baseline gap-5 font-ko text-xs text-ink-faint">
            <span className="flex items-center gap-1.5">
              <span className="font-display text-base font-semibold text-rubric lining-nums">1</span> {t('picker.legend.done')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="font-display text-base font-semibold text-ink lining-nums">1</span> {t('picker.legend.partial')}
            </span>
            {onRedo && (
              <ConfirmButton
                label={`↺ ${t('picker.redo', { ref: t('ref', { book: t(`book.${current.book}`), n: current.chapter }) })}`}
                confirmLabel={t('complete.redoConfirm')}
                onConfirm={onRedo}
              />
            )}
            {lastByBook[book] && (
              <span className="hidden sm:inline">
                · {t('intro.tab', { book: t(`book.${book}`), n: lastByBook[book] })}
              </span>
            )}
          </div>
          <OrderSwitch order={order} onOrder={onOrder} tone="light" />
        </div>
      </motion.div>
    </motion.div>
  )
}

/** "다음 책 순서  성경순 · 추천순" — 글자 자체가 버튼 */
export function OrderSwitch({
  order,
  onOrder,
  tone,
}: {
  order: BookOrder
  onOrder: (order: BookOrder) => void
  /** sketch = 드로잉 인트로 (빨간 색연필 밑줄) */
  tone: 'light' | 'dark' | 'sketch'
}) {
  const { t } = useI18n()
  const shortName = useShortName()
  const dark = tone === 'dark'
  const on = dark ? 'text-[#f3e7cf]' : 'text-ink'
  const off = dark ? 'text-[#e9dcc2]/35 hover:text-[#e9dcc2]/70' : 'text-ink-faint/70 hover:text-ink-soft'
  const label = dark ? 'text-gold-soft/60' : 'text-ink-faint'
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 font-ko" role="radiogroup" aria-label={t('order.label')}>
      <span className={`smallcaps text-[0.68rem] whitespace-nowrap ${label}`}>{t('order.label')}</span>
      {(['canonical', 'recommended'] as const).map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={order === o}
          onClick={() => onOrder(o)}
          className={`relative text-sm whitespace-nowrap transition-colors ${order === o ? on : off}`}
        >
          {t(`order.${o}`)}
          <span className="ml-1.5 text-[0.7em] opacity-60">
            {/* 앞의 세 권만 (책이 늘어나도 한 줄) */}
            {BOOK_ORDERS[o].slice(0, 3).map((id) => shortName(id)).join('·')}
            {BOOK_ORDERS[o].length > 3 && '…'}
          </span>
          {order === o && (
            <motion.span
              layoutId={`order-mark-${tone}`}
              className={`absolute -bottom-1 left-0 w-full ${tone === 'sketch' ? 'h-[2px] bg-pencil' : 'h-px bg-gold'}`}
              transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            />
          )}
        </button>
      ))}
    </div>
  )
}
