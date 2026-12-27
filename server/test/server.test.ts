import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createTestHarness } from 'wrangler'
import { capped } from '../src/check.ts'
import type { Env } from '../src/index.ts'
import { partName } from '../src/names.ts'

const server = createTestHarness({ workers: [{ configPath: './wrangler.jsonc' }] })
before(async () => { await server.listen(); await server.getWorker<Env>().applyD1Migrations('DB') })
after(() => server.close())

let address = 0
const from = () => ({ 'cf-connecting-ip': `10.0.${address >> 8}.${address++ & 255}` })
const post = async (path: string, body: unknown, headers: Record<string, string> = from()) => {
  const r = await server.fetch(path, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) })
  return { status: r.status, body: await r.json() as any }
}
const key = (n: number) => n.toString(16).padStart(32, '0')
const pc = (over = {}) => ({ cpu: 'AMD Ryzen 5 5600X 6-Core Processor', gpu: 'NVIDIA GeForce RTX 3070', threads: 12, ram_gb: 16, ram_ddr: 4, ram_mhz: 3200, ram_sticks: 2, ...over })
const score = (over = {}) => ({ single: 1000, multi: 7000, latency_ns: 80, bandwidth_gb: 40, gpu: 5000, ...over })
const played = (over = {}) => ({ game: 'valorant', width: 1920, height: 1080, hz: 240, minutes: 30, average: 300, low1: 180, stutters: 1, ...over })
const app = '0.8.0'
const database = async () => (await server.getWorker<Env>().getEnv()).DB
const rows = async (table: string) => (await (await database()).prepare(`SELECT * FROM ${table}`).all()).results as any[]

test('names of the same part meet', () => {
  assert.equal(partName('Intel(R) Core(TM) i5-12400F CPU @ 2.50GHz'), 'Intel Core i5-12400F')
  assert.equal(partName('12th Gen Intel(R) Core(TM) i5-12400F'), 'Intel Core i5-12400F')
  assert.equal(partName('AMD Ryzen 5 5600X 6-Core Processor'), 'AMD Ryzen 5 5600X')
  assert.equal(partName('AMD Ryzen 7 7800X3D 8-Core Processor'), 'AMD Ryzen 7 7800X3D')
  assert.equal(partName('AMD Ryzen 7 5700G with Radeon Graphics'), 'AMD Ryzen 7 5700G')
  assert.equal(partName('NVIDIA GeForce RTX 3070 Laptop GPU'), 'NVIDIA GeForce RTX 3070 Laptop GPU')
})
test('a limited frame rate is recognised', () => {
  assert.ok(capped({ average: 141, hz: 144 }) && capped({ average: 60, hz: 60 }) && capped({ average: 138, hz: 144 }))
  assert.ok(!capped({ average: 300, hz: 144 }) && !capped({ average: 110, hz: 144 }) && !capped({ average: 90, hz: 0 }))
})

test('nothing is compared before five different PCs sent something', async () => {
  for (let i = 1; i <= 4; i++) assert.deepEqual((await post('/v1/benchmark', { key: key(i), app, pc: pc(), benchmark: score({ single: 900 + i * 50 }) })).body, { saved: true })
  await post('/v1/benchmark', { key: key(4), app, pc: pc(), benchmark: score({ single: 1100 }) })
  assert.deepEqual((await post('/v1/compare', { pc: pc() })).body, { cpu: null, gpu: null })
  await post('/v1/benchmark', { key: key(5), app, pc: pc({ gpu: 'AMD Radeon RX 6700 XT' }), benchmark: score({ single: 1200 }) })
  const { body } = await post('/v1/compare', { pc: pc() })
  assert.equal(body.cpu.pcs, 5)
  assert.deepEqual(body.cpu.single, { low: 1000, middle: 1050, high: 1100 })
  assert.equal(body.gpu, null, 'four with this card are too few')
})
test('one invented result hardly moves the middle', async () => {
  const before = (await post('/v1/compare', { pc: pc() })).body.cpu.single.middle
  await post('/v1/benchmark', { key: key(6), app, pc: pc(), benchmark: score({ single: 99_999, multi: 999_999 }) })
  const now = (await post('/v1/compare', { pc: pc() })).body.cpu.single.middle
  assert.ok(Math.abs(now / before - 1) < 0.05)
})

