import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ANSWERS, find } from '../src/lib/answers.ts'

const cases: [string, string | undefined][] = [
  ['perché il gioco scatta?', 'stutter'], ['Why is my game stuttering', 'stutter'], ['cosa rallenta il pc?', 'slow'],
  ['come faccio ad avere più fps', 'fps'], ['how to get more FPS??', 'fps'], ['quanti fps dovrei fare', 'estimate'],
  ['rischio il ban con vanguard?', 'ban'], ['is it safe', 'ban'], ['come overclocco la scheda video', 'overclock'],
  ['overclocking può rompere la scheda', 'damage'], ['ho il ping alto', 'ping'], ['devo svuotare la cache degli shader', 'shaders'],
  ['cos’è xmp', 'xmp'], ['la ram è lenta', 'xmp'], ['fivem lagga', 'fivem'], ['impostazioni valorant', 'valorant'],
  ['come annullo tutto', 'undo'], ['raccogliete i miei dati?', 'privacy'], ['sei una ai?', 'bot'], ['temperatura troppo alta', 'temperature'],
  ['cpu or gpu bottleneck', 'bottleneck'], ['aggiorno i driver?', 'driver'], ['where do I start', 'start'],
  ['ricetta della carbonara', undefined], ['', undefined], ['what time is it', undefined],
]
for (const [question, id] of cases) test(question || '(empty)', () => assert.equal(find(question)?.id, id))

test('every suggested question finds its own answer', () => {
  for (const a of ANSWERS) assert.equal(find(a.ask)?.id, a.id, a.ask)
})
test('ids are unique', () => assert.equal(new Set(ANSWERS.map((a) => a.id)).size, ANSWERS.length))
