import { number, t } from '../lib/language'
import type { CSSProperties, ReactNode } from 'react'

export const Switch = ({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: (v: boolean) => void }) => (
  <button className="switch" role="switch" aria-checked={on} aria-label={t(label)} disabled={disabled} onClick={() => onChange(!on)}><i /></button>
)

export const Row = ({ tile, title, note, id, children }: { tile?: ReactNode; title: string; id?: string; note?: ReactNode; children?: ReactNode }) => (
  <li className="row" data-id={id}>
    {tile && <span className="tile" aria-hidden="true">{tile}</span>}
    <div className="grow"><strong>{t(title)}</strong>{note && <small>{typeof note === 'string' ? t(note) : note}</small>}</div>
    {children}
  </li>
)

export const Segments = <T extends string>({ items, value, onChange }: { items: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) => (
  <div className="segments" role="tablist" style={{ '--n': items.length, '--at': items.findIndex((i) => i[0] === value) } as CSSProperties}>
    <i />
    {items.map(([id, label]) => <button key={id} role="tab" aria-selected={id === value} onClick={() => onChange(id)}>{t(label)}</button>)}
  </div>
)

export const Digits = ({ value }: { value: number }) => {
  const text = String(value)
  return (
    <span className="digits" role="text" aria-label={text}>
      {[...text].map((d, i) => (
        <span key={text.length - i} aria-hidden="true" style={{ transform: `translateY(${-Number(d)}em)`, width: d === '1' ? '.53em' : '.61em' }}>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <i key={n}>{n}</i>)}
        </span>
      ))}
    </span>
  )
}

export const Swap = ({ children }: { children: string }) => <span key={children} className="swap">{t(children)}</span>

export const bytes = (b: number) =>
  b >= 1e9 ? `${number(b / 1e9, 1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : b > 0 ? `${Math.max(1, Math.round(b / 1e3))} KB` : '0 MB'

export const Trial = ({ text, onEnd }: { text: string; onEnd: (keep: boolean) => void }) => (
  <div className="trial" role="alert">
    <span>{text}</span>
    <button className="pill" onClick={() => onEnd(false)}>{t('Go back')}</button>
    <button className="pill keep" onClick={() => onEnd(true)}>{t('Keep')}</button>
  </div>
)
