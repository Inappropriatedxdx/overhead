import { useDeferredValue, useMemo, useState } from 'react'
import { AppWindow, CircuitBoard, Gamepad2, Headphones, Search, Waves, Wifi, X } from 'lucide-react'
import { forYou, library, search, TOPICS, type Listed, type Topic } from '../../guides'
import { api } from '../../lib/api'
import type { Screen } from '../../lib/app'
import { useCached } from '../../lib/cache'
import { t } from '../../lib/language'
import { useWide } from '../../lib/wide'
import { Bot } from '../../parts/Bot'
import { GuideRow } from '../../parts/GuideRow'
import { GuideSheet, GuideSteps } from '../../parts/GuideSheet'
import { Split } from '../../parts/Page'

const SHAPES: Record<Topic, typeof Wifi> = { games: Gamepad2, smooth: Waves, connection: Wifi, gear: Headphones, parts: CircuitBoard, windows: AppWindow }

export function Guides({ state, say }: Screen) {
  const [typed, setTyped] = useState('')
  const [topic, setTopic] = useState<Topic | null>(null)
  const [open, setOpen] = useState<Listed | null>(null)
  const [found = []] = useCached('check', api.check, say)
  const [board] = useCached('board', api.board, () => {})
  const all = useMemo(() => library(board ?? null), [board])
  const words = useDeferredValue(typed.trim())
  const shown = words ? search(all, words) : topic ? all.filter((g) => g.topic === topic) : forYou(all, found, state.games.map((g) => g.id))
  const heading = words ? (shown.length === 1 ? '1 guide found' : `${shown.length} guides found`) : topic ? TOPICS.find((x) => x[0] === topic)![1] : 'For your PC'
  const wide = useWide()
  const current = open ?? (wide ? shown[0] ?? null : null)
  const list = (
    <>
      <div className="finder">
        <Search size={18} strokeWidth={2.2} aria-hidden="true" />
        <input value={typed} onChange={(e) => { setTyped(e.target.value); setOpen(null) }} placeholder={t('Search {0} guides', all.length)} aria-label={t('Search guides')} maxLength={60} />
        {typed && <button className="round" aria-label={t('Clear')} onClick={() => setTyped('')}><X size={14} strokeWidth={2.5} /></button>}
      </div>
      {!words && (
        <div className="topics" role="group" aria-label={t('Topics')}>
          {TOPICS.map(([id, name]) => {
            const Shape = SHAPES[id]
            return <button key={id} aria-pressed={topic === id} onClick={() => { setTopic(topic === id ? null : id); setOpen(null) }}><Shape size={19} strokeWidth={2} aria-hidden="true" />{t(name)}</button>
          })}
        </div>
      )}
      <h2 aria-live="polite">{t(heading)}</h2>
      {shown.length > 0
        ? <ul className="list" key={words ? 'words' : topic}>{shown.map((g) => <GuideRow key={g.id} guide={g} chosen={wide && g.id === current?.id} onOpen={() => setOpen(g)} />)}</ul>
        : <p className="lead">{t(words ? 'No guide for these words. Try one word, such as ping or crash.' : 'Nothing to fix right now. Pick a topic above.')}</p>}
      <p className="foot">{t('Guides checked against an outside page name it at the end. The others come from general practice. Names in menus can differ on your PC.')}</p>
    </>
  )
  if (!wide) return <>{list}{open && <GuideSheet guide={open} say={say} onClose={() => setOpen(null)} />}</>
  return <Split at={current?.id ?? ''} list={list} detail={current ? <GuideSteps guide={current} say={say} /> : <div className="nothing"><Bot state="confused" size={120} /></div>} />
}
