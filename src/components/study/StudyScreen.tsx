import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { catalog } from '../../content'
import { useDirection, useI18n } from '../../lib/i18n'
import { emptyProgress, withChapter, type SavedProgress } from '../../lib/storage'
import {
  allComplete,
  chapterPages,
  chapterHasProgress,
  chapterStats,
  completedFor,
  firstIncompleteIndex,
  loadStudyPage,
  nextChapter,
  solvedCountFor,
  useStudyPage,
  withoutChapter,
  type ChapterRef,
} from '../../lib/study'
import { ChapterComplete } from './ChapterComplete'
import { ChapterPicker } from './ChapterPicker'
import { StudyHeader } from './StudyHeader'
import { VersePage, type SolveKind } from './VersePage'

/** 지금 펼친 장과 그 안의 페이지 (저장 기록과 별개인 화면 상태) */
export interface Session {
  ref: ChapterRef
  index: number
  direction: number
  /** 장 마지막 페이지 다음의 '장 마침' 화면 */
  ended: boolean
  /** '다시 풀기' 횟수: 같은 페이지라도 입력 상태를 새로 시작하기 위한 key */
  round?: number
}

/** 장을 펼칠 때: 아직 채우지 않은 첫 페이지부터 */
export const openChapter = (ref: ChapterRef, completed: Record<string, 1>, direction = 1): Session => ({
  ref,
  index: firstIncompleteIndex(chapterPages(ref), completed),
  direction,
  ended: false,
})

interface StudyScreenProps {
  session: Session
  setSession: Dispatch<SetStateAction<Session>>
  progress: SavedProgress
  setProgress: Dispatch<SetStateAction<SavedProgress>>
  onCloseBook: () => void
}

