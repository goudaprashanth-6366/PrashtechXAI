import {
  Home,
  MessageSquare,
  Radio,
  Users,
  GraduationCap,
  Headphones,
  FileUser,
  Code2,
  ScanSearch,
  BookOpen,
  History,
  Gauge,
  ShieldCheck,
  Settings,
  type LucideIcon
} from 'lucide-react'

export type PageId =
  | 'home'
  | 'chat'
  | 'live'
  | 'meeting'
  | 'interview'
  | 'copilot'
  | 'resume'
  | 'coding'
  | 'screen'
  | 'knowledge'
  | 'history'
  | 'usage'
  | 'privacy'
  | 'settings'

export interface NavItem {
  id: PageId
  label: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'chat', label: 'AI Chat', icon: MessageSquare },
  { id: 'live', label: 'Live Assistant', icon: Radio },
  { id: 'meeting', label: 'Meeting Assistant', icon: Users },
  { id: 'interview', label: 'Interview Practice', icon: GraduationCap },
  { id: 'copilot', label: 'Interview Copilot', icon: Headphones },
  { id: 'resume', label: 'Resume & Projects', icon: FileUser },
  { id: 'coding', label: 'Coding Assistant', icon: Code2 },
  { id: 'screen', label: 'Screen Analysis', icon: ScanSearch },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { id: 'history', label: 'Session History', icon: History },
  { id: 'usage', label: 'API Usage', icon: Gauge },
  { id: 'privacy', label: 'Privacy Center', icon: ShieldCheck },
  { id: 'settings', label: 'Settings', icon: Settings }
]
