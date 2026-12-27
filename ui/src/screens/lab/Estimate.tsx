import { useState } from 'react'
import { SpotlightCard } from '../../bits/SpotlightCard'
import { api, type Estimate as Data, type Part } from '../../lib/api'
import type { Screen } from '../../lib/app'
import { useCached } from '../../lib/cache'
import { Columns } from '../../parts/Page'
import { RealIcon } from '../../parts/icons'
import { Meter } from './Monitor'
import { number, t } from '../../lib/language'

const AGREED = 'estimate:agreed'
const agreed = () => { try { return localStorage.getItem(AGREED) === '1' } catch { return false } }

export function Estimate({ state, say, go }: Screen) {
  const [asked, setAsked] = useState(agreed)
  return asked ? <Result {...{ state, say, go }} /> : (
    <>
      <p className="lead">{t('Finds your CPU and graphics card in a public list of benchmark results and works out the FPS to expect.')}</p>
      <div className="card">
        <p>{t('This downloads two score lists from browser.geekbench.com. Nothing about your PC is sent: the search happens here.')}</p>
        <button className="main small" onClick={() => { try { localStorage.setItem(AGREED, '1') } catch { } setAsked(true) }}>{t('Check my parts')}</button>
      </div>
    </>
  )
}

function Result({ state, say, go }: Pick<Screen, 'state' | 'say' | 'go'>) {
  const [data] = useCached<Data>(`estimate:${state.settings.share}`, api.estimate, say)
  const [stats] = useCached('stats', api.stats, () => {})
  if (!data) return <p className="lead">{t('Looking up your parts')}</p>
  const top = Math.max(...data.games.map((g) => g.high), 1)
  const measured = (id: string) => stats?.history.filter((r) => r.game === id && r.fps).at(-1)?.fps?.average
  const part = (kind: string, p: Part | null) => (
    <SpotlightCard>
      <div className="meter-head"><strong>{p?.name ?? t(kind)}</strong><span>{p ? number(p.score) : ''}</span></div>
      {p ? <><Meter share={p.beats} calm /><p className="soft">{t('Faster than {0}% of the models in the list', Math.round(p.beats))}</p></> : <p className="soft">{t('Not in the list, so there is no estimate from it.')}</p>}
    </SpotlightCard>
  )
  return (
    <>
      <p className="lead">{t('What to expect at {0} × {1} with low settings.', data.width, data.height)}</p>
      <Columns
        left={<>
      {data.games.length > 0 && (
        <div className="card guesses">
          {data.games.map((g) => {
            const mine = measured(g.game)
            const at = (v: number) => `${(Math.min(v, top) / top) * 100}%`
            return (
              <div key={g.game}>
                <div className="with"><RealIcon game={g.game} size={20} /><strong>{state.games.find((x) => x.id === g.game)?.name ?? g.game}</strong><span className="end"><b>{g.typical}</b> {t('FPS')}</span></div>
                <div className="range"><i style={{ left: at(g.low), right: `calc(100% - ${at(g.high)})` }} /><b style={{ left: at(g.typical) }} />{mine && <em style={{ left: at(mine) }} />}</div>
                <p className="soft">{t('{0} to {1}.', g.low, g.high)} {g.pcs ? t('Measured on {0} PCs with your parts.', g.pcs) : t(g.limit === 'cpu' ? 'The CPU is the limit.' : 'The graphics card is the limit.')}{mine ? ` ${t('You measured {0}.', Math.round(mine))}` : ''}</p>
              </div>
            )
          })}
        </div>
      )}
        </>}
        right={<>
      {part('CPU', data.cpu)}
      {part('Graphics card', data.gpu)}
      <p className="foot">
        {t(data.games.some((g) => g.pcs) ? 'Where other people shared their games, you see what they measured. The rest is a rough estimate.' : 'A rough estimate from your parts, not a promise. FiveM is missing because its FPS depends on the server.')}{' '}
        <button className="link" onClick={() => go({ tab: 'stats' })}>{t('Measure the real FPS')}</button>
      </p>
      <p className="foot">{t('Scores')}: <button className="link" onClick={() => api.openPage('https://browser.geekbench.com').catch(say)}>{t('Geekbench Browser')}</button></p>
        </>} />
    </>
  )
}
