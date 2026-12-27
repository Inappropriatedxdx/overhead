# Third-party work

| What | License | Where |
| --- | --- | --- |
| Tauri and its plugins | MIT or Apache-2.0 | `app/` |
| React | MIT | `ui/` |
| `@bible-strong/avatar-core` by Stéphane Montlouis-Calixte | MIT | The engine that draws and moves the mascot. The character is our own, in `ui/src/lib/character.ts`. The studio around the engine is AGPL-3.0 and is not used here. |
| React Bits by David Haz (reactbits.dev) | MIT + Commons Clause | Ideas of ClickSpark, SpotlightCard, ElasticSlider, CountUp and GlareHover, rewritten in `ui/src/bits` and `ui/src/style.css`. They may be used in an app, not sold or passed on as components. Their license is in `ui/src/bits/LICENSE.md` and counts for that folder instead of ours. |
| Lucide | ISC | Icons |
| SN Pro | OFL-1.1 | Typeface. `core/assets/counter.ttf` holds only its digits, at one weight, for the FPS counter. |
| windows-sys, winreg, serde, base64, fontdue | MIT or Apache-2.0 | `core/` |
| Wrangler, TypeScript | MIT or Apache-2.0, Apache-2.0 | Only to build and test `server/` |
| Geekbench Browser score lists | Primate Labs | Downloaded on request at run time, never included |

Game and app icons are not part of this project. They are read at run time from the programs on the user's PC.
Game names belong to their owners. Overhead is not affiliated with them.

Full texts are in `licenses/`, next to the work itself, or in the package it comes from.
