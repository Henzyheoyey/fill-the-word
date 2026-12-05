import { motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion'
import { useMemo } from 'react'
import { useI18n } from '../../lib/i18n'
import type { StudyPage } from '../../lib/study'

export interface BookSize {
  W: number
  H: number
  D: number
}

/** 책 앞마구리에 꽂힌 엄지 색인(책갈피) */
export interface BookTab {
  id: string
  /** 탭에 새길 약자 (창, 요) */
  short: string
  /** 마우스를 올리면 펼쳐지는 글 */
  label: string
  /** 성경 66권 중 위치 (1부터) → 탭 높이 */
  canon: number
  active?: boolean
}

interface Book3DProps {
  progress: MotionValue<number>
  size: BookSize
  preview: StudyPage | null
  /** 닫힌 상태에서 표지가 살짝 들린 각도 */
  ajar?: MotionValue<number>
  tabs?: BookTab[]
  onTab?: (id: string) => void
  /** 앞마구리로 짧게 삐져나온 빨간 리본 책갈피 (고른 책 탭 바로 아래 틈) */
  sideRibbon?: boolean
}

const LEAVES = 4
/** 앞표지가 열리는 구간 */
export const COVER_RANGE: [number, number] = [0.1, 0.46]
const leafRange = (i: number): [number, number] => [0.2 + i * 0.055, 0.5 + i * 0.05]

/** 각도 → 표면 음영 (90°에서 가장 어둡게) */
const shadeFront = (deg: number) => Math.min(Math.sin((Math.abs(deg) * Math.PI) / 180), 1) * (Math.abs(deg) < 90 ? 0.9 : 0)
const shadeBack = (deg: number) => (Math.abs(deg) > 90 ? Math.sin((Math.abs(deg) * Math.PI) / 180) * 0.8 : 0)

/**
 * 책갈피 높이: 성경 66권 중 위치(canon)대로, 단 이웃한 책(시편·잠언, 누가·요한)은
 * 겹치지 않게 아래로 밀고, 맨 아래를 넘으면 다시 위로 당김
 */
function layoutTabs(tabs: BookTab[], H: number, tabH: number) {
  const gap = tabH * 1.12
  const minTop = H * 0.05
  const maxTop = H * 0.93 - tabH
  const order = tabs.map((t, i) => ({ i, top: H * (0.07 + ((t.canon - 1) / 65) * 0.8) })).sort((a, b) => a.top - b.top)
  for (let k = 0; k < order.length; k++) {
    const prev = order[k - 1]
    order[k].top = Math.max(order[k].top, prev ? prev.top + gap : minTop)
  }
  for (let k = order.length - 1; k >= 0; k--) {
    const next = order[k + 1]
    order[k].top = Math.min(order[k].top, next ? next.top - gap : maxTop)
  }
  const tops: number[] = []
  for (const o of order) tops[o.i] = o.top
  return tops
}

export function Book3D({ progress, size, preview, ajar, tabs = [], onTab, sideRibbon }: Book3DProps) {
  const tabH = size.H * 0.078
  const tabTops = useMemo(() => layoutTabs(tabs, size.H, tabH), [tabs, size.H, tabH])
  // 리본 높이: 고른 탭과 그 아래 탭 사이 틈의 가운데 (맨 아래 탭이면 위쪽 틈)
  const ribbonY = useMemo(() => {
    if (!sideRibbon || !tabs.length) return null
    const sorted = tabs.map((t, i) => ({ top: tabTops[i], active: t.active })).sort((a, b) => a.top - b.top)
    const k = Math.max(0, sorted.findIndex((t) => t.active))
    const below = sorted[k + 1]
    if (below) return (sorted[k].top + tabH + below.top) / 2
    const above = sorted[k - 1]
    return above ? (above.top + tabH + sorted[k].top) / 2 : sorted[k].top + tabH * 1.6
  }, [sideRibbon, tabs, tabTops, tabH])
  const { W, H, D } = size
  // 표지가 책장보다 3px 정도만 튀어나오도록 (실제 책의 '꼬리')
  const pageW = W - 5
  const pageH = H - 6

  const coverOpen = useTransform(progress, COVER_RANGE, [0, 1], { clamp: true })
  const zero = useMotionValue(0)
  const rest = ajar ?? zero
  // 들린 각도에서 시작해 완전히 넘어감
  const coverDeg = useTransform([coverOpen, rest], ([o, a]: number[]) => -a + (-180 + a) * o)
  // 펼치기 시작하면 책갈피는 사라짐
  const tabsOpacity = useTransform(progress, [0, 0.05], [1, 0])
  const tabsPointer = useTransform(progress, (v) => (v > 0.03 ? 'none' : 'auto'))
  const coverTransform = useTransform(coverDeg, (d) => `rotateY(${d}deg) translateZ(3px)`)
  const coverFrontShade = useTransform(coverDeg, shadeFront)
  const coverBackShade = useTransform(coverDeg, shadeBack)

  return (
    <div className="preserve-3d relative text-left" style={{ width: W, height: H }}>
      {/* 뒤표지 */}
      <div
        className="sketch-cover absolute rounded-[3px_7px_7px_3px]"
        style={{ left: 0, top: 0, width: W, height: H, transform: `translateZ(${-D - 2}px)` }}
      >
        <div className="ink-line rough absolute inset-0 rounded-[3px_7px_7px_3px]" />
      </div>
      {/* 책 단면 (금박) — 오른쪽, 아래 */}
      <div
        className="sketch-edge-x absolute"
        style={{
          left: W - 3,
          top: 3,
          width: D,
          height: pageH,
          transformOrigin: 'left center',
          transform: 'rotateY(90deg)',
        }}
      >
        <div className="ink-line rough absolute inset-0" />
      </div>
      <div
        className="sketch-edge-y absolute"
        style={{
          left: 2,
          top: H - 3,
          width: pageW,
          height: D,
          transformOrigin: 'top center',
          transform: 'rotateX(-90deg)',
        }}
      >
        <div className="ink-line rough absolute inset-0" />
      </div>
      {/* 리본 책갈피 (아래로 늘어진 것 — 옆 리본을 쓰면 생략) */}
      {!sideRibbon && (
        <div
          className="pencil-fill rough absolute"
          style={{
            left: W * 0.62,
            top: H - 8,
            width: Math.max(8, W * 0.035),
            height: H * 0.17,
            transform: `translateZ(${-D * 0.45}px)`,
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)',
          }}
        />
      )}

      {/* 옆으로 짧게 나온 리본 책갈피: 읽던 자리 */}
      {ribbonY !== null && (
        <motion.div
          className="side-ribbon pencil-fill rough absolute"
          style={{
            left: W - 6,
            top: ribbonY - Math.max(7, tabH * 0.2) / 2,
            width: W * 0.085,
            height: Math.max(7, tabH * 0.2),
            transform: `translateZ(${-D * 0.35}px)`,
            clipPath: 'polygon(0 0, 100% 0, 82% 50%, 100% 100%, 0 100%)',
            opacity: tabsOpacity,
          }}
        />
      )}

      {/* 엄지 색인: 책장 사이에 꽂혀 앞마구리 밖으로 나온 가죽 탭 */}
      {tabs.map((tab, i) => (
        <motion.div
          key={tab.id}
          className="absolute"
          style={{
            left: W - 5,
            top: tabTops[i],
            height: tabH,
            transform: `translateZ(${-D * 0.5}px)`,
            opacity: tabsOpacity,
            pointerEvents: tabsPointer,
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onTab?.(tab.id)
            }}
            aria-label={tab.label}
            className="sketch-tab group flex h-full items-center rounded-r-full pr-[0.6em] pl-[0.75em] outline-none"
            style={{ fontSize: W / 17 }}
            data-active={tab.active || undefined}
          >
            <span className="font-ko leading-none font-bold">{tab.short}</span>
            <span className="block max-w-0 overflow-hidden whitespace-nowrap transition-[max-width] duration-500 ease-out group-hover:max-w-[10em] group-focus-visible:max-w-[10em]">
              <span className="pen block pl-[0.5em] text-[0.85em] leading-none">{tab.label}</span>
            </span>
          </button>
        </motion.div>
      ))}

      {/* 오른쪽 페이지 = 곧 펼쳐질 장 */}
      <div className="absolute overflow-hidden" style={{ left: 2, top: 3, width: pageW, height: pageH }}>
        <RightPage width={pageW} preview={preview} />
      </div>

      {/* 넘어가는 책장들 */}
      {Array.from({ length: LEAVES }, (_, i) => (
        <Leaf key={i} index={i} progress={progress} width={pageW} height={pageH} />
      ))}

      {/* 앞표지 */}
      <motion.div
        className="preserve-3d absolute"
        style={{
          left: 0,
          top: 0,
          width: W,
          height: H,
          transformOrigin: 'left center',
          transform: coverTransform,
        }}
      >
        <div className="backface-hidden absolute inset-0 overflow-hidden rounded-[4px_8px_8px_4px]">
          <CoverFront width={W} />
          <motion.div className="hatch absolute inset-0" style={{ opacity: coverFrontShade }} />
        </div>
        <div
          className="backface-hidden absolute inset-0 overflow-hidden rounded-[8px_4px_4px_8px]"
          style={{ transform: 'rotateY(180deg)' }}
        >
          <div className="sketch-endpaper absolute inset-0" />
          <div className="cross-hatch absolute inset-[7%] opacity-25" />
          <div className="hatch absolute inset-y-0 right-0 w-[10%] opacity-70" />
          <div className="ink-line rough absolute inset-0 rounded-[7px_3px_3px_7px]" />
          <motion.div className="hatch absolute inset-0" style={{ opacity: coverBackShade }} />
        </div>
      </motion.div>
    </div>
  )
}

