import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { ChartNoAxesColumn, FlaskConical, Gamepad2, Gauge, MessageCircle, Minus, RectangleHorizontal, RectangleVertical, SlidersHorizontal, X } from 'lucide-react'
import { api, isApp, type State } from './lib/api'
import type { Place, Screen } from './lib/app'
import { CounterDemo, counterOn } from './parts/Counter'
import { listen } from './lib/sound'
import { morph } from './lib/morph'
import { Wide } from './lib/wide'
import { Splash } from './parts/Logo'
import { Sidebar } from './parts/Sidebar'
import { Bot } from './parts/Bot'
import { About, Welcome } from './screens/About'
import { Ask } from './screens/Ask'
import { Games } from './screens/Games'
import { Home } from './screens/Home'
import { Lab } from './screens/Lab'
import { ShareAsk } from './screens/Share'
import { Stats } from './screens/Stats'
import { System } from './screens/System'
import { setLanguage, t } from './lib/language'

const TABS = [
  ['home', 'Home', Gauge], ['games', 'Games', Gamepad2], ['lab', 'Lab', FlaskConical],
  ['stats', 'Stats', ChartNoAxesColumn], ['system', 'System', SlidersHorizontal],
] as const
const position = (tab: Place['tab']) => TABS.findIndex((t) => t[0] === tab)

export function App() {
  const [place, setPlace] = useState<Place>({ tab: 'home' })
  const [state, setState] = useState<State | null>(null)
  const [busy, setBusy] = useState(false)
  const [forward, setForward] = useState(true)
  const [moves, setMoves] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [over, setOver] = useState<'ask' | 'about' | null>(null)
  const page = useRef<HTMLElement>(null)
  const sections = useRef<Record<string, string | undefined>>({})

  const say = useCallback((e: unknown) => setMessage(e instanceof Error ? e.message : String(e)), [])
  const refresh = useCallback(() => void api.state().then(setState).catch(say), [say])
  useEffect(listen, [])
  useEffect(() => {
    refresh()
    return api.onGame(refresh)
  }, [refresh])
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), 7000)
    return () => clearTimeout(t)
  }, [message])

  useEffect(() => {
    if (isApp) return
    const fit = () => document.documentElement.style.setProperty('--fit', String(Math.min(1, innerWidth / 1220)))
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])

  const change: Screen['change'] = async (run) => {
    if (busy) return
    setBusy(true)
    try {
      const r = await run()
      if ('state' in r) {
        setState(r.state)
        if (r.failed.length) setMessage([...new Set(r.failed.map((f) => f[1]))].join('. '))
      } else setState(r)
    } catch (e) {
      say(e)
      refresh()
    } finally {
      setBusy(false)
    }
  }
  const go = (to: Place) => {
    if (to.section) sections.current[to.tab] = to.section
    if (to.tab !== place.tab) {
      setMoves((n) => n + 1)
      setForward(position(to.tab) >= position(place.tab))
      page.current?.scrollTo(0, 0)
    }
    setPlace({ tab: to.tab, section: to.section ?? sections.current[to.tab] })
  }

  if (state) setLanguage(state.settings.language || state.system_language)

  const screen = state && { state, busy, change, say, go, about: () => setOver('about') }
  const welcome = !!state && !state.settings.welcomed
  const [shape, setShape] = useState<boolean | null>(null)
  const wide = shape ?? !!state?.settings.wide
  const reshape = () => {
    morph(!wide, () => setShape(!wide))
    void change(() => api.setOption('wide', !wide)).then(() => setShape(null))
  }
  const shareAsk = !!state?.share && !welcome && !state.settings.share_asked
  const covered = over !== null || welcome || shareAsk
  return (
    <Wide value={wide}>
    <div className={`shell${wide ? ' wide' : ''}`} data-tone={place.tab}>
      {wide && <Sidebar tabs={TABS} place={place} busy={busy} covered={covered} go={go} ask={() => setOver('ask')} />}
      <header data-tauri-drag-region inert={covered}>
        {!wide && <>
        <button className="robo" data-morph="face" tabIndex={-1} aria-hidden="true" title={t('Ask')} onClick={() => setOver('ask')}><Bot state={busy ? 'working' : 'idle'} size={38} rest={4000} /></button>
        <span className="wordmark" data-morph="name">{t('Overhead')}</span>
        </>}
        {!isApp && <span className="sample">{t('Sample data')}</span>}
        {!wide && <button className="round" aria-label={t('Ask a question')} title={t('Ask')} onClick={() => setOver('ask')}><MessageCircle size={16} /></button>}
        <button className="round" aria-label={t(wide ? 'Compact window' : 'Wide window, 16:9')} title={t(wide ? 'Compact window' : 'Wide window, 16:9')} disabled={!state || busy} onClick={reshape}>
          {wide ? <RectangleVertical size={16} /> : <RectangleHorizontal size={16} />}
        </button>
        <button className="round" aria-label={t('Minimize')} onClick={() => api.minimize()}><Minus size={16} /></button>
        <button className="round" aria-label={t('Close to tray')} title={t('Close to tray')} onClick={() => api.close()}><X size={16} /></button>
      </header>
      <main ref={page} inert={covered}>
        <div key={place.tab} className={moves === 0 ? 'page' : forward ? 'page next' : 'page back'}>
          {screen && place.tab === 'home' && <Home {...screen} />}
          {screen && place.tab === 'games' && <Games {...screen} />}
          {screen && place.tab === 'lab' && <Lab {...screen} section={place.section} />}
          {screen && place.tab === 'stats' && <Stats {...screen} />}
          {screen && place.tab === 'system' && <System {...screen} section={place.section} />}
        </div>
      </main>
      {!wide && <nav data-morph="bar" data-kind="box" aria-label={t('Sections')} inert={covered} style={{ '--at': position(place.tab) } as CSSProperties}>
          <i data-morph="lens" data-kind="box" className={`thumb ${moves === 0 ? '' : moves % 2 ? 'odd' : 'even'}`} />
          {TABS.map(([id, label, Icon]) => (
            <button key={id} data-tone={id} aria-current={place.tab === id ? 'page' : undefined} aria-label={t(label)} title={t(label)} data-tab={id} onClick={() => go({ tab: id })}><Icon size={20} strokeWidth={2} data-morph={`tab ${id}`} /></button>
          ))}
        </nav>}
      {screen && welcome && <Welcome {...screen} onRead={() => setOver('about')} />}
      {screen && shareAsk && <ShareAsk {...screen} onRead={() => setOver('about')} />}
      {screen && over === 'ask' && <Ask {...screen} onClose={() => setOver(null)} />}
      {screen && over === 'about' && <About {...screen} onClose={() => setOver(null)} />}
      <div role="status" className={message ? 'toast show' : 'toast'}>{message && t(message)}</div>
      <Splash />
    </div>
    {!isApp && state && counterOn({ state }) && createPortal(<CounterDemo large={state.settings.counter_large} />, document.body)}
    </Wide>
  )
}
