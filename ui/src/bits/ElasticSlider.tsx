import { useId, useRef } from 'react'

type P = { label: string; value: number; min: number; max: number; step: number; unit: string; mark?: number; onChange: (v: number) => void; disabled?: boolean }

export function ElasticSlider({ label, value, min, max, step, unit, mark, onChange, disabled }: P) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const share = (v: number) => `${max > min ? ((v - min) / (max - min)) * 100 : 0}%`
  const pull = (e: React.PointerEvent) => {
    const el = box.current
    if (!el || !(e.buttons & 1) || disabled) return
    const r = el.getBoundingClientRect()
    const over = e.clientX > r.right ? e.clientX - r.right : e.clientX < r.left ? e.clientX - r.left : 0
    const soft = Math.sign(over) * 14 * (1 - Math.exp(-Math.abs(over) / 60))
    el.style.setProperty('--pull', String(1 + Math.abs(soft) / 300))
    el.style.setProperty('--side', soft < 0 ? '100%' : '0%')
  }
  const release = () => box.current?.style.setProperty('--pull', '1')
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <output>{value > 0 && min >= 0 && unit === 'MHz' ? '+' : ''}{value} {unit}</output>
      <div ref={box} className="track" style={{ '--at': share(value) } as React.CSSProperties}>
        <i />
        {mark !== undefined && mark > min && mark < max && <b style={{ left: share(mark) }} />}
        <input id={id} type="range" {...{ min, max, step, value, disabled }} onChange={(e) => onChange(Number(e.target.value))}
          onPointerMove={pull} onPointerUp={release} onPointerCancel={release} onBlur={release} />
      </div>
    </div>
  )
}
