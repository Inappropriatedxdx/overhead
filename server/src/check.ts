import { partName } from './names.ts'

export type Pc = { cpu: string; gpu: string; threads: number; ram_gb: number; ram_ddr: number; ram_mhz: number; ram_sticks: number }
export type Benchmark = { single: number; multi: number; latency_ns: number; bandwidth_gb: number; gpu: number | null }
export type Game = { game: string; width: number; height: number; hz: number; minutes: number; average: number; low1: number; stutters: number }

export class Refused extends Error {}

const GAMES = new Set(['valorant', 'overwatch', 'fivem', 'cs2', 'fortnite', 'apex', 'r6', 'gta5', 'rocketleague', 'lol', 'dota2', 'rivals'])

type Raw = Record<string, unknown>
export const object = (v: unknown, name = 'body'): Raw => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Refused(`${name} is not an object`)
  return v as Raw
}
const number = (o: Raw, key: string, low: number, high: number) => {
  const v = o[key]
  if (typeof v !== 'number' || !Number.isFinite(v) || v < low || v > high) throw new Refused(`${key} is out of range`)
  return v
}
const whole = (o: Raw, key: string, low: number, high: number) => Math.round(number(o, key, low, high))
const part = (o: Raw, key: string) => {
  const v = o[key]
  if (typeof v !== 'string' || v.length > 96 || !/^[\w ()@.,/+-]+$/.test(v)) throw new Refused(`${key} is not the name of a part`)
  const name = partName(v)
  if (name.length < 4) throw new Refused(`${key} is not the name of a part`)
  return name
}

export const parts = (v: unknown) => { const o = object(v, 'pc'); return { cpu: part(o, 'cpu'), gpu: part(o, 'gpu') } }
export const pc = (v: unknown): Pc => {
  const o = object(v, 'pc')
  return {
    ...parts(o), threads: whole(o, 'threads', 1, 512), ram_gb: whole(o, 'ram_gb', 1, 4096), ram_ddr: whole(o, 'ram_ddr', 0, 9),
    ram_mhz: whole(o, 'ram_mhz', 0, 20_000), ram_sticks: whole(o, 'ram_sticks', 0, 32),
  }
}
export const benchmark = (v: unknown): Benchmark => {
  const o = object(v, 'benchmark')
  const b = {
    single: whole(o, 'single', 10, 100_000), multi: whole(o, 'multi', 10, 10_000_000), latency_ns: number(o, 'latency_ns', 5, 2000),
    bandwidth_gb: number(o, 'bandwidth_gb', 0.5, 5000), gpu: o.gpu == null ? null : whole(o, 'gpu', 1, 10_000_000),
  }
  if (b.multi < b.single * 0.5) throw new Refused('all cores are slower than one')
  return b
}
export const game = (v: unknown): Game => {
  const o = object(v, 'game')
  if (typeof o.game !== 'string' || !GAMES.has(o.game)) throw new Refused('game is not on the list')
  const g = {
    game: o.game, ...screen(o), hz: whole(o, 'hz', 0, 2000), minutes: whole(o, 'minutes', 2, 1440),
    average: number(o, 'average', 5, 3000), low1: number(o, 'low1', 1, 3000), stutters: number(o, 'stutters', 0, 6000),
  }
  if (g.low1 > g.average) throw new Refused('low1 is above the average')
  return g
}
export const screen = (o: Raw) => ({ width: whole(o, 'width', 320, 16_000), height: whole(o, 'height', 200, 16_000) })
export const key = (o: Raw) => {
  if (typeof o.key !== 'string' || !/^[0-9a-f]{32}$/.test(o.key)) throw new Refused('key is not valid')
  return o.key
}
export const version = (o: Raw) => {
  if (typeof o.app !== 'string' || !/^\d+\.\d+\.\d+$/.test(o.app)) throw new Refused('app is not a version')
  return o.app
}
export const capped = (g: Pick<Game, 'average' | 'hz'>) => g.hz > 0 && g.average > g.hz * 0.94 && g.average < g.hz * 1.02
