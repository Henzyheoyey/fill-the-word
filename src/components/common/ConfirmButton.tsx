import { useEffect, useState } from 'react'

/** 지우는 동작용: 한 번 누르면 확인 문구로 바뀌고, 3초 안에 한 번 더 눌러야 실행 */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  className = '',
}: {
  label: string
  confirmLabel: string
  onConfirm: () => void
  className?: string
}) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const id = window.setTimeout(() => setArmed(false), 3000)
    return () => window.clearTimeout(id)
  }, [armed])
  return (
    <button
      type="button"
      onClick={() => {
        if (armed) {
          setArmed(false)
          onConfirm()
        } else setArmed(true)
      }}
      onBlur={() => setArmed(false)}
      aria-live="polite"
      className={`transition ${armed ? 'text-wrong' : 'text-ink-faint hover:text-ink'} ${className}`}
    >
      {armed ? confirmLabel : label}
    </button>
  )
}
