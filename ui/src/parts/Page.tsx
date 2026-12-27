import type { ReactNode } from 'react'
import { SECTIONS, sectionOf, type Screen } from '../lib/app'
import { t } from '../lib/language'
import { useWide } from '../lib/wide'
import { Segments } from './controls'

export function Sections({ tab, name, section, go, children }: Pick<Screen, 'go'> & { tab: keyof typeof SECTIONS; name: string; section?: string; children: (id: string) => ReactNode }) {
  const wide = useWide()
  const [id, label] = sectionOf(tab, section)
  return (
    <>
      <h1>{t(wide ? label : name)}</h1>
      {!wide && <Segments items={SECTIONS[tab] as readonly (readonly [string, string])[]} value={id} onChange={(s) => go({ tab, section: s })} />}
      <div key={id} className="melt">{children(id)}</div>
    </>
  )
}

export const Columns = ({ left, right, className = '' }: { left: ReactNode; right: ReactNode; className?: string }) => (
  <div className={`columns ${className}`}><div className="col">{left}</div><div className="col">{right}</div></div>
)

export const Split = ({ list, detail, at }: { list: ReactNode; detail: ReactNode; at: string }) => (
  <div className="split"><div className="chooser">{list}</div><section key={at} className="pane">{detail}</section></div>
)
