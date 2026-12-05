import { motion } from 'framer-motion'

/** 잉크 선을 손으로 그은 듯 떨리게 하는 SVG 필터 (.rough 클래스가 참조) */
export function PencilFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <filter id="pencil" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  )
}

/** 손으로 그린 화살표 (처음 보일 때 그어짐) */
export function SketchArrow({ className = '', delay = 0.4 }: { className?: string; delay?: number }) {
  return (
    <svg viewBox="0 0 64 20" className={`rough overflow-visible ${className}`} fill="none" aria-hidden>
      <motion.path
        d="M2 11.5c9-1.6 20-2.4 31-1.9 8 .3 15 .9 26 .2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.7, delay, ease: 'easeInOut' }}
      />
      <motion.path
        d="M50 3.5c3.2 2.4 6.4 4.4 9.6 6.3-3.6 1.7-7 3.9-10.2 6.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, delay: delay + 0.6, ease: 'easeOut' }}
      />
    </svg>
  )
}

/** 글자 아래 색연필 밑줄 (active일 때만 왼쪽부터 그어짐, 평소엔 보이지 않음) */
export function SketchUnderline({
  active,
  className = '',
  color = 'text-pencil',
}: {
  active: boolean
  className?: string
  color?: string
}) {
  return (
    <svg
      viewBox="0 0 200 12"
      preserveAspectRatio="none"
      className={`rough pointer-events-none absolute left-[-3%] w-[106%] overflow-visible ${color} ${className}`}
      fill="none"
      aria-hidden
    >
      <motion.path
        d="M3 8.5C40 5 90 4.2 130 5.2c22 .5 44 1.6 67 .8"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={false}
        animate={{ pathLength: active ? 1 : 0, opacity: active ? 1 : 0 }}
        transition={{
          pathLength: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
          opacity: { duration: active ? 0.1 : 0.35 },
        }}
      />
    </svg>
  )
}
