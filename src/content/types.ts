export type LangCode = string

export interface TranslationInfo {
  id: string
  name: string
  license: string
}

/** bible/{book}/{chapter}/{lang}.json (scripts/build-content.mjs 가 생성) */
export interface PassageFile {
  lang: LangCode
  translation: TranslationInfo
  book: string
  /** 해당 언어의 책 이름 (러닝헤드 표시용) */
  bookName: string
  chapter: number
  /** 절 번호 → 본문. 학습 언어 본문은 [answer] 또는 [answer|lexiconKey] 로 빈칸을 표시 */
  verses: Record<string, string>
}

export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'preposition'
  | 'pronoun'
  | 'conjunction'
  | 'numeral'

export interface LexiconEntry {
  pos: PartOfSpeech
  /** 1(쉬움) ~ 5(어려움) */
  level?: number
  /** 모국어 뜻 */
  meaning: string
  /** 모국어 본문에서 하이라이트할 대응 표현 */
  match?: string[]
}

/** lexicon/{target}.{native}.json */
export interface LexiconFile {
  target: LangCode
  native: LangCode
  entries: Record<string, LexiconEntry>
}

/** catalog.json 의 한 페이지 (= 한 화면, 1~2절) */
export interface PageMeta {
  id: string
  /** 책 id */
  b: string
  /** 장 */
  c: number
  /** [첫 절] 또는 [첫 절, 끝 절] */
  v: number[]
  /** 난이도 점수 */
  s: number
  /** 난이도 레벨 1~5 */
  lv: number
}

export interface Catalog {
  translations: Record<string, TranslationInfo>
  /** 성경 순서. canon = 66권 중 위치, short = 책갈피 약자 */
  books: { id: string; en: string; ko: string; short: string; canon: number; chapters: number }[]
  /** 성경 순서 */
  pages: PageMeta[]
}

export type UIStrings = Record<string, string>
