import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, X } from 'lucide-react'
import { api } from '../lib/api'
import type { Screen } from '../lib/app'
import { useCached } from '../lib/cache'
import { t } from '../lib/language'
import { Mark } from '../parts/Logo'
import { Sheet } from '../parts/Sheet'

function What({ say }: Pick<Screen, 'say'>) {
  const [pc] = useCached('share:pc', api.sharePreview, say)
  const memory = pc && [`${pc.ram_gb} GB`, pc.ram_ddr ? `DDR${pc.ram_ddr}` : '', pc.ram_mhz ? `${pc.ram_mhz} MT/s` : ''].filter(Boolean).join(', ')
  return (
    <div className="sent">
      <div>
        <h3><Check size={16} strokeWidth={3} />{t('What is sent')}</h3>
        <ul>
          {pc && <><li>{pc.cpu}</li><li>{pc.gpu}</li><li>{memory}</li></>}
          <li>{t('Benchmark points and measured FPS')}</li>
          <li>{t('Game, screen size and day')}</li>
        </ul>
      </div>
      <div>
        <h3><X size={16} strokeWidth={3} />{t('What is not')}</h3>
        <ul><li>{t('Your name or accounts')}</li><li>{t('Open programs')}</li><li>{t('Your files')}</li><li>{t('Games you added yourself')}</li></ul>
      </div>
    </div>
  )
}

export function ShareAsk({ busy, change, say, onRead }: Pick<Screen, 'busy' | 'change' | 'say'> & { onRead: () => void }) {
  return (
    <Sheet title="Share your results?" onClose={() => {}} locked>
      <div className="welcome share">
        <Mark size={64} />
        <h1>{t('Share your results?')}</h1>
        <p>{t('With the benchmarks and FPS of many people, Overhead can tell you how a PC like yours should run. It is up to you, and everything else works the same.')}</p>
        <What say={say} />
        <div className="ends">
          <button className="main quiet" disabled={busy} onClick={() => change(() => api.setShare(false))}>{t('No, thanks')}</button>
          <button className="main quiet" disabled={busy} onClick={() => change(() => api.setShare(true))}>{t('Yes, share')}</button>
        </div>
        <p className="under">{t('You can change your mind and delete everything in Stats.')} <button className="link" onClick={onRead}>{t('Privacy notice')}</button></p>
      </div>
    </Sheet>
  )
}

export function ShareSheet({ state, busy, change, say, about, onClose }: Screen & { onClose: () => void }) {
  const [sure, setSure] = useState(false)
  const on = state.settings.share
  const count = state.share?.count ?? 0
  const set = (yes: boolean) => change(() => api.setShare(yes)).then(onClose)
  const forget = () => {
    if (!sure) { setSure(true); return }
    void change(async () => { const next = await api.forgetShared(); say('Everything you sent was deleted'); return next }).then(() => setSure(false))
  }
  return createPortal(
    <Sheet title="Share your results?" onClose={onClose}>
      <div className="share">
        <h1>{t(on ? 'You are sharing' : 'Share your results?')}</h1>
        <p className="lead">{on
          ? t(count === 0 ? 'Nothing sent yet. It starts with the next benchmark or measured game.' : count === 1 ? '1 result sent so far. Thank you.' : '{0} results sent so far. Thank you.', count)
          : t('You see how PCs with the same parts do, and others see how yours does. It starts with the next benchmark or measured game.')}</p>
        <What say={say} />
        <button className={on ? 'main quiet' : 'main'} disabled={busy} onClick={() => set(!on)}>{t(on ? 'Stop sharing' : 'Yes, share')}</button>
        {count > 0 && <button className="main quiet" disabled={busy} onClick={forget}>{t(sure ? 'Delete it for good' : 'Delete what I sent')}</button>}
        <p className="foot"><button className="link" onClick={() => { onClose(); about() }}>{t('Privacy notice')}</button></p>
      </div>
    </Sheet>,
    document.querySelector('.shell')!,
  )
}
