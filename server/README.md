# Overhead server

Stores benchmarks and frame rates of people who said yes, and tells how PCs with the same parts do. A Cloudflare Worker with a D1 database. The free plan is enough to start.

## Put it online

You need a Cloudflare account and Node 22.18 or later.

    npm install
    npx wrangler login
    npx wrangler d1 create overhead --jurisdiction eu

Copy the `database_id` it prints into `wrangler.jsonc`. It is not a secret. Then:

    npm run deploy

It prints the address, such as `https://overhead.<name>.workers.dev`. Open it: it answers `{"name":"Overhead","ok":true}`.

`--jurisdiction eu` keeps the database in the European Union. It cannot be added later.

## Connect the app

The address is not in the code. It is read when the app is built, together with the contact for the privacy notice:

    OVERHEAD_SERVER=https://overhead.<name>.workers.dev
    OVERHEAD_CONTACT=you@example.com

On GitHub, set both as repository **variables** (Settings, Secrets and variables, Actions, Variables). The release workflow uses them. Without them the app has no sharing at all, so a fork sends nothing to anyone.

## What is stored

| Table | Holds |
| --- | --- |
| `setups` | CPU, graphics card, threads, memory, and the SHA-256 of a random code made by the app |
| `benchmarks` | points and memory values, app version, day |
| `games` | game, screen size and rate, minutes, average FPS, slowest 1%, stutters, app version, day |

No name, no IP address, no hour. Request logs are off in `wrangler.jsonc`: leave them off, they would hold IP addresses.

## Rules it follows

- Every field is checked against a list and a range (`src/check.ts`). Anything unknown is dropped or refused.
- Comparisons need five different PCs and show the middle half, so invented results move little.
- One PC can add 20 benchmarks and 60 games a day. One address can ask 30 times a minute.
- Results on a frame limit are kept but not used for estimates.
- `/v1/forget` deletes everything that came with a code. Every Monday results older than two years are deleted.

The app is public, so anyone can send made-up numbers. These rules limit the damage. They cannot rule it out.

## Look at the data

    npx wrangler d1 execute overhead --remote --command "SELECT cpu, count(DISTINCT owner) AS pcs FROM setups GROUP BY cpu ORDER BY pcs DESC LIMIT 20"
    npx wrangler d1 export overhead --remote --output backup.sql

## Work on it

    npm test
    npm run dev

The tests run the real code and the real configuration on Cloudflare's runtime, on your PC.
