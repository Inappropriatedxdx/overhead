import { useEffect, useRef } from 'react'
import { still } from '../lib/motion'
import { t } from '../lib/language'

export function Load({ values, count = 40, color }: { values: number[]; count?: number; color: string }) {
  const el = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = el.current
    const g = c?.getContext('2d')
    if (!c || !g) return
    const scale = devicePixelRatio || 1
    const [w, h] = [c.clientWidth * scale, c.clientHeight * scale]
    if (c.width !== w || c.height !== h) Object.assign(c, { width: w, height: h })
    g.clearRect(0, 0, w, h)
    const shown = values.slice(-count)
    if (shown.length < 2) return
    const edge = 7 * scale
    const step = (w - edge) / (count - 2)
    const tall = h > 100 * scale
    const top = Math.max(tall ? 45 : 25, ...shown)
    const x = (i: number) => w - edge - (shown.length - 1 - i) * step
    const y = (i: number) => h - edge - (shown[i] / top) * (h - 2 * edge)
    const fade = g.createLinearGradient(0, 0, w * 0.7, 0)
    fade.addColorStop(0, `${color}00`)
    fade.addColorStop(1, color)
    g.strokeStyle = fade
    g.lineWidth = 2.5 * scale
    g.lineCap = g.lineJoin = 'round'
    g.beginPath()
    g.moveTo(x(0), y(0))
    for (let i = 1; i < shown.length; i++) {
      const middle = (x(i - 1) + x(i)) / 2
      g.bezierCurveTo(middle, y(i - 1), middle, y(i), x(i), y(i))
    }
    g.stroke()
    if (tall) {
      const under = g.createLinearGradient(0, 0, 0, h)
      under.addColorStop(0, `${color}38`)
      under.addColorStop(1, `${color}00`)
      g.lineTo(x(shown.length - 1), h)
      g.lineTo(x(0), h)
      g.fillStyle = under
      g.fill()
    }
    g.fillStyle = color
    g.beginPath()
    g.arc(x(shown.length - 1), y(shown.length - 1), 4.5 * scale, 0, 7)
    g.fill()
    if (!still()) c.animate([{ transform: `translateX(${step / scale}px)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,.9,.3,1)' })
  }, [values, count, color])
  return <canvas ref={el} className="load" role="img" aria-label={t('CPU used in the last 40 seconds')} />
}
