import { useEffect, useRef } from 'react'
import { number } from '../lib/language'
import { still } from '../lib/motion'

export function CountUp({ to, digits = 0 }: { to: number; digits?: number }) {
  const el = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  useEffect(() => {
    const show = (v: number) => { if (el.current) el.current.textContent = number(v, digits) }
    if (still()) { show(to); return }
    const start = performance.now()
    const first = from.current
    let id = requestAnimationFrame(function step(t) {
      const k = Math.min(1, Math.max(0, (t - start) / 900))
      from.current = first + (to - first) * (1 - (1 - k) ** 4)
      show(from.current)
      if (k < 1) id = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(id)
  }, [to, digits])
  return <span ref={el} className="count">{number(to, digits)}</span>
}
