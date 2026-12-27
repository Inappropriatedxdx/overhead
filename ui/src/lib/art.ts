import { useSyncExternalStore } from 'react'

const PREFIX = 'art:'
const own: Record<string, string> = {}
try {
  for (const [k, v] of Object.entries(localStorage)) if (k.startsWith(PREFIX)) own[k.slice(PREFIX.length)] = v
} catch { }

let version = 0
const listeners = new Set<() => void>()
const changed = () => { version++; listeners.forEach((f) => f()) }

export function useArt() {
  useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f) }, () => version)
  return (id: string): string | undefined => own[id]
}

export function pickArt(id: string) {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' })
  input.onchange = async () => {
    const file = input.files?.[0]
    const pic = file && (await createImageBitmap(file).catch(() => null))
    if (!pic) return
    const [w, h] = [640, 360]
    const k = Math.max(w / pic.width, h / pic.height)
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const g = c.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(pic, (w - pic.width * k) / 2, (h - pic.height * k) / 2, pic.width * k, pic.height * k)
    own[id] = c.toDataURL('image/webp', 0.88)
    try { localStorage.setItem(PREFIX + id, own[id]) } catch { }
    changed()
  }
  input.click()
}

export function resetArt(id: string) {
  delete own[id]
  try { localStorage.removeItem(PREFIX + id) } catch { }
  changed()
}
