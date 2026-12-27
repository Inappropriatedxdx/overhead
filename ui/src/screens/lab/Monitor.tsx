import type { Screen } from '../../lib/app'
import { SpotlightCard } from '../../bits/SpotlightCard'
import { useHistory, useSnapshot } from '../../lib/store'
import { Load } from '../../parts/Load'
import { Columns } from '../../parts/Page'
import { useHardware } from './useHardware'
import { number, t } from '../../lib/language'

const whole = (v: number | null | undefined, unit: string) => (v == null ? null : `${number(Math.round(v))} ${unit}`)
const short = (name: string) => name.replace(/\(R\)|\(TM\)|NVIDIA |\d+-Core Processor|CPU @.*/gi, '').trim()

export function Monitor({ say }: Screen) {
  const hw = useHardware(say)
  const snap = useSnapshot()
  const history = useHistory()
  if (!hw) return <p className="lead">{t('Reading your parts')}</p>
  const { gpu, cpu, memory } = hw
  const facts: [string, string | null][] = gpu ? [
    ['Core clock', whole(gpu.core_mhz, 'MHz')], ['Memory clock', whole(gpu.memory_mhz, 'MHz')], ['Temperature', whole(gpu.temperature, '°C')],
    ['Hot spot', whole(gpu.hotspot, '°C')], ['Power', gpu.power_w == null ? null : `${Math.round(gpu.power_w)}${gpu.power_limit_w ? ` of ${Math.round(gpu.power_limit_w)}` : ''} W`],
    ['Fan', whole(gpu.fan, '%')],
    ['Video memory', gpu.vram_used_mb == null || gpu.vram_total_mb == null ? null : `${number(gpu.vram_used_mb / 1024, 1)} of ${Math.round(gpu.vram_total_mb / 1024)} GB`],
    ['Held back by', gpu.limit],
  ] : []
  const sticks = memory[0]
  return (
    <>
      <Columns className="fill"
        left={<>
      {gpu ? (
        <SpotlightCard className="warm">
          <div className="meter-head"><strong>{short(gpu.name)}</strong><span>{whole(gpu.load, '%') ?? ''}</span></div>
          <Meter share={gpu.load ?? 0} />
          <dl className="facts two">
            {facts.filter((f) => f[1]).map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{t(v!)}</dd></div>)}
          </dl>
        </SpotlightCard>
      ) : <p className="lead">{t('No NVIDIA or AMD card answered. Its sensors stay empty, the rest of the app works.')}</p>}

      {snap && (
        <SpotlightCard>
          <div className="meter-head"><strong>{t('In the background')}</strong><span>{Math.round(snap.overhead)} %</span></div>
          <Load values={history} color="#5c7aff" />
        </SpotlightCard>
      )}

        </>}
        right={<>
      <SpotlightCard>
        <div className="meter-head"><strong>{short(cpu.name)}</strong><span>{whole(cpu.mhz, 'MHz') ?? ''}</span></div>
        <div className="cores" role="img" aria-label={t('Load of {0} CPU threads', cpu.cores.length)}>
          {cpu.cores.map((v, i) => <i key={i}><b style={{ clipPath: `inset(${97 - Math.min(97, v)}% 0 0 0)` }} /></i>)}
        </div>
        <p className="soft">{t('{0} threads, each bar is one. A game is often held back by a single full bar while the total looks low.', cpu.threads)}</p>
      </SpotlightCard>

      {sticks && (
        <SpotlightCard>
          <div className="meter-head"><strong>{t('Memory')}</strong><span>{snap && t(`${number(snap.memory_used_gb, 1)} of ${Math.round(snap.memory_total_gb)} GB`)}</span></div>
          {snap && <Meter share={(snap.memory_used_gb / snap.memory_total_gb) * 100} />}
          <p className="soft">
            {memory.length} × {Math.round(sticks.mb / 1024)} GB DDR{sticks.ddr}, {sticks.running} MT/s.{' '}
            {t(sticks.rated > sticks.running + 100 ? `It can run at ${sticks.rated}. Turn on XMP or EXPO in the BIOS.` : 'It runs at its full speed.')}
          </p>
        </SpotlightCard>
      )}
        </>} />
      <p className="foot">{t('CPU temperature is missing on purpose. Reading it needs a driver in the Windows kernel, and anti-cheats block those.')}</p>
    </>
  )
}

export const Meter = ({ share, calm }: { share: number; calm?: boolean }) => <div className={calm ? 'meter calm' : 'meter'}><i style={{ clipPath: `inset(0 ${100 - Math.min(100, Math.max(2, share))}% 0 0 round 6px)` }} /></div>
