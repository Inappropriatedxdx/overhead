import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, FolderOpen, History } from 'lucide-react'
import { api, isApp, type Copy } from '../lib/api'
import type { Screen } from '../lib/app'
import { useCached } from '../lib/cache'
import { t } from '../lib/language'
import { fileName, inside, when } from '../lib/when'
import { Row } from '../parts/controls'
import { Sheet } from '../parts/Sheet'

export function DataSheet({ change, busy, say, onClose }: Pick<Screen, 'change' | 'busy' | 'say'> & { onClose: () => void }) {
  const [copies = []] = useCached('copies', api.copies, say)
  const [picked, setPicked] = useState<Copy | null>(null)
  const [sure, setSure] = useState<string | null>(null)
  const save = () => api.saveCopy(fileName()).then((ok) => { if (ok) say('Copy saved') }).catch(say)
  const pick = () => api.pickCopy().then((c) => { if (c) { setPicked(c); setSure(c.id) } }).catch(say)
  const bring = (id: string) => {
    if (sure !== id) { setSure(id); return }
    setSure(null)
    void change(async () => {
      const next = await api.restoreCopy(id)
      if (isApp) location.reload()
      say('Your data is back')
      return next
    })
  }
  const row = (c: Copy, icon: typeof History) => {
    const Icon = icon
    return (
      <Row key={c.id} id={c.id} tile={<Icon size={20} />} title={c === picked ? t('From a file, {0}', when(c.at)) : when(c.at)} note={inside(c)}>
        <button className={sure === c.id ? 'pill keep' : 'pill'} disabled={busy} onClick={() => bring(c.id)}>{t(sure === c.id ? 'Replace now' : 'Bring back')}</button>
      </Row>
    )
  }
  return createPortal(
    <Sheet title="Your data" onClose={onClose}>
      <h1>{t('Your data')}</h1>
      <p className="lead">{t('Choices, games you added, statistics and benchmarks. Take them to a new PC or go back to an earlier day.')}</p>
      <ul className="list">
        <Row tile={<Download size={20} />} title="Save a copy" note="A file you can keep anywhere."><button className="pill" onClick={save}>{t('Save')}</button></Row>
        <Row tile={<FolderOpen size={20} />} title="Bring back a copy" note="From a file you saved."><button className="pill" onClick={pick}>{t('Choose')}</button></Row>
        {picked && row(picked, FolderOpen)}
      </ul>
      <h2>{t('Made by themselves')}</h2>
      {copies.length > 0 ? <ul className="list">{copies.map((c) => row(c, History))}</ul> : <p className="soft">{t('None yet. Overhead makes one a day and keeps five.')}</p>}
      <p className="foot">{t('Before anything is replaced, what is there now is saved too. Changes to Windows stay as they are, and so do pictures you chose for games.')}</p>
    </Sheet>,
    document.querySelector('.shell')!,
  )
}
