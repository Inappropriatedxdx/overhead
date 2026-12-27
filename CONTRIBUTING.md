# Contributing

## Rules that keep players safe

1. Never open a handle to a game, inject into it, draw inside it or read its memory. The FPS counter is a separate window (`core/src/counter`) and must stay one. Games are recognised by name.
2. No kernel driver, no service.
3. Every change to Windows goes through the journal (`core/src/journal.rs`), which writes the old value down first.
4. Undo restores a value only if it is still the one Overhead wrote.
5. Do not switch off Windows security features. Show their state and open the Windows page.
6. Nothing leaves the PC without a yes. A new field in `core/src/share.rs` also goes in the privacy notice (`ui/src/lib/legal.ts`), in both languages, and in the list people see before they answer.
7. A setting needs a reason a player can read, and an honest one. No placebo settings.

## Before a pull request

    cargo fmt --check
    cargo clippy --workspace -- -D warnings
    npm --prefix ui run check
    npm --prefix ui test
    npm --prefix server run check
    npm --prefix server test

`cargo test -p overhead-core` writes test values to the real registry. Run it on a virtual machine or let CI do it.

## Teaching the assistant

Add an entry to `ui/src/lib/answers.ts` and a question to `ui/test/answers.test.ts`.

## Writing a guide

Add it to the file of its topic in `ui/src/guides`. Each `step` takes the English and the Italian text, and a page to open if there is one. New links also go in the list in `open_page` in `app/src/commands.rs`. Start from the page of the maker, name it as `source`, and put anything that can go wrong before the step that causes it.
