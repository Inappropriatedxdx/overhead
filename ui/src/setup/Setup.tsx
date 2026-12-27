import { useEffect, useState, type ReactNode } from 'react'
import { Check, Download, MonitorDown, Power, TriangleAlert, X } from 'lucide-react'
import { api, type Copy, type SetupInfo } from '../lib/api'
import { setLanguage, t } from '../lib/language'
import { fileName, inside, when } from '../lib/when'
import { Bot } from '../parts/Bot'
import { Row, Swap, Switch } from '../parts/controls'
import { Mark } from '../parts/Logo'
import './setup.css'

type Status = 'waiting' | 'running' | 'done' | 'failed'
type Step = { id: string; name: string; run: () => Promise<void>; optional?: boolean }

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
const words = (e: unknown) => (e instanceof Error ? e.message : String(e))

function useSteps() {
  const [steps, setSteps] = useState<Step[]>([])
  const [status, setStatus] = useState<Status[]>([])
  const [why, setWhy] = useState<Record<string, string>>({})
  const [phase, setPhase] = useState<'choose' | 'work' | 'stuck' | 'done'>('choose')
  const run = async (list: Step[], from = 0) => {
    setSteps(list)
    setStatus(list.map((_, i) => (i < from ? 'done' : 'waiting')))
    setPhase('work')
    const mark = (i: number, s: Status) => setStatus((all) => all.map((x, n) => (n === i ? s : x)))
    for (let i = from; i < list.length; i++) {
      mark(i, 'running')
      const read = pause(480)
      try {
        await list[i].run()
        await read
        mark(i, 'done')
      } catch (e) {
        await read
        setWhy((w) => ({ ...w, [list[i].id]: words(e) }))
        mark(i, 'failed')
        if (!list[i].optional) { setPhase('stuck'); return }
      }
    }
    await pause(350)
    setPhase('done')
  }
  const failed = status.indexOf('failed')
  return { steps, status, why, phase, run, again: () => void run(steps, failed), skip: () => void run(steps, failed + 1) }
}

const Steps = ({ steps, status, why }: ReturnType<typeof useSteps>) => (
  <ol className="steps jobs">
    {steps.map((s, i) => (
      <li key={s.id} className={status[i]}>
        <span className="dot" aria-hidden="true">{status[i] === 'done' ? <Check size={16} strokeWidth={3} /> : status[i] === 'failed' ? <TriangleAlert size={15} strokeWidth={2.5} /> : null}</span>
        <div><strong>{t(s.name)}</strong>{status[i] === 'failed' && <p>{t(why[s.id])}</p>}</div>
      </li>
    ))}
  </ol>
)

const Choice = ({ on, title, note, onPick, children }: { on: boolean; title: string; note: string; onPick: () => void; children?: ReactNode }) => (
  <li className={on ? 'choice on' : 'choice'}>
    <button role="radio" aria-checked={on} onClick={onPick}><i /><span><strong>{t(title)}</strong><small>{note}</small></span></button>
    {children}
  </li>
)

export function Setup() {
  const [info, setInfo] = useState<SetupInfo | null>(null)
  const work = useSteps()
  useEffect(() => { void api.setupInfo().then((i) => { setLanguage(i.language); setInfo(i) }) }, [])
  const busy = work.phase === 'work'
  return (
    <div className="shell setup" data-tone="home">
      <header data-tauri-drag-region>
        <Mark size={24} /><span className="wordmark">Overhead</span>
        <button className="round" aria-label={t('Close')} disabled={busy} onClick={() => api.setupEnd(false)}><X size={16} /></button>
      </header>
      {info && (info.remove ? <Remove info={info} work={work} /> : <Install info={info} work={work} />)}
    </div>
  )
}

const Hero = ({ ready, busy, worn, title, text }: { ready: boolean; busy: boolean; worn: boolean; title: string; text: string }) => (
  <section className={ready ? 'hero ready' : 'hero'}>
    <i className="cool" />
    <h1><Swap>{title}</Swap></h1>
    <p className="what"><Swap>{text}</Swap></p>
    <Bot state={busy ? 'working' : 'idle'} skin="card" worn={worn} size={152} rest={6000} />
  </section>
)

type Part = { info: SetupInfo; work: ReturnType<typeof useSteps> }

