import { useLayoutEffect, useRef, type RefObject } from 'react'

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function spring(name: string): KeyframeAnimationOptions | null {
  const [, time, unit, easing] = getComputedStyle(document.documentElement).getPropertyValue(name).trim().match(/^([\d.]+)(m?s)\s+(.*)$/s) ?? []
  return time ? { duration: Number(time) * (unit === 's' ? 1000 : 1), easing } : null
}

export function useGlide(list: RefObject<HTMLElement | null>, order: string) {
  const tops = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const next = new Map<string, number>()
    const move = still() ? null : spring('--smooth')
    list.current?.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => {
      const id = el.dataset.id!
      next.set(id, el.offsetTop)
      const before = tops.current.get(id)
      if (!move || before === undefined || before === el.offsetTop) return
      el.animate([{ transform: `translateY(${before - el.offsetTop}px)` }, {}], move)
    })
    tops.current = next
  }, [list, order])
}
