import { motion } from 'framer-motion'

const letterVariants = {
  hidden: { opacity: 0, filter: 'blur(8px)', y: '0.14em' },
  visible: (i: number) => ({
    opacity: 1,
    filter: 'blur(0px)',
    y: '0em',
    transition: { duration: 0.8, delay: 0.04 + i * 0.045, ease: [0.22, 1, 0.36, 1] as const },
  }),
}

/**
 * 정답 단어가 본문에 '스며드는' 연출.
 * 금빛 잉크로 번지듯 나타났다가, 본문과 거의 같은 서체·톤(rubric)으로 가라앉습니다.
 */
export function FilledWord({ text, revealed = false, animate = true }: { text: string; revealed?: boolean; animate?: boolean }) {
  const letters = Array.from(text)
  return (
    <motion.span
      className={`relative inline-block whitespace-nowrap ${
        revealed ? 'underline decoration-rubric/35 decoration-dotted decoration-[0.05em] underline-offset-[0.22em]' : ''
      }`}
      initial={animate ? { color: '#c49a4a' } : false}
      animate={{ color: '#74432a' }}
      transition={{ duration: 1.6, ease: 'easeOut' }}
    >
      <span className="sr-only">{text}</span>
      {animate && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -inset-x-[0.35em] -inset-y-[0.05em] rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgba(214,178,104,0.5), rgba(214,178,104,0))' }}
          initial={{ opacity: 0.95, scale: 0.55 }}
          animate={{ opacity: 0, scale: 1.45 }}
          transition={{ duration: 1.5, ease: 'easeOut' }}
        />
      )}
      {letters.map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="relative inline-block"
          custom={i}
          variants={letterVariants}
          initial={animate ? 'hidden' : false}
          animate="visible"
        >
          {ch}
        </motion.span>
      ))}
    </motion.span>
  )
}
