import { useState } from 'react'
import { ChevronDown, ChevronRight, Info, Languages, Save, Volume2 } from 'lucide-react'
import { api, type Tweak } from '../../lib/api'
import type { Screen } from '../../lib/app'
import { DataSheet } from '../Data'
import { Row, Switch } from '../../parts/controls'
import { Columns } from '../../parts/Page'
import { Icon } from '../../parts/icons'
import { t } from '../../lib/language'
import { setSound, useSound } from '../../lib/sound'

const status = (w: Tweak) =>
  w.unavailable ?? (w.on && !w.ours ? 'Already on in Windows' : w.restart ? (w.on ? 'On after a restart' : 'Needs a restart') : w.on ? 'On' : 'Off')

export function Windows({ state, busy, change, say, about }: Screen) {
  const [open, setOpen] = useState<string | null>(null)
  const sound = useSound()
  const [data, setData] = useState(false)
  const list = (recommended: boolean) => (
    <ul className="list">
      {state.tweaks.filter((w) => w.recommended === recommended).map((w) => (
        <li key={w.id} className="row tweak">
          <div className={open === w.id ? 'fold open' : 'fold'}>
            <button aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? null : w.id)}>
              <span className="tile"><Icon id={w.id} /></span>
              <div className="grow"><strong>{t(w.name)}</strong><small>{t(status(w))}</small></div>
              <ChevronDown size={16} strokeWidth={2} className="chev" />
            </button>
            <div><p>{t(w.why)}</p></div>
          </div>
          <Switch label={w.name} on={w.on} disabled={busy || (w.on ? !w.ours : !!w.unavailable)} onChange={(v) => change(() => api.setTweak(w.id, v))} />
        </li>
      ))}
    </ul>
  )
  return (
    <>
      <p className="lead">{t('Your old value is saved before each change.')}</p>
      <Columns left={<><h2 className="desk">{t('Good for every PC')}</h2>{list(true)}</>}
        right={<>
      <h2>{t('Test on your PC')}</h2>
      {list(false)}
      <h2>{t('Overhead')}</h2>
      <ul className="list">
        <Row tile={<Icon id="autostart" />} title={t('Start with Windows')} note="Opens in the tray, ready for your next game.">
          <Switch label="Start with Windows" on={state.autostart} disabled={busy} onChange={(v) => change(() => api.setOption('autostart', v))} />
        </Row>
        <Row tile={<Languages size={20} />} title="Language" note={t('Follows Windows unless you pick one.')}>
          <select value={state.settings.language} aria-label={t('Language')} onChange={(e) => change(() => api.setLanguage(e.target.value as typeof state.settings.language))}>
            <option value="">Windows</option><option value="en">English</option><option value="it">Italiano</option>
          </select>
        </Row>
        <Row tile={<Volume2 size={20} />} title="Button sound" note="One short dot when you press.">
          <Switch label="Button sound" on={sound} onChange={setSound} />
        </Row>
        <li className="row"><button className="open" onClick={() => setData(true)}><span className="tile"><Save size={20} /></span><span className="grow"><strong>{t('Your data')}</strong><small>{t('Save a copy or bring one back')}</small></span><ChevronRight size={18} className="chev" /></button></li>
        <li className="row"><button className="open" onClick={about}><span className="tile"><Info size={20} /></span><span className="grow"><strong>{t('Privacy, terms and credits')}</strong></span><ChevronRight size={18} className="chev" /></button></li>
      </ul>
        </>} />
      {data && <DataSheet change={change} busy={busy} say={say} onClose={() => setData(false)} />}
    </>
  )
}
