import { motion } from 'framer-motion'
import { useI18n } from '../../lib/i18n'
import { hintPattern, romanize, type Blank } from '../../lib/passage'
import { stopSpeaking } from '../../lib/speech'
import { SpeakButton } from '../common/SpeakButton'
import { useEffect } from 'react'

interface HintCardProps {
  blank: Blank
  /** 빈칸 언어 */
  lang: string
  chapter: number
  attempts: number
  revealedLetters: number
  onMoreLetter: () => void
  onReveal: () => void
  onClose: () => void
  /** 단어 소리로 듣기 버튼 */
  canListen?: boolean
}

export function HintCard({ blank, lang, chapter, attempts, revealedLetters, onMoreLetter, onReveal, onClose, canListen }: HintCardProps) {
  const { t } = useI18n()
  // 힌트가 닫히면 읽던 단어 소리도 멈춤
  useEffect(() => () => stopSpeaking(), [])
  const pattern = hintPattern(blank.answer, revealedLetters)
  const entry = blank.entry
  const term = entry?.match?.[0]
  // 한글 빈칸(영어 사용자): 뜻 = 짝이 되는 영어 단어 그대로라 '짝' 문구는 생략하고 발음을 보여 줌
  const korean = lang === 'ko'
  const showPair = term && term.toLowerCase() !== entry?.meaning.toLowerCase()
  const canMore = revealedLetters < blank.answer.length - 1

  return (
    <motion.aside
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, transition: { duration: 0.2 } }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className="relative overflow-hidden rounded-2xl border border-paper-edge/80 bg-paper-deep/80 px-5 py-4 shadow-[0_12px_32px_-18px_rgba(80,50,20,0.55)] sm:px-7 sm:py-5"
    >
      <span className="absolute inset-y-0 left-0 w-1 bg-gold/70" aria-hidden />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-gold">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
            <path
              d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-ko text-sm font-bold tracking-wide">{t('hint.title')}</span>
          <span className="smallcaps text-[0.7rem] text-ink-faint">
            {chapter}:{blank.verse}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('hint.close')}
          className="-mr-2 rounded-full p-2 text-ink-faint transition hover:bg-black/5 hover:text-ink"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-2">
        <div
          lang={lang}
          className={`${korean ? 'ko-text' : 'scripture'} flex items-end gap-[0.28em] text-[clamp(1.5rem,1.2rem+1.2vw,2.1rem)] leading-none text-ink`}
          aria-label={pattern.join(' ')}
        >
          {pattern.map((ch, i) =>
            ch === '_' ? (
              <span key={i} className={`mb-[0.08em] inline-block h-[0.08em] rounded-full bg-ink/35 ${korean ? 'w-[0.9em]' : 'w-[0.5em]'}`} />
            ) : (
              <motion.span key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-rubric">
                {ch}
              </motion.span>
            ),
          )}
        </div>
        <span className="rounded-full border border-gold/40 px-2.5 py-0.5 font-ko text-sm text-ink-soft">
          {t('hint.letters', { count: blank.answer.length })}
        </span>
      </div>

      {entry && (
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 font-ko">
          <span className="rounded-md bg-ink/80 px-2 py-0.5 text-xs text-paper">{t(`pos.${entry.pos}`)}</span>
          <span className="text-[clamp(1rem,0.92rem+0.4vw,1.2rem)] text-ink">{entry.meaning}</span>
        </div>
      )}
      {showPair && <p className="mt-2 font-ko text-sm text-ink-soft">{t('hint.pairsWith', { term })}</p>}
      {korean && (
        <p className="mt-2 flex items-baseline gap-2 text-sm text-ink-soft">
          <span className="smallcaps text-[0.66rem] text-ink-faint">{t('hint.sounds')}</span>
          <span className="font-display text-base tracking-wide text-ink">{romanize(blank.answer)}</span>
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onMoreLetter}
          disabled={!canMore}
          className="rounded-full border border-ink/15 bg-paper/70 px-4 py-1.5 font-ko text-sm text-ink-soft transition hover:border-gold/60 hover:text-ink disabled:opacity-40"
        >
          {t('hint.moreLetter')}
        </button>
        {canListen && (
          <SpeakButton
            id={`word:${blank.id}`}
            text={blank.answer}
            lang={lang}
            rate={0.75}
            label={t('hint.listen')}
            stopLabel={t('speech.stop')}
            className="rounded-full border border-ink/15 bg-paper/70 px-4 py-1.5 font-ko text-sm text-ink-soft hover:border-gold/60 hover:text-ink"
          />
        )}
        {attempts >= 2 && (
          <motion.button
            type="button"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            onClick={onReveal}
            className="rounded-full border border-transparent px-4 py-1.5 font-ko text-sm text-rubric underline decoration-rubric/30 underline-offset-4 transition hover:decoration-rubric"
          >
            {t('hint.reveal')}
          </motion.button>
        )}
      </div>
    </motion.aside>
  )
}
