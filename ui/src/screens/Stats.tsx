import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { api, type LiveGame, type Side } from '../lib/api'
import type { Screen } from '../lib/app'
import { useCached } from '../lib/cache'
import { useRunning } from '../lib/store'
import { ShareSheet } from './Share'
import { Row, Segments, Switch } from '../parts/controls'
import { CounterNote, CounterRow } from '../parts/Counter'
import { Curve } from '../parts/Curve'
import { Columns } from '../parts/Page'
import { Icon, RealIcon } from '../parts/icons'
import { number, t } from '../lib/language'

const FAIR = 3

export function Stats(p: Screen) {
  const { state, busy, change, say } = p
  const [asking, setAsking] = useState(false)
  const [data, , refresh] = useCached('stats', api.stats, say)
  useEffect(() => api.onGame(() => void refresh()), [refresh])
  const [game, setGame] = useState('')
  const measure = (
    <>
    <ul className="list">
      <Row tile={<Icon id="measure" />} title={t('Measure FPS')} note={state.measuring ? 'Ready. Play, then come back here.' : 'Off after a restart. Windows asks for permission.'}>
        <Switch label="Measure FPS" on={state.measuring} disabled={busy} onChange={(v) => change(() => api.measure(v))} />
      </Row>
      <CounterRow {...p} />
      {state.share && (
        <li className="row"><button className="open" onClick={() => setAsking(true)}>
          <span className="tile" aria-hidden="true"><Icon id="share" /></span>
          <span className="grow"><strong>{t('Shared results')}</strong><small>{t(state.settings.share ? (state.share.count === 0 ? 'On. The next result will be the first.' : state.share.count === 1 ? 'On, 1 sent' : `On, ${state.share.count} sent`) : 'Off. Nothing leaves this PC.')}</small></span>
          <ChevronRight size={18} className="chev" />
        </button></li>
      )}
    </ul>
    <CounterNote state={state} />
    {asking && <ShareSheet {...p} onClose={() => setAsking(false)} />}
    </>
  )
  if (!data) return <h1>{t('Stats')}</h1>
  const proof = data.proof.find((p) => p.game === game) ?? data.proof[0]
  if (!proof) return (
    <>
      <h1>{t('Stats')}</h1>
      <p className="lead">{t('See if Overhead really helps on your PC. Turn this on, then play a few games with it and a few without.')}</p>
      <Now {...p} />
      {measure}
      <LastGame state={state} />
    </>
  )
  const { with: on, without: off } = proof
  const top = Math.max(on?.average ?? 0, off?.average ?? 0)
  const fair = (on?.games ?? 0) >= FAIR && (off?.games ?? 0) >= FAIR
  const gain = on && off ? Math.round((on.low1 / off.low1 - 1) * 100) : null
  const played = data.history.filter((r) => r.game === proof.game && r.fps).slice(-14)
  const highest = Math.max(...played.map((r) => r.fps!.average))
  const name = data.names[proof.game] || t('the game')
  const side = (label: string, s: Side | null, kind: string) => (
    <div className={`side ${kind}`}>
      <div className="with"><strong>{t(label)}</strong><span className="end">{t(s ? `${s.games} ${s.games === 1 ? 'game' : 'games'}` : 'No games yet')}</span></div>
      {s && (
        <div className="bars">
          <i style={{ width: `${(s.average / top) * 100}%` }}>{Math.round(s.average)} FPS</i>
          <b style={{ width: `${(s.low1 / top) * 100}%` }}>{t('{0} in the slowest 1%', Math.round(s.low1))}</b>
        </div>
      )}
    </div>
  )
  return (
    <>
      <h1>{t('Stats')}</h1>
      {data.proof.length > 1 && data.proof.length < 5 && (
        <Segments items={data.proof.map((p) => [p.game, data.names[p.game] || p.game] as const)} value={proof.game} onChange={setGame} />
      )}
      <Now {...p} />
      <Columns
        left={<>
      <h2 className="desk">{t('With and without')}</h2>
      <section className="card proof">
        <p className="verdict">
          {t(gain === null ? 'One side is missing' : Math.abs(gain) < 3 ? 'No real difference' : gain > 0 ? `${gain}% smoother lows` : `${-gain}% worse lows`)}
        </p>
        <p className="soft">
          {t(gain === null ? `Play a game with Overhead ${on ? 'off' : 'on'} to compare.`
            : fair ? 'The slowest 1% of frames is what you feel as stutter.'
            : `Early result. Play ${FAIR} games each way before you trust it.`)}
        </p>
        {side('With Overhead', on, 'on')}
        {side('Without', off, 'off')}
      </section>
      <LastGame state={state} />
        </>}
        right={<>
      <h2>{t('Last games')}</h2>
      <div className="card">
        <div className="chart" role="img" aria-label={t('Average FPS of the last {0} games', played.length)}>
          {played.map((r, i) => (
            <div key={i} className={r.cut ? 'on' : 'off'} title={`${Math.round(r.fps!.average)} FPS, ${Math.round(r.fps!.low1)} in the slowest 1%, ${r.minutes} min`}>
              <span>{Math.round(r.fps!.average)}</span>
              <i style={{ height: `calc((100% - 22px) * ${r.fps!.average / highest})` }}><b style={{ height: `${(r.fps!.low1 / r.fps!.average) * 100}%` }} /></i>
            </div>
          ))}
        </div>
        <p className="key"><span className="on">{t('With Overhead')}</span><span>{t('Without')}</span></p>
      </div>

      <h2>{t('Measuring')}</h2>
      {measure}
      <p className="foot with"><RealIcon game={proof.game} size={18} />{t('Frame times come from Windows. Nothing runs inside {0}.', name)}</p>
        </>} />
    </>
  )
}

