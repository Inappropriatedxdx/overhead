<img src="brand/logo.svg" alt="Overhead" height="56">

**Your PC, minus everything your game doesn't need.** A small, free Windows app that prepares your PC for games, measures if it helped, and can undo all of it.

<img src="docs/home.png" alt="The home page of Overhead: how much of the CPU other apps take, your games, and the apps in the background. Sample data">

- **Prepare my PC**: safe Windows settings, one at a time, each with its reason. One button puts them back
- **Games**: CPU priority, fullscreen mode, graphics card choice and lower graphics settings for each game
- **Lab**: live sensors, a graphics card overclock that goes back by itself, benchmark, stability test, FPS estimate
- **Stats**: your frame rate while you play, average and slowest 1%, with Overhead and without. If it does nothing for you, you see that too
- **FPS counter**: one small number over the game, in its own window
- **Your data**: a copy to a file and back, and five automatic ones
- **Guides**: 50 of them, step by step, for the things no app can do for you: BIOS, network, crashes, FiveM, VALORANT errors

## Install

Open PowerShell and paste:

```powershell
irm https://raw.githubusercontent.com/Inappropriatedxdx/overhead/main/install.ps1 | iex
```

It downloads the newest [release](https://github.com/Inappropriatedxdx/overhead/releases/latest), compares its SHA-256 and opens the setup. [The script](install.ps1) is short, read it first if you like. Or download `Overhead-Setup.exe` yourself.

Without a window: `$env:OVERHEAD_SILENT = 1` before the command. A certain version: `$env:OVERHEAD_VERSION = '0.10.0'`.

Windows 10 or 11, 64-bit. About 2 MB, English and Italian. The program is not signed yet, so Windows may ask before it runs. To remove it, use Settings, Apps: it puts Windows back first and asks what to do with your data.

<img src="docs/stats.png" alt="The statistics page while a game is measured. Sample data, not a promise">

## Why you can trust it

- **It never touches a game.** No driver, no injection, no handle to a game process. The optional FPS counter is a small window of its own, off until you turn it on. What anti-cheats allow is still up to their makers.
- **It never switches off security.** It shows the state and opens the Windows page.
- **No miracle claims.** Tweaks that do nothing measurable are left out, and [the reasons are in the app](ui/src/lib/answers.ts).
- **Nothing leaves your PC without a yes.** Sharing benchmarks is a separate question with two equal answers. [What is sent](core/src/share.rs), [what the server keeps](server/README.md).

## Try the interface

    npm --prefix ui install
    npm --prefix ui run dev

In a browser it shows sample data and changes nothing.

## Build

On Windows: install [Rust](https://rustup.rs), Node 22.18 or later, and "Desktop development with C++" from Visual Studio Build Tools. Then:

    npm --prefix ui install
    cargo install tauri-cli --version "^2"
    cd app
    cargo tauri build

Releases use the smaller installer in `installer/overhead.nsi`, built by [the release workflow](.github/workflows/release.yml).

## Where things are

| Folder | What |
| --- | --- |
| `core/` | The engine. One file per job: `monitor`, `tweaks`, `journal`, `games`, `profiles`, `gpu`, `bench`, `fps`, `estimate`, `share`, `check`, `net`, `cleanup` |
| `app/` | Window, tray icon, watcher and the commands the interface can call |
| `server/` | The database for shared results: a Cloudflare Worker with D1 |
| `ui/src/screens` | One file per screen |
| `ui/src/guides` | The step by step guides, both languages side by side |
| `ui/src/lib/answers.ts` | The prepared answers of the assistant. It generates nothing |
| `ui/src/lib/character.ts` | The mascot |
| `ui/src/bits` | Effects adapted from React Bits |
| `brand/` | Logo files. `npm --prefix ui run brand` writes the brand page to `brand/page` |

## How the admin parts work

The app runs without admin rights. When a change needs them, it starts itself again for that one job, after the Windows prompt:

- `--elevated <list>` writes settings from a fixed list
- `--frames <pipe>` reads frame times from Windows event tracing, like PresentMon
- `--tune <values> <pipe>` applies an overclock and takes it back unless the app says keep

## Limits

- Overclocking works on NVIDIA cards, through NVML. AMD cards are read only.
- CPU temperature is not shown: it needs a kernel driver.
- FPS estimates are rough. They get better where people share what they measured.

## Take part

A new guide, a translation or a game profile is a good first change. [CONTRIBUTING](CONTRIBUTING.md) says how. See also the [changelog](CHANGELOG.md).

Texts are written in English in the code and the engine. `ui/src/lib/it.ts` holds the Italian ones, and a test fails when one is missing.

## License

[MIT](LICENSE). Fork it, change it, ship it. The name Overhead, the logo and the mascot are not part of the license: please give your version its own. `ui/src/bits` has [its own license](ui/src/bits/LICENSE.md), and other [third-party work](THIRD-PARTY.md) keeps its terms too.
