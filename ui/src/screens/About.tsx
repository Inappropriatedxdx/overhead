import { useState } from 'react'
import { api } from '../lib/api'
import type { Screen } from '../lib/app'
import { CREDITS, PRIVACY, SHARING, TERMS, UPDATED, VERSION } from '../lib/legal'
import { Segments } from '../parts/controls'
import { Mark } from '../parts/Logo'
import { Sheet } from '../parts/Sheet'
import { t } from '../lib/language'

const PAGES = [['privacy', 'Privacy'], ['terms', 'Terms'], ['credits', 'Credits']] as const

export function About({ state, change, say, onClose }: Pick<Screen, 'state' | 'change' | 'say'> & { onClose: () => void }) {
  const [page, setPage] = useState<(typeof PAGES)[number][0]>('privacy')
  const [sure, setSure] = useState(false)
  const forget = () => {
    if (!sure) { setSure(true); return }
    setSure(false)
    void change(async () => {
      const next = state.share?.count ? await api.forgetShared() : state
      await api.forget()
      say('Statistics and benchmarks deleted')
      return next
    })
  }
  return (
    <Sheet title="About Overhead" onClose={onClose}>
      <div className="brand"><Mark size={52} /><div><h1>{t('Overhead')}</h1><p className="soft">{t('Version {0}', VERSION)}</p></div></div>
      <Segments items={PAGES} value={page} onChange={setPage} />
      <div key={page} className="melt legal">
        {page === 'credits'
          ? <ul className="list">{CREDITS.map(([name, license, use]) => <li key={name} className="row"><div className="grow"><strong>{name}</strong><small>{t(use)}</small></div><span className="soft">{license}</span></li>)}</ul>
          : (page === 'terms' ? TERMS : state.share ? [PRIVACY[0], ...SHARING, ...PRIVACY.slice(1)] : PRIVACY).map(([title, text]) => <section key={title}><h3>{t(title)}</h3><p>{t(text)}</p></section>)}
        {page === 'privacy' && state.share && <section><h3>{t('Who answers')}</h3><p>{t('For questions, and to see, correct or delete your data, write to {0}. You can also turn to the data protection authority of your country.', state.share.contact)}</p></section>}
        {page === 'privacy' && <button className="main quiet small" onClick={forget}>{t(sure ? 'Delete statistics and benchmarks now' : 'Delete my data')}</button>}
        {page !== 'credits' && <p className="foot">{t('Last changed {0}', t(UPDATED))}</p>}
      </div>
    </Sheet>
  )
}

export function Welcome({ busy, change, onRead }: Pick<Screen, 'busy' | 'change'> & { onRead: () => void }) {
  return (
    <Sheet title="Welcome to Overhead" onClose={() => {}} locked>
      <div className="welcome">
        <Mark size={72} />
        <h1>{t('Your PC, minus everything your game doesn’t need')}</h1>
        <ul>
          <li><strong>{t('You can undo all of it.')}</strong> {t('Old values are saved before each change.')}</li>
          <li><strong>{t('Games are left alone.')}</strong> {t('No driver, and nothing goes inside the game.')}</li>
          <li><strong>{t('You decide about your data.')}</strong> {t('No account, and nothing leaves this PC without your yes.')}</li>
        </ul>
        <button className="main" disabled={busy} onClick={() => change(() => api.setOption('welcomed', true))}>{t('Agree and start')}</button>
        <p className="under">{t('By starting you accept the')} <button className="link" onClick={onRead}>{t('privacy notice and terms')}</button>.</p>
      </div>
    </Sheet>
  )
}