function Leaf({
  index,
  progress,
  width,
  height,
}: {
  index: number
  progress: MotionValue<number>
  width: number
  height: number
}) {
  const deg = useTransform(progress, leafRange(index), [0, -180], { clamp: true })
  // 닫힌 상태에서는 위쪽부터 쌓이고, 넘어간 뒤에는 마지막 장이 맨 위에 오도록 회전 후 z 이동
  const z = 2.2 - index * 0.5
  const transform = useTransform(deg, (d) => `rotateY(${d}deg) translateZ(${z}px)`)
  const frontShade = useTransform(deg, (d) => shadeFront(d) * 0.6)
  const backShade = useTransform(deg, (d) => shadeBack(d) * 0.6)
  const isLast = index === LEAVES - 1

  return (
    <motion.div
      className="preserve-3d absolute"
      style={{ left: 2, top: 3, width, height, transformOrigin: 'left center', transform }}
    >
      <div className="paper-bg backface-hidden absolute inset-0 overflow-hidden">
        <FillerPage width={width} side="right" />
        <div className="rough absolute inset-0 border border-ink/70" />
        <motion.div className="hatch absolute inset-0" style={{ opacity: frontShade }} />
      </div>
      <div className="paper-bg backface-hidden absolute inset-0 overflow-hidden" style={{ transform: 'rotateY(180deg)' }}>
        <FillerPage width={width} side="left" heading={isLast} />
        <div className="rough absolute inset-0 border border-ink/70" />
        <motion.div className="hatch absolute inset-0" style={{ opacity: backShade }} />
      </div>
    </motion.div>
  )
}

