import { createRoot } from 'react-dom/client'
import '@fontsource-variable/sn-pro'
import './style.css'
import './wide.css'
import { App } from './App'
import { Setup } from './setup/Setup'

createRoot(document.getElementById('root')!).render('OVERHEAD_SETUP' in window ? <Setup /> : <App />)
