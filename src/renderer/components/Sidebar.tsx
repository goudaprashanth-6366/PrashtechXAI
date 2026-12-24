import { ChevronLeft, PanelLeftOpen } from 'lucide-react'
import { Logo } from './Logo'
import { NAV_ITEMS, type PageId } from './nav'

interface Props {
  page: PageId
  onNavigate: (p: PageId) => void
  collapsed: boolean
  onToggleCollapse: () => void
}

export function Sidebar({ page, onNavigate, collapsed, onToggleCollapse }: Props) {
  return (
    <aside
      className="flex h-full flex-col bg-sidebar text-cream transition-all duration-200"
      style={{ width: collapsed ? 76 : 256 }}
    >
      <div className="flex items-center justify-between px-4 py-4">
        {collapsed ? <Logo size={34} /> : <Logo size={34} withWordmark />}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
        {NAV_ITEMS.map((item) => {
          const active = page === item.id
          const Icon = item.icon
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              title={collapsed ? item.label : undefined}
              className={`px-navitem w-full ${active ? 'px-navitem-active' : ''} ${collapsed ? 'justify-center' : ''}`}
            >
              <Icon size={18} className="shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          )
        })}
      </nav>

      <button
        onClick={onToggleCollapse}
        className="m-3 flex items-center justify-center gap-2 rounded-xl border border-white/10 py-2 text-xs text-cream/70 hover:bg-white/10"
      >
        {collapsed ? <PanelLeftOpen size={16} /> : <><ChevronLeft size={16} /> Collapse</>}
      </button>
    </aside>
  )
}
