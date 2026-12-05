#!/usr/bin/env node
/**
 * 원본 성경 데이터(data/raw) → 앱 콘텐츠(src/content) 생성.
 *
 *  - 장(chapter)별 본문 JSON: src/content/bible/{book}/{chapter}/{en|ko}.json
 *      영어 본문에는 자동으로 고른 빈칸이 [word] 로 표시됨 (data/overrides 가 있으면 그 표시 우선)
 *  - 힌트 사전: src/content/lexicon/en.ko.json  (data/lexicon/en.ko.tsv + en.ko.manual.json)
 *  - 카탈로그: src/content/catalog.json  (페이지 목록 = 성경순, 각 페이지 난이도 점수/레벨)
 *
 * 실행: npm run content
 * 개역한글 본문은 대한성서공회 요청에 따라 원문을 변경하지 않습니다 (공백 정리만).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const RAW = path.join(ROOT, 'data/raw')
const OUT = path.join(ROOT, 'src/content')

/** 등록할 책 (성경 순서). 새 책은 여기에 한 줄 추가 + data/raw 에 원본 파일 */
const BOOKS = [
  // canon: 성경 66권 중 순서 (책갈피 위치), short: 책갈피에 새길 약자
  { id: 'genesis', web: 'Gen', krv: 'GEN', en: 'Genesis', ko: '창세기', short: '창', canon: 1 },
  { id: 'psalms', web: 'Ps', krv: 'PSA', en: 'Psalms', ko: '시편', short: '시', canon: 19 },
  { id: 'proverbs', web: 'Prov', krv: 'PRO', en: 'Proverbs', ko: '잠언', short: '잠', canon: 20 },
  { id: 'luke', web: 'Luke', krv: 'LUK', en: 'Luke', ko: '누가복음', short: '눅', canon: 42 },
  { id: 'john', web: 'John', krv: 'JHN', en: 'John', ko: '요한복음', short: '요', canon: 43 },
]

const TRANSLATIONS = {
  en: { id: 'WEB', name: 'World English Bible', license: 'Public Domain' },
  ko: { id: 'KRV', name: '성경전서 개역한글판 (대한성서공회)', license: 'Public Domain' },
}

const POS = { n: 'noun', v: 'verb', a: 'adjective', d: 'adverb', p: 'preposition', r: 'pronoun', c: 'conjunction', m: 'numeral' }

// ── 사전 ─────────────────────────────────────────────
function loadLexicon() {
  const entries = {}
  const tsv = fs.readFileSync(path.join(ROOT, 'data/lexicon/en.ko.tsv'), 'utf8')
  for (const line of tsv.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    const [word, pos, level, meaning, match = ''] = line.split('|')
    const posName = POS[pos]
    if (!posName) throw new Error(`Unknown POS "${pos}" in: ${line}`)
    // 한 글자 동사 어간·수사는 하이라이트가 과하게 걸리므로 제외
    const terms = match
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !(s.length === 1 && (pos === 'v' || pos === 'm')))
    entries[word.toLowerCase()] = { pos: posName, level: Number(level), meaning, ...(terms.length ? { match: terms } : {}) }
  }
  const manual = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/lexicon/en.ko.manual.json'), 'utf8')).entries
  for (const [k, v] of Object.entries(manual)) {
    entries[k] = { level: entries[k]?.level ?? 3, ...v }
  }
  return entries
}

// ── 결정적 난수 (페이지 id 기반 → 빌드마다 같은 빈칸) ──
function seeded(str) {
  let h = 2166136261
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    return ((h >>> 0) % 100000) / 100000
  }
}

const WORD_RE = /[A-Za-z]+(?:’[A-Za-z]+)?/g
/** 빈칸 표시 기호. 원문(개역한글)에 [ ] 가 쓰인 절이 있어 겹치지 않는 기호를 씀 */
const OPEN = '⟦'
const CLOSE = '⟧'
const words = (s) => s.match(WORD_RE) ?? []

