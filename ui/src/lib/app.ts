import type { Outcome, State } from './api'

export type Screen = {
  state: State
  busy: boolean
  change: (run: () => Promise<Outcome | State>) => Promise<void>
  say: (e: unknown) => void
  go: (place: Place) => void
  about: () => void
}
export const SECTIONS = {
  lab: [['live', 'Live'], ['overclock', 'Overclock'], ['benchmark', 'Benchmark'], ['estimate', 'Estimate']],
  system: [['check', 'Check'], ['guides', 'Guides'], ['windows', 'Windows'], ['startup', 'Startup'], ['clean', 'Clean']],
} as const
export const sectionOf = <T extends keyof typeof SECTIONS>(tab: T, asked?: string) => (SECTIONS[tab].find((s) => s[0] === asked) ?? SECTIONS[tab][0]) as (typeof SECTIONS)[T][number]

export type Place = { tab: 'home' | 'games' | 'lab' | 'stats' | 'system'; section?: string }
