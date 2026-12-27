import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, ExternalLink } from 'lucide-react'
import { api } from '../lib/api'
import type { Guide } from '../lib/guides'
import { t } from '../lib/language'
import { Bot } from './Bot'
import { Sheet } from './Sheet'

const KEY = 'guide:'
export const read = (id: string): number[] => { try { return JSON.parse(localStorage.getItem(KEY + id) ?? '[]') } catch { return [] } }

type P = { guide: Guide; about?: string; say: (e: unknown) => void }

export const GuideSheet = ({ onClose, ...p }: P & { onClose: () => void }) => createPortal(
  <Sheet title={p.guide.title} onClose={onClose}><GuideSteps {...p} /></Sheet>,
  document.querySelector('.shell')!,
)

export function GuideSteps({ guide, about, say }: P) {
  const [ticked, setTicked] = useState(() => read(guide.id))
  const tick = (i: number) => {
    const next = ticked.includes(i) ? ticked.filter((x) => x !== i) : [...ticked, i]
    setTicked(next)
    try { localStorage.setItem(KEY + guide.id, JSON.stringify(next)) } catch { }
  }
  const now = guide.steps.findIndex((_, i) => !ticked.includes(i))
  return (
      <div className="guide">
        <div className="guide-head">
          <div><h1>{t(guide.title)}</h1><p className="soft">{t(guide.minutes === 1 ? 'About 1 minute' : `About ${guide.minutes} minutes`)}{about ? `. ${about}` : ''}</p></div>
          <Bot state={now < 0 ? 'happy' : 'idle'} size={76} follow />
        </div>
        <p className="lead">{t(guide.gain)}</p>
        <ol className="steps">
          {guide.steps.map((s, i) => (
            <li key={s.do} className={ticked.includes(i) ? 'done' : i === now ? 'now' : ''}>
              <button className="dot" role="checkbox" aria-checked={ticked.includes(i)} aria-label={t(s.do)} onClick={() => tick(i)}>{ticked.includes(i) ? <Check size={16} strokeWidth={3} /> : i + 1}</button>
              <div>
                <strong>{t(s.do)}</strong>
                <p>{t(s.how, ...(s.with ?? []).map((v) => t(String(v))))}</p>
                {s.open && <button className="pill roomy" onClick={() => api.openPage(s.open!).catch(say)}>{t('Open it')}</button>}
              </div>
            </li>
          ))}
        </ol>
        {guide.help && (
          <details>
            <summary>{t('If something goes wrong')}<ChevronDown size={16} className="chev" /></summary>
            <dl className="help">{guide.help.map(([problem, fix]) => <div key={problem}><dt>{t(problem)}</dt><dd>{t(fix)}</dd></div>)}</dl>
          </details>
        )}
        {guide.source && <button className="link source" onClick={() => api.openPage(guide.source![1]).catch(say)}>{t('Source: {0}', guide.source[0])}<ExternalLink size={13} strokeWidth={2.5} /></button>}
      </div>
  )
}
