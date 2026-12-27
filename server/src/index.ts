import * as check from './check.ts'
import { range, spread } from './math.ts'

export type Env = { DB: D1Database; LIMIT?: RateLimit }

const ENOUGH = 5
const DAILY = { benchmarks: 20, games: 60 }
const RECENT = 400
const BODY = 4096

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const today = () => new Date().toISOString().slice(0, 10)
const hash = async (key: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map((b) => b.toString(16).padStart(2, '0')).join('')

async function read(request: Request) {
  const text = await request.text()
  if (text.length > BODY) throw new check.Refused('body is too long')
  try { return check.object(JSON.parse(text)) } catch (e) { throw e instanceof check.Refused ? e : new check.Refused('body is not JSON') }
}

async function setup(db: D1Database, owner: string, p: check.Pc) {
  const values = [owner, p.cpu, p.gpu, p.threads, p.ram_gb, p.ram_ddr, p.ram_mhz, p.ram_sticks]
  const row = await db.prepare(`INSERT INTO setups (owner, cpu, gpu, threads, ram_gb, ram_ddr, ram_mhz, ram_sticks) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT DO UPDATE SET cpu = excluded.cpu RETURNING id`).bind(...values).first<{ id: number }>()
  return row!.id
}

async function full(db: D1Database, owner: string, table: keyof typeof DAILY) {
  const row = await db.prepare(`SELECT count(*) AS n FROM ${table} JOIN setups ON setups.id = ${table}.setup WHERE owner = ? AND day = ?`).bind(owner, today()).first<{ n: number }>()
  return row!.n >= DAILY[table]
}

const routes: Record<string, (o: Record<string, unknown>, db: D1Database) => Promise<unknown>> = {
  async '/v1/benchmark'(o, db) {
    const [app, p, b, owner] = [check.version(o), check.pc(o.pc), check.benchmark(o.benchmark), await hash(check.key(o))]
    if (await full(db, owner, 'benchmarks')) return { saved: false }
    await db.prepare('INSERT INTO benchmarks (setup, day, app, single, multi, latency_ns, bandwidth_gb, gpu) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(await setup(db, owner, p), today(), app, b.single, b.multi, b.latency_ns, b.bandwidth_gb, b.gpu).run()
    return { saved: true }
  },

  async '/v1/game'(o, db) {
    const [app, p, g, owner] = [check.version(o), check.pc(o.pc), check.game(o.game), await hash(check.key(o))]
    if (await full(db, owner, 'games')) return { saved: false }
    await db.prepare('INSERT INTO games (setup, day, app, game, width, height, hz, minutes, average, low1, stutters, capped) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(await setup(db, owner, p), today(), app, g.game, g.width, g.height, g.hz, g.minutes, g.average, g.low1, g.stutters, +check.capped(g)).run()
    return { saved: true }
  },

  async '/v1/compare'(o, db) {
    const p = check.parts(o.pc)
    const same = async (column: 'cpu' | 'gpu', name: string) => name === 'Unknown' ? [] : (await db.prepare(`
      SELECT single, multi, latency_ns, bandwidth_gb, b.gpu AS gpu FROM benchmarks b
      WHERE b.id IN (SELECT max(b.id) FROM benchmarks b JOIN setups s ON s.id = b.setup WHERE s.${column} = ? GROUP BY s.owner ORDER BY max(b.id) DESC LIMIT ${RECENT})`)
      .bind(name).all<check.Benchmark>()).results
    const [cpu, gpu] = [await same('cpu', p.cpu), await same('gpu', p.gpu)]
    const cards = gpu.flatMap((r) => r.gpu ?? [])
    return {
      cpu: cpu.length < ENOUGH ? null : {
        pcs: cpu.length, single: spread(cpu.map((r) => r.single)), multi: spread(cpu.map((r) => r.multi)),
        latency_ns: spread(cpu.map((r) => r.latency_ns)), bandwidth_gb: spread(cpu.map((r) => r.bandwidth_gb)),
      },
      gpu: cards.length < ENOUGH ? null : { pcs: cards.length, gpu: spread(cards) },
    }
  },

  async '/v1/expect'(o, db) {
    const [p, s] = [check.parts(o.pc), check.screen(o)]
    const { results } = await db.prepare(`
      SELECT game, sum(average * minutes) / sum(minutes) AS average, sum(low1 * minutes) / sum(minutes) AS low1
      FROM games JOIN setups ON setups.id = games.setup
      WHERE cpu = ? AND gpu = ? AND width = ? AND height = ? AND capped = 0
      GROUP BY game, owner ORDER BY max(games.id) DESC LIMIT ${RECENT * 4}`).bind(p.cpu, p.gpu, s.width, s.height).all<{ game: string; average: number; low1: number }>()
    const games = Map.groupBy(results, (r) => r.game)
    return {
      games: [...games].filter(([, rows]) => rows.length >= ENOUGH)
        .map(([game, rows]) => ({ game, pcs: rows.length, ...range(rows.map((r) => r.average)), low1: Math.round(spread(rows.map((r) => r.low1)).middle) })),
    }
  },

  async '/v1/forget'(o, db) {
    const owner = await hash(check.key(o))
    const mine = '(SELECT id FROM setups WHERE owner = ?)'
    const done = await db.batch([
      db.prepare(`DELETE FROM benchmarks WHERE setup IN ${mine}`).bind(owner),
      db.prepare(`DELETE FROM games WHERE setup IN ${mine}`).bind(owner),
      db.prepare('DELETE FROM setups WHERE owner = ?').bind(owner),
    ])
    return { deleted: done[0].meta.changes + done[1].meta.changes }
  },
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === '/' && request.method === 'GET') return json({ name: 'Overhead', ok: true })
    const route = Object.hasOwn(routes, pathname) ? routes[pathname] : undefined
    if (!route) return json({ error: 'Not found' }, 404)
    if (request.method !== 'POST') return json({ error: 'Use POST' }, 405)
    const who = request.headers.get('cf-connecting-ip') ?? 'local'
    if (env.LIMIT && !(await env.LIMIT.limit({ key: who })).success) return json({ error: 'Too many requests' }, 429)
    try {
      return json(await route(await read(request), env.DB))
    } catch (e) {
      if (e instanceof check.Refused) return json({ error: e.message }, 400)
      console.error(pathname, e instanceof Error ? e.message : 'unknown')
      return json({ error: 'The server has a problem' }, 500)
    }
  },

  async scheduled(_, env) {
    const end = new Date(Date.now() - 730 * 86_400_000).toISOString().slice(0, 10)
    await env.DB.batch([
      env.DB.prepare('DELETE FROM benchmarks WHERE day < ?').bind(end),
      env.DB.prepare('DELETE FROM games WHERE day < ?').bind(end),
      env.DB.prepare('DELETE FROM setups WHERE id NOT IN (SELECT setup FROM benchmarks) AND id NOT IN (SELECT setup FROM games)'),
    ])
  },
} satisfies ExportedHandler<Env>
