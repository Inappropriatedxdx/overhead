import type { Topic } from './index.ts'

export type Two = readonly [en: string, it: string]
export type Lesson = {
  id: string; topic: Topic; minutes: number
  words: string
  games?: string[]
  title: Two; gain: Two
  steps: { do: Two; how: Two; open?: string }[]
  help?: [Two, Two][]
  source?: readonly [name: string, link: string]
}
export const step = (what: string, how: string, cosa: string, come: string, open?: string) => ({ do: [what, cosa] as const, how: [how, come] as const, open })
export const fix = (problem: string, answer: string, problema: string, risposta: string): [Two, Two] => [[problem, problema], [answer, risposta]]