test('expected FPS come from the same parts and screen, without limited games', async () => {
  for (let i = 1; i <= 5; i++) {
    await post('/v1/game', { key: key(i), app, pc: pc(), game: played({ average: 280 + i * 10 }) })
    await post('/v1/game', { key: key(i), app, pc: pc(), game: played({ average: 238, low1: 100 }) })
    await post('/v1/game', { key: key(i), app, pc: pc(), game: played({ width: 3840, height: 2160, average: 100, low1: 60 }) })
  }
  await post('/v1/game', { key: key(9), app, pc: pc({ cpu: 'Intel Core i9-14900K' }), game: played({ average: 700 }) })
  const { body } = await post('/v1/expect', { pc: pc(), width: 1920, height: 1080 })
  assert.deepEqual(body.games, [{ game: 'valorant', pcs: 5, low: 296, typical: 310, high: 324, low1: 180 }])
  assert.deepEqual((await post('/v1/expect', { pc: pc(), width: 2560, height: 1440 })).body.games, [])
})

test('only known fields in a sensible range get in', async () => {
  const bad: [string, unknown][] = [
    ['/v1/benchmark', { key: 'me', app, pc: pc(), benchmark: score() }],
    ['/v1/benchmark', { key: key(7), app, pc: pc({ cpu: '<script>' }), benchmark: score() }],
    ['/v1/benchmark', { key: key(7), app, pc: pc(), benchmark: score({ single: -1 }) }],
    ['/v1/benchmark', { key: key(7), app, pc: pc(), benchmark: score({ single: '1000' }) }],
    ['/v1/benchmark', { key: key(7), app, pc: pc(), benchmark: score({ multi: 100 }) }],
    ['/v1/benchmark', { key: key(7), app: 'x', pc: pc(), benchmark: score() }],
    ['/v1/game', { key: key(7), app, pc: pc(), game: played({ game: 'own-diary' }) }],
    ['/v1/game', { key: key(7), app, pc: pc(), game: played({ low1: 400 }) }],
    ['/v1/game', 'not json'], ['/v1/game', []], ['/v1/game', { key: 'a'.repeat(5000) }],
  ]
  for (const [path, body] of bad) assert.equal((await post(path, body)).status, 400, JSON.stringify(body).slice(0, 80))
  await post('/v1/benchmark', { key: key(8), app, pc: { ...pc(), user: 'Jane Doe' }, benchmark: { ...score(), note: 'secret' } })
  assert.ok(!JSON.stringify([await rows('setups'), await rows('benchmarks')]).match(/Jane Doe|secret/))
  assert.equal((await post('/v1/nothing', {})).status, 404)
  assert.equal((await server.fetch('/v1/compare')).status, 405)
})
test('the code itself and the hour are never stored', async () => {
  const all = JSON.stringify([await rows('setups'), await rows('benchmarks'), await rows('games')])
  assert.ok(!all.includes(key(1)))
  assert.match((await rows('benchmarks'))[0].day, /^\d{4}-\d\d-\d\d$/)
})
test('one PC cannot flood the database', async () => {
  let saved = 0
  for (let i = 0; i < 25; i++) saved += +(await post('/v1/benchmark', { key: key(77), app, pc: pc({ cpu: 'Flood CPU 9000' }), benchmark: score() })).body.saved
  assert.equal(saved, 20)
})
test('one address cannot ask without end', async () => {
  const same = { 'cf-connecting-ip': '192.0.2.1' }
  const answers = await Promise.all(Array.from({ length: 45 }, () => post('/v1/compare', { pc: pc() }, same)))
  assert.ok(answers.some((r) => r.status === 429) && answers.some((r) => r.status === 200))
})
test('deleting removes everything of one person and nothing else', async () => {
  const before = (await rows('games')).length
  const { body } = await post('/v1/forget', { key: key(1) })
  assert.equal(body.deleted, 4)
  assert.equal((await rows('games')).length, before - 3)
  assert.deepEqual((await post('/v1/forget', { key: key(1) })).body, { deleted: 0 })
  assert.equal((await post('/v1/expect', { pc: pc(), width: 1920, height: 1080 })).body.games.length, 0, 'four are too few again')
})
test('results older than two years are deleted', async () => {
  const db = await database()
  await db.prepare("UPDATE benchmarks SET day = '2020-01-01' WHERE setup IN (SELECT id FROM setups WHERE cpu = 'Flood CPU 9000')").run()
  await server.getWorker().scheduled({ cron: '0 4 * * 1' })
  assert.ok(!(await rows('setups')).some((r) => r.cpu === 'Flood CPU 9000'))
  assert.ok((await rows('benchmarks')).length > 0)
})
