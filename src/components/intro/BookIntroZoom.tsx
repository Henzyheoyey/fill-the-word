import {
  animate,
  easeInOut,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type AnimationPlaybackControls,
} from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useI18n } from '../../lib/i18n'
import type { BookOrder, StudyPage } from '../../lib/study'
import { LangSwitch } from '../common/LangSwitch'
import { Book3D, COVER_RANGE, type BookSize, type BookTab } from './Book3D'
import { PencilFilter, SketchUnderline } from './Sketch'

interface BookIntroProps {
  /** 스크롤로 책이 완전히 펼쳐졌을 때 */
  onOpened: () => void
  /** 훈련 화면에서 '책 덮기'로 돌아온 경우: 펼친 상태에서 시작해 거꾸로 닫힘 */
  returning?: boolean
  /** 펼쳐질 곳: "이어서 읽기 → 요한복음 3장" */
  start: { kind: string; title: string; detail: string }
  /** 책 오른쪽 페이지에 미리 펼쳐 둘 구절 */
  preview: StudyPage | null
  /** 책갈피 (등록된 책) */
  tabs: BookTab[]
  /** 책갈피를 누르면 그 책을 고른 뒤 책이 열림 */
  onPickBook: (id: string) => void
  order: BookOrder
  onOrder: (order: BookOrder) => void
}

/** 스크롤 트랙 길이 (뷰포트 높이 배수) */
const TRACK_VH = 420
const OPEN_AT = 0.985
/** 첫 자세(살짝 기울어 선 책)에서 정면으로 돌아오는 구간 */
const SETTLE_END = 0.3

interface StageSize extends BookSize {
  zoom: number
  /** 첫 화면에서 책의 위치 (화면 가운데 기준) — 크게, 그래도 책 전체가 화면 안에 */
  rest: { x: number; y: number }
  /** 좁은 화면: 글을 책 위아래로 */
  stacked: boolean
}

/** 좁은 화면 아래쪽 '스크롤하면 펼쳐집니다' 자리 */
const CUE_SPACE = 64
/** 책 아래로 늘어진 리본까지 친 높이 배수 */
const RIBBON_TAIL = 1.15

/** textBottom: 좁은 화면에서 책 위에 놓인 글 덩어리의 아래 끝 (px) */
function computeSize(textBottom = 0): StageSize {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const stacked = vw < 860
  // 넓은 화면: 책 높이 = 화면의 75% (위아래 모두 화면 안)
  // 좁은 화면: 글 아래 남은 자리를 책이 꽉 채움 (아래엔 스크롤 안내 자리)
  const room = vh - textBottom - 20 - CUE_SPACE
  const W = Math.round(
    stacked ? Math.max(Math.min(vw * 0.84, 380, room / (1.4 * RIBBON_TAIL)), 180) : Math.min(vw * 0.36, (vh * 0.75) / 1.4, 620),
  )
  const H = Math.round(W * 1.4)
  const D = Math.round(W * 0.13)
  // 오른쪽 페이지가 화면을 가득 채울 만큼 확대 (데스크톱은 상한)
  const zoom = Math.min(Math.max(vw / (W - 5), vh / (H - 6)) * 1.04, 3.4)
  // 넓은 화면: 위아래 가운데보다 살짝 위 (아래 리본 자리)
  // 좁은 화면: 글과 스크롤 안내 사이 가운데
  const top = stacked ? textBottom + 20 + Math.max(0, (room - H * RIBBON_TAIL) / 2) : (vh - H) * 0.38
  const rest = {
    x: stacked ? -W * 0.1 : vw * 0.33 - vw / 2,
    y: top + H / 2 - vh / 2,
  }
  return { W, H, D, zoom, stacked, rest }
}

