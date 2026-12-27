import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, BookOpen, Info } from 'lucide-react'
import { library, respond, type Listed } from '../guides'
import { ANSWERS, reply, suggest, title, type Answer } from '../lib/answers'
import { api } from '../lib/api'
import type { Place, Screen } from '../lib/app'
import { useCached } from '../lib/cache'
import type { Mood } from '../lib/character'
import { useSnapshot } from '../lib/store'
import { Bot } from '../parts/Bot'
import { GuideSheet } from '../parts/GuideSheet'
import { Mark } from '../parts/Logo'
import { Sheet } from '../parts/Sheet'
import { t } from '../lib/language'

type Turn = { question: string; answer: Answer | null; guide: Listed | null; text: string }
let kept: Turn[] = []

export function Ask({ state, go, say, onClose }: Pick<Screen, 'state' | 'go' | 'say'> & { onClose: () => void }) {
  const [turns, setTurns] = useState(kept)
  const [draft, setDraft] = useState('')
  const [asked, setAsked] = useState<string | null>(null)
  const [mood, setMood] = useState<Mood>('idle')
  const [info, setInfo] = useState(false)
  const [open, setOpen] = useState<Listed | null>(null)
  const [board] = useCached('board', api.board, () => {})
  const all = useMemo(() => library(board ?? null), [board])
  const snap = useSnapshot()
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (turns.length || asked) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [turns, asked])

  useEffect(() => {
    if (!asked) return
    setMood('thinking')
    const timer = setTimeout(() => {
      const { answer, guide } = respond(all, asked)
      const text = answer ? reply(answer, { state, snap })
        : guide ? t('I have a guide for this: {0}.', guide.title) + ' ' + t(guide.gain)
          : t('I do not have an answer for that. Try other words, or pick a question below.')
      kept = [...turns, { question: asked, answer, guide, text }].slice(-20)
      setTurns(kept)
      setAsked(null)
      setMood(answer || guide ? 'happy' : 'confused')
    }, 900)
    return () => clearTimeout(timer)
  }, [asked])
  useEffect(() => {
    if (mood !== 'happy' && mood !== 'confused') return
    const timer = setTimeout(() => setMood('idle'), 2600)
    return () => clearTimeout(timer)
  }, [mood])

  const ask = (question: string) => {
    if (!question.trim() || asked) return
    setAsked(question.trim())
    setDraft('')
  }
  const visit = (place: Place) => { go(place); onClose() }
  const quiet = !turns.length && !asked
  return (
    <Sheet title="Ask Overhead" onClose={onClose}>
      <button className="round about" aria-label={t('How this works')} aria-expanded={info} onClick={() => setInfo(!info)}><Info size={16} strokeWidth={2.4} /></button>
      {info && (
        <div className="card explain" role="note">
          <strong>{t('This is not an AI')}</strong>
          <p>{t('Nothing here is generated. I compare your words with an archive of {0} answers and {1} guides written in advance, and show the one that fits best.', ANSWERS.length, all.length)}</p>
          <p>{t('It all happens on your PC, without internet. If nothing fits, I say so instead of making something up. I can still pick the wrong one: read it before you act.')}</p>
          <button className="pill roomy" onClick={() => setInfo(false)}>{t('Got it')}</button>
        </div>
      )}
      <div className={quiet ? 'ask' : 'ask talking'}>
        <div className="host">
          <Bot follow state={mood === 'idle' && draft ? 'listening' : mood} size={quiet ? 176 : 104} rest={20000} />
          {quiet && <><h1>{t('What’s up with your PC?')}</h1><p className="soft">{t('Answers written in advance, no AI. English or Italian.')}</p></>}
          {!quiet && <p className="soft status">{t(asked ? 'Searching my answers' : mood === 'confused' ? 'Not found' : '')}</p>}
        </div>
        <div className="talk" aria-live="polite">
          {turns.map((turn, i) => (
            <div key={i}>
              <p className="mine">{turn.question}</p>
              <div className="reply">
                <Mark size={28} />
                <div>
                  <p>{turn.text}</p>
                  <div className="ways">
                    {turn.guide && <button className="pill roomy" onClick={() => setOpen(turn.guide)}><BookOpen size={14} strokeWidth={2.4} />{t('Open the guide')}</button>}
                    {turn.answer?.go && <button className="pill roomy" onClick={() => visit(turn.answer!.go!)}>{t(turn.answer.go.label)}</button>}
                  </div>
                </div>
              </div>
            </div>
          ))}
          {asked && <div><p className="mine">{asked}</p></div>}
        </div>
        <div className="chips">
          {suggest(turns.flatMap((turn) => turn.answer?.id ?? [])).map((a) => <button key={a.id} className="chip" onClick={() => ask(title(a))}>{title(a)}</button>)}
        </div>
        <div ref={end} />
        <form onSubmit={(e) => { e.preventDefault(); ask(draft) }}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('Why does my game stutter?')} aria-label={t('Your question')} maxLength={160} />
          <button aria-label={t('Ask')} disabled={!draft.trim()}><ArrowUp size={18} strokeWidth={2.5} /></button>
        </form>
      </div>
      {open && <GuideSheet guide={open} say={say} onClose={() => setOpen(null)} />}
    </Sheet>
  )
}
