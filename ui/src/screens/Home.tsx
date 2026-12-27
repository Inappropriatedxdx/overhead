import { useRef, useState } from 'react'
import { Play, X } from 'lucide-react'
import { ClickSpark } from '../bits/ClickSpark'
import { api } from '../lib/api'
import type { Screen } from '../lib/app'
import { useArt } from '../lib/art'
import { useTint } from '../lib/tint'
import { useHistory, useRunning, useSnapshot } from '../lib/store'
import { Digits, Swap } from '../parts/controls'
import { RealIcon } from '../parts/icons'
import { Bot } from '../parts/Bot'
import { Load } from '../parts/Load'
import { Prepare } from './Prepare'
import { number, t } from '../lib/language'
import { useWide } from '../lib/wide'

export const Home = (p: Screen) => (
  <div className="home">
    <Hero {...p} />
    <div className="beside"><Games {...p} /><Background {...p} /></div>
  </div>
)

function Hero(p: Screen) {
  const { state, busy } = p
  const snap = useSnapshot()
  const history = useHistory()
  const [open, setOpen] = useState<'run' | 'look' | null>(null)
  const playing = state.games.find((g) => snap?.running.includes(g.id))
  const ready = state.settings.quiet || state.tweaks.some((w) => w.ours && w.recommended)
  const recent = history.slice(-3)
  const load = recent.reduce((sum, v) => sum + v, 0) / (recent.length || 1)

  const heavy = useRef(false)
  heavy.current = load > (heavy.current ? 7 : 14)
  return (
    <section data-morph="hero" data-kind="box" className={ready ? 'hero ready' : 'hero'}>
      <i className="cool" />
      <p className="big" data-morph="number">{snap ? <Digits value={Math.round(load)} /> : '–'}<sup>%</sup></p>
      <p className="what" data-morph="what">{playing ? t('taken from {0}', playing.name) + (snap?.fps ? `, ${Math.round(snap.fps)} FPS` : '') : t('of your CPU goes to other apps')}</p>
      <Bot morph="mascot" state={busy ? 'working' : heavy.current && !ready ? 'strained' : 'idle'} skin="card" worn={ready} size={208} />
      <ClickSpark color="#fff">
        <button className="main" data-morph="button" data-kind="box" disabled={busy} onClick={() => setOpen(ready ? 'look' : 'run')}><span data-morph="label"><Swap>{ready ? 'See what changed' : 'Prepare my PC'}</Swap></span></button>
      </ClickSpark>
      {open && <Prepare {...p} run={open === 'run'} onClose={() => setOpen(null)} />}
    </section>
  )
}

function Games({ state, say }: Screen) {
  const wide = useWide()
  const art = useArt()
  const tint = useTint()
  const running = useRunning().split(',')
  const [starting, setStarting] = useState<string | null>(null)
  const games = state.games.filter((g) => g.installed)
  const play = async (id: string) => {
    setStarting(id)
    try { await api.play(id) } catch (e) { say(e) }
    setTimeout(() => setStarting(null), 4000)
  }
  if (!games.length) return null
  return (
    <>
    {wide && <h2 className="first">{t('Play')}</h2>}
    <div className="games">
      {games.map((g) => {
        const live = running.includes(g.id)
        const pic = art(g.id)
        return (
          <button key={g.id} className={live ? 'game live' : 'game'} aria-label={t('Play {0}', g.name)} disabled={live || starting === g.id} onClick={() => play(g.id)}>
            <span data-morph={`game ${g.id}`} data-kind="box" className={`badge ${pic ? 'photo' : 'tinted'}`} style={tint(g.id)}>
              {pic && <img src={pic} alt="" className="art" />}
              <span className="logo" data-morph={`logo ${g.id}`}><RealIcon game={g.id} size={34} /></span>
              <Play size={26} strokeWidth={2} fill="currentColor" className="go" aria-hidden="true" />
            </span>
            <small><Swap>{live ? 'Running' : starting === g.id ? 'Starting' : g.id === 'cs2' ? 'CS2' : g.name}</Swap></small>
          </button>
        )
      })}
    </div>
    </>
  )
}

function Background({ say }: Screen) {
  const wide = useWide()
  const snap = useSnapshot()
  const history = useHistory()
  const [sure, setSure] = useState(false)
  const apps = snap?.apps.filter((a) => a.closable).slice(0, wide ? 5 : 3) ?? []
  if (!apps.length) return null
  const closeAll = () => {
    if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return }
    setSure(false)
    api.closeAll().then((n) => say(n ? `Asked ${n} ${n === 1 ? 'app' : 'apps'} to close` : 'No open apps to close')).catch(say)
  }
  return (
    <div className="background" data-morph="background" data-kind="box">
      <div className="head">
        <h2>{t('In the background')}</h2>
        <button className="link" onClick={closeAll}><Swap>{sure ? 'Work saved? Close all' : 'Close all'}</Swap></button>
      </div>
      <ul className="slim">
        {apps.map((a) => (
          <li key={a.exe}>
            <RealIcon exe={a.exe} size={22} />
            <span className="grow">{a.name}</span>
            <span className="num">{a.cpu < 0.05 ? '0' : number(a.cpu, 1)}%</span>
            <button className="round" aria-label={t('Close {0}', a.name)} title={t('Close')} onClick={() => api.closeApp(a.exe).then((c) => { if (!c) say(`${a.name} has no window to close`) }).catch(say)}><X size={14} strokeWidth={2.5} /></button>
          </li>
        ))}
      </ul>
      {wide && <Load values={history} color="#5c7aff" />}
    </div>
  )
}
