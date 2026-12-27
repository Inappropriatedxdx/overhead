import { useRef, type ReactNode } from 'react'
import { still } from '../lib/motion'

export function ClickSpark({ children, color = '#ff9a1f', count = 10 }: { children: ReactNode; color?: string; count?: number }) {
  const host = useRef<HTMLDivElement>(null)
  const burst = (e: React.MouseEvent) => {
    const box = host.current
    if (!box || still()) return
    const { left, top } = box.getBoundingClientRect()
    for (let i = 0; i < count; i++) {
      const spark = document.createElement('i')
      const angle = (i / count) * 2 * Math.PI
      spark.className = 'spark'
      spark.style.cssText = `left:${e.clientX - left}px;top:${e.clientY - top}px;background:${color}`
      box.append(spark)
      const at = (distance: number, length: number) => `rotate(${angle}rad) translateX(${distance}px) scaleX(${length})`
      spark.animate([{ transform: at(10, 1), opacity: 1 }, { transform: at(46, 0.2), opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' })
        .finished.finally(() => spark.remove())
    }
  }
  return <div ref={host} className="sparks" onClick={burst}>{children}</div>
}
