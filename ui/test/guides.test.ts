import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { forYou, LESSONS, library, respond, search, TOPICS } from '../src/guides/index.ts'
import { IT } from '../src/lib/it.ts'
import { setLanguage } from '../src/lib/language.ts'

const inItalian = <T>(run: () => T): T => { setLanguage('it'); try { return run() } finally { setLanguage('en') } }

test('every guide is complete, in both languages', () => {
  for (const l of LESSONS) {
    const texts = [l.title, l.gain, ...l.steps.flatMap((s) => [s.do, s.how]), ...(l.help ?? []).flat()]
    for (const [en, it] of texts) assert.ok(en.length > 2 && it.length > 2, l.id)
    for (const [en, it] of [l.title, l.gain, ...l.steps.map((s) => s.how)]) assert.notEqual(en, it, l.id)
    assert.ok(l.steps.length >= 4 && l.steps.length <= 7, l.id)
  }
  assert.ok(library(null).length > 40)
})
test('ids are unique and each topic has guides', () => {
  const all = library(null)
  assert.equal(new Set(all.map((g) => g.id)).size, all.length)
  for (const [topic, name] of TOPICS) { assert.ok(all.filter((g) => g.topic === topic).length >= 4, topic); assert.ok(name in IT, name) }
})
test('the engine opens every page a guide links to, and no guide links elsewhere', () => {
  const rust = readFileSync(new URL('../../app/src/commands.rs', import.meta.url), 'utf8')
  const links = library(null).flatMap((g) => [...g.steps.map((s) => s.open), g.source?.[1]]).filter(Boolean)
  assert.ok(links.length > 30)
  assert.deepEqual([...new Set(links.filter((l) => !rust.includes(`"${l}"`)))], [])
})
test('typing finds guides, also half a word', () => {
  const ids = (typed: string) => inItalian(() => search(library(null), typed).map((g) => g.id))
  assert.ok(ids('fivem').length >= 4)
  assert.equal(ids('van 9003')[0], 'valorant-secure')
  assert.ok(ids('scatt').includes('stutter'))
  assert.ok(ids('polling').includes('polling'))
  assert.ok(ids('bios agg').includes('bios-update'))
  assert.deepEqual(ids('carbonara'), [])
})
test('what is wrong on this PC comes first', () => {
  const found = [{ id: 'ram_speed', good: false }, { id: 'rebar', good: true }] as never
  const ids = forYou(library(null), found, ['fivem']).map((g) => g.id)
  assert.equal(ids[0], 'ram_speed')
  assert.ok(!ids.includes('rebar') && ids.includes('fivem-cache'))
})
const reached = (question: string) => inItalian(() => respond(library(null), question))
for (const [question, id] of [
  ['come svuoto la cache di fivem', 'fivem-cache'], ['errore van 9001 valorant', 'valorant-secure'], ['spariscono le texture su fivem', 'fivem-textures'],
  ['le cuffie bluetooth si sentono male', 'bluetooth'], ['il ping sale quando qualcuno scarica', 'bufferbloat'], ['obs lagga in stream', 'obs'],
  ['come aggiorno il bios', 'bios-update'], ['schermata blu', 'crash-cause'], ['warzone crasha', 'crash-cause'], ['il pc si surriscalda', 'cooling'], ['come cambio dns', 'dns'], ['dove vivi', undefined], ['come attivo xmp', 'ram_speed'], ['rischio il ban con vanguard?', undefined], ['how do I set up gsync', 'gsync'],
  ['ricetta della carbonara', undefined], ['che tempo fa domani', undefined], ['what time is it', undefined],
] as const) test(`chat guide: ${question}`, () => assert.equal(reached(question).guide?.id, id))
