import { ANSWERS_IT } from './answers.it.ts'
import type { Snapshot, State } from './api'
import type { Place } from './app'
import { number, spoken, t } from './language.ts'
import { alike, plain, useful } from './match.ts'

type Context = { state: State; snap: Snapshot | null }
export type Answer = {
  id: string
  ask: string
  words: string[]
  say: string | ((c: Context) => string)
  go?: Place & { label: string }
}

export const ANSWERS: Answer[] = [
  { id: 'start', ask: 'Where do I start?', words: ['start', 'begin', 'first', 'how use', 'inizio', 'iniziare', 'comincio', 'come uso', 'come funziona'],
    say: 'Press Prepare my PC on Home. It turns on the settings that are safe for everyone and gives your games priority. Then open System, Check: the things under To fix usually matter more than any setting.', go: { tab: 'system', section: 'check', label: 'Open the check' } },
  { id: 'slow', ask: 'What is slowing down my PC now?', words: ['slow', 'slowing', 'lento', 'rallenta', 'background', 'cpu usage', 'using cpu', 'usa la cpu', 'sfondo', 'processi'],
    say: ({ snap }) => {
      const top = snap?.apps.filter((a) => a.closable).slice(0, 2) ?? []
      if (!snap || !top.length) return t('Nothing you can close stands out right now.')
      return t('Everything except your game uses {0}% of the CPU. The biggest you can close: {1}.', Math.round(snap.overhead), top.map((a) => `${a.name} ${number(a.cpu, 1)}%`).join(', '))
    }, go: { tab: 'home', label: 'See the list' } },
  { id: 'fps', ask: 'How do I get more FPS?', words: ['more fps', 'fps', 'boost', 'frames', 'increase', 'aumentare', 'piu fps', 'alzare', 'migliorare'],
    say: 'In this order: turn on XMP or EXPO if the check says memory is slow, close heavy apps, lower the graphics settings of the game, then overclock the card. Windows settings come last: they mostly remove drops, they do not double your FPS.', go: { tab: 'system', section: 'check', label: 'Open the check' } },
  { id: 'stutter', ask: 'Why does my game stutter?', words: ['stutter', 'stuttering', 'freeze', 'drops', 'lag spikes', 'scatta', 'scatti', 'cali', 'blocca', 'microscatti'],
    say: 'Common reasons: shaders being built after a driver or game update (it passes after a few matches), memory almost full, or a background app waking up. Measure FPS for a few games and look at the slowest 1%.', go: { tab: 'stats', label: 'Open Stats' } },
  { id: 'ping', ask: 'My ping is high. What can I do?', words: ['ping', 'network', 'internet', 'connection', 'packet loss', 'wifi', 'rete', 'connessione', 'lagga'],
    say: 'Run the connection test. If the router line is bad, the problem is in your home: use a cable. If only the internet line is bad, it is your provider or the route, and no app can fix that.', go: { tab: 'system', section: 'check', label: 'Test connection' } },
  { id: 'ban', ask: 'Can I get banned for using this?', words: ['ban', 'banned', 'anti cheat', 'anticheat', 'vanguard', 'eac', 'battleye', 'safe', 'sicuro', 'bannano', 'bannato', 'rischio'],
    say: 'Overhead does not open, read or change a running game, and it installs no driver. The optional FPS counter is a separate window beside the game, never inside it. It only changes Windows settings, and game settings files when you ask. That is the kind of thing anti-cheats do not look for, but only the game makers decide, so nobody can promise it.' },
  { id: 'valorant', ask: 'Best settings for VALORANT?', words: ['valorant', 'valo', 'riot'],
    say: 'VALORANT is held back by the CPU. Turn on multithreaded rendering and Reflex, give it high priority here, and check that memory runs at full speed.', go: { tab: 'games', label: 'Open Games' } },
  { id: 'overwatch', ask: 'Best settings for Overwatch?', words: ['overwatch', 'ow2', 'ow', 'blizzard'],
    say: 'Render scale 100% with dynamic scaling off, reduce buffering on, Reflex on, shadows and fog low. If the graphics card is at 99%, lower quality first.', go: { tab: 'games', label: 'Open Games' } },
  { id: 'fivem', ask: 'Why is FiveM slow?', words: ['fivem', 'five m', 'gta', 'gta5', 'roleplay'],
    say: 'Mostly because of server scripts and the CPU. If one server is slow and another is fine, it is that server. On your side: MSAA off, extended distance 0, grass normal.', go: { tab: 'games', label: 'Open Games' } },
  { id: 'priority', ask: 'What does high CPU priority do?', words: ['priority', 'priorita', 'cpu priority', 'realtime', 'processor priority'],
    say: 'When the game and another program want the CPU at the same moment, the game goes first. It helps when something runs in the background and does nothing on an idle PC. It uses a Windows setting read at start, so restart the game.', go: { tab: 'games', label: 'Open Games' } },
  { id: 'overclock', ask: 'How do I overclock my graphics card?', words: ['overclock', 'overclocking', 'oc', 'core clock', 'mhz', 'power limit', 'overcloccare', 'scheda video'],
    say: 'Raise the core by 15 to 30 MHz, try it, play for a while, repeat. Then do memory in steps of 100. When you see artifacts or a crash, go back two steps. Every try goes back by itself after 20 seconds unless you keep it.', go: { tab: 'lab', section: 'overclock', label: 'Open Overclock' } },
  { id: 'damage', ask: 'Can overclocking break my card?', words: ['damage', 'break', 'overclock break', 'overclock damage', 'overclock safe', 'overclock rompere', 'overclock pericoloso', 'warranty', 'danger', 'rompere', 'rompe', 'garanzia', 'danneggia', 'pericoloso'],
    say: 'Overhead stays inside the limits the card accepts and never touches voltage. The usual result of too much is a crash, not damage. It still adds heat, and some makers do not cover it in the warranty.' },
  { id: 'temperature', ask: 'Is my temperature too high?', words: ['temperature', 'hot', 'heat', 'temp', 'temperatura', 'temperature', 'caldo', 'scalda', 'gradi'],
    say: 'For a graphics card, up to about 80 °C in a game is normal and most slow down a little above 83 °C. Your live value is in Lab. CPU temperature is not shown because reading it needs a kernel driver.', go: { tab: 'lab', section: 'live', label: 'See live values' } },
  { id: 'xmp', ask: 'What is XMP or EXPO?', words: ['xmp', 'expo', 'ram speed', 'memory speed', 'ram', 'memoria', 'velocita ram', 'docp'],
    say: 'Memory starts at a slow default speed. XMP (Intel) or EXPO (AMD) is a switch in the BIOS that sets the speed you paid for. In games held back by the CPU it can be the biggest free gain. Run the stability test after it.', go: { tab: 'lab', section: 'live', label: 'See memory speed' } },
  { id: 'bios', ask: 'How do I open the BIOS?', words: ['bios', 'uefi'],
    say: 'Restart and press Del or F2 again and again before the Windows logo. Or in Windows: Settings, System, Recovery, Advanced startup, then UEFI firmware settings.' },
  { id: 'rebar', ask: 'What is Resizable BAR?', words: ['rebar', 'resizable bar', 'smart access memory', 'sam'],
    say: 'It lets the CPU reach all the video memory at once. Some games gain a few percent. You turn it on in the BIOS, together with Above 4G Decoding.', go: { tab: 'system', section: 'check', label: 'Check if it is on' } },
  { id: 'shaders', ask: 'Should I clear the shader cache?', words: ['shader', 'shaders', 'cache', 'directx cache', 'pulire', 'svuotare'],
    say: 'Only after a driver update or when a game shows glitches. The cache makes games smoother: after clearing it, the first matches stutter while it is built again. That is why it is not selected by default.', go: { tab: 'system', section: 'clean', label: 'Open Clean' } },
  { id: 'hags', ask: 'Hardware GPU scheduling: on or off?', words: ['hags', 'gpu scheduling', 'hardware scheduling', 'pianificazione'],
    say: 'On if you use DLSS Frame Generation, which needs it. Otherwise it depends on the PC: measure a few games each way.', go: { tab: 'system', section: 'windows', label: 'Open Windows settings' } },
  { id: 'integrity', ask: 'Should I turn off memory integrity?', words: ['memory integrity', 'hvci', 'core isolation', 'vbs', 'integrita memoria', 'isolamento core'],
    say: 'It can cost some FPS, but it protects Windows and VALORANT may refuse to start without it on some PCs. Overhead only shows its state and opens the Windows page. The choice is yours.', go: { tab: 'system', section: 'check', label: 'Open the check' } },
  { id: 'hz', ask: 'Is my monitor at its full refresh rate?', words: ['refresh', 'hz', 'hertz', 'monitor', 'screen', 'schermo', '144', '240', 'frequenza'],
    say: 'Windows sometimes leaves a fast monitor at 60 Hz. The check sees it and can switch it for 15 seconds, so you can go back if the screen stays black.', go: { tab: 'system', section: 'check', label: 'Open the check' } },
  { id: 'undo', ask: 'How do I undo everything?', words: ['undo', 'restore', 'revert', 'reset', 'uninstall', 'annulla', 'ripristina', 'tornare', 'disinstalla', 'togliere'],
    say: 'On Home press See what changed, then Undo everything. Each setting goes back to the value it had before. The uninstaller does the same by itself.', go: { tab: 'home', label: 'Open Home' } },
  { id: 'privacy', ask: 'What data do you collect?', words: ['privacy', 'data', 'telemetry', 'collect', 'account', 'dati', 'raccogli', 'invia'],
    say: 'None, unless you say yes. There is no account. If you turn on sharing in Stats, benchmarks and measured FPS go to the Overhead database with the names of your parts and a random code, never your name. You can delete them there at any time.', go: { tab: 'stats', label: 'Open Stats' } },
  { id: 'benchmark', ask: 'What does the benchmark measure?', words: ['benchmark', 'score', 'points', 'punteggio', 'test pc', 'cinebench'],
    say: 'One core, all cores, memory and the graphics card, in about 15 seconds. The points compare your PC with itself, before and after a change.', go: { tab: 'lab', section: 'benchmark', label: 'Open Benchmark' } },
  { id: 'estimate', ask: 'How many FPS should I get?', words: ['estimate', 'expect', 'should get', 'how many fps', 'quanti fps', 'stima', 'dovrei fare'],
    say: 'Overhead looks up your CPU and graphics card in a public score list and works out a range for VALORANT, Overwatch and Counter-Strike 2.', go: { tab: 'lab', section: 'estimate', label: 'Open Estimate' } },
  { id: 'bottleneck', ask: 'Is my CPU or my graphics card the limit?', words: ['bottleneck', 'limit', 'collo di bottiglia', 'limite', 'upgrade', 'cambiare', 'comprare'],
    say: 'While you play, look at the card load. Near 99%: the card is the limit, so lower quality or resolution. Well below, and FPS do not rise with lower settings: the CPU or memory is the limit.', go: { tab: 'lab', section: 'live', label: 'See live values' } },
  { id: 'power', ask: 'Does the power plan matter?', words: ['power plan', 'performance plan', 'battery', 'laptop', 'risparmio', 'energia', 'portatile', 'batteria'],
    say: 'On a desktop it can remove small drops when the load jumps. You can have it only while a game runs. On a laptop, play plugged in: that matters far more.', go: { tab: 'games', label: 'Open Games' } },
  { id: 'driver', ask: 'Should I update my graphics driver?', words: ['driver', 'drivers', 'nvidia', 'amd', 'geforce', 'radeon', 'aggiornare'],
    say: 'Yes when a game you play gets a fix in it, or yours is many months old. If everything runs well there is no hurry. Get it only from NVIDIA, AMD or Intel.' },
  { id: 'measure', ask: 'How do I see my FPS?', words: ['see fps', 'show fps', 'measure', 'counter', 'overlay', 'fps over', 'vedere fps', 'contatore', 'misurare', 'mostrare'],
    say: 'Turn on FPS over the game in Stats. A small number appears in a corner, and you can drag it while Overhead is open. It is a window of its own, nothing enters the game. If you only want the averages afterwards, Measure FPS is enough.', go: { tab: 'stats', label: 'Open Stats' } },
  { id: 'myths', ask: 'Why no timer, HPET or Nagle tweaks?', words: ['hpet', 'nagle', 'timer resolution', 'msi mode', 'regedit', 'debloat', 'registry', 'registro', 'park'],
    say: 'Because on current Windows they do nothing measurable or make things worse. Overhead only includes settings with a reason you can read, and Stats shows whether they helped you.' },
  { id: 'bot', ask: 'Are you an AI?', words: ['ai', 'chatgpt', 'bot', 'who are you', 'chi sei', 'intelligenza'],
    say: 'No. I match your words with a list of answers written in advance. That is why I am instant, work offline and send nothing anywhere.' },
]

