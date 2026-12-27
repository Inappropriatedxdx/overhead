export type Tip = readonly [name: string, why: string, where: string]
export const TIPS: Record<string, Tip[]> = {
  valorant: [
    ['Multithreaded rendering: on', 'Uses more CPU cores. On a CPU with 6 or more it is the biggest setting in this game.', 'Settings, Video, Graphics Quality'],
    ['NVIDIA Reflex: on + boost', 'Shortens the wait between your click and the picture.', 'Settings, Video, General'],
    ['Limit FPS in background: 30', 'Gives the CPU back while you are on the desktop.', 'Settings, Video, General'],
    ['Quality settings: low', 'Little gain on a good graphics card, because the CPU decides the FPS here.', 'Settings, Video, Graphics Quality'],
  ],
  overwatch: [
    ['Dynamic render scale: off', 'Set render scale to 100% yourself. Automatic scaling blurs targets in big fights.', 'Options, Video, Video'],
    ['Reduce buffering: on', 'Lowers input lag when your PC keeps the FPS above the screen rate.', 'Options, Video, Video'],
    ['NVIDIA Reflex: enabled + boost', 'Helps most when the graphics card is at full load.', 'Options, Video, Video'],
    ['Shadows, fog and reflections: low or off', 'These cost the most for the least information.', 'Options, Video, Graphics Quality'],
  ],
  fivem: [
    ['MSAA: off', 'The most expensive setting in the game. Use FXAA.', 'Settings, Graphics'],
    ['Extended distance scaling: 0', 'Loads the CPU a lot and shows little.', 'Settings, Advanced Graphics'],
    ['Grass quality: normal', 'Heavy outside the city.', 'Settings, Graphics'],
    ['Try another server', 'If FPS is low only on one server, its scripts are the limit, not your PC.', 'FiveM server list'],
  ],
  cs2: [
    ['Anti-aliasing: CMAA2 or 2x MSAA', '8x costs a lot for a small change.', 'Settings, Video, Advanced Video'],
    ['Ambient occlusion: off', 'Pure decoration.', 'Settings, Video, Advanced Video'],
    ['NVIDIA Reflex: enabled + boost', 'Shortens input lag at full graphics load.', 'Settings, Video, Advanced Video'],
  ],
  fortnite: [
    ['Rendering mode: Performance', 'The biggest step in FPS, above all with an older card.', 'Settings, Video, Display'],
    ['Pre-download streamed assets: on', 'Uses disk space to avoid stutter when you land.', 'Epic Games launcher, Library, the three dots, Options'],
    ['NVIDIA Reflex: on + boost', 'Shortens input lag at full graphics load.', 'Settings, Video, Display'],
  ],
}
export const COMMON: Tip[] = [
  ['Shadows: low', 'In most games they are the most expensive setting.', 'Graphics settings of the game'],
  ['Cap FPS just under your average', 'Steady frames feel better than high peaks with drops.', 'Graphics settings of the game'],
  ['DLSS or FSR: quality', 'Helps when the graphics card is the limit.', 'Graphics settings of the game'],
]
