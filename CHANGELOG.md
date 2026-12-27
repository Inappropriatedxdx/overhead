# Changelog

## 0.10.0

- New setup window for installing, updating, repairing and removing, in the style of the app. It keeps your data, brings back a copy or starts from zero
- Your data: save a copy to a file, bring one back, and five automatic copies, one a day. In System, Windows
- Removing Overhead puts Windows back first and asks what to do with your data
- Stats: the frame rate as a line while you play, and for the last game. The page says whether frames arrive and why not
- A game counts after one minute instead of two, and appears in Stats as soon as it ends
- Fixed: rows that change order glide again

## 0.9.4

- One very short sound under every button. It can be turned off in System, Windows
- FPS: frames that Windows refuses or that nobody can see are no longer counted, and events from different cores are put in order first
- FPS counter: Overhead keeps its normal priority while the counter is on, so the number does not fall behind
- Fixed: the ring around the running game was cut off at the top

## 0.9.0

- FPS over the game: one small number in a corner, drag it where you like. A native window of its own, no hook, off by default
- Every tab has its own color, used for where you are and what can be pressed
- Game tiles take their color from the icon of the game
- The window changes shape in one movement, compact to wide and back, and stays where it is on the screen
- App icon on white
- Fixed: the icon of a game was blown up behind its name
- Wide window rebuilt and a little larger, 1200 by 675: a sidebar with names that also holds the pages of Lab and System, so nothing is cut off at the bottom
- Games and guides: the list stays on the left, what you choose opens beside it
- Every page has two halves with a fixed job. Lists are no longer split at random
- Home: larger game tiles, up to five background apps and the CPU over the last 40 seconds
- Panels float at the side, and text that scrolls fades before it reaches the close button

## 0.8.0

- Sharing, off until someone says yes: benchmarks and measured FPS go to the Overhead database. A separate question after the terms shows what is sent, with two equal answers
- Benchmark: what PCs with the same CPU and graphics card usually score
- Estimate: FPS measured on the same parts replace the calculation once five PCs shared them
- Delete what was sent at any time, from Stats or with Delete my data
- `server/`: the Cloudflare Worker and database behind it. The address is given at build time, so forks send nothing
- MIT license, security policy and release workflow
- Installer: shows the real version in Windows

## 0.7.0

- Guides: 50 step by step guides in English and Italian, by topic, with search. Games, smoothness, connection, mouse, sound and screen, BIOS and parts, Windows. Problems found on this PC come first
- Guides open from the chat and from the page of a game, and can open the right Windows page. Those checked against an outside page name it
- Chat: the info button explains that nothing is generated. It matches words with an archive of answers and guides
- Mascot: one clock for everything it does. It no longer melts into dots, freezes while it puts the headphones on, or turns so far that an eye slips off
- A sheet over another one closes alone with Escape

## 0.6.0

- Prepare my PC: each change is made and shown one at a time, then the heavy apps to close, with the CPU use before and after
- Step by step guides for memory speed, refresh rate, Resizable BAR, memory, disk and connection, with the menus of your mainboard maker
- Where to find each setting inside the games
- New palette from indigo to mint

## 0.5.0

- New mascot and logo: a player with headphones. They hang around the neck while the PC is noisy and go on the ears once it is free

## 0.4.0

- New palette: coral is load, mint is room
- New logo: a head and the lid that was on it. It wakes up as the mascot, on the Home card and in the assistant
- Motion of iOS: glass tab bar, sheets that follow the finger, switches that stretch, messages that grow from the top edge
- The mascot rests after a few seconds, so an open window stays idle

## 0.3.0

- New look: white and fire colors, new logo with animation, no white edge around the window
- Lab: live sensors, graphics card overclock with a 20 second trial, benchmark, stability test, FPS estimate
- A page for each game: priority, classic fullscreen, fast graphics card, lower graphics settings with undo, tips
- High performance power plan only while a game runs, close all background apps, Sticky Keys and transparency settings
- Checks for memory integrity and Resizable BAR
- Offline assistant, privacy notice, terms and credits
- Follows the language of Windows, in English and Italian
- Compact window or 16:9
- Assistant with an animated face
- Lighter in the tray: one look every four seconds, on efficient cores
- Tabs open at once: live numbers no longer redraw the whole window

## 0.2.0

- FPS statistics with and without Overhead, PC check, connection test, startup apps, own games

## 0.1.0

- Launch priority, reversible Windows settings, cleanup
