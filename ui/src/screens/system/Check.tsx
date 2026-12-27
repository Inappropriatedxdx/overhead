import { useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, CircleCheck, TriangleAlert } from 'lucide-react'
import { api, type Finding, type Line, type Net } from '../../lib/api'
import type { Screen } from '../../lib/app'
import { useCached } from '../../lib/cache'
import { guideFor, netGuide, type Guide } from '../../lib/guides'
import { GuideSheet } from '../../parts/GuideSheet'
import { Trial } from '../../parts/controls'
import { Columns } from '../../parts/Page'
import { Icon } from '../../parts/icons'
import { t } from '../../lib/language'
import { useWide } from '../../lib/wide'

export function Check({ say }: Screen) {
  const [found = [], , again] = useCached('check', api.check, say)
  const [trial, setTrial] = useState<{ hz: number; left: number } | null>(null)
  const trying = trial !== null
  useEffect(() => api.onRateBack(() => { setTrial(null); void again() }), [again])
  useEffect(() => {
    if (!trying) return
    const t = setInterval(() => setTrial((x) => (x && x.left > 1 ? { ...x, left: x.left - 1 } : null)), 1000)
    return () => clearInterval(t)
  }, [trying])
  const rate = async (display: string, hz: number) => {
    try { await api.tryRate(display, hz); setTrial({ hz, left: 15 }) } catch (e) { say(e) }
  }
  const end = async (keep: boolean) => {
    setTrial(null)
    try { await api.endRate(keep) } catch (e) { say(e) }
    void again()
  }
  const wide = useWide()
  const issues = found.filter((f) => !f.good)
  const fine = found.filter((f) => f.good)
  const [board] = useCached('board', api.board, () => {})
  const [guide, setGuide] = useState<Guide | null>(null)
  const row = (f: Finding) => {
    const help = f.good ? null : guideFor(f, board ?? null)
    const text = <><span className={f.good ? 'tile good' : 'tile fix'}>{f.good ? <CircleCheck size={20} strokeWidth={2} /> : <TriangleAlert size={20} strokeWidth={2} />}</span>
      <span className="grow"><strong>{t(f.title)}</strong><small>{t(f.note)}</small>{help && <span className="how">{t('Show me how')}<ChevronRight size={14} strokeWidth={2.5} /></span>}</span></>
    return (
      <li key={f.id} className="row">
        {help ? <button className="open" onClick={() => setGuide(help)}>{text}</button> : text}
        {f.display && !trial && <button className="pill" onClick={() => rate(...f.display!)}>{f.display[1]} Hz</button>}
        {f.open && <button className="pill" onClick={() => api.openPage(f.open!).catch(say)}>{t('Open')}</button>}
      </li>
    )
  }
  return (
    <>
      <p className="lead">{t(issues.length ? 'Fix these first. They cost more frames than any setting.' : found.length ? 'Nothing here holds your games back.' : 'Checking your PC')}</p>
      <Columns
        left={<>
      {found.length > 0 && <h2 className="desk">{t(issues.length ? 'To fix' : 'All good')}</h2>}
      {issues.length > 0 && <ul className="list">{issues.map(row)}</ul>}
      {trial && <Trial text={t('Trying {0} Hz, {1} s left', trial.hz, trial.left)} onEnd={end} />}
        </>}
        right={<>
      <Connection say={say} show={setGuide} />
      {fine.length > 0 && (
        <details open={wide}>
          <summary>{t(fine.length === 1 ? '1 check is fine' : `${fine.length} checks are fine`)}<ChevronDown size={16} className="chev" /></summary>
          <ul className="list">{fine.map(row)}</ul>
        </details>
      )}
        </>} />
      {guide && <GuideSheet guide={guide} about={board?.model && t('Mainboard: {0}', `${board.maker.split(' ')[0]} ${board.model}`)} say={say} onClose={() => { setGuide(null); void again() }} />}
    </>
  )
}

function Connection({ say, show }: Pick<Screen, 'say'> & { show: (g: Guide) => void }) {
  const [net, setNet] = useState<Net | null>(null)
  const [testing, setTesting] = useState(false)
  const ping = async () => {
    setTesting(true)
    try { setNet(await api.testNet()) } catch (e) { say(e) } finally { setTesting(false) }
  }
  const help = net && netGuide(net)
  const line = (name: string, l: Line | null) => l && (
    <div><dt>{name}</dt><dd>{l.lost === l.sent ? '–' : `${l.average.toFixed(0)} ms`}</dd><small>{t(l.lost === l.sent ? 'No answer' : `±${l.jitter.toFixed(1)} ms, ${l.lost} of ${l.sent} lost`)}</small></div>
  )
  return (
    <>
      <h2>{t('Connection')}</h2>
      <div className="card">
        <div className="with">
          <span className={net ? (net.good ? 'tile good' : 'tile fix') : 'tile'}><Icon id="net" /></span>
          <p className="grow">{t(testing ? 'Sending 50 small pings' : net ? net.verdict : 'Finds out if lag starts in your home or outside.')}</p>
          <button className="pill" disabled={testing} onClick={ping}>{t(testing ? 'Testing' : net ? 'Again' : 'Test')}</button>
        </div>
        {net && <dl className="facts two">{line('Router', net.router)}{line('Internet', net.internet)}</dl>}
        {help && <button className="main small" onClick={() => show(help)}>{t('Show me how to fix it')}</button>}
      </div>
    </>
  )
}
