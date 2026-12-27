import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Minus, TriangleAlert, X } from 'lucide-react'
import { api, type Outcome, type State } from '../lib/api'
import type { Screen } from '../lib/app'
import { number, t } from '../lib/language'
import { useHistory, useSnapshot } from '../lib/store'
import { Bot } from '../parts/Bot'
import { Digits } from '../parts/controls'
import { RealIcon } from '../parts/icons'
import { Sheet } from '../parts/Sheet'

type Job = { id: string; name: string; what: string; run: () => Promise<Outcome | State>; on: boolean; not: string | null }
type Status = 'waiting' | 'running' | 'done' | 'already' | 'skipped' | 'failed'

const MEANS: Record<string, string> = {
  power: 'The CPU stays awake between one frame and the next.',
  recording: 'Windows no longer films your games behind your back.',
  game_mode: 'Updates and restart prompts wait until you stop playing.',
  windowed: 'Older games in a window answer your mouse sooner.',
  sticky: 'Shift five times no longer opens a window in a fight.',
}

function jobs(state: State): Job[] {
  const games = state.games.filter((g) => g.installed)
  return [
    ...state.tweaks.filter((w) => w.recommended).map((w) => ({ id: w.id, name: w.name, what: MEANS[w.id] ?? w.why, run: () => api.setTweak(w.id, true), on: w.on, not: w.unavailable })),
    ...(games.length ? [{ id: 'priority', name: 'Your games come first', what: games.map((g) => g.name).join(', '), run: api.prioritize, on: games.every((g) => g.priority), not: null }] : []),
    { id: 'quiet', name: 'Quiet background apps', what: 'Browsers and launchers step back while you play.', run: () => api.setOption('quiet', true), on: state.settings.quiet, not: null },
  ]
}

const READABLE = 520
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function Prepare({ state, busy, change, say, run, onClose }: Screen & { run: boolean; onClose: () => void }) {
  const [plan] = useState(() => jobs(state))
  const [status, setStatus] = useState<Status[]>(() => plan.map((j) => (j.on ? (run ? 'already' : 'done') : j.not ? 'skipped' : run ? 'waiting' : 'skipped')))
  const [why, setWhy] = useState<Record<string, string>>({})
  const [ready, setReady] = useState(!run)
  const started = useRef(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!run || !ready) return
    const timer = setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 1100)
    return () => clearTimeout(timer)
  }, [run, ready])
  useEffect(() => {
    if (!run || started.current) return
    started.current = true
    void change(async () => {
      const mark = (i: number, s: Status) => setStatus((all) => all.map((x, n) => (n === i ? s : x)))
      await pause(350)
      for (const [i, job] of plan.entries()) {
        if (job.on || job.not) continue
        mark(i, 'running')
        const wait = pause(READABLE)
        try {
          const r = await job.run()
          await wait
          const failed = 'failed' in r ? r.failed[0]?.[1] : undefined
          if (failed) setWhy((w) => ({ ...w, [job.id]: failed }))
          mark(i, failed ? 'failed' : 'done')
        } catch (e) {
          await wait
          setWhy((w) => ({ ...w, [job.id]: e instanceof Error ? e.message : String(e) }))
          mark(i, 'failed')
        }
      }
      setReady(true)
      return api.state()
    })
  }, [])

  const count = status.filter((s) => s === 'done').length
  const note = (i: number) => {
    const job = plan[i]
    if (status[i] === 'failed') return why[job.id]
    if (status[i] === 'skipped') return job.not ?? 'Off'
    return job.what
  }
  const undo = async () => { await change(api.undoAll); onClose() }
  return createPortal(
    <Sheet title="Prepare my PC" onClose={onClose} locked={!ready}>
      <div className="guide">
        <div className="guide-head">
          <div>
            <h1>{t(!ready ? 'Preparing your PC' : run ? 'Ready to play' : 'What changed')}</h1>
            <p className="soft">{ready ? t(count === 1 ? '1 change is on. You can undo it.' : `${count} changes are on. You can undo them.`) : t('One thing at a time. Windows may ask for permission.')}</p>
          </div>
          <Bot state={ready ? 'idle' : 'working'} worn={ready} size={84} />
        </div>
        <ol className="steps jobs">
          {plan.map((job, i) => (
            <li key={job.id} className={status[i]}>
              <span className="dot" aria-hidden="true">{status[i] === 'done' || status[i] === 'already' ? <Check size={16} strokeWidth={3} /> : status[i] === 'failed' ? <TriangleAlert size={15} strokeWidth={2.5} /> : status[i] === 'skipped' ? <Minus size={16} strokeWidth={3} /> : null}</span>
              <div><strong>{t(job.name)}</strong><p>{t(note(i))}</p></div>
              <em>{t({ waiting: '', running: 'Working', done: 'Done', already: 'Already fine', skipped: 'Skipped', failed: 'Not done' }[status[i]])}</em>
            </li>
          ))}
        </ol>
        <div ref={end} />
        {ready && <Heavy say={say} />}
        {ready && (
          <div className="ends">
            {count > 0 && <button className="main quiet" disabled={busy} onClick={undo}>{t('Undo everything')}</button>}
            <button className="main" onClick={onClose}>{t('Done')}</button>
          </div>
        )}
      </div>
    </Sheet>,
    document.querySelector('.shell')!,
  )
}

function Heavy({ say }: Pick<Screen, 'say'>) {
  const snap = useSnapshot()
  const history = useHistory()
  const recent = history.slice(-3)
  const now = recent.reduce((sum, v) => sum + v, 0) / (recent.length || 1)
  const [before] = useState(now)
  const [closed, setClosed] = useState(0)
  const [sure, setSure] = useState(false)
  const apps = snap?.apps.filter((a) => a.closable && a.cpu >= 0.3).slice(0, 4) ?? []
  const lower = closed > 0 && before - now >= 3
  const close = async (exe: string, name: string) => {
    try { if (await api.closeApp(exe)) setClosed((n) => n + 1); else say(`${name} has no window to close`) } catch (e) { say(e) }
  }
  const all = async () => {
    if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return }
    setSure(false)
    try { setClosed((n) => n + 1); await api.closeAll() } catch (e) { say(e) }
  }
  if (!apps.length && !closed) return null
  return (
    <section className={lower ? 'heavy lower' : 'heavy'}>
      <div className="heavy-head">
        <p><b><Digits value={Math.round(now)} />%</b><span>{lower ? t('It was {0}%. The rest is for your game.', Math.round(before)) : t('of your CPU goes to other apps')}</span></p>
        {lower && <Bot skin="card" state="celebrate" size={72} />}
      </div>
      {apps.length > 0 ? (
        <>
          <h2>{t('Close what you do not need')}</h2>
          <ul className="slim">
            {apps.map((a) => (
              <li key={a.exe}><RealIcon exe={a.exe} size={22} /><span className="grow">{a.name}</span><span className="num">{number(a.cpu, 1)}%</span>
                <button className="round" aria-label={t('Close {0}', a.name)} onClick={() => close(a.exe, a.name)}><X size={14} strokeWidth={2.5} /></button></li>
            ))}
          </ul>
          <button className="link" onClick={all}>{t(sure ? 'Work saved? Close all' : 'Close all')}</button>
        </>
      ) : <p className="soft">{t('Nothing heavy is open now.')}</p>}
    </section>
  )
}
