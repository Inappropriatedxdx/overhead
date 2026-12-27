import type { Cleaned, Compare, Copy, Estimate, GameDetail, Hardware, LiveGame, Net, Outcome, Report, Scan, Score, SetupInfo, SharedPc, Snapshot, State, Stats, Stress } from './api'

const T = (id: string, name: string, why: string, recommended: boolean, x = {}) => ({
  id, name, why, recommended, admin: false, restart: false, on: false, ours: false, unavailable: null, ...x,
})
const G = (id: string, name: string, x = {}) => ({ id, name, installed: true, running: false, priority: false, external: false, own: false, ...x })
const state: State = {
  tweaks: [
    T('power', 'High performance power plan', 'Stops the CPU from parking cores and dropping its clock between frames. Uses more power, so it is skipped on battery.', true),
    T('recording', 'Background recording off', 'Windows can keep recording the last minutes of play. This frees the CPU and video encoder it uses. Your own clips in other apps still work.', true),
    T('game_mode', 'Game Mode on', 'Windows favours the game and holds back driver installs and restart prompts while you play.', true, { on: true }),
    T('windowed', 'Faster windowed games', 'Lets older DirectX games in a window or borderless use the low-latency path that fullscreen has. Restart the game to see it.', true),
    T('sticky', 'Sticky Keys pop-up off', 'Pressing Shift five times opens a Windows question in the middle of a fight. This turns that shortcut off.', true, { restart: true }),
    T('transparency', 'Window transparency off', 'The blur behind the taskbar and menus is drawn by the graphics card all the time. You notice it on small or old cards.', false),
    T('hags', 'Hardware GPU scheduling', 'The graphics card manages its own queue. Needed for DLSS Frame Generation. It helps some PCs and hurts others, so test it.', false, { admin: true, restart: true }),
    T('mouse', 'Mouse acceleration off', 'The pointer moves the same distance at any speed. Shooters with raw input already ignore it; the desktop and other games do not.', false),
  ],
  games: [G('valorant', 'VALORANT'), G('overwatch', 'Overwatch'), G('fivem', 'FiveM'), G('cs2', 'Counter-Strike 2')],
  settings: { quiet: false, close_in_game: true, power_in_game: false, welcomed: false, share: false, share_asked: false, wide: false, counter: false, counter_large: false, language: '' }, system_language: navigator.language.startsWith('it') ? 'it' : 'en', share: { contact: 'privacy@example.com', count: 0 }, autostart: false, active: 0, measuring: false, auto_close: [['Spotify.exe', 'Spotify']],
}
const profiles = new Set<string>()
const options: Record<string, boolean> = {}
const detail = (id: string): GameDetail => ({
  fullscreen: !!options['fullscreen:' + id], fastgpu: null,
  profile: id === 'valorant' ? null : { applied: profiles.has(id), changes: [
    { name: 'Shadows', from: '3', to: '1' }, ...(id === 'fivem' ? [{ name: 'Grass', from: '3', to: '0' }] : []), { name: 'Reflections', from: '3', to: '1' },
    { name: 'Anti-aliasing (MSAA)', from: '4', to: '0' }, { name: 'Depth of field', from: 'true', to: 'false' },
  ] },
})
const all = (on: boolean) => {
  state.tweaks.forEach((t) => { if (t.recommended && t.id !== 'game_mode') t.on = t.ours = on })
  state.games.forEach((g) => (g.priority = on))
  state.settings.quiet = on
  if (!on) profiles.clear()
}
const count = () => {
  state.active = state.tweaks.filter((t) => t.ours).length + state.games.filter((g) => g.priority).length + +state.settings.quiet + profiles.size
  return structuredClone(state)
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
let cleaned = false
let hz = 60
const wavy = (average: number, seed: number, points = 120) => Array.from({ length: points }, (_, i) => Math.round(average * (1 + 0.05 * Math.sin(i / 5 + seed) + 0.04 * Math.sin(i / 1.7) - (i % 31 === seed % 31 ? 0.28 : 0) - (i < 4 ? 0.3 - i * 0.07 : 0))))
const past = (game: string, minutes: number, average: number, low1: number, cut: boolean, load: number): Report => ({
  game, minutes, average: load, peak: load * 3.1, memory_peak_gb: 19.2, memory_total_gb: 31.9, cut, fps: { average, low1, stutters: cut ? 0.6 : 2.1 },
  line: wavy(average, minutes), apps: [['Chrome', 'chrome.exe', load * 0.45], ['Discord', 'Discord.exe', load * 0.22], ['Windows Defender', 'MsMpEng.exe', load * 0.13]],
})
const history = [
  past('valorant', 34, 251, 142, false, 14.8), past('overwatch', 22, 164, 98, false, 15.6), past('valorant', 41, 244, 138, false, 16.1), past('valorant', 36, 257, 149, false, 13.2),
  past('valorant', 39, 263, 171, true, 9.1), past('overwatch', 26, 171, 116, true, 9.9), past('valorant', 33, 259, 166, true, 8.7), past('valorant', 38, 266, 174, true, 9.4),
]
let played = 0
const day = (n: number) => Math.round(Date.now() / 1000) - n * 86400
export const copies: Copy[] = [
  { id: '3', at: day(0), version: '0.10.0', games: 8, benchmarks: 2 }, { id: '2', at: day(1), version: '0.9.4', games: 7, benchmarks: 2 }, { id: '1', at: day(4), version: '0.8.0', games: 3, benchmarks: 1 },
]
const startup = [
  { id: 'Discord', name: 'Discord', on: true }, { id: 'Spotify', name: 'Spotify', on: true },
  { id: 'Steam', name: 'Steam', on: true }, { id: 'Edge', name: 'Microsoft Edge', on: false },
]

const listeners = new Map<string, Set<(v: unknown) => void>>()
const emit = (name: string, v: unknown) => listeners.get(name)?.forEach((f) => f(v))
let tune = { core: 0, memory: 0, power: 220 }
let trial: typeof tune | null = null
let stopped = false
let beat = 0
const scores: Score[] = [
  { at: 1798000000, single: 1588, multi: 9410, latency_ns: 92.4, bandwidth_gb: 29.6, gpu: 610 },
  { at: 1798200000, single: 1637, multi: 9866, latency_ns: 74.6, bandwidth_gb: 41.2, gpu: 634 },
]
function hardware(): Hardware {
  beat++
  const t = trial ?? tune
  const wave = (n: number, by: number) => Math.round(n + by * Math.sin(beat / 2.3))
  return {
    gpu: {
      name: 'NVIDIA GeForce RTX 3070', load: wave(62, 14), core_mhz: wave(1890, 25) + t.core, core_max_mhz: 2100, memory_mhz: 7001 + t.memory / 2,
      temperature: wave(61, 2), hotspot: null, power_w: wave(168, 20), power_limit_w: t.power, fan: wave(48, 3), vram_used_mb: 3420, vram_total_mb: 8192,
      limit: 'Nothing', rebar: true, tune: { core: t.core, core_max: 200, memory: t.memory, memory_max: 1200, power: t.power, power_min: 100, power_default: 220, power_max: 270 },
    },
    cpu: { name: 'AMD Ryzen 5 5600X 6-Core Processor', threads: 12, base_mhz: 3700, mhz: wave(4540, 60), cores: Array.from({ length: 12 }, (_, i) => Math.max(3, wave(28 + ((i * 53) % 61), 12))) },
    memory: [{ mb: 8192, ddr: 4, rated: 3200, running: 2133 }, { mb: 8192, ddr: 4, rated: 3200, running: 2133 }],
  }
}
const closed = new Set<string>()
const USES = [
  { exe: 'chrome.exe', name: 'Chrome', share: 0.4, memory_mb: 2410, closable: true }, { exe: 'Discord.exe', name: 'Discord', share: 0.17, memory_mb: 486, closable: true },
  { exe: 'MsMpEng.exe', name: 'Windows Defender', share: 0.12, memory_mb: 260, closable: false }, { exe: 'Spotify.exe', name: 'Spotify', share: 0.06, memory_mb: 391, closable: true },
]
function stream(f: (s: Snapshot) => void) {
  let i = 0
  const tick = () => {
    const w = 17 + 6 * Math.sin(i / 3) + 4 * Math.sin(i * 1.7)
    i++
    const apps = USES.filter((u) => !closed.has(u.exe)).map(({ share, ...u }) => ({ ...u, cpu: w * share }))
    const gone = USES.filter((u) => closed.has(u.exe)).reduce((sum, u) => sum + u.share, 0)
    f({ overhead: w * (1 - gone), game_cpu: 0, processes: 231, memory_used_gb: 9.4, memory_total_gb: 16, running: [], fps: null, apps })
  }
  for (let k = 0; k < 60; k++) tick()
  return setInterval(tick, 1000)
}

export const demo = {
  async call(cmd: string, a: any): Promise<unknown> {
    if (cmd === 'undo_all') {
      await wait(500); all(false)
      return { state: count(), failed: [] } satisfies Outcome
    }
    if (cmd === 'prioritize') { await wait(700); state.games.forEach((g) => { g.priority = g.installed }); return { state: count(), failed: [] } satisfies Outcome }
    if (cmd === 'board') return { maker: 'ASUSTeK COMPUTER INC.', model: 'TUF GAMING B550-PLUS', uefi: true }
    if (cmd === 'close_app') { closed.add(a.exe); return 1 }
    if (cmd === 'close_all') { USES.forEach((u) => { if (u.closable) closed.add(u.exe) }); return 3 }
    if (cmd === 'set_tweak') {
      const g = state.games.find((x) => 'prio:' + x.id === a.id)
      const t = state.tweaks.find((x) => x.id === a.id)
      if (g) g.priority = a.on
      if (t) t.on = t.ours = a.on
      if (a.id.includes(':')) options[a.id] = a.on
      return { state: count(), failed: [] } satisfies Outcome
    }
    if (cmd === 'set_option') {
      if (a.name === 'autostart') state.autostart = a.on
      else state.settings[a.name as 'quiet'] = a.on
      return count()
    }
    if (cmd === 'scan') {
      await wait(200)
      const n = cleaned ? 0 : 1
      return { gpu: 'Graphics card', driver_changed: false, items: [
        { id: 'temp', name: 'Temporary files', note: 'Left behind by apps, older than two days', bytes: 2.9e9 * n, files: 4210, recommended: !!n },
        { id: 'crashes', name: 'Crash reports', note: 'Saved after games and apps crashed', bytes: 6.4e8 * n, files: 12, recommended: !!n },
        { id: 'logs', name: 'Game logs', note: 'Old Riot, Battle.net and FiveM logs', bytes: 1.1e8 * n, files: 96, recommended: !!n },
        { id: 'shaders', name: 'Shader cache', note: 'Keeps games smooth. Clear it only if you see new stutter or glitches', bytes: 3.8e9, files: 890, recommended: false },
      ] } satisfies Scan
    }
    if (cmd === 'clean') { await wait(500); cleaned = true; return { bytes: 3.65e9, files: 4318, skipped: 7 } satisfies Cleaned }
    if (cmd === 'check_pc') return [
      hz < 144
        ? { id: 'display0', title: '1920×1080 monitor at 60 Hz', note: 'It can do 144 Hz. You are not seeing the frames your PC already makes.', good: false, display: ['demo', 144], open: null }
        : { id: 'display0', title: '1920×1080 monitor at 144 Hz', note: 'This is its highest rate at this resolution.', good: true, display: null, open: null },
      { id: 'ram_speed', title: 'DDR4 memory at 2133 MT/s', note: 'It is rated for 3200. Turn on XMP or EXPO in the BIOS: in CPU-bound games like VALORANT it can matter more than any tweak.', good: false, display: null, open: null },
      { id: 'isolation', title: 'Memory integrity is on', note: "It protects Windows and can cost a few FPS. Riot's anti-cheat may require it, so Overhead leaves the choice to you.", good: true, display: null, open: 'windowsdefender://coreisolation' },
      { id: 'disk', title: '212 GB free on C:', note: 'Enough room for shaders and updates.', good: true, display: null, open: null },
    ].sort((x, y) => +x.good - +y.good)
    if (cmd === 'end_rate') { if (a.keep) hz = 144; return }
    if (cmd === 'startup_apps') return structuredClone(startup)
    if (cmd === 'set_startup') { startup.find((x) => x.id === a.id)!.on = a.on; return structuredClone(startup) }
    if (cmd === 'live_game') {
      if (!state.measuring) { played = 0; return { state: 'off', name: '', game: '', seconds: 0, now: null, fps: null, line: [] } satisfies LiveGame }
      played++
      const line = wavy(258, 7, 600).slice(0, 30 + played).slice(-120)
      return (played < 4 ? { state: 'waiting', name: '', game: '', seconds: 0, now: null, fps: null, line: [] }
        : { state: 'running', name: 'VALORANT', game: 'valorant', seconds: 30 + played, now: line.at(-1)!, fps: { average: 256, low1: 168, stutters: 0.6 }, line }) satisfies LiveGame
    }
    if (cmd === 'setup_info') {
      const remove = (window as { OVERHEAD_SETUP?: unknown }).OVERHEAD_SETUP === 'remove'
      return { remove, version: '0.10.0', installed: '0.9.4', language: state.system_language, data: { id: '', at: day(0), version: '0.9.4', games: 8, benchmarks: 2 }, copies, autostart: true, desktop: false, changes: 6, shared: 0 } satisfies SetupInfo
    }
    if (cmd === 'setup_step' || cmd === 'remove_step') { await wait(a.step === 'files' || a.step === 'undo' ? 1100 : 250); return }
    if (cmd === 'setup_end') { location.reload(); return }
    if (cmd === 'copies') return copies
    if (cmd === 'save_copy') return true
    if (cmd === 'pick_copy') return { id: 'Overhead 2026-12-20.json', at: 1797700000, version: '0.9.0', games: 21, benchmarks: 4 } satisfies Copy
    if (cmd === 'restore_copy') { await wait(500); return count() }
    if (cmd === 'last_game') return history.at(-1)
    if (cmd === 'stats') return {
      history, names: { valorant: 'VALORANT', overwatch: 'Overwatch' },
      proof: [
        { game: 'valorant', with: { games: 3, average: 262.8, low1: 170.6 }, without: { games: 3, average: 250.4, low1: 142.8 } },
        { game: 'overwatch', with: { games: 1, average: 171, low1: 116 }, without: { games: 1, average: 164, low1: 98 } },
      ],
    } satisfies Stats
    if (cmd === 'measure') { await wait(400); state.measuring = a.on; return count() }
    if (cmd === 'add_game') {
      if (!state.games.some((g) => g.own)) state.games.push({ id: 'own-game.exe', name: 'My game', installed: true, running: false, priority: false, external: false, own: true })
      return count()
    }
    if (cmd === 'remove_game') { state.games = state.games.filter((g) => g.id !== a.id); return { state: count(), failed: [] } satisfies Outcome }
    if (cmd === 'set_language') { state.settings.language = a.language; return structuredClone(state) }
    if (cmd === 'game_detail') return detail(a.id)
    if (cmd === 'set_profile') { await wait(250); if (a.on) profiles.add(a.id); else profiles.delete(a.id); return detail(a.id) }
    if (cmd === 'hardware') return hardware()
    if (cmd === 'try_overclock') { await wait(500); trial = { core: a.core, memory: a.memory, power: a.power }; return 20 }
    if (cmd === 'end_overclock') { if (a.keep && trial) tune = trial; trial = null; return }
    if (cmd === 'benchmarks') return structuredClone(scores)
    if (cmd === 'run_benchmark') {
      for (const step of ['One core', 'All cores', 'Memory latency', 'Memory bandwidth']) { emit('bench', { step }); await wait(700) }
      const s: Score = { at: Date.now() / 1000, single: 1642, multi: 9904, latency_ns: 74.1, bandwidth_gb: 41.8, gpu: a.gpu }
      scores.push(s)
      if (state.settings.share) { state.share!.count++; emit('game', null) }
      return s
    }
    if (cmd === 'stress') {
      stopped = false
      let n = 0
      for (; n < a.seconds && !stopped; n++) { emit('stress', { seconds: n, of: a.seconds, errors: 0, done: false }); await wait(120) }
      return { seconds: n, of: a.seconds, errors: 0, done: true } satisfies Stress
    }
    if (cmd === 'stop_stress') { stopped = true; return }
    if (cmd === 'estimate') { await wait(900); return {
      cpu: { name: 'AMD Ryzen 5 5600X', score: 2000, beats: 71 }, gpu: { name: 'NVIDIA GeForce RTX 3070', score: 121926, beats: 88 }, width: 1920, height: 1080,
      games: [
        state.settings.share ? { game: 'valorant', low: 268, typical: 312, high: 371, limit: '', pcs: 23 } : { game: 'valorant', low: 215, typical: 310, high: 420, limit: 'cpu', pcs: null },
        { game: 'overwatch', low: 155, typical: 220, high: 295, limit: 'gpu', pcs: null },
        { game: 'cs2', low: 170, typical: 240, high: 325, limit: 'cpu', pcs: null },
      ],
    } satisfies Estimate }
    if (cmd === 'share_preview') return { cpu: 'AMD Ryzen 5 5600X 6-Core Processor', gpu: 'NVIDIA GeForce RTX 3070', threads: 12, ram_gb: 32, ram_ddr: 4, ram_mhz: 2133, ram_sticks: 2 } satisfies SharedPc
    if (cmd === 'set_share') { await wait(250); state.settings.share = a.on; state.settings.share_asked = true; return count() }
    if (cmd === 'forget_shared') { await wait(500); state.settings.share = false; state.share!.count = 0; return count() }
    if (cmd === 'compare') { await wait(500); return (state.settings.share ? {
      cpu: { pcs: 41, single: { low: 1590, middle: 1655, high: 1710 }, multi: { low: 10350, middle: 10840, high: 11270 }, latency_ns: { low: 66.8, middle: 71.2, high: 78 }, bandwidth_gb: { low: 40.6, middle: 44.9, high: 49.5 } },
      gpu: { pcs: 23, gpu: { low: 588, middle: 631, high: 664 } },
    } : { cpu: null, gpu: null }) satisfies Compare }
    if (cmd === 'open_apps') return [['chrome.exe', 'Chrome'], ['Discord.exe', 'Discord'], ['Spotify.exe', 'Spotify'], ['Code.exe', 'VS Code']]
    if (cmd === 'set_auto_close') {
      state.auto_close = state.auto_close.filter((x) => x[0] !== a.exe)
      if (a.on) state.auto_close.push([a.exe, a.exe.replace('.exe', '').replace(/^./, (c: string) => c.toUpperCase())])
      return count()
    }
    if (cmd === 'test_net') { await wait(1600); return { router: { sent: 25, lost: 0, average: 2.1, jitter: 0.8 }, internet: { sent: 25, lost: 0, average: 14.2, jitter: 1.3 }, good: true, verdict: 'Stable. Lag in a game comes from its server or its distance.' } satisfies Net }
    return cmd === 'get_state' ? count() : 1
  },
  on(name: string, f: (v: unknown) => void) {
    listeners.set(name, (listeners.get(name) ?? new Set()).add(f))
    const timer = name === 'snapshot' ? stream(f as (s: Snapshot) => void) : undefined
    return () => { listeners.get(name)?.delete(f); clearInterval(timer) }
  },
}