/** 한 페이지(1~2절)에서 빈칸 고르기 → 절별로 [word] 표시된 문자열 */
function markBlanks(pageId, verses, lexicon) {
  const rand = seeded(pageId)
  const totalWords = verses.reduce((n, v) => n + words(v.text).length, 0)
  const target = totalWords <= 12 ? 2 : totalWords <= 26 ? 3 : 4

  const candidates = []
  verses.forEach((v, vi) => {
    let ti = 0
    for (const m of v.text.matchAll(WORD_RE)) {
      const w = m[0]
      const entry = lexicon[w.toLowerCase()]
      if (entry && !w.includes('’')) {
        const lv = entry.level
        const pref = lv >= 2 && lv <= 4 ? 1 : lv === 5 ? 0.8 : 0.55
        candidates.push({ vi, ti, start: m.index, end: m.index + w.length, key: w.toLowerCase(), level: lv, score: pref + w.length / 12 + rand() * 0.6 })
      }
      ti++
    }
  })
  candidates.sort((a, b) => b.score - a.score)

  const chosen = []
  for (const c of candidates) {
    if (chosen.length >= target) break
    if (chosen.some((o) => o.key === c.key)) continue
    if (chosen.some((o) => o.vi === c.vi && Math.abs(o.ti - c.ti) < 2)) continue
    chosen.push(c)
  }
  // 사전에 있는 단어가 없을 때: 가장 긴 일반 단어 하나 (힌트는 글자 수·첫 글자만)
  if (!chosen.length) {
    let best = null
    verses.forEach((v, vi) => {
      let ti = 0
      for (const m of v.text.matchAll(WORD_RE)) {
        const w = m[0]
        const midCap = ti > 0 && /^[A-Z]/.test(w)
        if (!midCap && !w.includes('’') && w.length >= 4 && (!best || w.length > best.end - best.start))
          best = { vi, ti, start: m.index, end: m.index + w.length, key: w.toLowerCase(), level: 4 }
        ti++
      }
    })
    if (best) chosen.push(best)
  }

  const marked = verses.map((v, vi) => {
    const mine = chosen.filter((c) => c.vi === vi).sort((a, b) => b.start - a.start)
    let s = v.text
    for (const c of mine) s = `${s.slice(0, c.start)}${OPEN}${s.slice(c.start, c.end)}${CLOSE}${s.slice(c.end)}`
    return s
  })
  return { marked, levels: chosen.map((c) => c.level), totalWords }
}

// ── 한글 빈칸 (영어 사용자용: 위에 한글 퀴즈, 아래에 영어 본문) ──
const HANGUL_ONLY = /^[가-힣]+$/
const PARTICLES = ['께서', '에게', '에서', '으로', '이라', '이요', '이며', '이니', '은', '는', '이', '가', '을', '를', '에', '의', '와', '과', '로', '도']

/** 사전의 match(개역한글 표현) 중 빈칸으로 쓸 만한 것: 두 글자 이상 한글 한 단어 */
function koTerms(lexicon) {
  const list = []
  for (const [key, e] of Object.entries(lexicon))
    for (const term of e.match ?? []) if (term.length >= 2 && HANGUL_ONLY.test(term)) list.push({ key, term, level: e.level ?? 3 })
  return list
}

/**
 * 같은 절의 영어 본문에 짝이 되는 단어가 있는 한글 표현만 빈칸으로 → 힌트 = 영어 단어.
 * 원문은 바꾸지 않고 ⟦표현|영어키⟧ 로 감싸기만 함 (표시할 때 기호만 걷어냄)
 */
function markKoBlanks(pageId, verses, terms) {
  const rand = seeded(`ko:${pageId}`)
  const hangulCount = verses.reduce((n, v) => n + (v.ko.match(/[가-힣]/g)?.length ?? 0), 0)
  const target = hangulCount <= 40 ? 2 : 3

  const candidates = []
  verses.forEach((v, vi) => {
    const en = new Set(words(v.en).map((w) => w.toLowerCase()))
    for (const t of terms) {
      if (!en.has(t.key)) continue
      const start = v.ko.indexOf(t.term)
      if (start < 0) continue
      const before = v.ko[start - 1]
      const wordStart = !before || !/[가-힣]/.test(before)
      const pref = t.level >= 2 && t.level <= 4 ? 1 : t.level === 5 ? 0.8 : 0.55
      candidates.push({ vi, start, end: start + t.term.length, key: t.key, term: t.term, score: pref + t.term.length / 5 + (wordStart ? 0.3 : -0.5) + rand() * 0.6 })
    }
  })
  candidates.sort((a, b) => b.score - a.score)

  const chosen = []
  for (const c of candidates) {
    if (chosen.length >= target) break
    if (chosen.some((o) => o.key === c.key || o.term === c.term)) continue
    if (chosen.some((o) => o.vi === c.vi && c.start < o.end + 2 && o.start < c.end + 2)) continue
    chosen.push(c)
  }
  // 짝이 없을 때: 가장 긴 어절의 조사 앞부분 하나 (힌트는 글자 수·발음만)
  if (!chosen.length) {
    let best = null
    verses.forEach((v, vi) => {
      for (const m of v.ko.matchAll(/[가-힣]+/g)) {
        let stem = m[0]
        const p = PARTICLES.find((x) => stem.endsWith(x) && stem.length - x.length >= 2)
        if (p) stem = stem.slice(0, -p.length)
        if (stem.length >= 2 && stem.length <= 5 && (!best || stem.length > best.end - best.start))
          best = { vi, start: m.index, end: m.index + stem.length, key: '', term: stem }
      }
    })
    if (best) chosen.push(best)
  }

  return verses.map((v, vi) => {
    let s = v.ko
    for (const c of chosen.filter((o) => o.vi === vi).sort((a, b) => b.start - a.start))
      s = `${s.slice(0, c.start)}${OPEN}${c.term}${c.key ? `|${c.key}` : ''}${CLOSE}${s.slice(c.end)}`
    return s
  })
}

