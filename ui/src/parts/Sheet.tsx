import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { t } from '../lib/language'

export function Sheet({ title, onClose, children, locked }: { title: string; onClose: () => void; children: ReactNode; locked?: boolean }) {
  const [leaving, setLeaving] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const start = useRef<{ y: number; at: number } | null>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    return () => before?.focus()
  }, [])
  useEffect(() => {
    if (locked) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && [...document.querySelectorAll('.over')].at(-1)?.contains(panel.current)) setLeaving(true) }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [locked])
  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => close.current(), 300)
    return () => clearTimeout(timer)
  }, [leaving])

  const grab = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = { y: e.clientY, at: e.timeStamp }
    panel.current?.classList.add('held')
  }
  const pull = (e: PointerEvent) => {
    if (!start.current) return
    const by = e.clientY - start.current.y
    panel.current?.style.setProperty('--pull', `${by > 0 ? by : -8 * (1 - Math.exp(by / 60))}px`)
  }
  const drop = (e: PointerEvent) => {
    if (!start.current) return
    const by = e.clientY - start.current.y
    const speed = by / Math.max(1, e.timeStamp - start.current.at)
    start.current = null
    panel.current?.classList.remove('held')
    if (by > 140 || (by > 24 && speed > 0.6)) setLeaving(true)
    else panel.current?.style.setProperty('--pull', '0px')
  }
  return (
    <div className={leaving ? 'over leaving' : 'over'}>
      <div className="scrim" onClick={locked ? undefined : () => setLeaving(true)} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={t(title)} tabIndex={-1} ref={panel}>
        {!locked && <div className="grabber" onPointerDown={grab} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop} />}
        <div className="inside">
          {!locked && <button className="round shut" aria-label={t('Close')} onClick={() => setLeaving(true)}><X size={16} strokeWidth={2.5} /></button>}
          {children}
        </div>
      </div>
    </div>
  )
}
