import { flushSync } from 'react-dom'
import { isApp } from './api'
import { spring, still } from './motion'

type Place = { x: number; y: number; w: number; h: number }
const SIZES = { wide: [1200, 675], compact: [420, 760] } as const

const spots = (shell: HTMLElement) => {
  const from = shell.getBoundingClientRect()
  const found = new Map<string, { el: HTMLElement; at: Place }>()
  const add = (name: string, el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    if (r.width && r.height && r.top < from.bottom) found.set(name, { el, at: { x: r.left - from.left, y: r.top - from.top, w: r.width, h: r.height } })
  }
  shell.querySelectorAll<HTMLElement>('[data-morph]').forEach((el) => { if (!el.closest('.over')) add(el.dataset.morph!, el) })
  shell.querySelectorAll<HTMLElement>('main :is(.card, .list, .finder)').forEach((el, i) => add(`card ${i}`, el))
  return found
}

const isBox = (el: HTMLElement) => el.dataset.morph === undefined || el.dataset.kind === 'box'

let running = false
export function morph(toWide: boolean, change: () => void) {
  const shell = document.querySelector<HTMLElement>('.shell')
  const root = document.getElementById('root')
  if (!shell || !root || still() || running) { change(); return }
  running = true
  const before = spots(shell)
  const copies = new Map([...before].filter(([, { el }]) => !isBox(el)).map(([name, { el }]) => {
    const { color, fontSize, fontWeight, lineHeight, letterSpacing } = getComputedStyle(el)
    const copy = el.cloneNode(true) as HTMLElement
    Object.assign(copy.style, { position: 'static', margin: '0', scale: 'none', color, fontSize, fontWeight, lineHeight, letterSpacing })
    return [name, { copy, width: el.offsetWidth }]
  }))
  const past = shell.cloneNode(true) as HTMLElement
  past.classList.add('past')
  past.inert = true
  const old = root.getBoundingClientRect()
  flushSync(change)

  const [width, height] = SIZES[toWide ? 'wide' : 'compact']
  shell.classList.add('morphing')
  Object.assign(shell.style, { width: `${width}px`, height: `${height}px` })
  const zoom = shell.getBoundingClientRect().width / width || 1
  const after = spots(shell)

  const timing: KeyframeAnimationOptions = { ...spring('--smooth'), fill: 'both' }
  const ghosts = document.createElement('div')
  ghosts.className = 'ghosts'
  ghosts.setAttribute('aria-hidden', 'true')
  shell.prepend(ghosts)
  const px = (v: number) => `${v / zoom}px`

  for (const [name, { el, at: to }] of after) {
    const from = before.get(name)?.at
    if (!from) continue
    const holder = document.createElement('div')
    holder.style.zIndex = /^(lens|tab|face|name)/.test(name) ? '3' : name === 'bar' ? '2' : /^(game|logo|background)/.test(name) ? '0' : '1'
    ghosts.append(holder)
    const old = copies.get(name)
    if (isBox(el)) {
      const { background, borderRadius, boxShadow } = getComputedStyle(el, name === 'lens' && !toWide ? '::before' : null)
      Object.assign(holder.style, { background, borderRadius, boxShadow })
      const rect = (p: Place) => ({ left: px(p.x), top: px(p.y), width: px(p.w), height: px(p.h) })
      holder.animate([rect(from), rect(to)], timing)
    } else if (old) {
      const width = old.width || from.w
      if (!toWide && name.startsWith('tab')) old.copy.style.color = getComputedStyle(el).color
      holder.append(old.copy)
      Object.assign(holder.style, { left: '0', top: '0', width: `${width}px`, transformOrigin: '0 0' })
      const own = from.w / width
      const move = (p: Place) => `translate(${px(p.x)}, ${px(p.y)}) scale(${((p.h / from.h) * own) / zoom})`
      holder.animate([{ transform: move(from) }, { transform: move(to) }], timing)
    }
  }
  past.querySelectorAll<HTMLElement>('[data-morph]').forEach((el) => {
    if (!after.has(el.dataset.morph!)) return
    if (isBox(el)) Object.assign(el.style, { background: 'none', boxShadow: 'none' })
    else el.style.visibility = 'hidden'
  })
  past.style.background = 'none'
  root.append(past)
  past.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'both' }).onfinish = () => past.remove()
  const arriving = [...shell.children].filter((c) => c !== ghosts && !c.matches('.over, .toast, .splash'))
  arriving.forEach((c) => c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1, offset: 0.9 }, { opacity: 1 }], { duration: timing.duration as number }))
  if (!isApp) root.animate([{ width: `${old.width / zoom}px`, height: `${old.height / zoom}px` }, { width: `${width}px`, height: `${height}px` }], timing)

  const land = () => {
    ghosts.remove()
    past.remove()
    shell.classList.remove('morphing')
    shell.style.width = shell.style.height = ''
    root.getAnimations().forEach((a) => a.cancel())
    running = false
  }
  const latest = performance.now() + (timing.duration as number) + 800
  const wait = () => (isApp && Math.abs(innerWidth - width) > 2 && performance.now() < latest ? requestAnimationFrame(wait) : land())
  setTimeout(wait, timing.duration as number)
}