function CoverFront({ width }: { width: number }) {
  const { t } = useI18n()
  return (
    <div className="sketch-cover absolute inset-0 text-ink" style={{ fontSize: width / 18 }}>
      {/* 책등 쪽 경첩: 빗금 */}
      <div className="hatch-dense rough absolute inset-y-0 left-0 w-[8%] opacity-80" />
      <div className="rough absolute inset-y-0 left-[8%] w-0 border-l-[1.5px] border-ink/80" />
      {/* 아래쪽 모서리 음영 */}
      <div
        className="hatch absolute inset-0 opacity-50"
        style={{
          WebkitMaskImage: 'linear-gradient(160deg, transparent 55%, #000)',
          maskImage: 'linear-gradient(160deg, transparent 55%, #000)',
        }}
      />
      {/* 겉테두리 + 이중 테 */}
      <div className="ink-line rough absolute inset-0 rounded-[3px_7px_7px_3px]" />
      <div className="rough absolute inset-[6%] left-[14%] border-[1.2px] border-ink/75" />
      <div className="rough absolute inset-[7.6%] left-[15.6%] border-[0.8px] border-ink/45" />
      <div className="absolute inset-0 left-[8%] flex flex-col items-center justify-center gap-[0.9em]">
        {/* 윤곽선으로 그린 십자가 */}
        <svg viewBox="0 0 40 56" className="rough w-[2.1em] overflow-visible" aria-hidden>
          <path
            d="M17 2h6v14h15v6H23v32h-6V22H2v-6h15z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M19 6v46M20.5 6v46" stroke="currentColor" strokeWidth="0.6" opacity="0.45" />
        </svg>
        <div className="font-ko text-[1.55em] font-bold tracking-[0.18em]">{t('intro.cover.title')}</div>
        <div className="smallcaps text-[0.62em] font-semibold text-ink-soft">{t('intro.cover.subtitle')}</div>
      </div>
      <div className="smallcaps absolute inset-x-0 bottom-[11%] left-[8%] text-center text-[0.45em] text-ink-soft">
        Old &amp; New Testament
      </div>
    </div>
  )
}

