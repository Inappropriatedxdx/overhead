import type { HTMLAttributes, PointerEvent } from 'react'

export function SpotlightCard({ className = '', children, ...rest }: HTMLAttributes<HTMLElement>) {
  const move = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`)
    e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`)
  }
  return <section className={`card spotlight ${className}`} onPointerMove={move} {...rest}>{children}</section>
}
