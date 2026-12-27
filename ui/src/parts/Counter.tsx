import { useRef, useState, type PointerEvent } from 'react'
import { api } from '../lib/api'
import type { Screen } from '../lib/app'
import { t } from '../lib/language'
import { Row, Segments, Switch } from './controls'
import { Icon } from './icons'

export const counterOn = ({ state }: Pick<Screen, 'state'>) => state.settings.counter && state.measuring

export function CounterRow({ state, busy, change }: Screen) {
  const on = counterOn({ state })
  const set = (v: boolean) => change(async () => {
    if (v && !state.measuring) await api.measure(true)
    return api.setOption('counter', v)
  })
  return (
    <>
      <Row tile={<Icon id="counter" />} title="FPS over the game" note={on ? 'Drag it while Overhead is open. In game, clicks go through it.' : state.measuring ? 'A small number in a corner. Move it where you like.' : 'A small number in a corner. Windows asks for permission.'}>
        <Switch label="FPS over the game" on={on} disabled={busy} onChange={set} />
      </Row>
      {on && <li><Segments items={[['small', 'FPS'], ['large', 'With slowest 1%']] as const} value={state.settings.counter_large ? 'large' : 'small'} onChange={(v) => change(() => api.setOption('counter_large', v === 'large'))} /></li>}
    </>
  )
}

export const CounterNote = (p: Pick<Screen, 'state'>) => counterOn(p)
  ? <p className="foot">{t('It is a window of its own, nothing enters the game. If you do not see it, set the game to borderless. It can add a little delay to the picture: turn it off if you feel it.')}</p>
  : null

export function CounterDemo({ large }: { large: boolean }) {
  const [at, setAt] = useState({ x: 16, y: 16 })
  const held = useRef<{ x: number; y: number } | null>(null)
  const down = (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); held.current = { x: e.clientX - at.x, y: e.clientY - at.y } }
  const move = (e: PointerEvent) => { if (held.current) setAt({ x: Math.max(0, e.clientX - held.current.x), y: Math.max(0, e.clientY - held.current.y) }) }
  return (
    <div className="counter" style={{ left: at.x, top: at.y }} onPointerDown={down} onPointerMove={move} onPointerUp={() => { held.current = null }}>
      <b>263</b>{large && <b>171</b>}
    </div>
  )
}
