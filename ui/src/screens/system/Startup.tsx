import { api } from '../../lib/api'
import type { Screen } from '../../lib/app'
import { useCached } from '../../lib/cache'
import { Row, Switch } from '../../parts/controls'
import { Icon } from '../../parts/icons'
import { t } from '../../lib/language'

export function Startup({ say }: Screen) {
  const [apps, put] = useCached('startup', api.startup, say)
  if (!apps) return <p className="lead">{t('Looking for startup apps')}</p>
  return (
    <>
      <p className="lead">{t(apps.length ? 'Fewer apps here means a faster start and more memory for games.' : 'No apps start with Windows for your user.')}</p>
      {apps.length > 0 && (
        <ul className="list pairs">
          {apps.map((a) => (
            <Row key={a.id} tile={<Icon exe={a.name} />} title={a.name} note={a.on ? 'Opens when you sign in' : 'Stays closed until you open it'}>
              <Switch label={`Start ${a.name} with Windows`} on={a.on} onChange={(v) => api.setStartup(a.id, v).then(put).catch(say)} />
            </Row>
          ))}
        </ul>
      )}
    </>
  )
}
