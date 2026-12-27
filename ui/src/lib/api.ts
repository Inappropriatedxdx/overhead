import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { demo } from './demo'
import type { Language } from './language'

export type AppUse = { exe: string; name: string; cpu: number; memory_mb: number; closable: boolean }
export type Snapshot = {
  overhead: number; game_cpu: number; processes: number
  memory_used_gb: number; memory_total_gb: number; apps: AppUse[]; running: string[]; fps: number | null
}
export type Tweak = {
  id: string; name: string; why: string; recommended: boolean; admin: boolean
  restart: boolean; on: boolean; ours: boolean; unavailable: string | null
}
export type Game = { id: string; name: string; installed: boolean; running: boolean; priority: boolean; external: boolean; own: boolean }
export type Settings = { quiet: boolean; close_in_game: boolean; power_in_game: boolean; welcomed: boolean; share: boolean; share_asked: boolean; wide: boolean; counter: boolean; counter_large: boolean; language: '' | Language }
export type State = {
  tweaks: Tweak[]; games: Game[]; settings: Settings
  system_language: Language
  share: { contact: string; count: number } | null
  autostart: boolean; active: number; measuring: boolean; auto_close: [string, string][]
}
export type Outcome = { state: State; failed: [string, string][] }
export type GameDetail = {
  fullscreen: boolean | null; fastgpu: boolean | null
  profile: { applied: boolean; changes: { name: string; from: string; to: string }[] } | null
}
export type CleanItem = { id: string; name: string; note: string; bytes: number; files: number; recommended: boolean }
export type Scan = { items: CleanItem[]; gpu: string | null; driver_changed: boolean }
export type Cleaned = { bytes: number; files: number; skipped: number }
export type Finding = { id: string; title: string; note: string; good: boolean; display: [string, number] | null; open: string | null }
export type Board = { maker: string; model: string; uefi: boolean }
export type StartupApp = { id: string; name: string; on: boolean }
export type Report = {
  game: string; minutes: number; average: number; peak: number
  memory_peak_gb: number; memory_total_gb: number; apps: [string, string, number][]
  fps: { average: number; low1: number; stutters: number } | null; cut: boolean
  line: number[]
}
export type LiveGame = {
  state: 'off' | 'waiting' | 'starting' | 'running' | 'silent' | 'deaf'
  name: string; game: string; seconds: number; now: number | null; fps: Report['fps']; line: number[]
}
export type Copy = { id: string; at: number; version: string; games: number; benchmarks: number }
export type Side = { games: number; average: number; low1: number }
export type Stats = { history: Report[]; proof: { game: string; with: Side | null; without: Side | null }[]; names: Record<string, string> }
export type Line = { sent: number; lost: number; average: number; jitter: number }
export type Net = { router: Line | null; internet: Line; good: boolean; verdict: string }
export type Tune = {
  core: number; core_max: number; memory: number; memory_max: number
  power: number; power_min: number; power_default: number; power_max: number
}
export type Gpu = {
  name: string; load: number | null; core_mhz: number | null; core_max_mhz: number | null; memory_mhz: number | null
  temperature: number | null; hotspot: number | null; power_w: number | null; power_limit_w: number | null; fan: number | null
  vram_used_mb: number | null; vram_total_mb: number | null; limit: string | null; tune: Tune | null; rebar: boolean | null
}
export type Hardware = {
  gpu: Gpu | null
  cpu: { name: string; threads: number; base_mhz: number; mhz: number | null; cores: number[] }
  memory: { mb: number; ddr: number; rated: number; running: number }[]
}
export type Score = { at: number; single: number; multi: number; latency_ns: number; bandwidth_gb: number; gpu: number | null }
export type Stress = { seconds: number; of: number; errors: number; done: boolean }
export type Part = { name: string; score: number; beats: number }
export type Estimate = {
  cpu: Part | null; gpu: Part | null; width: number; height: number
  games: { game: string; low: number; typical: number; high: number; limit: 'cpu' | 'gpu' | ''; pcs: number | null }[]
}
export type SharedPc = { cpu: string; gpu: string; threads: number; ram_gb: number; ram_ddr: number; ram_mhz: number; ram_sticks: number }
export type Spread = { low: number; middle: number; high: number }
export type Compare = {
  cpu: { pcs: number; single: Spread; multi: Spread; latency_ns: Spread; bandwidth_gb: Spread } | null
  gpu: { pcs: number; gpu: Spread } | null
}

export type SetupInfo = {
  remove: boolean; version: string; installed: string | null; language: Language
  data: Copy | null; copies: Copy[]; autostart: boolean; desktop: boolean; changes: number; shared: number
}

