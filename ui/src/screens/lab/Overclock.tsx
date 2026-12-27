import { useEffect, useState } from 'react'
import { ElasticSlider } from '../../bits/ElasticSlider'
import { api, type Stress } from '../../lib/api'
import type { Screen } from '../../lib/app'
import { Segments, Trial } from '../../parts/controls'
import { Columns } from '../../parts/Page'
import { Meter } from './Monitor'
import { useHardware } from './useHardware'
import { t } from '../../lib/language'
import { useWide } from '../../lib/wide'

type Values = { core: number; memory: number; power: number }

export function Overclock(p: Screen) {
  const { say } = p
  const gpu = useHardware(say)?.gpu
  const tune = gpu?.tune
  const [wanted, setWanted] = useState<Values | null>(null)
  const [left, setLeft] = useState(0)
  const [asking, setAsking] = useState(false)

  const trying = left > 0
  useEffect(() => {
    if (!trying) return
    const t = setInterval(() => setLeft((n) => { if (n <= 1) setWanted(null); return n - 1 }), 1000)
    return () => clearInterval(t)
  }, [trying])

  const attempt = async (v: Values) => {
    setAsking(true)
    try { setLeft(await api.tryOverclock(v.core, v.memory, v.power)) } catch (e) { say(e) } finally { setAsking(false) }
  }
  const end = async (keep: boolean) => {
    setLeft(0)
    setWanted(null)
    try { await api.endOverclock(keep) } catch (e) { say(e) }
  }
  const now = tune && (wanted ?? { core: tune.core, memory: tune.memory, power: tune.power })
  const same = !!tune && !!now && now.core === tune.core && now.memory === tune.memory && now.power === tune.power
  const stock = tune && { core: 0, memory: 0, power: tune.power_default }
  const isStock = !!tune && tune.core === 0 && tune.memory === 0 && tune.power === tune.power_default
  const slide = (key: keyof Values) => (v: number) => now && setWanted({ ...now, [key]: v })
  const wide = useWide()
  const card = (
    <>
      {wide && gpu && <h2>{t('Graphics card')}</h2>}
      {tune && now && stock ? (
        <>
          <p className="lead">{t('Raise one slider a little, try it, then test in a game. Colored spots or a crash mean it is too much.')}</p>
          <div className="card">
            <ElasticSlider label={t('Core clock')} unit="MHz" min={0} max={tune.core_max} step={15} value={now.core} disabled={trying} onChange={slide('core')} />
            <ElasticSlider label={t('Memory clock')} unit="MHz" min={0} max={tune.memory_max} step={50} value={now.memory} disabled={trying} onChange={slide('memory')} />
            <ElasticSlider label={t('Power limit')} unit="W" min={tune.power_min} max={tune.power_max} step={5} mark={tune.power_default} value={now.power} disabled={trying} onChange={slide('power')} />
            <div className="quick">
              <button className="chip" disabled={trying} onClick={() => setWanted({ core: Math.min(60, tune.core_max), memory: Math.min(300, tune.memory_max), power: tune.power_max })}>{t('Careful start')}</button>
              <button className="chip" disabled={trying || isStock || asking} onClick={() => { setWanted(stock); void attempt(stock) }}>{t('Back to factory')}</button>
            </div>
            {trying
              ? <Trial text={t('{0} s left', left)} onEnd={end} />
              : <button className="main small" disabled={same || asking} onClick={() => attempt(now)}>{t(asking ? 'Waiting for Windows' : 'Try for 20 seconds')}</button>}
          </div>
          <p className="foot">{t('If you do nothing, or the screen freezes, it goes back by itself. A restart also clears it. More power means more heat and noise.')}</p>
        </>
      ) : (
        <p className="lead">
          {t(gpu ? `${gpu.name} can be read here but not changed. For AMD cards use Tuning in AMD Software: it is made for your card.` : 'No card that can be tuned answered.')}
        </p>
      )}
    </>
  )
  return <Columns left={card} right={<Stability {...p} />} />
}

const LENGTHS = [['60', '1 min'], ['600', '10 min'], ['1800', '30 min']] as const

function Stability({ say }: Screen) {
  const [length, setLength] = useState<(typeof LENGTHS)[number][0]>('600')
  const [test, setTest] = useState<Stress | null>(null)
  const running = !!test && !test.done
  useEffect(() => {
    const off = api.onStress(setTest)
    return () => { off(); void api.stopStress() }
  }, [])
  const start = async () => {
    setTest({ seconds: 0, of: Number(length), errors: 0, done: false })
    try { setTest(await api.stress(Number(length))) } catch (e) { say(e); setTest(null) }
  }
  const verdict = !test ? 'Loads every core and checks each result. Use it after changing CPU or memory settings in the BIOS.'
    : running ? `${test.of - test.seconds} s left, ${test.errors} wrong results`
    : test.errors ? `${test.errors} wrong results. Go back one step in the BIOS.`
    : test.seconds < test.of ? `Stopped after ${test.seconds} s, no wrong results so far.`
    : 'No wrong results.'
  return (
    <>
      <h2>{t('CPU and memory stability')}</h2>
      <div className="card">
        {!running && <Segments items={LENGTHS} value={length} onChange={setLength} />}
        {running && <Meter share={(test.seconds / test.of) * 100} calm />}
        <p className="soft pad">{t(verdict)}</p>
        <button className={running ? 'main quiet small' : 'main small'} onClick={() => (running ? api.stopStress().catch(say) : start())}>{t(running ? 'Stop' : 'Start test')}</button>
      </div>
    </>
  )
}
