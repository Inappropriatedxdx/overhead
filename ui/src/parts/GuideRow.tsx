import { ChevronRight } from 'lucide-react'
import type { Guide } from '../lib/guides'
import { t } from '../lib/language'
import { read } from './GuideSheet'

export function GuideRow({ guide, chosen, onOpen }: { guide: Guide; chosen?: boolean; onOpen: () => void }) {
  const done = read(guide.id).length
  const [all, time] = [guide.steps.length, guide.minutes === 1 ? '1 minute' : `${guide.minutes} minutes`]
  return (
    <li className={chosen ? 'row chosen' : 'row'}>
      <button className="open" aria-current={chosen || undefined} onClick={onOpen}>
        <span className="grow"><strong>{t(guide.title)}</strong><small>{t(done >= all ? 'Done' : done ? `${done} of ${all} steps done` : time)}</small></span>
        <ChevronRight size={18} className="chev" />
      </button>
    </li>
  )
}
