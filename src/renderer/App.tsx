import { createContext, useContext, useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import type { PageId } from './components/nav'
import { useStore } from './lib/store'
import { api } from './lib/api'
import { Logo } from './components/Logo'

import { HomePage } from './pages/Home'
import { ChatPage } from './pages/Chat'
import { LivePage } from './pages/Live'
import { MeetingPage } from './pages/Meeting'
import { InterviewPage } from './pages/Interview'
import { CopilotPage } from './pages/Copilot'
import { ResumePage } from './pages/Resume'
import { CodingPage } from './pages/Coding'
import { ScreenPage } from './pages/Screen'
import { KnowledgePage } from './pages/Knowledge'
import { HistoryPage } from './pages/History'
import { UsagePage } from './pages/Usage'
import { PrivacyPage } from './pages/Privacy'
import { SettingsPage } from './pages/Settings'

const PAGES: Record<PageId, () => JSX.Element> = {
  home: HomePage,
  chat: ChatPage,
  live: LivePage,
  meeting: MeetingPage,
  interview: InterviewPage,
  copilot: CopilotPage,
  resume: ResumePage,
  coding: CodingPage,
  screen: ScreenPage,
  knowledge: KnowledgePage,
  history: HistoryPage,
  usage: UsagePage,
  privacy: PrivacyPage,
  settings: SettingsPage
}

export function App() {
  const { ready } = useStore()
  const [page, setPage] = useState<PageId>('home')
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    const offNav = api.events.onNavigate((p) => {
      if (p in PAGES) setPage(p as PageId)
    })
    const offShortcut = api.events.onShortcut((action) => {
      if (action === 'askAI') setPage('chat')
      if (action === 'captureScreenshot') setPage('screen')
    })
    return () => {
      offNav()
      offShortcut()
    }
  }, [])

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center bg-forest">
        <div className="text-center">
          <div className="mx-auto mb-4 w-fit animate-pulse">
            <Logo size={56} />
          </div>
          <p className="text-cream/80">Starting PrashtechXAI…</p>
        </div>
      </div>
    )
  }

  const Page = PAGES[page]

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar page={page} onNavigate={setPage} collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 overflow-y-auto bg-content px-6 py-6">
          <div className="mx-auto max-w-6xl px-fade-in">
            <PageNavContext.Provider value={setPage}>
              <Page />
            </PageNavContext.Provider>
          </div>
        </main>
      </div>
    </div>
  )
}

const PageNavContext = createContext<(p: PageId) => void>(() => {})
export const usePageNav = () => useContext(PageNavContext)
