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
import { OrderSwitch } from '../study/ChapterPicker'
import { Book3D, COVER_RANGE, type BookSize, type BookTab } from './Book3D'
import { PencilFilter, SketchArrow, SketchUnderline } from './Sketch'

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
  /** 첫 화면에서 책의 세로 위치 (화면 가운데 기준) */
  rest: { y: number }
  /** 좁은 화면: 글을 책 위아래로 */
  stacked: boolean
}

function computeSize(): StageSize {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const stacked = vw < 860
  // 첫 화면의 크기 그대로 펼치고 확대 (따로 키우면 책을 덮을 때 한 번 더 줌인되어 보임)
  const W = Math.round(
    stacked ? Math.min(vw * 0.58, 320, (vh * 0.42) / 1.4) : Math.min(vw * 0.3, 400, (vh * 0.54) / 1.4),
  )
  const H = Math.round(W * 1.4)
  const D = Math.round(W * 0.13)
  // 오른쪽 페이지가 화면을 가득 채울 만큼 확대 (데스크톱은 상한)
  const zoom = Math.min(Math.max(vw / (W - 5), vh / (H - 6)) * 1.04, 3.4)
  return { W, H, D, zoom, stacked, rest: { y: stacked ? -vh * 0.045 : -vh * 0.015 } }
}

export function BookIntro({ onOpened, returning = false, start, preview, tabs, onPickBook, order, onOrder }: BookIntroProps) {
  const { t } = useI18n()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [linkHover, setLinkHover] = useState(false)
  const [size, setSize] = useState<StageSize>(computeSize)
  const armed = useRef(!returning)
  const autoScroll = useRef<AnimationPlaybackControls | null>(null)

  useEffect(() => {
    const onResize = () => setSize(computeSize())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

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
  const leftX = useTransform(p, [0, 0.12], [0, -36])
  const rightX = useTransform(p, [0, 0.12], [0, 36])
  const glow = useTransform(p, [0, 0.5], [1, 0.4])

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

  // 넓은 화면: 책 양옆에 글. 책(+책갈피)과 겹치지 않게 간격 계산
  const bookHalf = W / 2
  const sideGap = Math.max(40, W * 0.22)
  const leftStyle: CSSProperties = { right: `calc(50% + ${bookHalf + sideGap}px)` }
  const rightStyle: CSSProperties = { left: `calc(50% + ${bookHalf + W * 0.3 + sideGap}px)` }

  /** 이어 읽기 → 요한복음 3장 (글 자체가 버튼) */
  const resume = (
    <button
      type="button"
      onClick={openBook}
      onPointerEnter={() => setLinkHover(true)}
      onPointerLeave={() => setLinkHover(false)}
      onFocus={() => setLinkHover(true)}
      onBlur={() => setLinkHover(false)}
      className={`group pointer-events-auto flex flex-col outline-none ${stacked ? 'items-center text-center' : 'items-end text-right'}`}
    >
      <span className="pen -rotate-2 text-[1.3rem] leading-none text-ember sm:text-[1.45rem]">{start.kind}</span>
      <span className="mt-2 flex items-center gap-3 font-ko text-[clamp(1.4rem,1.05rem+1.1vw,2.05rem)] font-bold tracking-[0.02em] text-[#f3e8d2]">
        <span className="relative whitespace-nowrap">
          {start.title}
          <SketchUnderline active={linkHover} color="text-ember" className="-bottom-2.5 h-3" />
        </span>
        <SketchArrow className="h-[0.55em] w-[1.7em] text-[#f3e8d2]/80 transition-transform duration-500 group-hover:translate-x-1.5" />
      </span>
      <span className="mt-3.5 font-display text-[0.85rem] text-[#e9dcc2]/45 lining-nums">{start.detail}</span>
    </button>
  )

  const lines = (
    <p className={`font-ko text-[0.92rem] leading-[1.95] text-[#e9dcc2]/70 ${stacked ? 'text-center text-[0.85rem]' : ''}`}>
      {t('intro.line1')}
      <br />
      {t('intro.line2')}
      <br />
      {t('intro.line3')}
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
          <div className="sticky top-0 h-[100dvh] w-full overflow-hidden">
            <PencilFilter />
            {/* 책 아래 바닥: 빛이 고인 자리 */}
            <motion.div
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-[50%]"
              style={{
                top: `calc(50% + ${H / 2 + rest.y - H * 0.08}px)`,
                width: W * 3.2,
                height: H * 0.5,
                background: 'radial-gradient(closest-side, rgba(240,190,130,0.16), transparent)',
                opacity: glow,
              }}
            />

            {/* 장면: 책 */}
            <motion.div className="absolute inset-0 flex items-center justify-center" style={{ scale }}>
              <motion.div className="relative" style={{ y: restY }}>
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

            {stacked ? (
              <>
                {/* 좁은 화면: 위에는 소개 글, 아래에는 이어 읽기와 순서 */}
                <motion.div
                  className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-3 px-6 pt-[max(2.25rem,calc(env(safe-area-inset-top)+1.25rem))]"
                  style={{ opacity: textOpacity, visibility: textVisibility }}
                >
                  {lines}
                  {saveNote}
                </motion.div>
                <motion.div
                  className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-5 px-6 pb-[max(5.75rem,calc(env(safe-area-inset-bottom)+5rem))]"
                  style={{ opacity: textOpacity, visibility: textVisibility }}
                >
                  {resume}
                  <div className="pointer-events-auto">
                    <OrderSwitch order={order} onOrder={onOrder} tone="dark" />
                  </div>
                </motion.div>
              </>
            ) : (
              <>
                {/* 넓은 화면: 왼쪽 이어 읽기 · 가운데 성경 · 오른쪽 소개 글 */}
                <motion.div
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2"
                  style={{ ...leftStyle, opacity: textOpacity, x: leftX, visibility: textVisibility }}
                >
                  {resume}
                </motion.div>
                <motion.div
                  className="pointer-events-none absolute top-1/2 flex max-w-[20rem] -translate-y-1/2 flex-col gap-7"
                  style={{ ...rightStyle, opacity: textOpacity, x: rightX, visibility: textVisibility }}
                >
                  {lines}
                  <div className="pointer-events-auto">
                    <OrderSwitch order={order} onOrder={onOrder} tone="dark" />
                  </div>
                  {saveNote}
                </motion.div>
              </>
            )}

            {/* 화면 언어 = 학습 방향 (오른쪽 위) */}
            <motion.div
              className="absolute top-[max(1rem,calc(env(safe-area-inset-top)+0.5rem))] right-5 sm:top-6 sm:right-8"
              style={{ opacity: textOpacity, visibility: textVisibility }}
            >
              <LangSwitch tone="dark" />
            </motion.div>

            {/* 스크롤 안내: 가운데 아래 */}
            <motion.div
              className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
              style={{ opacity: textOpacity }}
            >
              <span className="pen text-[1.05rem] leading-none text-[#e9dcc2]/55">
                {t('intro.scrollCue')}
                {!stacked && <span> · {t('intro.tabHint')}</span>}
              </span>
              <motion.span
                className="block h-7 w-px origin-top bg-[#e9dcc2]/35"
                animate={{ scaleY: [0.3, 1, 0.3] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                aria-hidden
              />
            </motion.div>

            {/* 종이 색으로 전환 → 훈련 화면과 이어짐 */}
            <motion.div className="paper-bg pointer-events-none absolute inset-0" style={{ opacity: paperOverlay }} />
          </div>
        </div>
      </div>
    </motion.div>
  )
}