export function StudyScreen({ session, setSession, progress, setProgress, onCloseBook }: StudyScreenProps) {
  const { t } = useI18n()
  const dir = useDirection()
  /** 지금 학습 방향의 완성 기록 (페이지 id 기준) */
  const completed = useMemo(() => completedFor(progress.completed, dir.target), [progress.completed, dir.target])
  const scrollRef = useRef<HTMLDivElement>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const closePicker = useCallback(() => setPickerOpen(false), [])
  const { ref, index, direction, ended } = session
  const pages = chapterPages(ref)
  const meta = pages[Math.min(index, pages.length - 1)]
  const page = useStudyPage(meta, dir)
  const lastIndex = pages.length - 1
  const following = nextChapter(ref, progress.order)
  const finishedAll = ended && allComplete(completed)

  // 다음 페이지(또는 다음 장 첫 페이지) 미리 불러오기
  useEffect(() => {
    const upcoming = pages[index + 1] ?? chapterPages(following)[0]
    if (upcoming) void loadStudyPage(upcoming, dir)
  }, [pages, index, following, dir])

  const scrollTop = () => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })

  const go = useCallback(
    (i: number) => {
      if (i < 0 || i > lastIndex) return
      setSession((s) => ({ ...s, index: i, direction: i >= s.index ? 1 : -1, ended: false }))
      scrollTop()
    },
    [lastIndex, setSession],
  )

  const next = useCallback(() => {
    if (index < lastIndex) go(index + 1)
    else {
      setSession((s) => ({ ...s, ended: true, direction: 1 }))
      scrollTop()
    }
  }, [go, index, lastIndex, setSession])

  const goChapter = useCallback(
    (target: ChapterRef, direction = 1) => {
      setSession(openChapter(target, completed, direction))
      setProgress((p) => withChapter(p, target))
      setPickerOpen(false)
      scrollTop()
    },
    [completed, setProgress, setSession],
  )

  /** 이 장(지금 학습 방향)의 기록을 지우고 첫 페이지부터 다시 */
  const redoChapter = useCallback(() => {
    setProgress((p) => withoutChapter(p, ref, dir.target))
    setSession((s) => ({ ...openChapter(ref, {}, -1), round: (s.round ?? 0) + 1 }))
    setPickerOpen(false)
    scrollTop()
  }, [ref, dir.target, setProgress, setSession])

  const onSolve = useCallback(
    (id: string, kind: SolveKind) => setProgress((p) => ({ ...p, solved: { ...p.solved, [id]: kind } })),
    [setProgress],
  )
  const onComplete = useCallback(
    (pageId: string) =>
      setProgress((p) => (p.completed[pageId] ? p : { ...p, completed: { ...p.completed, [pageId]: 1 } })),
    [setProgress],
  )

  const bookName = t(`book.${ref.book}`)
  const title = t('ref', { book: bookName, n: ref.chapter })
  const stats = chapterStats(ref, completed)
  // 이 페이지를 채우면 장 전체가 완성되는지
  const chapterDone = pages.every((p) => p.id === meta.id || completed[p.id])

  return (
    <motion.div
      ref={scrollRef}
      className="paper-bg fixed inset-0 overflow-x-hidden overflow-y-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.8, ease: 'easeOut' } }}
      exit={{ opacity: 0, transition: { duration: 0.5 } }}
    >
      {/* 펼친 책의 오른쪽 페이지 느낌: 왼쪽 제본 그림자 */}
      <div className="gutter-shadow pointer-events-none fixed inset-y-0 left-0 z-10 w-6 sm:w-14" aria-hidden />

      <div className="flex min-h-full flex-col">
        <StudyHeader
          title={title}
          onOpenPicker={() => setPickerOpen(true)}
          position={ended ? pages.length : index + 1}
          total={pages.length}
          done={stats.done}
          onCloseBook={onCloseBook}
        />

        <main className="flex-1 px-6 pt-8 pb-10 sm:px-12 sm:pt-14" style={{ perspective: 1600 }}>
          <AnimatePresence mode="wait" custom={direction}>
            {ended ? (
              <ChapterComplete
                key={`end-${ref.book}-${ref.chapter}`}
                chapter={ref}
                done={stats.done}
                total={stats.total}
                next={finishedAll ? null : following}
                totals={{
                  pages: Object.keys(completed).length,
                  words: solvedCountFor(progress.solved, dir.target),
                }}
                onNext={() => goChapter(following)}
                onReview={() => go(0)}
                onRedo={redoChapter}
                onReset={() => {
                  const first = { book: catalog.books[0].id, chapter: 1 }
                  setProgress({ ...emptyProgress(), order: progress.order, current: first, books: { [first.book]: 1 } })
                  setSession(openChapter(first, {}, -1))
                }}
                onCloseBook={onCloseBook}
              />
            ) : page ? (
              <VersePage
                key={`${page.id}#${session.round ?? 0}`}
                page={page}
                chapter={page.chapter}
                runningHead={page.bookName.target}
                direction={direction}
                solved={progress.solved}
                onSolve={onSolve}
                onComplete={onComplete}
                onNext={next}
                nextLabel={index === lastIndex ? t('complete.finishChapter') : t('complete.next')}
                showInstruction={Object.keys(completed).length === 0}
                level={meta.lv}
                chapterDoneLabel={chapterDone ? t('complete.chapterDone', { book: bookName, chapter: ref.chapter }) : undefined}
              />
            ) : (
              <motion.p
                key={`loading-${meta.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: 0.3 } }}
                exit={{ opacity: 0 }}
                className="pt-20 text-center font-ko text-ink-faint"
              >
                {t('study.loading')}
              </motion.p>
            )}
          </AnimatePresence>
        </main>

        {!ended && (
          <footer className="mx-auto flex w-full max-w-[52rem] items-baseline justify-between px-6 pb-5 font-ko text-sm sm:px-12">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              className="py-2 text-ink-faint transition hover:text-ink disabled:pointer-events-none disabled:opacity-0"
            >
              ⟵ {t('study.prev')}
            </button>
            <button
              type="button"
              onClick={next}
              className="py-2 text-ink-faint transition hover:text-ink"
            >
              {index === lastIndex ? t('complete.finishChapter') : t('study.next')} ⟶
            </button>
          </footer>
        )}
        <p className="break-keep px-6 pb-1 text-center font-ko text-[0.7rem] text-ink-faint/80">{t('storage.localOnly')}</p>
        <p className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center font-ko text-[0.7rem] text-ink-faint/80">
          {t('translation.credit', {
            en: `${catalog.translations.en.name} (${catalog.translations.en.license})`,
            native: `${catalog.translations.ko.name} (${catalog.translations.ko.license})`,
          })}
        </p>
      </div>

      <AnimatePresence>
        {pickerOpen && (
          <ChapterPicker
            current={ref}
            order={progress.order}
            completed={completed}
            lastByBook={progress.books}
            onRedo={chapterHasProgress(ref, progress, dir.target) ? redoChapter : undefined}
            onPick={(r) => goChapter(r, r.book === ref.book && r.chapter < ref.chapter ? -1 : 1)}
            onOrder={(order) => setProgress((p) => ({ ...p, order }))}
            onClose={closePicker}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}