export function match(question: string): [Answer | null, number] {
  const text = plain(question)
  const words = text.split(' ')
  const telling = useful(question)
  let best: Answer | null = null
  let most = 0
  for (const answer of ANSWERS) {
    let points = [answer.ask, ANSWERS_IT[answer.id]?.ask ?? ''].some((q) => plain(q) === text) && text ? 100 : 0
    for (const key of answer.words) {
      const parts = plain(key).split(' ')
      if (parts.length > 1) { if (parts.every((p) => words.some((w) => alike(w, p)))) points += parts.length + 1 }
      else if (telling.some((w) => alike(w, parts[0]))) points += key === answer.id ? 2.5 : key === 'fps' ? 1 : 1.5
    }
    if (points > most) [best, most] = [answer, points]
  }
  return [best, most]
}
export const find = (question: string) => match(question)[0]

const italian = (a: Answer) => (spoken() === 'it' ? ANSWERS_IT[a.id] : undefined)
export const title = (a: Answer) => italian(a)?.ask ?? a.ask
export const reply = (a: Answer, c: Context) => (typeof a.say === 'function' ? a.say(c) : italian(a)?.say ?? a.say)

export const suggest = (seen: string[]) => ANSWERS.filter((a) => !seen.includes(a.id)).slice(0, 4)