export function BookIntroZoom({ onOpened, returning = false, start, preview, tabs, onPickBook }: BookIntroProps) {
  const { t } = useI18n()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [linkHover, setLinkHover] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLSpanElement>(null)
  /** '이어서 읽기' 제목 → 빨간 리본 책갈피를 가리키는 손그림 화살표 */
  const [pointer, setPointer] = useState<{ d: string; head: string } | null>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<StageSize>(computeSize)
  const armed = useRef(!returning)
  const autoScroll = useRef<AnimationPlaybackControls | null>(null)

  // 좁은 화면은 글 덩어리 높이를 재서 그 아래 남은 자리에 책을 맞춤
  useLayoutEffect(() => {
    const fit = () => {
      const el = textRef.current
      setSize(computeSize(el ? el.offsetTop + el.offsetHeight : 0))
    }
    fit()
    void document.fonts?.ready.then(fit)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
    // 넓은↔좁은 배치가 바뀌면 바뀐 글 덩어리로 다시 잼
  }, [size.stacked])

  const { scrollYProgress } = useScroll({ container: scrollRef })
  // 스크롤 값에 약간의 관성을 더해 책장이 부드럽게 따라오도록
  const p = useSpring(scrollYProgress, { stiffness: 140, damping: 32, mass: 0.35, restDelta: 0.0005 })
  // '책 덮기'로 돌아올 때는 첫 렌더부터 펼친 상태(p=1)로 그림.
  // 레이아웃 이펙트에서만 맞추면 첫 프레임은 닫힌 책(p=0)으로 그려져 잠깐 비침
  const primed = useRef(false)
  if (returning && !primed.current) {
    primed.current = true
    p.jump(1)
  }
  // 표지가 살짝 들린 각도 (마우스를 올리면 조금 더)
  const ajar = useSpring(7, { stiffness: 120, damping: 14 })

  useMotionValueEvent(p, 'change', (v) => {
    if (!armed.current) {
      if (v < 0.9) armed.current = true
      return
    }
    if (v >= OPEN_AT) {
      armed.current = false
      onOpened()
    }
  })

  const stopAuto = useCallback(() => {
    autoScroll.current?.stop()
    autoScroll.current = null
  }, [])

  const scrollTo = useCallback(
    (target: 'end' | 'start', duration: number) => {
      const el = scrollRef.current
      if (!el) return
      stopAuto()
      const max = el.scrollHeight - el.clientHeight
      autoScroll.current = animate(el.scrollTop, target === 'end' ? max : 0, {
        duration,
        ease: [0.6, 0.02, 0.3, 1],
        onUpdate: (v) => {
          el.scrollTop = v
        },
      })
    },
    [stopAuto],
  )

  const openBook = useCallback(() => scrollTo('end', 3), [scrollTo])

  // 화살표: 제목과 빨간 책갈피의 실제 화면 위치를 재서 그 사이를 잇는 곡선
  useEffect(() => {
    const measure = () => {
      const stage = stageRef.current?.getBoundingClientRect()
      const title = titleRef.current?.getBoundingClientRect()
      const tab = stageRef.current?.querySelector('.side-ribbon')?.getBoundingClientRect()
      if (!stage || !title || !tab) return setPointer(null)
      const ty = (tab.top + tab.bottom) / 2 - stage.top
      let sx: number, sy: number, ex: number, ey: number, c1x: number, c1y: number, c2x: number, c2y: number
      if (tab.right < title.left) {
        // 책갈피가 왼쪽(넓은 화면): 제목 왼쪽에서 출발해 책갈피 오른쪽 끝으로
        sx = title.left - stage.left - 18
        sy = (title.top + title.bottom) / 2 - stage.top
        ex = tab.right - stage.left + 14
        ey = ty
        c1x = sx - (sx - ex) * 0.45
        c1y = sy
        c2x = ex + (sx - ex) * 0.25
        c2y = ey + (sy - ey) * 0.15
      } else {
        // 책갈피가 아래(좁은 화면): 제목 오른쪽에서 탭들 바깥 여백으로 내려와 리본 끝으로 꺾어 들어감
        const tabsRight = Math.max(
          ...Array.from(stageRef.current!.querySelectorAll('.sketch-tab'), (el) => el.getBoundingClientRect().right),
        )
        const margin = Math.min(stage.width - 8, tabsRight - stage.left + 12)
        sx = title.right - stage.left + 14
        sy = (title.top + title.bottom) / 2 - stage.top
        ex = tab.right - stage.left + 7
        ey = ty
        c1x = margin
        c1y = sy
        c2x = margin + 6
        c2y = ey
      }
      // 화살촉: 끝점에서 들어오는 방향의 반대로 두 획
      const ang = Math.atan2(ey - c2y, ex - c2x)
      const wing = (a: number) => `${ex - 13 * Math.cos(ang + a)} ${ey - 13 * Math.sin(ang + a)}`
      setPointer({
        d: `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`,
        head: `M ${wing(0.5)} L ${ex} ${ey} L ${wing(-0.5)}`,
      })
    }
    const raf = requestAnimationFrame(measure)
    const late = window.setTimeout(measure, 600)
    void document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(late)
      window.removeEventListener('resize', measure)
    }
  }, [size, start.title, tabs])

  // '책 덮기'로 돌아왔을 때: 펼친 상태로 시작 → 거꾸로 닫힘
  useLayoutEffect(() => {
    if (!returning) return
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
    p.jump(1)
    const id = window.setTimeout(() => scrollTo('start', 2.6), 450)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 사용자가 직접 스크롤하면 자동 스크롤 중단, Enter로 펼치기
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const cancel = () => stopAuto()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) openBook()
    }
    el.addEventListener('wheel', cancel, { passive: true })
    el.addEventListener('touchstart', cancel, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      el.removeEventListener('wheel', cancel)
      el.removeEventListener('touchstart', cancel)
      window.removeEventListener('keydown', onKey)
      stopAuto()
    }
  }, [openBook, stopAuto])

  const { W, H, zoom, rest, stacked } = size

  // ── 스크롤 진행도 → 장면 ──
  const textOpacity = useTransform(p, [0, 0.08], [1, 0])
  const textVisibility = useTransform(p, (v) => (v > 0.1 ? 'hidden' : 'visible'))
  const rightX = useTransform(p, [0, 0.12], [0, 36])
  const glow = useTransform(p, [0, 0.5], [1, 0.4])

  // 첫 자리(왼쪽 아래로 크게) → 가운데로 오면서 똑바로
  const restX = useTransform(p, [0, SETTLE_END], [rest.x, 0], { ease: easeInOut })
  const restY = useTransform(p, [0, SETTLE_END], [rest.y, 0], { ease: easeInOut })

  // 정면에 가깝게 서 있다가 똑바로
  const rotateX = useTransform(p, [0, 0.32], [9, 0])
  const rotateY = useTransform(p, [0, 0.32], [-20, 0])

  // 표지가 열리며 펼친 면이 중앙으로 → 줌인 직전 오른쪽 페이지를 다시 중앙으로
  const shiftX = useTransform(p, [0, COVER_RANGE[0], COVER_RANGE[1], 0.62, 0.9], [0, 0, W / 2, W / 2, 0], {
    ease: easeInOut,
  })
  const shiftY = useTransform(p, [0, 0.6, 0.92], [0, 0, H * 0.17], { ease: easeInOut })
  const scale = useTransform(p, [0.6, 0.92], [1, zoom], { ease: easeInOut })

  const leftShadow = useTransform(p, COVER_RANGE, [0, 1])
  const paperOverlay = useTransform(p, [0.84, 0.97], [0, 1])

  // 넓은 화면: 책(+책갈피) 오른쪽에 글 한 줄기
  const columnStyle: CSSProperties = { left: `calc(50% + ${rest.x + W / 2 + W * 0.14 + Math.max(48, W * 0.14)}px)` }

  /** 이어 읽기 → 요한복음 3장 (글 자체가 버튼) */
  const resume = (
    <button
      type="button"
      onClick={openBook}
      onPointerEnter={() => setLinkHover(true)}
      onPointerLeave={() => setLinkHover(false)}
      onFocus={() => setLinkHover(true)}
      onBlur={() => setLinkHover(false)}
      className={`group pointer-events-auto flex flex-col outline-none ${stacked ? 'items-center text-center' : 'items-start text-left'}`}
    >
      <span className={`pen -rotate-2 text-[1.3rem] leading-none text-ember sm:text-[1.45rem] ${stacked ? '' : 'pl-1'}`}>{start.kind}</span>
      <span className="mt-2 flex items-center gap-3 font-ko text-[clamp(1.4rem,1.05rem+1.1vw,2.05rem)] font-bold tracking-[0.02em] text-[#f3e8d2]">
        <span ref={titleRef} className="relative whitespace-nowrap">
          {start.title}
          <SketchUnderline active={linkHover} color="text-ember" className="-bottom-2.5 h-3" />
        </span>
      </span>
      <span className="mt-3.5 font-display text-[0.85rem] text-[#e9dcc2]/45 lining-nums">{start.detail}</span>
    </button>
  )

  const lines = (
    <p className={`font-ko text-[0.92rem] leading-[1.95] text-[#e9dcc2]/70 ${stacked ? 'text-center text-[0.85rem]' : ''}`}>
      {t('intro.short1')}
      <br />
      {t('intro.short2')}
    </p>
  )

  /** 로그인 전: 기록은 이 브라우저에만 */
  const saveNote = (
    <p
      className={`pointer-events-auto flex gap-2 break-keep font-ko text-[0.72rem] leading-[1.6] text-[#e9dcc2]/40 ${
        stacked ? 'max-w-[18rem] justify-center text-center' : ''
      }`}
    >
      {!stacked && <span aria-hidden className="mt-[0.55em] h-px w-3 shrink-0 bg-[#e9dcc2]/30" />}
      {t('storage.localOnly')}
    </p>
  )

  return (
    <motion.div
      className="fixed inset-0"
      initial={{ opacity: returning ? 0 : 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.7, ease: 'easeOut' } }}
    >
      <div
        ref={scrollRef}
        className="no-scrollbar focus-bg fixed inset-0 overflow-x-hidden overflow-y-auto overscroll-none"
        aria-label={t('intro.scrollCue')}
      >
        <div className="relative" style={{ height: `${TRACK_VH}vh` }}>
          <div ref={stageRef} className="sticky top-0 h-[100dvh] w-full overflow-hidden">
            <PencilFilter />
            {/* 책 아래 바닥: 빛이 고인 자리 */}
            <motion.div
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-[50%]"
              style={{
                top: `calc(50% + ${H / 2 + rest.y - H * 0.08}px)`,
                marginLeft: rest.x,
                width: W * 3.2,
                height: H * 0.5,
                background: 'radial-gradient(closest-side, rgba(240,190,130,0.16), transparent)',
                opacity: glow,
              }}
            />

            {/* 장면: 책 */}
            <motion.div className="absolute inset-0 flex items-center justify-center" style={{ scale }}>
              <motion.div className="relative" style={{ x: restX, y: restY }}>
                <motion.div className="relative" style={{ x: shiftX, y: shiftY }}>
                  {/* 그림자 (3D 맥락 밖에 두어 책 뒤에 깔리도록) */}
                  <div
                    className="absolute rounded-[50%] bg-black/55 blur-xl"
                    style={{ left: W * 0.06, top: H * 0.93, width: W * 1.0, height: H * 0.1 }}
                  />
                  <div
                    className="hatch-shadow rough absolute opacity-70"
                    style={{ left: W * 0.02, top: H * 0.88, width: W * 1.2, height: H * 0.2 }}
                  />
                  <motion.div
                    className="absolute rounded-[50%] bg-black/45 blur-xl"
                    style={{
                      left: -W,
                      top: H * 0.93,
                      width: W,
                      height: H * 0.1,
                      scaleX: leftShadow,
                      originX: 1,
                    }}
                  />
                  <div style={{ perspective: 2200 }}>
                    <motion.div
                      role="button"
                      tabIndex={0}
                      onClick={openBook}
                      onHoverStart={() => ajar.set(16)}
                      onHoverEnd={() => ajar.set(7)}
                      aria-label={`${t('intro.open')} · ${start.title}`}
                      className="preserve-3d relative block cursor-pointer outline-none"
                      style={{ rotateX, rotateY }}
                    >
                      <Book3D
                        progress={p}
                        size={size}
                        preview={preview}
                        ajar={ajar}
                        tabs={tabs}
                        sideRibbon
                        onTab={(id) => {
                          onPickBook(id)
                          openBook()
                        }}
                      />
                    </motion.div>
                  </div>
                </motion.div>
              </motion.div>
            </motion.div>

            {/* 글: 소개 · 저장 안내 → 이어서 읽기 (넓은 화면은 책 오른쪽, 좁은 화면은 책 위) */}
            <motion.div
              ref={textRef}
              className={
                stacked
                  ? 'pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center px-6 pt-[max(2rem,calc(env(safe-area-inset-top)+1rem))]'
                  : 'pointer-events-none absolute top-1/2 flex w-[min(24rem,calc(100vw-2rem))] -translate-y-1/2 flex-col items-start'
              }
              style={{ ...(stacked ? {} : columnStyle), opacity: textOpacity, x: rightX, visibility: textVisibility }}
            >
              <div className={`flex flex-col ${stacked ? 'items-center gap-3' : 'gap-7'}`}>
                {lines}
                {saveNote}
              </div>
              <div className={stacked ? 'mt-7' : 'mt-14'}>{resume}</div>
            </motion.div>

            {/* 스크롤 안내: 화면 아래쪽 (넓은 화면은 글 줄기에 맞춰, 좁은 화면은 가운데) */}
            <motion.div
              className={`pointer-events-none absolute ${
                stacked ? 'inset-x-0 bottom-[max(1.4rem,env(safe-area-inset-bottom))] flex justify-center' : 'bottom-[8vh]'
              }`}
              style={{ ...(stacked ? {} : columnStyle), opacity: textOpacity, x: rightX, visibility: textVisibility }}
            >
              <div className="flex items-center gap-3">
                <motion.span
                  className="block h-px w-8 origin-left bg-[#e9dcc2]/35"
                  animate={{ scaleX: [0.3, 1, 0.3] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  aria-hidden
                />
                <span className="pen text-[1.05rem] leading-none text-[#e9dcc2]/55">
                  {t('intro.scrollCue')}
                  {!stacked && <span> · {t('intro.tabHint')}</span>}
                </span>
              </div>
            </motion.div>

            {/* 이어서 읽기 → 빨간 책갈피 */}
            {pointer && (
              <motion.svg
                className="rough pointer-events-none absolute inset-0 h-full w-full overflow-visible text-[#e9dcc2]/55"
                style={{ opacity: textOpacity, visibility: textVisibility }}
                fill="none"
                aria-hidden
              >
                <motion.path
                  key={pointer.d}
                  d={pointer.d}
                  stroke="currentColor"
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.9, delay: 0.5, ease: 'easeInOut' }}
                />
                <motion.path
                  key={pointer.head}
                  d={pointer.head}
                  stroke="currentColor"
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.3, delay: 1.35, ease: 'easeOut' }}
                />
              </motion.svg>
            )}

            {/* 화면 언어 = 학습 방향 (오른쪽 위) */}
            <motion.div
              className="absolute top-[max(1rem,calc(env(safe-area-inset-top)+0.5rem))] right-5 sm:top-6 sm:right-8"
              style={{ opacity: textOpacity, visibility: textVisibility }}
            >
              <LangSwitch tone="dark" />
            </motion.div>

            {/* 종이 색으로 전환 → 훈련 화면과 이어짐 */}
            <motion.div className="paper-bg pointer-events-none absolute inset-0" style={{ opacity: paperOverlay }} />
          </div>
        </div>
      </div>
    </motion.div>
  )
}
