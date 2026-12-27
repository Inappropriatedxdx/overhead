import { useSyncExternalStore, type CSSProperties } from 'react'

const USUAL: Record<string, string> = {
  valorant: '#ff4655', overwatch: '#f99e1a', fivem: '#6fbf44', gta5: '#5f9e3a', cs2: '#eda338', apex: '#da3b2f', r6: '#5a86c9',
  fortnite: '#8f5be0', lol: '#c89b3c', dota2: '#c8402c', rivals: '#f2c81d', rocketleague: '#1f8ff0',
}
const PREFIX = 'tint:'
const learned: Record<string, string> = {}
try {
  for (const [k, v] of Object.entries(localStorage)) if (k.startsWith(PREFIX)) learned[k.slice(PREFIX.length)] = v
} catch { }

let version = 0
const listeners = new Set<() => void>()

export function strongest(px: Uint8ClampedArray): string | null {
  const SLOTS = 24
  const votes = Array.from({ length: SLOTS }, () => [0, 0, 0, 0])
  const grey = [0, 0, 0, 0]
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]]
    if (a < 128) continue
    const max = Math.max(r, g, b)
    const range = max - Math.min(r, g, b)
    const add = (to: number[], w: number) => { to[0] += r * w; to[1] += g * w; to[2] += b * w; to[3] += w }
    add(grey, 1)
    if (max < 50 || range < 0.25 * max) continue
    const hue = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4
    add(votes[Math.floor((hue / 6) * SLOTS) % SLOTS], (range / 255) ** 2)
  }
  if (!grey[3]) return null
  const near = (i: number) => [votes[(i + SLOTS - 1) % SLOTS], votes[i], votes[(i + 1) % SLOTS]]
  const total = (i: number) => near(i).reduce((n, v) => n + v[3], 0)
  const best = votes.reduce((top, _, i) => (total(i) > total(top) ? i : top), 0)
  const sum = total(best) > grey[3] * 0.012 ? near(best).reduce((s, v) => s.map((n, k) => n + v[k]), [0, 0, 0, 0]) : grey
  return `#${sum.slice(0, 3).map((n) => Math.round(n / sum[3]).toString(16).padStart(2, '0')).join('')}`
}

export async function learn(id: string, src: string) {
  const pic = Object.assign(new Image(), { src })
  try { await pic.decode() } catch { return }
  const size = 32
  const g = Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d', { willReadFrequently: true })!
  g.drawImage(pic, 0, 0, size, size)
  const color = strongest(g.getImageData(0, 0, size, size).data)
  if (!color || color === learned[id]) return
  learned[id] = color
  try { localStorage.setItem(PREFIX + id, color) } catch { }
  version++
  listeners.forEach((f) => f())
}

export function useTint() {
  useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f) }, () => version)
  return (id: string) => ({ '--logo': learned[id] ?? USUAL[id] ?? '#7b93ff' }) as CSSProperties
}
