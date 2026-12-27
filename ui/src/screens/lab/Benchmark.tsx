import { useEffect, useState } from 'react'
import { CountUp } from '../../bits/CountUp'
import { SpotlightCard } from '../../bits/SpotlightCard'
import { api, type Score, type Spread } from '../../lib/api'
import type { Screen } from '../../lib/app'
import { gpuScore } from '../../lib/bench-gpu'
import { useCached } from '../../lib/cache'
import { ShareSheet } from '../Share'
import { Columns } from '../../parts/Page'
import { Mark } from '../../parts/Logo'
import { number, t } from '../../lib/language'

const TESTS = [
  ['single', 'One core', 'points', false, 0, 'Decides the FPS in VALORANT and most shooters'],
  ['multi', 'All cores', 'points', false, 0, 'Room for the game, voice chat and a stream'],
  ['gpu', 'Graphics card', 'points', false, 0, 'Decides the FPS at high resolution and quality'],
  ['latency_ns', 'Memory delay', 'ns', true, 1, 'Less is better. XMP or EXPO lowers it'],
  ['bandwidth_gb', 'Memory speed', 'GB/s', false, 1, 'Two sticks are about twice one stick'],
] as const

export function Benchmark(p: Screen) {
  const { state, say, go } = p
  const sharing = !!state.share && state.settings.share
  const [asking, setAsking] = useState(false)
  const [scores = [], , reload] = useCached('benchmarks', api.benchmarks, say)
  const [step, setStep] = useState<string | null>(null)
  useEffect(() => api.onBench((s) => setStep(s.step)), [])
  const run = async () => {
    setStep('Graphics card')
    try {
      await api.runBenchmark(await gpuScore())
      await reload()
    } catch (e) { say(e) } finally { setStep(null) }
  }
  const last = scores.at(-1)
  const [others] = useCached(`compare:${sharing}:${last?.at}`, api.compare, () => {})
  const usual = (key: (typeof TESTS)[number][0]): Spread | undefined => (key === 'gpu' ? others?.gpu?.gpu : others?.cpu?.[key])
  const short = (key: (typeof TESTS)[number][0], lower: boolean) => { const [u, v] = [usual(key), last?.[key]]; return !!u && v != null && (lower ? v > u.high : v < u.low) }
  const pcs = [others?.cpu && t('{0} PCs with your CPU', others.cpu.pcs), others?.gpu && t('{0} with your graphics card', others.gpu.pcs)].filter(Boolean).join(', ')
  const before = scores.at(-2)
  const change = (key: keyof Score, lower: boolean) => {
    const [a, b] = [last?.[key], before?.[key]]
    if (!a || !b) return null
    const gain = Math.round((lower ? b / a - 1 : a / b - 1) * 100)
    return Math.abs(gain) < 2 ? <span className="same">{t('Same as before')}</span> : <span className={gain > 0 ? 'up' : 'down'}>{gain > 0 ? '+' : '−'}{Math.abs(gain)}%</span>
  }
  return (
    <>
      <p className="lead">{t('About 15 seconds. Run it before and after a change in the BIOS or an overclock to see if it did anything.')}</p>
      <Columns className={last || step ? '' : 'one'}
        left={<>
      {step ? (
        <div className="card running" role="status"><Mark size={64} busy /><strong>{t(step)}</strong><p className="soft">{t('Leave the PC alone until it ends.')}</p></div>
      ) : last ? (
        <SpotlightCard className="scores">
          {TESTS.filter(([key]) => last[key] != null).map(([key, name, unit, lower, digits, why]) => (
            <div key={key}>
              <div className="grow"><strong>{t(name)}</strong><small>{t(why)}</small>{usual(key) && <small className={short(key, lower) ? 'usual short' : 'usual'}>{t(short(key, lower) ? 'Below the usual: {0} to {1}' : 'Usual: {0} to {1}', number(usual(key)!.low, digits), number(usual(key)!.high, digits))}</small>}</div>
              <p><b><CountUp to={last[key]!} digits={digits} /></b> {t(unit)}{change(key, lower)}</p>
            </div>
          ))}
        </SpotlightCard>
      ) : null}
        </>}
        right={<>
      <button className="main" disabled={!!step} onClick={run}>{t(step ? 'Testing' : last ? 'Run again' : 'Run benchmark')}</button>
      {last && !step && TESTS.some(([key, , , lower]) => short(key, lower)) && (
        <div className="card"><p>{t('Something runs below PCs with the same parts. Slow memory and heat are the usual reasons.')}</p><button className="main small" onClick={() => go({ tab: 'system', section: 'check' })}>{t('Check my PC')}</button></div>
      )}
      {last && !step && state.share && !sharing && (
        <div className="card"><p>{t('Is that good for your parts? Share your results and see how PCs like yours do.')}</p><button className="main small" onClick={() => setAsking(true)}>{t('Compare')}</button></div>
      )}
      <p className="foot">{pcs ? t('Compared with {0}.', pcs) + ' ' : sharing && last ? t('Too few PCs like yours so far. Five are needed.') + ' ' : ''}{t('These are not Cinebench or 3DMark points.')}</p>
        </>} />
      {asking && <ShareSheet {...p} onClose={() => setAsking(false)} />}
    </>
  )
}
