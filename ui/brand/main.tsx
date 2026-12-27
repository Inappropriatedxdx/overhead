import { useState, type CSSProperties, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/sn-pro'
import '../src/style.css'
import './brand.css'
import icon from '../../brand/icon.svg'
import logo from '../../brand/logo.svg'
import logoDark from '../../brand/logo-white.svg'
import { Bot } from '../src/parts/Bot'
import { Mark } from '../src/parts/Logo'

const COLORS = [
  ['Paper', '#ffffff', 'Every background'], ['Indigo', '#5c7aff', 'Busy, buttons, the head'], ['Blue', '#4a8fe7', 'In between'], ['Sky', '#59d2fe', 'In between'],
  ['Aqua', '#44e5e7', 'Results with Overhead'], ['Mint', '#73fbd3', 'Free, done, the cups'], ['Navy', '#0f1c3f', 'Text'],
] as const
const MOODS = [
  ['idle', 'Waiting', 'Looks around, blinks, follows the pointer.', true], ['strained', 'Noisy PC', 'Headphones around the neck.', false],
  ['listening', 'Listening', 'While you type.', true], ['thinking', 'Searching', 'Looks up for a moment.', true], ['celebrate', 'Freed', 'After the button.', true], ['confused', 'No answer', 'When a question is new.', true],
] as const
const SPRINGS = [['smooth', 'Smooth', 'Pages, sheets, the mint circle'], ['snappy', 'Snappy', 'Switches, tabs, buttons'], ['bouncy', 'Bouncy', 'Logo, icons, messages']] as const

const Part = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <section className="part"><h2>{title}</h2><p>{text}</p>{children}</section>
)

function Page() {
  const [take, setTake] = useState(0)
  const [far, setFar] = useState(false)
  const [quiet, setQuiet] = useState(false)
  return (
    <>
      <button className="stage" onClick={() => setTake(take + 1)} aria-label="Play the logo animation again">
        <div key={take} className="splash"><Mark size={260} /><p>Overhead</p></div>
        <small>Press to play it again</small>
      </button>
      <Part title="Put them on" text="When a player puts the headphones on, everything else goes quiet. Overhead does that to a PC. Press it.">
        <button className={quiet ? 'story quiet' : 'story'} onClick={() => setQuiet(!quiet)}>
          <Bot skin="card" worn={quiet} state={quiet ? 'happy' : 'strained'} size={260} rest={Infinity} />
          <b>{quiet ? 'Only the game' : 'Noise everywhere'}</b>
        </button>
      </Part>
      <Part title="Small, it stays itself" text="Head, band, two cups, two eyes. Nothing is added when it is large and nothing is lost when it is small.">
        <div className="sizes">{[120, 64, 40, 24, 16].map((s) => <figure key={s}><Mark size={s} /><figcaption>{s}</figcaption></figure>)}<figure><img src={icon} width="96" height="96" alt="App icon" /><figcaption>App icon</figcaption></figure></div>
      </Part>
      <Part title="The one who answers" text="The logo wakes up and becomes the assistant. Its mood always says what the app is doing. Tap one.">
        <div className="moods">
          {MOODS.map(([state, name, text, worn]) => <div key={state} className="mood"><Bot state={state} size={150} follow rest={Infinity} worn={worn} /><h3>{name}</h3><p>{text}</p></div>)}
        </div>
      </Part>
      <Part title="From busy to free" text="One line of color from indigo to mint. The more of the PC is free, the greener it gets. White does the rest.">
        <div className="colors">{COLORS.map(([name, hex, use]) => <div key={hex} style={{ background: hex, color: name === 'Navy' ? '#fff' : undefined }}><b>{name}</b><span>{hex}</span><span>{use}</span></div>)}</div>
      </Part>
      <Part title="On white and on navy" text="In color on both. On navy the band turns white. Leave the space of one cup around it.">
        <div className="uses"><div><img src={logo} alt="Overhead logo on white" /></div><div className="navy"><img src={logoDark} alt="Overhead logo on navy" /></div></div>
      </Part>
      <Part title="SN Pro" text="One friendly typeface. Weight 780 for titles and numbers, 500 for reading.">
        <p className="big-type">263 FPS, 19% higher lows</p>
      </Part>
      <Part title="Three springs" text="The motion of iOS: everything moves on one of these curves. Press to compare.">
        <button className="springs" onClick={() => setFar(!far)}>
          {SPRINGS.map(([key, name, use]) => <span key={key}><span><b>{name}</b><small>{use}</small></span><i style={{ '--curve': `var(--${key})` } as CSSProperties} className={far ? 'far' : ''}><Mark size={44} /></i></span>)}
        </button>
      </Part>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
