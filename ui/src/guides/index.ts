import { match, type Answer } from '../lib/answers.ts'
import type { Board, Finding } from '../lib/api.ts'
import { guideFor, netGuide, type Guide } from '../lib/guides.ts'
import { spoken, t } from '../lib/language.ts'
import { alike, plain, useful } from '../lib/match.ts'
import { CONNECTION } from './connection.ts'
import { GAMES } from './games.ts'
import { GEAR } from './gear.ts'
import { PARTS } from './parts.ts'
import { SMOOTH } from './smooth.ts'
import { WINDOWS } from './windows.ts'
import type { Two } from './write.ts'

export const TOPICS = [['games', 'Games'], ['smooth', 'Smoothness'], ['connection', 'Connection'], ['gear', 'Mouse, sound, screen'], ['parts', 'BIOS and parts'], ['windows', 'Windows']] as const
export type Topic = (typeof TOPICS)[number][0]
export type Listed = Guide & { topic: Topic; words: string; games?: string[] }

export const LESSONS = [...GAMES, ...SMOOTH, ...CONNECTION, ...GEAR, ...WINDOWS, ...PARTS]

const MADE: [id: string, topic: Topic, words: string][] = [
  ['ram_speed', 'parts', 'xmp expo docp ram memory memoria speed velocita profile profilo'],
  ['ram_channels', 'parts', 'ram dual channel doppio canale stick banco second secondo memoria slot'],
  ['rebar', 'parts', 'resizable bar rebar smart access memory sam above 4g'],
  ['ram_size', 'windows', 'ram full piena memory memoria 8 gb poca little'],
  ['disk', 'windows', 'disk disco space spazio full pieno ssd storage liberare'],
]
const LINE = { sent: 50, average: 12, jitter: 1 }
const NETS: [router: number, words: string][] = [[4, 'wifi wi-fi cable cavo packet loss pacchetti persi casa router lag'], [0, 'provider operatore linea ping high alto packet loss pacchetti sera']]

export function library(board: Board | null): Listed[] {
  const at = spoken() === 'it' ? 1 : 0
  const say = (two: Two) => two[at]
  return [
    ...LESSONS.map((l): Listed => ({
      ...l, title: say(l.title), gain: say(l.gain),
      steps: l.steps.map((s) => ({ do: say(s.do), how: say(s.how), open: s.open })),
      help: l.help?.map(([problem, answer]) => [say(problem), say(answer)]),
    })),
    ...MADE.map(([id, topic, words]): Listed => ({ ...guideFor({ id, note: '', display: null }, board)!, topic, words })),
    ...NETS.map(([lost, words]): Listed => ({ ...netGuide({ router: { ...LINE, lost }, internet: { ...LINE, lost: 4 }, good: false, verdict: '' })!, topic: 'connection', words })),
  ]
}

export function forYou(all: Listed[], found: Finding[], games: string[]): Listed[] {
  const bad = new Set(found.filter((f) => !f.good).map((f) => (f.id.startsWith('display') ? 'monitor' : f.id)))
  return [...all.filter((g) => bad.has(g.id)), ...games.flatMap((id) => all.filter((g) => g.games?.includes(id)))].slice(0, 6)
}

export function search(all: Listed[], typed: string): Listed[] {
  const words = plain(typed).split(' ').filter(Boolean)
  const rank = (g: Listed) => {
    const [title, rest] = [` ${plain(t(g.title))}`, ` ${plain(`${g.words} ${t(g.gain)}`)}`]
    return words.every((w) => title.includes(` ${w}`) || rest.includes(` ${w}`)) ? words.filter((w) => title.includes(` ${w}`)).length + 1 : 0
  }
  return all.map((g) => [rank(g), g] as const).filter(([r]) => r > 0).sort((a, b) => b[0] - a[0]).map(([, g]) => g)
}

export function guideAbout(all: Listed[], question: string): [Listed, number] | null {
  const titles = all.map((g) => useful(t(g.title)))
  const keys = all.map((g, i) => [...useful(g.words), ...titles[i]].filter((w) => w.length > 1))
  const points = all.map(() => 0)
  for (const word of new Set(useful(question))) {
    const knows = keys.flatMap((k, i) => (k.some((w) => alike(w, word)) ? [i] : []))
    for (const i of knows) points[i] += (knows.length === 1 ? 2 : knows.length <= 4 ? 1.3 : 0.7) + (titles[i].some((w) => alike(w, word)) ? 0.8 : 0)
  }
  all.forEach((g, i) => { if (g.games && !g.games.some((name) => useful(question).some((w) => alike(w, name)))) points[i] /= 2 })
  const most = Math.max(...points)
  return most >= 1.5 ? [all[points.indexOf(most)], most] : null
}

const RELATED: Record<string, string> = {
  stutter: 'stutter', ping: 'bufferbloat', xmp: 'ram_speed', rebar: 'rebar', bios: 'bios-update', driver: 'driver-clean', bottleneck: 'bottleneck', temperature: 'cooling',
  valorant: 'valorant-fps', overwatch: 'overwatch-limit', fivem: 'fivem-fps', hz: 'monitor', power: 'laptop',
}
export function respond(all: Listed[], question: string): { answer: Answer | null; guide: Listed | null } {
  const [found, sure] = match(question)
  const [guide, fits] = guideAbout(all, question) ?? [null, 0]
  if (!found || fits > sure + 1) return { answer: null, guide }
  return { answer: found, guide: (fits >= 3 ? guide : all.find((g) => g.id === RELATED[found.id])) ?? null }
}
