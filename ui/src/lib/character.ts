import type { AvatarCharacter, EngineFrame, StateDefinition } from '@bible-strong/avatar-core'

const INK = '#0f1c3f'
export const SKINS = {
  main: { head: '#5c7aff', eyes: '#ffffff', cups: ['#73fbd3', '#73fbd3'] },
  card: { head: '#ffffff', eyes: INK, cups: ['#73fbd3', '#4b66f6'] },
} as const
export type Skin = keyof typeof SKINS

type Vector = [number, number, number]
const between = (a: number, b: number, k: number) => a + (b - a) * k

const mix = ([from, to]: readonly [string, string], k: number) => {
  const part = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16)
  const hex = [1, 3, 5].map((i) => Math.round(Math.min(255, Math.max(0, between(part(from, i), part(to, i), k)))).toString(16).padStart(2, '0')).join('')
  return `#${hex}` as const
}

const shade = (cups: readonly [string, string], k: number) => (cups[0] === cups[1] ? mix(cups, 0) : k < 0.5 ? mix([cups[0], INK], k * 2) : mix([INK, cups[1]], k * 2 - 1))

function bandAt(worn: number): { wide: number; at: Vector; turn: number } {
  if (worn < 0.3) { const k = worn / 0.3; return { wide: between(148, 96, k), at: [0, between(94, 26, k), 0], turn: 8 } }
  const k = Math.max(0, (worn - 0.55) / 0.45)
  return { wide: between(96, 208, k), at: [0, between(0, -24, k), -10 * k], turn: between(8, 90, Math.min(1, (worn - 0.3) / 0.25)) }
}

export function buddy(skin: Skin, worn = 1): AvatarCharacter {
  const { head, eyes, cups } = SKINS[skin]
  const at = (neck: Vector, ears: Vector) => neck.map((v, i) => between(v, ears[i], worn)) as Vector
  const cup = (side: -1 | 1) => {
    const [width, height, depth] = at([62, 56, 58], [56, 88, 84])
    const [x, y, z] = at([58, 100, 44], [110, 6, 0])
    return { color: shade(cups, worn), followsHead: true, surface: { type: 'sphere' as const, width, height, depth, roundness: 1 }, position: [side * x, y, z] as Vector, rotation: [0, 0, 0] as Vector }
  }
  const band = bandAt(worn)
  return {
    name: 'Buddy',
    body: {
      primary: { type: 'sphere', width: 204, height: 196, depth: 196, roundness: 1 },
      nodes: [
        { color: INK, followsHead: true, surface: { type: 'cylinder', width: band.wide, height: 22, depth: band.wide, roundness: between(1, 0.4, Math.min(1, worn)) }, position: band.at, rotation: [band.turn, 0, 0] },
        cup(-1), cup(1),
      ],
    },
    colors: { body: head, eyes },
    face: { eyes: { width: 1, height: 1, gap: 1, shiftY: 0 }, perspective: 0.6 },
  }
}

export const MOODS = {
  idle: { clips: ['Idle_B', 'Idle_B', 'Idle_D'] },
  listening: { clips: ['Idle_B'], face: 'calm' },
  thinking: { clips: ['Idle_B'] },
  happy: { clips: ['Idle_B'], face: 'happy' },
  confused: { clips: ['Idle_B'], face: 'inspecting' },
  strained: { clips: ['Idle_B'], face: 'squinted' },
  working: { clips: ['Working_D', 'Working_E', 'Working_C'] },
  celebrate: { clips: ['Done_C'], face: 'happy' },
} satisfies Record<string, StateDefinition>
export type Mood = keyof typeof MOODS
export const LOOKS: Partial<Record<Mood, [number, number]>> = { thinking: [0.7, 0.8], confused: [-0.6, 0.1] }

const soft = (degrees: number, most: number) => most * Math.tanh(degrees / most)
export function gentle(frame: EngineFrame, look: readonly [number, number], worn: number): EngineFrame {
  const most = between(12, 24, Math.min(1, Math.max(0, worn)))
  const [x, y, z] = frame.rotation
  return { ...frame, rotation: [soft(x - look[1] * 14, most), soft(y + look[0] * 20, most), soft(z, most * 0.6)] }
}
