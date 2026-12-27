import type { Screen } from '../lib/app'
import { Sections } from '../parts/Page'
import { Check } from './system/Check'
import { Clean } from './system/Clean'
import { Guides } from './system/Guides'
import { Startup } from './system/Startup'
import { Windows } from './system/Windows'

const PAGES: Record<string, (p: Screen) => React.ReactNode> = { check: Check, guides: Guides, windows: Windows, startup: Startup, clean: Clean }

export const System = (p: Screen & { section?: string }) => (
  <Sections tab="system" name="System" section={p.section} go={p.go}>{(id) => { const Page = PAGES[id]; return <Page {...p} /> }}</Sections>
)
