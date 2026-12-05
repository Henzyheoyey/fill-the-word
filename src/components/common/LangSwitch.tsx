import { availableUILanguages } from '../../content'
import { useI18n } from '../../lib/i18n'

/**
 * 화면 언어 = 학습 방향.
 * KO: 위에 영어 빈칸 + 아래 한글 본문 / EN: 위에 한글 빈칸 + 아래 영어 본문 (영어 사용자용)
 */
export function LangSwitch({ tone = 'light', className = '' }: { tone?: 'light' | 'dark'; className?: string }) {
  const { t, lang, setLang } = useI18n()
  if (availableUILanguages.length < 2) return null
  const on = tone === 'dark' ? 'text-[#f3e7cf]' : 'text-ink'
  const off = tone === 'dark' ? 'text-[#e9dcc2]/40 hover:text-[#e9dcc2]/80' : 'text-ink-faint/60 hover:text-ink'
  const bar = tone === 'dark' ? 'bg-ember' : 'bg-gold'
  return (
    <div className={`flex items-baseline gap-2.5 ${className}`} role="radiogroup" aria-label={t('lang.label')}>
      {[...availableUILanguages]
        .sort((a, b) => (a === 'ko' ? -1 : b === 'ko' ? 1 : a.localeCompare(b)))
        .map((code) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={lang === code}
            onClick={() => setLang(code)}
            title={t(`lang.hint.${code}`)}
            aria-label={t(`lang.hint.${code}`)}
            className={`smallcaps relative text-[0.7rem] transition ${lang === code ? on : off}`}
          >
            {code}
            {lang === code && <span className={`absolute -bottom-1 left-0 h-px w-[calc(100%-0.22em)] ${bar}`} />}
          </button>
        ))}
    </div>
  )
}