// ── 메인 ─────────────────────────────────────────────
const lexicon = loadLexicon()
const KO_TERMS = koTerms(lexicon)

const krv = {}
for (const line of fs.readFileSync(path.join(RAW, 'krv/krv_holybible.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line)
  ;(krv[r.code] ??= {})[`${r.chapter}:${r.verse}`] = r.text.replace(/\s+/g, ' ').trim()
}

// 흔한 단어 목록 (어휘 난이도 추정용)
const freq = new Map()
const webBooks = BOOKS.map((b) => JSON.parse(fs.readFileSync(path.join(RAW, `web/${b.web}.json`), 'utf8')))
for (const wb of webBooks)
  for (const c of wb.chapters) for (const v of c.verses) for (const w of words(v.text)) freq.set(w.toLowerCase(), (freq.get(w.toLowerCase()) ?? 0) + 1)
const common = new Set([...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 900).map(([w]) => w))

fs.rmSync(path.join(OUT, 'bible'), { recursive: true, force: true })
const pages = []
const books = []

BOOKS.forEach((book, bi) => {
  const wb = webBooks[bi]
  books.push({ id: book.id, en: book.en, ko: book.ko, short: book.short, canon: book.canon, chapters: wb.chapters.length })
  for (const ch of wb.chapters) {
    const c = ch.chapter
    const verses = []
    for (const v of ch.verses) {
      const text = v.text.replace(/ /g, ' ').trim()
      // 절 구분이 다른 곳 (예: 시 72:20 은 개역한글에서 19절에 합쳐짐) → 영어도 앞 절에 붙임
      if (!krv[book.krv][`${c}:${v.number}`] && verses.length) {
        verses[verses.length - 1].text += ` ${text}`
        console.log(`  merged ${book.id} ${c}:${v.number} into ${c}:${verses[verses.length - 1].n}`)
        continue
      }
      verses.push({ n: v.number, text })
    }
    const ko = Object.fromEntries(verses.map((v) => [String(v.n), krv[book.krv][`${c}:${v.n}`]]))
    for (const v of verses) if (!ko[v.n]) throw new Error(`KRV missing ${book.id} ${c}:${v.n}`)

    const overridePath = path.join(ROOT, `data/overrides/${book.id}.${c}.json`)
    const override = fs.existsSync(overridePath) ? JSON.parse(fs.readFileSync(overridePath, 'utf8')) : null

    // 페이지 묶기: 짧은 절은 다음 절과 함께 (한 화면 1~2절)
    const groups = []
    const covered = new Set(override?.groups.flat() ?? [])
    if (override) groups.push(...override.groups)
    const rest = verses.filter((v) => !covered.has(v.n))
    for (let i = 0; i < rest.length; ) {
      const a = rest[i]
      const b = rest[i + 1]
      const wa = words(a.text).length
      if (b && b.n === a.n + 1 && wa < 16 && wa + words(b.text).length <= 42) {
        groups.push([a.n, b.n])
        i += 2
      } else {
        groups.push([a.n])
        i += 1
      }
    }
    groups.sort((x, y) => x[0] - y[0])
    // 사전 단어가 하나도 없는 절(인명 목록 등)은 앞 페이지에 붙임
    const hasCandidate = (n) => words(verses.find((v) => v.n === n).text).some((w) => lexicon[w.toLowerCase()])
    for (let i = groups.length - 1; i > 0; i--) {
      if (!groups[i].some(hasCandidate) && !covered.has(groups[i][0])) {
        groups[i - 1] = [...groups[i - 1], ...groups[i]]
        groups.splice(i, 1)
      }
    }

    const enOut = {}
    const koOut = {}
    for (const g of groups) {
      const id = `${book.id}-${c}-${g[0]}`
      const gv = g.map((n) => verses.find((v) => v.n === n))
      let levels
      let totalWords
      if (override && g.every((n) => override.verses[String(n)])) {
        const toMarker = (t) => t.replace(/\[([^\]]+)\]/g, `${OPEN}$1${CLOSE}`)
        gv.forEach((v) => (enOut[v.n] = toMarker(override.verses[String(v.n)])))
        const all = gv.map((v) => override.verses[String(v.n)]).join(' ')
        levels = [...all.matchAll(/\[([^\]|]+)/g)].map((m) => lexicon[m[1].toLowerCase()]?.level ?? 3)
        totalWords = words(all).length
      } else {
        const r = markBlanks(id, gv.map((v) => ({ text: v.text })), lexicon)
        gv.forEach((v, i) => (enOut[v.n] = r.marked[i]))
        levels = r.levels
        totalWords = r.totalWords
      }
      const koMarked = markKoBlanks(id, gv.map((v) => ({ ko: ko[v.n], en: v.text })), KO_TERMS)
      gv.forEach((v, i) => (koOut[v.n] = koMarked[i]))
      // 난이도 점수: 빈칸 단어 수준 + 문장 길이 + 흔하지 않은 어휘 비율
      const plain = gv.map((v) => v.text).join(' ')
      const ws = words(plain)
      const rare = ws.filter((w) => !common.has(w.toLowerCase())).length / Math.max(ws.length, 1)
      const avgLevel = levels.reduce((a, b) => a + b, 0) / Math.max(levels.length, 1)
      const score = +(avgLevel * 0.55 + Math.min(totalWords, 70) / 14 + rare * 4).toFixed(3)
      pages.push({ id, b: book.id, c, v: g.length === 1 ? [g[0]] : [g[0], g[g.length - 1]], s: score })
    }

    const dir = path.join(OUT, `bible/${book.id}/${c}`)
    fs.mkdirSync(dir, { recursive: true })
    const base = { book: book.id, chapter: c }
    fs.writeFileSync(
      path.join(dir, 'en.json'),
      JSON.stringify({ lang: 'en', translation: TRANSLATIONS.en, ...base, bookName: book.en, verses: enOut }) + '\n',
    )
    fs.writeFileSync(
      path.join(dir, 'ko.json'),
      JSON.stringify({ lang: 'ko', translation: TRANSLATIONS.ko, ...base, bookName: book.ko, verses: koOut }) + '\n',
    )
  }
})

// 난이도 레벨 1~5 (점수 분위수)
const sorted = [...pages].map((p) => p.s).sort((a, b) => a - b)
const cut = [0.2, 0.4, 0.6, 0.8].map((q) => sorted[Math.floor(q * (sorted.length - 1))])
for (const p of pages) p.lv = 1 + cut.filter((x) => p.s > x).length

fs.mkdirSync(path.join(OUT, 'lexicon'), { recursive: true })
fs.writeFileSync(path.join(OUT, 'lexicon/en.ko.json'), JSON.stringify({ target: 'en', native: 'ko', entries: lexicon }) + '\n')
const koEn = {}
for (const { key } of KO_TERMS) {
  const e = lexicon[key]
  koEn[key] = { pos: e.pos, level: e.level, meaning: key, match: [key] }
}
fs.writeFileSync(path.join(OUT, 'lexicon/ko.en.json'), JSON.stringify({ target: 'ko', native: 'en', entries: koEn }) + '\n')
fs.writeFileSync(
  path.join(OUT, 'catalog.json'),
  JSON.stringify({ translations: TRANSLATIONS, books, pages }) + '\n',
)

const blanks = pages.length
console.log(`books ${books.map((b) => `${b.id}(${b.chapters})`).join(', ')} · pages ${blanks} · lexicon ${Object.keys(lexicon).length}`)
console.log('levels', [1, 2, 3, 4, 5].map((l) => `${l}:${pages.filter((p) => p.lv === l).length}`).join(' '))
