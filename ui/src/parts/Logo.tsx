import { useEffect, useState } from 'react'
import { still } from '../lib/motion'

export const Mark = ({ size = 26, busy }: { size?: number; busy?: boolean }) => (
  <svg className={busy ? 'mark busy' : 'mark'} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <g className="cans">
      <path d="M10.5 38V33a21.5 21.5 0 0 1 43 0V38" />
      <ellipse cx="8.8" cy="38" rx="6.8" ry="10.5" /><ellipse cx="55.2" cy="38" rx="6.8" ry="10.5" />
    </g>
    <g className="face">
      <ellipse cx="32" cy="36" rx="21" ry="20.5" />
      <rect x="22.3" y="28.5" width="5.4" height="14" rx="2.7" /><rect x="36.3" y="28.5" width="5.4" height="14" rx="2.7" />
    </g>
  </svg>
)

export function Splash() {
  const [on, setOn] = useState(() => !still())
  useEffect(() => {
    const t = setTimeout(() => setOn(false), 1900)
    return () => clearTimeout(t)
  }, [])
  if (!on) return null
  return (
    <div className="splash" onClick={() => setOn(false)} aria-hidden="true">
      <Mark size={124} />
      <p>Overhead</p>
    </div>
  )
}
