import { useEffect, useState } from 'react'
import {
  Activity, AppWindow, Box, Bug, Car, CircleX, Cloud, Code, Cpu, Crosshair, FileText, Flame, Gamepad2, Gauge, Globe, Hexagon, Keyboard, Layers, Maximize,
  MessageCircle, MousePointer2, Music, PanelTopClose, Power, Search, Share2, Shield, Swords, Timer, VideoOff, VolumeX, Wifi, Zap, type LucideIcon,
} from 'lucide-react'
import { api } from '../lib/api'
import { learn } from '../lib/tint'

const SHAPES: Record<string, LucideIcon> = {
  valorant: Crosshair, overwatch: Hexagon, fivem: Car, gta5: Car, rocketleague: Car, cs2: Crosshair, apex: Crosshair, r6: Shield,
  fortnite: Gamepad2, lol: Swords, dota2: Swords, rivals: Zap,
  power: Zap, recording: VideoOff, game_mode: Gamepad2, windowed: AppWindow, hags: Cpu, mouse: MousePointer2, sticky: Keyboard, transparency: Layers,
  priority: Zap, fullscreen: Maximize, fastgpu: Cpu, quiet: VolumeX, close_in_game: PanelTopClose, autostart: Power,
  measure: Activity, counter: Gauge, share: Share2, net: Wifi, auto_close: CircleX, temp: Timer, crashes: Bug, logs: FileText, shaders: Flame,
}
const APPS: [RegExp, LucideIcon][] = [
  [/chrome|edge|firefox|brave|opera|vivaldi|arc\./i, Globe], [/discord|teams|slack|whatsapp|telegram/i, MessageCircle],
  [/spotify|music|audio/i, Music], [/msmpeng|defender|vgc|vgtray/i, Shield], [/drive|dropbox|sync/i, Cloud],
  [/steam|epic|riot|battle|eadesktop|game/i, Gamepad2], [/code|cursor|studio|node/i, Code], [/search/i, Search],
  [/dwm|explorer|svchost|system|csrss|webview/i, AppWindow],
]

export function Icon({ id, exe, size = 20 }: { id?: string; exe?: string; size?: number }) {
  const Shape = (id && SHAPES[id]) || APPS.find(([r]) => exe && r.test(exe))?.[1] || (id?.startsWith('own-') ? Gamepad2 : Box)
  return <Shape size={size} strokeWidth={2} aria-hidden="true" />
}

const ready = new Map<string, string | null>()
const asked = new Map<string, Promise<string | null>>()

export function RealIcon({ game, exe, size = 24 }: { game?: string; exe?: string; size?: number }) {
  const key = game ?? exe ?? ''
  const [, arrived] = useState(0)
  useEffect(() => {
    if (ready.has(key)) return
    let live = true
    if (!asked.has(key)) asked.set(key, api.icon({ game, exe }).catch(() => null).then((s) => { ready.set(key, s); if (s && game) void learn(game, s); return s }))
    void asked.get(key)!.then((s) => { if (live && s) arrived((n) => n + 1) })
    return () => { live = false }
  }, [key, game, exe])
  const src = ready.get(key)
  return src ? <img src={src} width={size} height={size} alt="" /> : <Icon id={game} exe={exe} size={size > 24 ? size - 2 : 20} />
}
