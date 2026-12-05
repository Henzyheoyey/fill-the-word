import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useI18n } from '../../lib/i18n'
import { previews } from '../../lib/flags'
import { speechSupported, stopSpeaking } from '../../lib/speech'
import { SpeakButton } from '../common/SpeakButton'
import { isCorrect, wrongScript, type Blank } from '../../lib/passage'
import type { StudyPage } from '../../lib/study'
import { BlankInput } from './BlankInput'
import { CompletionBanner } from './CompletionBanner'
import { FilledWord } from './FilledWord'
import { HintCard } from './HintCard'
import { NativeVerse } from './NativeVerse'
import { TargetVerse } from './TargetVerse'

export type SolveKind = 'typed' | 'revealed'

/** 음성 읽기 (기기 음성이 있으면 켬, ?preview=novoice 로 끌 수 있음) */
export const voiceOn = speechSupported && !previews.has('novoice')

const pageVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 56, rotateY: dir * -7, filter: 'blur(3px)' }),
  center: {
    opacity: 1,
    x: 0,
    rotateY: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -56,
    rotateY: dir * 7,
    filter: 'blur(3px)',
    transition: { duration: 0.32, ease: 'easeIn' },
  }),
}

interface VersePageProps {
  page: StudyPage
  chapter: number
  runningHead: string
  direction: number
  solved: Record<string, SolveKind>
  onSolve: (blankId: string, kind: SolveKind) => void
  onNext: () => void
  nextLabel: string
  showInstruction: boolean
  /** 난이도 1~5 */
  level: number
  /** 이 페이지로 장 전체가 완성되면 보여 줄 문구 */
  chapterDoneLabel?: string
  /** 페이지의 모든 빈칸을 채웠을 때 (완성 기록 저장용) */
  onComplete: (pageId: string) => void
}

