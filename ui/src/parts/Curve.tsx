import { useId } from 'react'
import { t } from '../lib/language'

export function Curve({ values, label }: { values: number[]; label: string }) {
  const id = useId()
  if (values.length < 2) return null
  const [W, H] = [300, 90]
  const low = Math.min(...values)
  const high = Math.max(...values)
  const room = Math.max(high - low, high * 0.12)
  const [floor, roof] = [Math.max(0, low - room * 0.25), high + room * 0.12]
  const at = (v: number, i: number) => `${((i / (values.length - 1)) * W).toFixed(1)} ${(H - ((v - floor) / (roof - floor)) * H).toFixed(1)}`
  const line = `M${values.map(at).join('L')}`
  return (
    <figure className="curve">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={t('{0}: between {1} and {2} FPS', label, Math.round(low), Math.round(high))}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--act)" stopOpacity=".26" /><stop offset="1" stopColor="var(--act)" stopOpacity="0" /></linearGradient></defs>
        <path d={`${line}L${W} ${H}L0 ${H}Z`} fill={`url(#${id})`} /><path d={line} className="stroke" />
      </svg>
      <figcaption aria-hidden="true"><span>{Math.round(high)}</span><span>{Math.round(low)}</span></figcaption>
    </figure>
  )
}
