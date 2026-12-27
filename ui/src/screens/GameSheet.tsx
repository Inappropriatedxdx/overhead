import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ImagePlus, Play, Trash2, Undo2 } from 'lucide-react'
import { api, type Outcome } from '../lib/api'
import type { Screen } from '../lib/app'
import { pickArt, resetArt, useArt } from '../lib/art'
import { useTint } from '../lib/tint'
import { useCached } from '../lib/cache'
import { library, type Listed } from '../guides'
import { COMMON, TIPS } from '../lib/tips'
import { Row, Switch } from '../parts/controls'
import { GuideRow } from '../parts/GuideRow'
import { GuideSheet } from '../parts/GuideSheet'
import { Icon, RealIcon } from '../parts/icons'
import { Sheet } from '../parts/Sheet'
import { t } from '../lib/language'
import { useWide } from '../lib/wide'

export const GameSheet = (p: Screen & { id: string; onClose: () => void }) => createPortal(
  <Sheet title={p.state.games.find((g) => g.id === p.id)?.name ?? ''} onClose={p.onClose}><GameDetails {...p} /></Sheet>,
  document.querySelector('.shell')!,
)

export function GameDetails({ id, onClose, state, busy, change, say }: Screen & { id: string; onClose?: () => void }) {
  const wide = useWide()
  const art = useArt()
  const tint = useTint()
  const [detail, setDetail, reload] = useCached(`game:${id}`, () => api.gameDetail(id), say)
  const [working, setWorking] = useState(false)
  const [guide, setGuide] = useState<Listed | null>(null)
  const game = state.games.find((g) => g.id === id)
  if (!game) return null
  const pic = art(id)
  const guides = library(null).filter((g) => g.games?.includes(id))
  const profile = detail?.profile

  const set = (tweak: string, on: boolean) => change(async (): Promise<Outcome> => {
    const r = await api.setTweak(`${tweak}:${id}`, on)
    await reload()
    return r
  })
  const setProfile = async (on: boolean) => {
    setWorking(true)
    try { setDetail(await api.setProfile(id, on)) } catch (e) { say(e) } finally { setWorking(false) }
  }
  return (
    <>
      <div className={`cover ${pic ? 'photo' : 'tinted'}`} style={tint(id)}>
        {pic && <img src={pic} alt="" className="art" />}
        <RealIcon game={id} size={40} />
        <h1>{game.name}</h1>
        <button className="launch" disabled={game.running} onClick={() => api.play(id).then(() => onClose?.()).catch(say)}>
          <Play size={15} fill="currentColor" />{t(game.running ? 'Running' : 'Play')}
        </button>
      </div>

      <h2>{t('In Windows')}</h2>
      <ul className="list">
        <Row tile={<Icon id="priority" />} title={t('High CPU priority')} note={game.external ? 'Already set in Windows by something else' : 'The game is served before everything else. Works from its next start.'}>
          <Switch label="High CPU priority" on={game.priority} disabled={busy || game.external} onChange={(v) => set('prio', v)} />
        </Row>
        {typeof detail?.fullscreen === 'boolean' && (
          <Row tile={<Icon id="fullscreen" />} title={t('Classic fullscreen')} note="Turns off Windows fullscreen optimizations for this game. Test it: some PCs gain, some lose.">
            <Switch label="Classic fullscreen" on={detail.fullscreen} disabled={busy} onChange={(v) => set('fullscreen', v)} />
          </Row>
        )}
        {typeof detail?.fastgpu === 'boolean' && (
          <Row tile={<Icon id="fastgpu" />} title={t('Use the fast graphics card')} note="This PC has two. Makes sure the game never starts on the weak one.">
            <Switch label="Use the fast graphics card" on={detail.fastgpu} disabled={busy} onChange={(v) => set('fastgpu', v)} />
          </Row>
        )}
      </ul>

      {profile && (profile.applied || profile.changes.length > 0) && (
        <>
          <h2>{t('Competitive graphics')}</h2>
          <div className="card">
            {!profile.applied && <p className="soft">{t('Lowers {0} settings in the game’s file for more FPS. You can put them back.', profile.changes.length)}</p>}
            {profile.applied
              ? <p>{t('Your settings were lowered for more FPS. Overhead kept a copy of the old file.')}</p>
              : (
                <details>
                <summary>{t('See what changes')}<ChevronDown size={16} className="chev" /></summary>
                <table className="changes">
                  <thead><tr><th>{t('Setting in the game file')}</th><th>{t('Now')}</th><th>{t('After')}</th></tr></thead>
                  <tbody>{profile.changes.map((c) => <tr key={c.name}><td>{t(c.name)}</td><td>{c.from}</td><td><b>{c.to}</b></td></tr>)}</tbody>
                </table>
                </details>
              )}
            <button className={profile.applied ? 'main quiet small' : 'main small'} disabled={working || game.running} onClick={() => setProfile(!profile.applied)}>
              {t(game.running ? 'Close the game first' : profile.applied ? 'Put my settings back' : 'Lower settings')}
            </button>
          </div>
        </>
      )}
      {id === 'valorant' && <p className="foot">{t('Overhead never edits VALORANT files. Change these inside the game.')}</p>}

      <details open={wide}>
      <summary>{t('Best settings inside the game')}<ChevronDown size={16} className="chev" /></summary>
      <ol className="tips">
        {(TIPS[id] ?? COMMON).map(([name, why, where]) => <li key={name}><strong>{t(name)}</strong><small>{t(why)}</small><em>{t('Where')}: {t(where)}</em></li>)}
      </ol>
      </details>

      {guides.length > 0 && (
        <>
          <h2>{t('Guides')}</h2>
          <ul className="list">{guides.map((g) => <GuideRow key={g.id} guide={g} onOpen={() => setGuide(g)} />)}</ul>
        </>
      )}
      {guide && <GuideSheet guide={guide} say={say} onClose={() => setGuide(null)} />}

      <div className="chips tail">
        {pic
          ? <button className="chip" onClick={() => resetArt(id)}><Undo2 size={16} />{t('Remove my picture')}</button>
          : <button className="chip" onClick={() => pickArt(id)}><ImagePlus size={16} />{t('Use my wallpaper')}</button>}
        {game.own && <button className="chip" disabled={busy} onClick={() => { void change(() => api.removeGame(id)); onClose?.() }}><Trash2 size={16} />{t('Remove game')}</button>}
      </div>
    </>
  )
}
