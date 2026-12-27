export const VERSION = '0.10.0'
export const UPDATED = '27 December 2026'

type Section = readonly [title: string, text: string]

export const PRIVACY: Section[] = [
  ['Nothing leaves without your yes', 'Overhead has no account and no ads. It sends nothing about you or your PC unless you turn on sharing, and it works the same without it.'],
  ['What stays on this PC', 'Your choices, the old values needed for undo, statistics of your games, benchmark results and five automatic copies of them. They are plain files in %LOCALAPPDATA%\\Overhead. Pictures you choose for games stay on this PC too.'],
  ['What it looks at', 'Names and CPU use of running programs, sensors of the graphics card, Windows settings and, if you turn on Measure FPS, the time of each frame as reported by Windows. It is used on the spot to show you the numbers.'],
  ['When it uses the internet', 'Apart from sharing, only when you press a button. Test connection sends pings to your router and to 1.1.1.1 (Cloudflare). Check my parts downloads two public lists from browser.geekbench.com (Primate Labs). Like every website, they see your IP address. Your parts are not sent.'],
  ['Microsoft WebView2', 'The window is drawn by the WebView2 part of Windows. Microsoft handles its diagnostic data under your Windows privacy settings.'],
  ['Your control', 'Delete my data removes statistics, benchmarks, downloaded lists and everything you shared. The uninstaller puts back your settings and removes the program.'],
]

export const SHARING: Section[] = [
  ['If you turn on sharing', 'After a benchmark or a game with measured FPS, Overhead sends the names of your CPU and graphics card, the number of threads, size, type, speed and number of your memory sticks, and the results. For a game also its name, screen size, refresh rate, minutes and frame rate. With them go the version of the app and a random code made on your PC. Of the date only the day is kept.'],
  ['Why, and for how long', 'To show how PCs with the same parts do and to estimate FPS from real games. Comparisons appear only with at least five different PCs. Results are deleted after two years. The basis is your consent, and you can take it back at any time. If you are under 16, let a parent decide.'],
  ['Where it goes', 'To the database of Overhead at Cloudflare, Inc. Cloudflare carries the connection and therefore sees your IP address. Overhead uses it for a moment to stop abuse and does not save it. To compare, only the names of your CPU and graphics card and the screen size are sent, without the code.'],
]

export const TERMS: Section[] = [
  ['What you get', 'A tool that changes Windows settings, game settings files you choose and, on supported cards, clock and power limits. It is provided as it is, without a promise of more FPS on every PC.'],
  ['Overclocking', 'Raising clocks or power adds heat and can cause crashes or lost work, and some makers exclude it from the warranty. You decide, and you try it at your own risk.'],
  ['Anti-cheat', 'Overhead does not touch running games. Still, each game maker sets its own rules and can change them. No one can guarantee how an anti-cheat will treat other programs.'],
  ['Undo', 'Overhead saves the old value before each change and restores it when you ask. Keep a backup of important files anyway, as with any system tool.'],
  ['Liability', 'As far as the law allows, the author is not liable for lost data, lost accounts or damaged parts. Rights that the law gives to consumers stay as they are.'],
  ['Names', 'VALORANT, Overwatch, FiveM, Counter-Strike and other names belong to their owners. Overhead is independent and is not made, approved or supported by them.'],
]

export const CREDITS: readonly (readonly [string, string, string])[] = [
  ['Tauri', 'MIT or Apache-2.0', 'Window and installer base'],
  ['React', 'MIT', 'Interface'],
  ['React Bits, David Haz', 'MIT + Commons Clause', 'Spark, spotlight, slider, glare and count effects, adapted'],
  ['Lucide', 'ISC', 'Icons'],
  ['Bible Strong Avatar, S. Montlouis-Calixte', 'MIT', 'Mascot engine'],
  ['SN Pro', 'OFL-1.1', 'Typefaces'],
  ['windows-sys, serde, base64', 'MIT or Apache-2.0', 'Rust libraries'],
  ['Cloudflare Workers and D1', 'Cloudflare', 'Database for shared results'],
  ['Geekbench Browser', 'Primate Labs', 'Scores for the FPS estimate'],
]