/** 줌인될 오른쪽 페이지 — 곧 펼쳐질 구절을 훈련 화면의 축소판처럼 미리 보여 줌 */
function RightPage({ width, preview }: { width: number; preview: StudyPage | null }) {
  const blank = (len: number, key: string) => (
    <span
      key={key}
      className="inline-block border-b border-ink/40 align-baseline"
      style={{ width: `${Math.max(len, 3) * 0.5}em`, height: '0.9em' }}
    />
  )
  return (
    <div className="paper-bg absolute inset-0" style={{ fontSize: width / 21 }}>
      <div className="absolute inset-y-0 left-0 w-[16%]" style={{ background: 'linear-gradient(90deg, rgba(60,38,18,0.22), transparent)' }} />
      <div className="absolute inset-0 overflow-hidden px-[9%] pt-[8%] pb-[6%] text-ink">
        {preview ? (
          <>
            <div className="smallcaps text-center text-[0.5em] text-gold">
              {preview.bookName.target} {preview.reference}
            </div>
            <div className="mt-[0.4em] flex items-center justify-center gap-[0.5em]">
              <span className="h-px flex-1 bg-gold/40" />
              <span className={`${preview.lang.native === 'ko' ? 'font-ko' : 'font-display'} text-[0.7em] text-ink-soft`}>{preview.bookName.native}</span>
              <span className="h-px flex-1 bg-gold/40" />
            </div>
            <div className="mt-[0.5em] font-display text-[2.6em] leading-none font-semibold text-rubric lining-nums">
              {preview.chapter}
            </div>
            <p className={`${preview.lang.target === 'ko' ? 'ko-text text-[0.9em] leading-[1.75]' : 'scripture text-[1em] leading-[1.6]'} mt-[0.35em]`}>
              {preview.target.map((v) => (
                <span key={v.verse}>
                  <span className="verse-num">{v.verse}</span>
                  {v.tokens.map((tok, i) => (tok.kind === 'text' ? <span key={i}>{tok.value}</span> : blank(tok.answer.length * (preview.lang.target === 'ko' ? 2 : 1), tok.id)))}{' '}
                </span>
              ))}
            </p>
            <div className="my-[0.55em] text-center text-[0.6em] text-gold">❦</div>
            <p className={`${preview.lang.native === 'ko' ? 'ko-text text-[0.7em] leading-[1.85]' : 'scripture text-[0.75em] leading-[1.6]'} text-ink-soft`}>
              {preview.native.map((v) => (
                <span key={v.verse}>
                  <span className="verse-num">{v.verse}</span>
                  {v.text}{' '}
                </span>
              ))}
            </p>
            <div className="bible-columns mt-[0.9em] h-[30%] text-[0.7em]" />
          </>
        ) : (
          <div className="bible-columns h-[84%] text-[0.7em]" />
        )}
      </div>
    </div>
  )
}

function FillerPage({ width, side, heading }: { width: number; side: 'left' | 'right'; heading?: boolean }) {
  return (
    <div className="absolute inset-0" style={{ fontSize: width / 21 }}>
      <div
        className="absolute inset-y-0 w-[16%]"
        style={{
          [side === 'right' ? 'left' : 'right']: 0,
          background: `linear-gradient(${side === 'right' ? 90 : 270}deg, rgba(60,38,18,0.22), transparent)`,
        }}
      />
      <div className="absolute inset-0 px-[10%] pt-[9%]">
        {heading ? (
          <>
            <div className="bible-columns mt-[0.8em] h-[62%] text-[0.7em]" />
            <div className="mt-[0.8em] text-center text-[0.7em] text-gold">✠</div>
          </>
        ) : (
          <div className="bible-columns h-[84%] text-[0.7em]" />
        )}
      </div>
    </div>
  )
}
