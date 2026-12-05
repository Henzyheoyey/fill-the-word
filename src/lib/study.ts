import { useEffect, useState } from 'react'
import { RECOMMENDED_BOOKS } from '../config'
import { catalog, getLexicon, loadPassage } from '../content'
import type { Catalog, PageMeta, TranslationInfo } from '../content/types'
import { parseVerse, stripMarkers, type Blank, type ParsedVerse } from './passage'

/** 책 순서: 성경순 / 추천순 (장 안에서는 항상 1장부터 차례로) */
export type BookOrder = 'canonical' | 'recommended'

export interface ChapterRef {
  book: string
  chapter: number
}

/** 학습 방향: target = 빈칸 언어, native = 아래에서 읽는 언어 */
export interface Direction {
  target: string
  native: string
}

export interface StudyPage {
  meta: PageMeta
  /** 기록용 id: 페이지 id + 방향 (영어 빈칸은 그대로, 한글 빈칸은 "@ko") */
  id: string
  lang: Direction
  book: string
  chapter: number
  verses: number[]
  /** "3:4–5" */
  reference: string
  bookName: { target: string; native: string }
  translations: { target: TranslationInfo; native: TranslationInfo }
  target: ParsedVerse[]
  native: { verse: number; text: string }[]
  blanks: Blank[]
}

type BookMeta = Catalog['books'][number]

const booksById = new Map(catalog.books.map((b) => [b.id, b]))
export const bookInfo = (id: string): BookMeta | undefined => booksById.get(id)

/** 등록된 책을 순서별로 */
const canonicalBooks = [...catalog.books].sort((a, b) => a.canon - b.canon).map((b) => b.id)
export const BOOK_ORDERS: Record<BookOrder, string[]> = {
  canonical: canonicalBooks,
  // 추천 목록에 있는 책 먼저, 목록에 없는 등록 책은 성경순으로 뒤에
  recommended: [
    ...RECOMMENDED_BOOKS.filter((id) => booksById.has(id)),
    ...canonicalBooks.filter((id) => !RECOMMENDED_BOOKS.includes(id)),
  ],
}

/** 장 → 페이지 목록 */
const pagesByChapter = new Map<string, PageMeta[]>()
for (const p of catalog.pages) {
  const key = `${p.b}:${p.c}`
  const list = pagesByChapter.get(key)
  if (list) list.push(p)
  else pagesByChapter.set(key, [p])
}

export const chapterPages = ({ book, chapter }: ChapterRef): PageMeta[] => pagesByChapter.get(`${book}:${chapter}`) ?? []

export const isValidChapter = (ref: ChapterRef | null | undefined): ref is ChapterRef =>
  !!ref && chapterPages(ref).length > 0

export const sameChapter = (a: ChapterRef | null, b: ChapterRef | null) =>
  !!a && !!b && a.book === b.book && a.chapter === b.chapter

/** 같은 책의 다음 장, 책이 끝나면 순서상 다음 책의 1장 (마지막 책 다음은 처음 책으로) */
export function nextChapter({ book, chapter }: ChapterRef, order: BookOrder): ChapterRef {
  const info = bookInfo(book)
  if (info && chapter < info.chapters) return { book, chapter: chapter + 1 }
  const list = BOOK_ORDERS[order]
  return { book: list[(list.indexOf(book) + 1) % list.length], chapter: 1 }
}

/** 방향별 기록 구분: 영어 빈칸(기존 기록)은 접미사 없음, 그 밖은 "@ko" 등 */
export const scopeSuffix = (target: string) => (target === 'en' ? '' : `@${target}`)

/** 한 방향의 완성 기록만 페이지 id 기준으로 */
export function completedFor(completed: Record<string, 1>, target: string): Record<string, 1> {
  const suffix = scopeSuffix(target)
  const out: Record<string, 1> = {}
  for (const key of Object.keys(completed)) {
    const at = key.indexOf('@')
    if ((at < 0 ? '' : key.slice(at)) === suffix) out[at < 0 ? key : key.slice(0, at)] = 1
  }
  return out
}

/** 한 방향에서 채운 단어 수 (빈칸 id = "{페이지}{접미사}:{절}#{n}") */
export function solvedCountFor(solved: Record<string, unknown>, target: string) {
  const suffix = scopeSuffix(target)
  return Object.keys(solved).filter((id) => {
    const scope = id.slice(0, id.indexOf(':'))
    const at = scope.indexOf('@')
    return (at < 0 ? '' : scope.slice(at)) === suffix
  }).length
}

/** 한 장의 기록(지금 학습 방향만)을 지움 → 그 장을 처음부터 다시 풀기 */
export function withoutChapter<T extends { completed: Record<string, 1>; solved: Record<string, unknown> }>(
  progress: T,
  ref: ChapterRef,
  target: string,
): T {
  const suffix = scopeSuffix(target)
  const scopes = new Set(chapterPages(ref).map((p) => p.id + suffix))
  const completed = Object.fromEntries(Object.entries(progress.completed).filter(([k]) => !scopes.has(k))) as Record<string, 1>
  const solved = Object.fromEntries(
    Object.entries(progress.solved).filter(([id]) => !scopes.has(id.slice(0, id.indexOf(':')))),
  ) as T['solved']
  return { ...progress, completed, solved }
}