export function VersePage({
  page,
  chapter,
  runningHead,
  direction,
  solved,
  onSolve,
  onNext,
  nextLabel,
  showInstruction,
  level,
  chapterDoneLabel,
  onComplete,
}: VersePageProps) {
  const { t } = useI18n()
  const [values, setValues] = useState<Record<string, string>>({})
  const [attempts, setAttempts] = useState<Record<string, number>>({})
  const [revealedLetters, setRevealedLetters] = useState<Record<string, number>>({})
  const [shakes, setShakes] = useState<Record<string, number>>({})
  const [hintId, setHintId] = useState<string | null>(null)
  const [imeWarning, setImeWarning] = useState(false)
  // 이번 방문에서 새로 맞힌 단어만 스며들기 애니메이션 (이미 완성된 페이지 재방문 시 정적 표시)
  const [freshlySolved, setFreshlySolved] = useState<Set<string>>(() => new Set())
  const inputs = useRef(new Map<string, HTMLInputElement>())
  /** 마지막으로 채점한 (조합이 끝난) 입력 길이 — 글자 수를 다 채웠을 때 한 번만 오답 표시 */
  const checkedLen = useRef(new Map<string, number>())
  /** 이번 렌더 사이에 이미 맞힌 빈칸 (조합 종료 이벤트가 겹쳐 와도 한 번만 처리) */
  const solvedNow = useRef(new Set<string>())
  const lang = page.lang
  const slotRef = useRef<HTMLDivElement>(null)

  const blanks = page.blanks
  const solvedCount = blanks.filter((b) => solved[b.id]).length
  const complete = solvedCount === blanks.length
  const [wasCompleteOnArrival] = useState(complete)

  useEffect(() => {
    if (complete) onComplete(page.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete, page.id])
  // 다른 페이지로 넘어가면 읽던 소리 멈춤
  useEffect(() => () => stopSpeaking(), [])

  /** 다 채운 구절 전체 (빈칸 자리에 정답) */
  const fullText = page.target
    .map((v) => v.tokens.map((tk) => (tk.kind === 'text' ? tk.value : tk.answer)).join(''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

  const hintBlank = hintId ? blanks.find((b) => b.id === hintId && !solved[b.id]) : undefined
  const totalAttempts = Object.values(attempts).reduce((a, b) => a + b, 0)

  const focusBlank = (id: string) => {
    // 다음 빈칸은 이미 DOM에 있으므로 동기적으로 포커스 (빠른 타이핑에도 글자가 새지 않도록)
    inputs.current.get(id)?.focus()
  }

  // 페이지 진입 시 첫 빈칸에 포커스
  useEffect(() => {
    const first = blanks.find((b) => !solved[b.id])
    if (!first) return
    const timer = window.setTimeout(() => inputs.current.get(first.id)?.focus({ preventScroll: true }), 700)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 오답 시 힌트 영역이 화면 밖이면 살짝 스크롤
  useEffect(() => {
    if (!totalAttempts) return
    const timer = window.setTimeout(() => slotRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 180)
    return () => window.clearTimeout(timer)
  }, [totalAttempts])

  // 완성 후 Enter → 다음 페이지 (버튼/입력에 포커스가 있으면 그쪽에 맡김)
  useEffect(() => {
    if (!complete) return
    const readyAt = Date.now() + 700
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Enter' || e.isComposing || Date.now() < readyAt) return
      const tag = (document.activeElement as HTMLElement | null)?.tagName
      if (tag === 'BUTTON' || tag === 'INPUT') return
      onNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [complete, onNext])

  const nextPending = (after: Blank) => {
    const pending = blanks.filter((b) => !solved[b.id] && b.id !== after.id)
    return pending.find((b) => b.order > after.order) ?? pending[0]
  }

  const solve = (blank: Blank, kind: SolveKind) => {
    if (solvedNow.current.has(blank.id)) return
    solvedNow.current.add(blank.id)
    onSolve(blank.id, kind)
    setFreshlySolved((s) => new Set(s).add(blank.id))
    setHintId((h) => (h === blank.id ? null : h))
    setImeWarning(false)
    const next = nextPending(blank)
    if (next) focusBlank(next.id)
    else (document.activeElement as HTMLElement | null)?.blur()
  }

  const markWrong = (blank: Blank) => {
    setAttempts((a) => ({ ...a, [blank.id]: (a[blank.id] ?? 0) + 1 }))
    setShakes((s) => ({ ...s, [blank.id]: (s[blank.id] ?? 0) + 1 }))
    setHintId(blank.id)
  }

  const handleChange = (blank: Blank, raw: string, composing: boolean) => {
    if (solvedNow.current.has(blank.id)) return
    const offScript = wrongScript(raw, lang.target)
    setImeWarning(offScript)
    setValues((v) => ({ ...v, [blank.id]: raw }))
    // 한글 조합 중(예: '초' 를 치는 중)에는 채점하지 않음 → 조합이 끝나면 다시 호출됨
    if (composing) return
    if (isCorrect(raw, blank.answer)) {
      solve(blank, 'typed')
      return
    }
    // 글자 수를 다 채웠는데 틀렸을 때 한 번 알려 줌
    const len = raw.trim().length
    const prevLen = checkedLen.current.get(blank.id) ?? 0
    checkedLen.current.set(blank.id, len)
    if (!offScript && len >= blank.answer.length && prevLen < blank.answer.length) markWrong(blank)
  }

  const handleKeyDown = (blank: Blank, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    const value = values[blank.id] ?? ''
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (isCorrect(value, blank.answer)) solve(blank, 'typed')
      else if (value.trim() === '') setHintId(blank.id)
      else markWrong(blank)
    } else if (e.key === 'Backspace' && value === '') {
      const prev = [...blanks].reverse().find((b) => !solved[b.id] && b.order < blank.order)
      if (prev) {
        e.preventDefault()
        focusBlank(prev.id)
      }
    } else if (e.key === 'Escape') {
      setHintId(null)
    }
  }

  const renderBlank = (token: { id: string; answer: string; index: number }) => {
    const blank = blanks.find((b) => b.id === token.id)!
    const kind = solved[blank.id]
    if (kind) return <FilledWord text={blank.answer} revealed={kind === 'revealed'} animate={freshlySolved.has(blank.id)} />
    return (
      <BlankInput
        blank={blank}
        lang={lang.target}
        value={values[blank.id] ?? ''}
        shakeSignal={shakes[blank.id] ?? 0}
        label={t('study.blankLabel', { n: blank.order + 1 })}
        onChange={(v, composing) => handleChange(blank, v, composing)}
        onKeyDown={(e) => handleKeyDown(blank, e)}
        onFocus={() => {
          if (hintId && hintId !== blank.id) setHintId(null)
        }}
        inputRef={(el) => {
          if (el) inputs.current.set(blank.id, el)
          else inputs.current.delete(blank.id)
        }}
      />
    )
  }

  return (
    <motion.article
      custom={direction}
      variants={pageVariants}
      initial="enter"
      animate="center"
      exit="exit"
      className="mx-auto w-full max-w-[52rem]"
    >
      {/* 러닝헤드 */}
      <div className="flex items-center gap-4">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/45" />
        <span className="smallcaps text-[0.7rem] whitespace-nowrap text-gold sm:text-xs">
          {runningHead} {page.reference}
        </span>
        <span className="flex items-center gap-[2px] text-[0.6rem] text-gold" title={t('study.level', { n: level })} aria-label={t('study.level', { n: level })}>
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className={n <= level ? 'opacity-90' : 'opacity-25'}>
              ◆
            </span>
          ))}
        </span>
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/45" />
      </div>
      <div className="mt-3 flex min-h-5 items-center justify-between gap-4 font-ko text-xs text-ink-faint sm:text-sm">
        {voiceOn && complete ? (
          <SpeakButton
            id={`verse:${page.id}`}
            text={fullText}
            lang={lang.target}
            label={t('speech.listenVerse')}
            stopLabel={t('speech.stop')}
            className="-my-1 rounded-full py-1 pr-2 text-ink-soft hover:text-ink"
          />
        ) : (
          <span>{showInstruction && !complete ? t('study.instruction') : ''}</span>
        )}
        <span className="tabular-nums">{t('study.solvedCount', { solved: solvedCount, total: blanks.length })}</span>
      </div>

      {/* 상단: 학습 언어 본문 + 인라인 빈칸 */}
      <section className="relative mt-7 sm:mt-12">
        <TargetVerse verses={page.target} lang={lang.target} renderBlank={renderBlank} />
        {complete && !wasCompleteOnArrival && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute -inset-x-6 -inset-y-2"
            style={{
              backgroundImage: 'linear-gradient(105deg, transparent 35%, rgba(255,232,178,0.55) 50%, transparent 65%)',
              backgroundSize: '260% 100%',
              mixBlendMode: 'screen',
            }}
            initial={{ backgroundPositionX: '110%', opacity: 1 }}
            animate={{ backgroundPositionX: '-10%', opacity: [1, 1, 0] }}
            transition={{ duration: 1.9, delay: 0.55, ease: 'easeInOut' }}
          />
        )}
      </section>

      {/* 구분 장식 */}
      <div className="my-8 flex items-center gap-4 text-gold/80 sm:my-11" aria-hidden>
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/35" />
        <span className="text-lg">❦</span>
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/35" />
      </div>

      {/* 하단: 모국어 본문 전체 */}
      <section>
        <NativeVerse
          verses={page.native}
          lang={lang.native}
          highlightVerse={hintBlank?.verse}
          highlightTerms={hintBlank?.entry?.match}
        />
      </section>

      {/* 힌트 · 완성 피드백 영역 */}
      <div ref={slotRef} className="mt-8 scroll-mb-6 sm:mt-10">
        <AnimatePresence>
          {imeWarning && !complete && (
            <motion.p
              key="ime"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-3 overflow-hidden font-ko text-sm text-wrong"
            >
              {t('hint.ime')}
            </motion.p>
          )}
        </AnimatePresence>
        <AnimatePresence mode="wait">
          {complete ? (
            wasCompleteOnArrival ? null : (
              <CompletionBanner
                key="done"
                reference={`${runningHead} ${page.reference}`}
                subtitle={chapterDoneLabel}
                nextLabel={nextLabel}
                onNext={onNext}
              />
            )
          ) : hintBlank ? (
            <HintCard
              key={hintBlank.id}
              blank={hintBlank}
              lang={lang.target}
              chapter={chapter}
              attempts={attempts[hintBlank.id] ?? 0}
              revealedLetters={revealedLetters[hintBlank.id] ?? 1}
              onMoreLetter={() => {
                setRevealedLetters((r) => ({ ...r, [hintBlank.id]: (r[hintBlank.id] ?? 1) + 1 }))
                focusBlank(hintBlank.id)
              }}
              onReveal={() => {
                setValues((v) => ({ ...v, [hintBlank.id]: hintBlank.answer }))
                solve(hintBlank, 'revealed')
              }}
              canListen={voiceOn}
              onClose={() => {
                setHintId(null)
                focusBlank(hintBlank.id)
              }}
            />
          ) : null}
        </AnimatePresence>
        {complete && wasCompleteOnArrival && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={onNext}
              className="rounded-full border border-ink/20 px-6 py-2.5 font-ko text-sm text-ink-soft transition hover:border-gold hover:text-ink"
            >
              {nextLabel} →
            </button>
          </div>
        )}
      </div>
    </motion.article>
  )
}
