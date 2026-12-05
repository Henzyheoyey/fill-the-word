import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { directionFor } from '../config'
import { availableUILanguages, catalog, getUIStrings } from '../content'

type Vars = Record<string, string | number>
type TFn = (key: string, vars?: Vars) => string

interface I18nValue {
  lang: string
  setLang: (lang: string) => void
  t: TFn
}

const I18nContext = createContext<I18nValue | null>(null)
const LANG_KEY = 'fill-the-word:lang'

function savedLang(fallback: string) {
  try {
    const v = localStorage.getItem(LANG_KEY)
    return v && availableUILanguages.includes(v) ? v : fallback
  } catch {
    return fallback
  }
}

export function I18nProvider({ initial, children }: { initial: string; children: ReactNode }) {
  const [lang, setLang] = useState(() => savedLang(initial))
  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem(LANG_KEY, lang)
    } catch {
      // 저장이 막힌 환경
    }
  }, [lang])
  const strings = useMemo(() => getUIStrings(lang), [lang])
  const t = useCallback<TFn>(
    (key, vars) => {
      const template = strings[key] ?? key
      if (!vars) return template
      return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
    },
    [strings],
  )
  const value = useMemo(() => ({ lang, setLang, t }), [lang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}

/** 화면 언어에 따른 학습 방향 (ko → 영어 빈칸, en → 한글 빈칸) */
export function useDirection() {
  return directionFor(useI18n().lang)
}

/** 책갈피·순서 표시용 약자: 화면 언어에 있으면 그것 (EN: Gn, Ps…), 없으면 카탈로그의 한글 약자 */
export function useShortName() {
  const { t } = useI18n()
  return useCallback(
    (id: string) => {
      const key = `short.${id}`
      const v = t(key)
      return v === key ? (catalog.books.find((b) => b.id === id)?.short ?? id) : v
    },
    [t],
  )
}
