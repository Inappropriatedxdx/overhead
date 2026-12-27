import type { CSSProperties } from 'react'
import { MessageCircle, type LucideIcon } from 'lucide-react'
import { SECTIONS, sectionOf, type Place } from '../lib/app'
import { t } from '../lib/language'
import { Bot } from './Bot'

type P = { tabs: readonly (readonly [Place['tab'], string, LucideIcon])[]; place: Place; busy: boolean; covered: boolean; go: (to: Place) => void; ask: () => void }

export function Sidebar({ tabs, place, busy, covered, go, ask }: P) {
  const at = tabs.findIndex((x) => x[0] === place.tab)
  return (
    <aside className="rail" data-morph="bar" data-kind="box" data-tauri-drag-region inert={covered}>
      <div className="brandline" data-tauri-drag-region><span data-morph="face" className="robo"><Bot state={busy ? 'working' : 'idle'} size={38} rest={4000} /></span><span className="wordmark" data-morph="name">{t('Overhead')}</span></div>
      <div className="tabs" role="navigation" aria-label={t('Sections')} style={{ '--at': at } as CSSProperties}>
        <i className="lens" data-morph="lens" data-kind="box" />
        {tabs.map(([id, label, Icon]) => {
          const inside = id === 'lab' || id === 'system' ? SECTIONS[id] : null
          const open = place.tab === id
          return (
            <div key={id} data-tone={id} className={open ? 'tab here' : 'tab'}>
              <button data-tab={id} aria-current={open && !inside ? 'page' : undefined} aria-expanded={inside ? open : undefined} onClick={() => go({ tab: id })}><span className="sign"><Icon size={17} strokeWidth={2.2} data-morph={`tab ${id}`} /></span>{t(label)}</button>
              {inside && (
                <div className="within" inert={!open}><div>
                  {inside.map(([s, name]) => <button key={s} data-section={s} aria-current={open && sectionOf(id as 'lab', place.section)[0] === s ? 'page' : undefined} onClick={() => go({ tab: id, section: s })}>{t(name)}</button>)}
                </div></div>
              )}
            </div>
          )
        })}
      </div>
      <button className="asker" data-tone="home" onClick={ask}><MessageCircle size={18} strokeWidth={2} />{t('Ask a question')}</button>
    </aside>
  )
}
