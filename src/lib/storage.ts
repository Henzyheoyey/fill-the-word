import type { SolveKind } from '../components/study/VersePage'
import { isValidChapter, type BookOrder, type ChapterRef } from './study'

/** 기기(브라우저)에 저장되는 학습 기록 — 1장 단위로 이어 읽기 */
export interface SavedProgress {
  /** 책을 다 읽은 뒤 다음 책을 고르는 순서 */
  order: BookOrder
  /** 마지막으로 펼친 장 (없으면 처음 방문) */
  current: ChapterRef | null
  /** 책별 마지막으로 읽은 장 (책갈피) */
  books: Record<string, number>
  /** 빈칸 id → 맞힌 방식 */
  solved: Record<string, SolveKind>
  /** 완성한 페이지 */
  completed: Record<string, 1>
}

export const emptyProgress = (): SavedProgress => ({
  order: 'canonical',
  current: null,
  books: {},
  solved: {},
  completed: {},
})

const KEY = 'fill-the-word:progress:v3'
const LEGACY_KEY = 'fill-the-word:progress:v2'

const obj = <T,>(v: unknown, fallback: T): T => (v && typeof v === 'object' ? (v as T) : fallback)

/** 페이지 id "john-3-16" → 장 */
function chapterOfPage(id: unknown): ChapterRef | null {
  if (typeof id !== 'string') return null
  const m = /^(.+)-(\d+)-\d+$/.exec(id)
  const ref = m ? { book: m[1], chapter: Number(m[2]) } : null
  return isValidChapter(ref) ? ref : null
}

export function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw) as Partial<SavedProgress>
      const books = obj<Record<string, number>>(p.books, {})
      return {
        order: p.order === 'recommended' ? 'recommended' : 'canonical',
        current: isValidChapter(p.current) ? { book: p.current.book, chapter: p.current.chapter } : null,
        books: Object.fromEntries(
          Object.entries(books).filter(([book, chapter]) => isValidChapter({ book, chapter })),
        ),
        solved: obj(p.solved, {}),
        completed: obj(p.completed, {}),
      }
    }
    // 이전 버전(페이지 단위) 기록 → 맞힌 단어는 그대로, 마지막 페이지의 장에서 이어서
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const p = JSON.parse(legacy) as { mode?: string; pos?: Record<string, string | null>; solved?: unknown; completed?: unknown }
      const current = chapterOfPage(p.pos?.[p.mode ?? 'canonical'])
      return {
        ...emptyProgress(),
        current,
        books: current ? { [current.book]: current.chapter } : {},
        solved: obj(p.solved, {}),
        completed: obj(p.completed, {}),
      }
    }
  } catch {
    // 손상된 기록은 무시
  }
  return emptyProgress()
}

export function saveProgress(progress: SavedProgress) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...progress, savedAt: Date.now() }))
  } catch {
    // 시크릿 모드 등 저장이 막힌 환경에서는 조용히 무시
  }
}

/** 장을 펼쳤을 때 기록 갱신 */
export const withChapter = (p: SavedProgress, ref: ChapterRef): SavedProgress =>
  p.current?.book === ref.book && p.current.chapter === ref.chapter && p.books[ref.book] === ref.chapter
    ? p
    : { ...p, current: ref, books: { ...p.books, [ref.book]: ref.chapter } }
