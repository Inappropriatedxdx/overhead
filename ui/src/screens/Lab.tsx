import type { Screen } from '../lib/app'
import { Sections } from '../parts/Page'
import { Benchmark } from './lab/Benchmark'
import { Estimate } from './lab/Estimate'
import { Monitor } from './lab/Monitor'
import { Overclock } from './lab/Overclock'

const PAGES: Record<string, (p: Screen) => React.ReactNode> = { live: Monitor, overclock: Overclock, benchmark: Benchmark, estimate: Estimate }

export const Lab = (p: Screen & { section?: string }) => (
  <Sections tab="lab" name="Lab" section={p.section} go={p.go}>{(id) => { const Page = PAGES[id]; return <Page {...p} /> }}</Sections>
)
