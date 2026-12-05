import catalogJson from './catalog.json'
import type { Catalog, LexiconFile, PassageFile, UIStrings } from './types'

/** 전체 페이지 목록 (가벼운 메타데이터만, 본문은 장 단위로 필요할 때 불러옴) */
export const catalog = catalogJson as Catalog

// 장별 본문은 지연 로딩 → 책을 늘려도 첫 화면 용량은 그대로
const passageFiles = import.meta.glob<PassageFile>('./bible/*/*/*.json', { import: 'default' })
const lexiconFiles = import.meta.glob<LexiconFile>('./lexicon/*.json', { eager: true, import: 'default' })
const uiFiles = import.meta.glob<UIStrings>('./ui/*.json', { eager: true, import: 'default' })

export function loadPassage(book: string, chapter: number, lang: string): Promise<PassageFile> {
  const loader = passageFiles[`./bible/${book}/${chapter}/${lang}.json`]
  if (!loader) return Promise.reject(new Error(`Missing passage: ${book} ${chapter} (${lang})`))
  return loader()
}

export function getLexicon(target: string, native: string): LexiconFile['entries'] {
  return lexiconFiles[`./lexicon/${target}.${native}.json`]?.entries ?? {}
}

export function getUIStrings(lang: string): UIStrings {
  return uiFiles[`./ui/${lang}.json`] ?? uiFiles['./ui/en.json'] ?? {}
}

export const availableUILanguages = Object.keys(uiFiles)
  .map((path) => path.match(/\.\/ui\/(.+)\.json$/)?.[1])
  .filter((code): code is string => Boolean(code))
  .sort()
