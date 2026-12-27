import { useState } from 'react'
import { Check } from 'lucide-react'
import { api, type Cleaned } from '../../lib/api'
import type { Screen } from '../../lib/app'
import { useCached } from '../../lib/cache'
import { bytes } from '../../parts/controls'
import { Columns } from '../../parts/Page'
import { Icon } from '../../parts/icons'
import { t } from '../../lib/language'
import { useWide } from '../../lib/wide'

export function Clean({ say }: Screen) {
  const [scan, , look] = useCached('clean', api.scan, say)
  const [chosen, setChosen] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Cleaned | null>(null)
  const pick = chosen ?? scan?.items.filter((i) => i.recommended).map((i) => i.id) ?? []
  const total = scan?.items.filter((i) => pick.includes(i.id)).reduce((n, i) => n + i.bytes, 0) ?? 0
  const wide = useWide()
  const run = async () => {
    setBusy(true)
    try {
      setDone(await api.clean(pick))
      setChosen(null)
      await look()
    } catch (e) { say(e) } finally { setBusy(false) }
  }
  return (
    <>
      <p className="lead">
        {done ? `${t('{0} freed.', bytes(done.bytes))} ${done.skipped ? t('{0} files are in use and were kept.', done.skipped) : ''}`
          : t(scan ? 'Frees disk space. It does not raise FPS by itself.' : 'Looking for old files')}
      </p>
      <Columns
        left={
      <ul className="list">
        {scan?.items.map((i) => {
          const on = pick.includes(i.id)
          return (
            <li key={i.id} className="row">
              <label>
                <input type="checkbox" checked={on} disabled={!i.bytes || busy} onChange={() => setChosen(on ? pick.filter((x) => x !== i.id) : [...pick, i.id])} />
                <span className="tile"><Icon id={i.id} /></span>
                <div className="grow"><strong>{t(i.name)}</strong><small>{t(i.note)}</small></div>
                <span className="num">{bytes(i.bytes)}</span>
                <span className="box"><Check size={14} strokeWidth={3} /></span>
              </label>
            </li>
          )
        })}
      </ul>
        }
        right={<>
          {wide && scan && <p className="total"><b>{bytes(total)}</b>{t('ready to be freed')}</p>}
      {scan && <button className="main" disabled={busy || !total} onClick={run}>{t(busy ? 'Cleaning' : total ? `Clean ${bytes(total)}` : 'Nothing to clean')}</button>}
        </>} />
    </>
  )
}
