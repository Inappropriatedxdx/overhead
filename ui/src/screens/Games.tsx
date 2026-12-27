import { useState, type ReactNode } from 'react'
import { ChevronRight, Plus, SlidersHorizontal } from 'lucide-react'
import { api } from '../lib/api'
import type { Screen } from '../lib/app'
import { useCached } from '../lib/cache'
import { Row, Switch } from '../parts/controls'
import { CounterNote, CounterRow } from '../parts/Counter'
import { Icon, RealIcon } from '../parts/icons'
import { Split } from '../parts/Page'
import { GameDetails, GameSheet } from './GameSheet'
import { t } from '../lib/language'
import { useWide } from '../lib/wide'

const ALL = 'all'

export function Games(p: Screen) {
  const { state, busy, change, say } = p
  const [shown, setShown] = useState<string | null>(null)
  const [open = []] = useCached('open-apps', api.openApps, say)
  const games = state.games.filter((g) => g.installed || g.priority)
  const others = state.games.filter((g) => !g.installed && !g.priority).map((g) => g.name)
  const closing = new Set(state.auto_close.map((a) => a[0].toLowerCase()))
  const apps = [...state.auto_close, ...open.filter((a) => !closing.has(a[0].toLowerCase()))].sort((a, b) => a[1].localeCompare(b[1]))
  const option = (name: 'quiet' | 'power_in_game' | 'close_in_game', title: string, note: string, icon: string) => (
    <Row tile={<Icon id={icon} />} title={title} note={note}>
      <Switch label={title} on={state.settings[name]} disabled={busy} onChange={(v) => change(() => api.setOption(name, v))} />
    </Row>
  )
  const wide = useWide()
  const current = shown === ALL || games.some((g) => g.id === shown) ? shown! : games[0]?.id ?? ALL
  const row = (id: string, tile: ReactNode, title: string, note: string) => (
    <li key={id} className={wide && current === id ? 'row chosen' : 'row'}>
      <button className="open" aria-current={(wide && current === id) || undefined} onClick={() => setShown(id)}>
        <span className="tile">{tile}</span>
        <span className="grow"><strong>{title}</strong><small>{t(note)}</small></span>
        <ChevronRight size={18} className="chev" />
      </button>
    </li>
  )
  const list = (
    <>
      <ul className="list">
        {games.map((g) => row(g.id, <RealIcon game={g.id} />, g.name, g.running ? 'Running' : g.priority ? 'High CPU priority' : 'Not tuned yet'))}
        <li className="row">
          <button className="open add" disabled={busy} onClick={() => change(api.addGame)}>
            <span className="tile"><Plus size={20} strokeWidth={2} /></span>
            <span className="grow"><strong>{t('Add a game')}</strong><small>{t('Pick the .exe that stays open while you play')}</small></span>
          </button>
        </li>
      </ul>
      {others.length > 0 && <p className="foot">{t('Also finds, once installed: {0}.', others.join(', '))}</p>}
    </>
  )
  const always = (
    <>
      <h2>{t('When a game starts')}</h2>
      <ul className="list">
        <CounterRow {...p} />
        {option('quiet', 'Quiet background apps', 'Browsers, cloud sync and launchers get less CPU. Voice chat is not touched.', 'quiet')}
        {option('power_in_game', 'High performance only in game', 'Switches the power plan for the match and puts yours back after it.', 'power')}
        {option('close_in_game', 'Close this window', 'Frees its memory. The tray icon brings it back.', 'close_in_game')}
      </ul>
      <CounterNote state={state} />

      {apps.length > 0 && (
        <>
          <h2>{t('Close these apps too')}</h2>
          <div className="chips">
            {apps.map(([exe, name]) => {
              const on = closing.has(exe.toLowerCase())
              return (
                <button key={exe} className="chip" aria-pressed={on} disabled={busy} onClick={() => change(() => api.setAutoClose(exe, !on))}>
                  <RealIcon exe={exe} size={18} />{name}
                </button>
              )
            })}
          </div>
          <p className="foot">{t('Overhead asks them to close, like the X button. Some, such as Discord, move to the tray instead.')}</p>
        </>
      )}
    </>
  )
  if (wide) return (
    <>
      <h1>{t('Games')}</h1>
      <Split at={current}
        list={<><ul className="list every">{row(ALL, <SlidersHorizontal size={20} strokeWidth={2} />, t('All games'), 'What happens when one starts')}</ul>{list}</>}
        detail={current === ALL ? always : <GameDetails {...p} id={current} />} />
    </>
  )
  return (
    <>
      <h1>{t('Games')}</h1>
      <p className="lead">{t('Pick one to tune it.')}</p>
      {list}
      {always}
      {shown && shown !== ALL && <GameSheet {...p} id={shown} onClose={() => setShown(null)} />}
    </>
  )
}
