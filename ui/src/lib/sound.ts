import { useSyncExternalStore } from 'react'

const RATE = 48000
type Dot = { from: number; to: number; fade: number; peak: number }
const DOWN: Dot = { from: 1050, to: 900, fade: 0.0075, peak: 0.8 }
const UP: Dot = { from: 1350, to: 1250, fade: 0.005, peak: 0.25 }

const VOICES = { press: [0.42, 1], tab: [0.27, 1.06], on: [0.42, 1.1], off: [0.42, 0.9] } as const
type Voice = keyof typeof VOICES

const KEY = 'sound'
let on = true
try { on = localStorage.getItem(KEY) !== 'off' } catch { }
const listeners = new Set<() => void>()

export const useSound = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f) }, () => on)
export function setSound(next: boolean) {
  on = next
  try { localStorage.setItem(KEY, next ? 'on' : 'off') } catch { }
  listeners.forEach((f) => f())
}

function draw(context: AudioContext, { from, to, fade, peak }: Dot) {
  const buffer = context.createBuffer(1, RATE * 0.08, RATE)
  const wave = buffer.getChannelData(0)
  let turn = 0
  for (let i = 0; i < wave.length; i++) {
    const t = i / RATE
    turn += (2 * Math.PI * (to + (from - to) * Math.exp(-t / 0.004))) / RATE
    wave[i] = Math.sin(turn) * peak * Math.min(1, t / 0.001) * Math.exp(-t / fade)
  }
  return buffer
}

let out: { context: AudioContext; down: AudioBuffer; up: AudioBuffer } | null = null
let sleep = 0

function play(which: 'down' | 'up', voice: Voice) {
  if (!on) return
  try {
    if (!out) {
      const context = new AudioContext({ latencyHint: 'interactive' })
      out = { context, down: draw(context, DOWN), up: draw(context, UP) }
    }
    const { context } = out
    void context.resume()
    clearTimeout(sleep)
    sleep = window.setTimeout(() => void context.suspend(), 3000)
    const [volume, pitch] = VOICES[voice]
    const source = new AudioBufferSourceNode(context, { buffer: out[which], playbackRate: pitch })
    source.connect(new GainNode(context, { gain: volume })).connect(context.destination)
    source.start()
  } catch { }
}

function voice(b: Element): Voice {
  const state = b.getAttribute(b.getAttribute('role') === 'switch' ? 'aria-checked' : 'aria-pressed')
  if (state) return state === 'true' ? 'off' : 'on'
  return b.matches('[role=tab], [data-tab], [data-section]') ? 'tab' : 'press'
}
const button = (e: Event) => (e.target as Element | null)?.closest?.('button:not(:disabled), summary')

export function listen() {
  let held: { button: Element; voice: Voice } | null = null
  const down = (e: PointerEvent) => {
    const b = button(e)
    held = b && e.button === 0 ? { button: b, voice: voice(b) } : null
    if (held) play('down', held.voice)
  }
  const up = (e: PointerEvent) => {
    if (held && button(e) === held.button) play('up', held.voice)
    held = null
  }
  const click = (e: MouseEvent) => { const b = button(e); if (b && e.detail === 0) play('down', voice(b)) }
  addEventListener('pointerdown', down, true)
  addEventListener('pointerup', up, true)
  addEventListener('click', click, true)
  return () => { removeEventListener('pointerdown', down, true); removeEventListener('pointerup', up, true); removeEventListener('click', click, true) }
}
