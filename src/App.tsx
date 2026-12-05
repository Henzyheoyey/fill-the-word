import { AnimatePresence, MotionConfig } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import type { BookTab } from './components/intro/Book3D'
import { BookIntro } from './components/intro/BookIntro'
import { BookIntroZoom } from './components/intro/BookIntroZoom'
import { previews } from './lib/flags'
import { openChapter, StudyScreen, type Session } from './components/study/StudyScreen'
import { catalog } from './content'
import { LEARNING } from './config'
import { I18nProvider, useDirection, useI18n, useShortName } from './lib/i18n'
import { loadProgress, saveProgress, withChapter, type SavedProgress } from './lib/storage'
import {
  BOOK_ORDERS,
  chapterPages,
  completedFor,
  firstIncompleteIndex,
  pageReference,
  randomChapter,
  useStudyPage,
  type BookOrder,
  type ChapterRef,
} from './lib/study'

type Phase = 'intro' | 'study'

/** 첫 화면: 시안 2(확대형)가 기본. 예전 시안 1은 ?preview=classic 으로 볼 수 있음 */
const Intro = previews.has('classic') ? BookIntro : BookIntroZoom

export default function App() {
  return (
    <I18nProvider initial={LEARNING.ui}>
      <MotionConfig reducedMotion="user">
        <Experience />
      </MotionConfig>
    </I18nProvider>
  )
}

function Experience() {
  const { t } = useI18n()
  const dir = useDirection()
  const shortName = useShortName()
  const [progress, setProgress] = useState<SavedProgress>(loadProgress)
  useEffect(() => saveProgress(progress), [progress])
  /** 지금 학습 방향(영어 빈칸 / 한글 빈칸)의 완성 기록 */
  const completed = useMemo(() => completedFor(progress.completed, dir.target), [progress.completed, dir.target])

  const [phase, setPhase] = useState<Phase>('intro')
  const [returning, setReturning] = useState(false)
  /** 기록이 없을 때만 쓰는 무작위 장 (이후로는 그 장부터 차례로) */
  const [randomStart, setRandomStart] = useState(randomChapter)
  /** 인트로에서 책갈피·순서로 직접 고른 장 */
  const [chosen, setChosen] = useState<ChapterRef | null>(null)
  const [session, setSession] = useState<Session>(() => openChapter(randomStart, {}))

  // 펼쳐질 장: 고른 장 → 이어 읽던 장 → 무작위
  const start = chosen ?? progress.current ?? randomStart
  const pages = chapterPages(start)
  const startMeta = pages[firstIncompleteIndex(pages, completed)]
  const preview = useStudyPage(startMeta, dir)

  const refLabel = (r: ChapterRef) => t('ref', { book: t(`book.${r.book}`), n: r.chapter })
  const resumed = progress.books[start.book] === start.chapter
  const startInfo = {
    kind: resumed ? t('intro.continue') : chosen ? t('intro.begin') : t('intro.today'),
    title: refLabel(start),
    detail: `${t(`book.${start.book}`)} ${pageReference(startMeta)} · ${catalog.translations[dir.target].name}`,
  }

  const tabs: BookTab[] = useMemo(
    () =>
      catalog.books.map((b) => {
        const chapter = progress.books[b.id] ?? 1
        return {
          id: b.id,
          short: shortName(b.id),
          canon: b.canon,
          label: t('ref', { book: t(`book.${b.id}`), n: chapter }),
          active: b.id === start.book,
        }
      }),
    [progress.books, start.book, t, shortName],
  )

  const pickBook = (book: string) => setChosen({ book, chapter: progress.books[book] ?? 1 })

  const changeOrder = (order: BookOrder) => {
    setProgress((p) => ({ ...p, order }))
    // 아직 기록이 없으면: 그 순서의 첫 책 1장부터
    if (!progress.current) setChosen({ book: BOOK_ORDERS[order][0], chapter: 1 })
  }

  const openStudy = () => {
    setSession(openChapter(start, completed))
    setProgress((p) => withChapter(p, start))
    setChosen(null)
    setPhase('study')
  }

  return (
    <AnimatePresence>
      {phase === 'intro' ? (
        <Intro
          key="intro"
          returning={returning}
          start={startInfo}
          preview={preview}
          tabs={tabs}
          onPickBook={pickBook}
          order={progress.order}
          onOrder={changeOrder}
          onOpened={openStudy}
        />
      ) : (
        <StudyScreen
          key="study"
          session={session}
          setSession={setSession}
          progress={progress}
          setProgress={setProgress}
          onCloseBook={() => {
            setRandomStart(randomChapter())
            setReturning(true)
            setPhase('intro')
          }}
        />
      )}
    </AnimatePresence>
  )
}