/** 이 장에 남은 기록이 있는지 (지금 학습 방향) */
export function chapterHasProgress(ref: ChapterRef, progress: { completed: Record<string, 1>; solved: Record<string, unknown> }, target: string) {
  const suffix = scopeSuffix(target)
  const scopes = new Set(chapterPages(ref).map((p) => p.id + suffix))
  return (
    Object.keys(progress.completed).some((k) => scopes.has(k)) ||
    Object.keys(progress.solved).some((id) => scopes.has(id.slice(0, id.indexOf(':'))))
  )
}

/** 등록된 모든 페이지를 완성했는지 */
export const allComplete = (completed: Record<string, unknown>) =>
  catalog.pages.every((p) => completed[p.id])

/** 장 안에서 아직 완성하지 않은 첫 페이지 (모두 완성했으면 0) */
export function firstIncompleteIndex(pages: PageMeta[], completed: Record<string, unknown>): number {
  const i = pages.findIndex((p) => !completed[p.id])
  return i < 0 ? 0 : i
}

/** 장의 완성 현황 */
export function chapterStats(ref: ChapterRef, completed: Record<string, unknown>) {
  const pages = chapterPages(ref)
  const done = pages.filter((p) => completed[p.id]).length
  return { done, total: pages.length }
}

/** 등록된 모든 장 중 무작위 한 곳 */
export function randomChapter(): ChapterRef {
  const total = catalog.books.reduce((n, b) => n + b.chapters, 0)
  let k = Math.floor(Math.random() * total)
  for (const b of catalog.books) {
    if (k < b.chapters) return { book: b.id, chapter: k + 1 }
    k -= b.chapters
  }
  return { book: catalog.books[0].id, chapter: 1 }
}

export const pageVerses = (meta: PageMeta) => {
  const [first, last = first] = meta.v
  return Array.from({ length: last - first + 1 }, (_, i) => first + i)
}

export const pageReference = (meta: PageMeta) => `${meta.c}:${meta.v[0]}${meta.v[1] ? `–${meta.v[1]}` : ''}`

const cache = new Map<string, Promise<StudyPage>>()
/** 이미 불러온 페이지 (동기적으로 바로 그리기 위함) */
const resolved = new Map<string, StudyPage>()
const cacheKey = (meta: PageMeta, dir: Direction) => `${dir.target}:${meta.id}`

export function loadStudyPage(meta: PageMeta, dir: Direction): Promise<StudyPage> {
  const key = cacheKey(meta, dir)
  const hit = cache.get(key)
  if (hit) return hit
  const lexicon = getLexicon(dir.target, dir.native)
  const scope = meta.id + scopeSuffix(dir.target)
  const promise = Promise.all([
    loadPassage(meta.b, meta.c, dir.target),
    loadPassage(meta.b, meta.c, dir.native),
  ]).then(([targetText, nativeText]) => {
    const verses = pageVerses(meta)
    let order = 0
    const target = verses.map((v) => {
      const pv = parseVerse(scope, v, targetText.verses[String(v)] ?? '', order)
      order += pv.tokens.filter((t) => t.kind === 'blank').length
      return pv
    })
    const blanks: Blank[] = target.flatMap((pv) =>
      pv.tokens.flatMap((t) =>
        t.kind === 'blank'
          ? [{ id: t.id, verse: pv.verse, answer: t.answer, lexKey: t.lexKey, order: t.index, entry: lexicon[t.lexKey] }]
          : [],
      ),
    )
    return {
      meta,
      id: scope,
      lang: dir,
      book: meta.b,
      chapter: meta.c,
      verses,
      reference: pageReference(meta),
      bookName: { target: targetText.bookName, native: nativeText.bookName },
      translations: { target: targetText.translation, native: nativeText.translation },
      target,
      native: verses.map((v) => ({ verse: v, text: stripMarkers(nativeText.verses[String(v)] ?? '') })),
      blanks,
    }
  })
  cache.set(key, promise)
  promise.then((p) => resolved.set(key, p))
  promise.catch(() => cache.delete(key))
  return promise
}

/** 페이지 본문을 불러와 반환 (로딩 중에는 null) */
export function useStudyPage(meta: PageMeta | undefined, dir: Direction): StudyPage | null {
  const [page, setPage] = useState<StudyPage | null>(null)
  useEffect(() => {
    if (!meta) return
    let alive = true
    loadStudyPage(meta, dir).then((p) => alive && setPage(p))
    return () => {
      alive = false
    }
  }, [meta, dir])
  if (!meta) return null
  const ready = resolved.get(cacheKey(meta, dir))
  return ready ?? (page && page.meta.id === meta.id && page.lang.target === dir.target ? page : null)
}