function Install({ info, work }: Part) {
  const [autostart, setAutostart] = useState(info.installed ? info.autostart : true)
  const [desktop, setDesktop] = useState(info.desktop)
  const [data, setData] = useState('')
  const [file, setFile] = useState<Copy | null>(null)
  const [problem, setProblem] = useState('')
  const { phase } = work
  const update = info.installed !== null && info.installed !== info.version
  const known = info.data !== null || info.copies.length > 0
  const copies = file ? [file, ...info.copies] : info.copies
  const chosen = copies.find((c) => c.id === data)

  const start = () => {
    const choice = { data, desktop, autostart }
    const step = (id: string) => () => api.setupStep(id, choice)
    void work.run([
      ...(info.data ? [{ id: 'keep', name: 'Save a copy of your data', run: step('keep') }] : []),
      { id: 'files', name: update ? 'Replace the old version' : 'Copy the program', run: step('files') },
      ...(data ? [{ id: 'data', name: data === 'fresh' ? 'Start from zero' : 'Bring your data back', run: step('data'), optional: true }] : []),
      { id: 'start', name: autostart ? 'Start with Windows' : 'Do not start with Windows', run: step('start'), optional: true },
    ])
  }
  const pick = () => api.pickCopy().then((c) => { if (c) { setFile(c); setData(c.id); setProblem('') } }).catch((e) => setProblem(words(e)))

  const [title, text] = phase === 'done' ? ['All set', 'Your PC, minus everything your game doesn’t need']
    : phase === 'stuck' ? ['It stopped', 'Nothing of yours was lost']
      : phase === 'work' ? [update ? 'Updating' : 'Installing', 'A few seconds']
        : update ? ['Update', `${info.installed} → ${info.version}`] : info.installed ? ['Already here', `Version ${info.version}`] : ['Install', `Version ${info.version}`]
  return (
    <>
      <Hero ready={phase === 'done'} busy={phase === 'work'} worn={phase === 'done'} title={title} text={text} />
      <main key={phase}>
        {phase === 'choose' ? (
          <>
            <ul className="list">
              <Row tile={<Power size={20} />} title="Start with Windows"><Switch label="Start with Windows" on={autostart} onChange={setAutostart} /></Row>
              <Row tile={<MonitorDown size={20} />} title="Icon on the desktop"><Switch label="Icon on the desktop" on={desktop} onChange={setDesktop} /></Row>
            </ul>
            {(known || problem) && <h2>{t('Your data')}</h2>}
            {known && (
              <ul className="choices" role="radiogroup" aria-label={t('Your data')}>
                {info.data && <Choice on={data === ''} title="Keep it as it is" note={inside(info.data)} onPick={() => setData('')} />}
                <Choice on={!!chosen} title="Bring back a copy" note={chosen ? inside(chosen) : t('From an earlier day or from a file')} onPick={() => (copies[0] ? setData(copies[0].id) : void pick())}>
                  {chosen && (
                    <div className="which">
                      <select value={data} aria-label={t('Which copy')} onChange={(e) => setData(e.target.value)}>
                        {copies.map((c) => <option key={c.id} value={c.id}>{c === file ? t('From a file, {0}', when(c.at)) : when(c.at)}</option>)}
                      </select>
                      <button className="pill" onClick={pick}>{t('From a file')}</button>
                    </div>
                  )}
                </Choice>
                <Choice on={data === 'fresh' || (!info.data && data === '')} title="Start from zero" note={t('What is there now stays as a copy')} onPick={() => setData(info.data ? 'fresh' : '')} />
              </ul>
            )}
            {!known && <button className="link lone" onClick={pick}>{t('I have a copy of my data')}</button>}
            {!known && file && <p className="soft lone">{t('Will be brought back:')} {inside(file)}</p>}
            {problem && <p className="soft lone" role="alert">{t(problem)}</p>}
          </>
        ) : <Steps {...work} />}
      </main>
      <footer>
        {phase === 'choose' && <button className="main" onClick={start}>{t(update ? 'Update' : info.installed ? 'Repair' : 'Install')}</button>}
        {phase === 'stuck' && <button className="main" onClick={work.again}>{t('Try again')}</button>}
        {phase === 'done' && <button className="main" onClick={() => api.setupEnd(true)}>{t('Open Overhead')}</button>}
      </footer>
    </>
  )
}

function Remove({ info, work }: Part) {
  const [erase, setErase] = useState(false)
  const [saved, setSaved] = useState('')
  const { phase } = work
  const start = () => void work.run([
    { id: 'undo', name: 'Put Windows back as it was', run: () => api.removeStep('undo') },
    ...(erase && info.shared > 0 ? [{ id: 'shared', name: 'Delete your shared results', run: () => api.removeStep('shared') }] : []),
    ...(erase ? [{ id: 'data', name: 'Delete your data', run: () => api.removeStep('data'), optional: true }] : []),
  ])
  const save = () => api.saveCopy(fileName()).then((ok) => { if (ok) setSaved('Copy saved') }).catch((e) => setSaved(words(e)))
  const [title, text] = phase === 'done' ? ['Done', 'Windows is as it was'] : phase === 'stuck' ? ['It stopped', 'Overhead is still here'] : phase === 'work' ? ['Removing', 'A few seconds']
    : ['Remove it?', info.changes === 0 ? 'There is nothing to undo' : info.changes === 1 ? '1 change goes back first' : `${info.changes} changes go back first`]
  return (
    <>
      <Hero ready={phase === 'choose' || phase === 'work'} busy={phase === 'work'} worn={phase === 'choose' || phase === 'work'} title={title} text={text} />
      <main key={phase}>
        {phase === 'choose' ? (
          <>
            <h2>{t('Your data')}</h2>
            <ul className="choices" role="radiogroup" aria-label={t('Your data')}>
              <Choice on={!erase} title="Keep it on this PC" note={t('It is there again if you come back')} onPick={() => setErase(false)} />
              <Choice on={erase} title="Delete everything" note={t(info.shared > 0 ? 'Statistics, benchmarks, copies and shared results' : 'Statistics, benchmarks and copies')} onPick={() => setErase(true)} />
            </ul>
            {info.data && (
              <ul className="list"><Row tile={<Download size={20} />} title="Save a copy" note={saved || inside(info.data)}><button className="pill" onClick={save}>{t('Save')}</button></Row></ul>
            )}
          </>
        ) : <Steps {...work} />}
      </main>
      <footer>
        {phase === 'choose' && <button className="main" onClick={start}>{t('Remove Overhead')}</button>}
        {phase === 'stuck' && <><button className="main" onClick={work.again}>{t('Try again')}</button>{work.steps[work.status.indexOf('failed')]?.id === 'shared' && <button className="link lone" onClick={work.skip}>{t('Go on without deleting them')}</button>}</>}
        {phase === 'done' && <button className="main" onClick={() => api.setupEnd(true)}>{t('Close')}</button>}
      </footer>
    </>
  )
}