export const isApp = '__TAURI_INTERNALS__' in window
const call = <T,>(cmd: string, args: Record<string, unknown> = {}): Promise<T> =>
  isApp ? invoke<T>(cmd, args) : (demo.call(cmd, args) as Promise<T>)

export const api = {
  state: () => call<State>('get_state'),
  setTweak: (id: string, on: boolean) => call<Outcome>('set_tweak', { id, on }),
  prioritize: () => call<Outcome>('prioritize'),
  undoAll: () => call<Outcome>('undo_all'),
  setOption: (name: Exclude<keyof Settings, 'language' | 'share' | 'share_asked'> | 'autostart', on: boolean) => call<State>('set_option', { name, on }),
  setLanguage: (language: '' | Language) => call<State>('set_language', { language }),

  gameDetail: (id: string) => call<GameDetail>('game_detail', { id }),
  setProfile: (id: string, on: boolean) => call<GameDetail>('set_profile', { id, on }),
  play: (id: string) => call<void>('play', { id }),
  addGame: () => call<State>('add_game'),
  removeGame: (id: string) => call<Outcome>('remove_game', { id }),
  icon: (of: { game?: string; exe?: string }) => (isApp ? invoke<string | null>('icon', of) : Promise.resolve(null)),

  closeApp: (exe: string) => call<number>('close_app', { exe }),
  closeAll: () => call<number>('close_all'),
  openApps: () => call<[string, string][]>('open_apps'),
  setAutoClose: (exe: string, on: boolean) => call<State>('set_auto_close', { exe, on }),
  startup: () => call<StartupApp[]>('startup_apps'),
  setStartup: (id: string, on: boolean) => call<StartupApp[]>('set_startup', { id, on }),

  board: () => call<Board>('board'),
  check: () => call<Finding[]>('check_pc'),
  openPage: (link: string) => call<void>('open_page', { link }),
  tryRate: (display: string, hz: number) => call<void>('try_rate', { display, hz }),
  endRate: (keep: boolean) => call<void>('end_rate', { keep }),
  testNet: () => call<Net>('test_net'),

  hardware: () => call<Hardware>('hardware'),
  tryOverclock: (core: number, memory: number, power: number) => call<number>('try_overclock', { core, memory, power }),
  endOverclock: (keep: boolean) => call<void>('end_overclock', { keep }),
  benchmarks: () => call<Score[]>('benchmarks'),
  runBenchmark: (gpu: number | null) => call<Score>('run_benchmark', { gpu }),
  stress: (seconds: number) => call<Stress>('stress', { seconds }),
  stopStress: () => call<void>('stop_stress'),
  estimate: () => call<Estimate>('estimate'),

  sharePreview: () => call<SharedPc>('share_preview'),
  setShare: (on: boolean) => call<State>('set_share', { on }),
  forgetShared: () => call<State>('forget_shared'),
  compare: () => call<Compare>('compare'),

  lastGame: () => call<Report | null>('last_game'),
  stats: () => call<Stats>('stats'),
  liveGame: () => call<LiveGame>('live_game'),
  copies: () => call<Copy[]>('copies'),
  saveCopy: (name: string) => call<boolean>('save_copy', { name }),
  pickCopy: () => call<Copy | null>('pick_copy'),
  restoreCopy: (id: string) => call<State>('restore_copy', { id }),
  measure: (on: boolean) => call<State>('measure', { on }),
  scan: () => call<Scan>('scan'),
  clean: (ids: string[]) => call<Cleaned>('clean', { ids }),
  forget: () => call<void>('forget_history'),

  setupInfo: () => call<SetupInfo>('setup_info'),
  setupStep: (step: string, choice: { data: string; desktop: boolean; autostart: boolean }) => call<void>('setup_step', { step, ...choice }),
  removeStep: (step: string) => call<void>('remove_step', { step }),
  setupEnd: (finish: boolean) => call<void>('setup_end', { finish }),

  onSnapshot: (f: (s: Snapshot) => void) => on('snapshot', f),
  onGame: (f: () => void) => on('game', f),
  onRateBack: (f: () => void) => on('rate', f),
  onBench: (f: (s: { step: string }) => void) => on('bench', f),
  onStress: (f: (s: Stress) => void) => on('stress', f),

  minimize: () => isApp && getCurrentWindow().minimize(),
  close: () => isApp && getCurrentWindow().close(),
}

function on<T>(name: string, f: (v: T) => void): () => void {
  if (!isApp) return demo.on(name, f as (v: unknown) => void)
  const off = listen<T>(name, (e) => f(e.payload))
  return () => void off.then((x) => x())
}