function Now({ state, busy, change }: Screen) {
  const [live, setLive] = useState<LiveGame | null>(null)
  const playing = useRunning()
  useEffect(() => {
    if (!state.measuring) { setLive(null); return }
    let on = true
    const ask = () => api.liveGame().then((l) => { if (on) setLive(l) }).catch(() => {})
    void ask()
    const timer = setInterval(ask, 1000)
    return () => { on = false; clearInterval(timer) }
  }, [state.measuring])
  if (!state.measuring) return playing ? (
    <section className="card now off">
      <p><strong>{t('This game is not being measured')}</strong><small>{t('Turn it on now: the rest of the game still counts.')}</small></p>
      <button className="pill" disabled={busy} onClick={() => change(() => api.measure(true))}>{t('Turn on')}</button>
    </section>
  ) : null
  if (!live) return null
  if (live.state === 'running') {
    const minutes = Math.floor(live.seconds / 60)
    const facts: [string, number | undefined][] = [['Now', live.now ?? undefined], ['Average', live.fps?.average], ['1% low', live.fps?.low1]]
    return (
      <section className="card now">
        <div className="with"><i className="beat" /><strong>{live.name}</strong><span className="end">{t(minutes === 0 ? 'less than a minute' : `${minutes} min`)}</span></div>
        <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v === undefined ? '–' : Math.round(v)}</dd></div>)}</dl>
        <Curve values={live.line} label={live.name} />
        <p className="soft">{t(live.seconds < 60 ? 'It counts after one minute.' : 'Close the game and it joins your statistics.')}</p>
      </section>
    )
  }
  const say: Record<string, [string, string]> = {
    waiting: ['Ready. Open a game', 'The line appears here while you play. Overhead has to stay open, also in the tray.'],
    starting: ['Waiting for the first frames', 'This takes a few seconds.'],
    silent: ['No frames from this game', 'Windows reports frames of other programs, but not of this one. It may use Vulkan or OpenGL, which cannot be measured this way.'],
    deaf: ['Windows sends no frames', 'Turn Measure FPS off and on again. If it stays like this, restart the PC.'],
  }
  const [title, note] = say[live.state] ?? say.waiting
  return (
    <section className={`card now ${live.state}`}>
      <i className="beat" /><p><strong>{live.name ? `${live.name}: ${t(title)}` : t(title)}</strong><small>{t(note)}</small></p>
    </section>
  )
}

function LastGame({ state }: Pick<Screen, 'state'>) {
  const running = useRunning()
  const [last] = useCached(`last:${running}`, api.lastGame, () => {})
  if (!last || running) return null
  const facts: [string, string][] = last.fps
    ? [['FPS', String(Math.round(last.fps.average))], ['1% low', String(Math.round(last.fps.low1))]]
    : [['Worst moment', `${Math.round(last.peak)}%`], ['Memory', `${Math.round((last.memory_peak_gb / last.memory_total_gb) * 100)}%`]]
  return (
    <>
      <h2>{t('Your last game')}</h2>
      <div className="card">
        <div className="with"><RealIcon game={last.game} size={22} /><strong>{state.games.find((g) => g.id === last.game)?.name ?? 'Game'}</strong><span className="end">{last.minutes} min</span></div>
        <dl className="facts">
          {[...facts, ['Background', `${number(last.average, 1)}%`]].map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}
        </dl>
        {last.line.length > 1 && <Curve values={last.line} label={t('Your last game')} />}
        {last.apps.length > 0 && <p className="soft">{last.apps.map(([name, , cpu]) => `${name} ${number(cpu, 1)}%`).join(', ')}</p>}
      </div>
    </>
  )
}
