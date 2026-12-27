import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ANSWERS, reply, title } from '../src/lib/answers.ts'
import { ANSWERS_IT } from '../src/lib/answers.it.ts'
import { IT } from '../src/lib/it.ts'
import { setLanguage, t } from '../src/lib/language.ts'
import { CREDITS, PRIVACY, SHARING, TERMS } from '../src/lib/legal.ts'
import { guideFor, netGuide } from '../src/lib/guides.ts'
import { COMMON, TIPS } from '../src/lib/tips.ts'

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : [`${dir}/${f.name}`]))
const src = fileURLToPath(new URL('../src', import.meta.url))
const missing = (texts: string[]) => texts.filter((x) => !(x in IT))

test('every text in the interface has an Italian version', () => {
  const texts = files(src).filter((f) => /\.tsx$/.test(f)).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")))
  assert.ok(texts.length > 80)
  assert.deepEqual(missing(texts), [])
})
test('tips, privacy, terms and credits are translated', () => {
  assert.deepEqual(missing([...Object.values(TIPS).flat(), ...COMMON, ...PRIVACY, ...SHARING, ...TERMS].flat()), [])
  assert.deepEqual(missing(CREDITS.map((c) => c[2])), [])
})
test('settings and checks from the engine are translated', () => {
  const rust = (f: string) => readFileSync(new URL(`../../core/src/${f}.rs`, import.meta.url), 'utf8')
  const texts = [...rust('tweaks').matchAll(/(?:name|why): "([^"]+)"/g), ...rust('net').matchAll(/"([A-Z][^"]+\.)"/g)].map((m) => m[1])
  assert.ok(texts.length > 15)
  assert.deepEqual(missing(texts), [])
})
test('finished sentences are recognised', () => {
  setLanguage('it')
  assert.equal(t('DDR4 memory at 2133 MT/s'), 'Memoria DDR4 a 2133 MT/s')
  assert.equal(t('1920×1080 monitor at 60 Hz'), 'Monitor 1920×1080 a 60 Hz')
  assert.equal(t('About {0} minutes', 9), 'Circa 9 minuti')
  assert.equal(t('Chrome'), 'Chrome')
  setLanguage('en')
  assert.equal(t('About {0} minutes', 9), 'About 9 minutes')
})
test('every answer has an Italian version', () => {
  assert.deepEqual(Object.keys(ANSWERS_IT).sort(), ANSWERS.map((a) => a.id).sort())
  setLanguage('it')
  for (const a of ANSWERS) assert.notEqual(title(a), a.ask)
  assert.match(reply(ANSWERS[0], { state: {} as never, snap: null }), /Prepara il PC/)
  setLanguage('en')
})

test('every guide is translated, for each maker', () => {
  const line = (lost: number) => ({ sent: 50, lost, average: 12, jitter: 1 })
  const makers = ['ASUSTeK COMPUTER INC.', 'Micro-Star International Co., Ltd.', 'Gigabyte Technology Co., Ltd.', 'ASRock', 'LENOVO', '']
  const guides = makers.flatMap((maker) => [true, false].flatMap((uefi) => ['display0', 'ram_speed', 'ram_channels', 'ram_size', 'disk', 'rebar'].map((id) => guideFor({ id, note: 'It is rated for 3200.', display: null }, { maker, model: 'X', uefi }))))
  guides.push(guideFor({ id: 'ram_speed', note: '', display: null }, null), netGuide({ router: line(4), internet: line(5), good: false, verdict: '' }), netGuide({ router: line(0), internet: line(5), good: false, verdict: '' }))
  assert.ok(guides.every(Boolean))
  const texts = guides.flatMap((g) => [g!.title, g!.gain, ...g!.steps.flatMap((s) => [s.do, s.how]), ...(g!.help ?? []).flat()])
  assert.deepEqual([...new Set(missing(texts))], [])
})
test('Resizable BAR is never suggested on an old BIOS install', () => {
  assert.equal(guideFor({ id: 'rebar', note: '', display: null }, { maker: 'ASRock', model: 'X', uefi: false })!.steps.length, 1)
})
test('what the preparation says is translated', () => {
  const source = readFileSync(new URL('../src/screens/Prepare.tsx', import.meta.url), 'utf8')
  assert.deepEqual(missing([...source.matchAll(/(?:name|what|title): '([^']+)'|^ {2}\w+: '([^']+\.)'/gm)].map((m) => m[1] ?? m[2])), [])
})
