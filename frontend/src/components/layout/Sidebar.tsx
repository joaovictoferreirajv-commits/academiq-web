import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  Trophy,
  ClipboardCheck,
  FileText,
  FolderOpen,
  BarChart3,
  Settings,
  Sun,
  Moon,
  X,
  Zap,
} from 'lucide-react'
import { useThemeStore } from '../../store/themeStore'
import { useSigaaStore } from '../../store/sigaaStore'

interface SidebarProps {
  mobileOpen: boolean
  onMobileClose: () => void
}

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/calendar', icon: Calendar, label: 'Calendário' },
  { to: '/subjects', icon: BookOpen, label: 'Matérias' },
  { to: '/grades', icon: Trophy, label: 'Notas' },
  { to: '/attendance', icon: ClipboardCheck, label: 'Frequência' },
  { to: '/notes', icon: FileText, label: 'Anotações' },
  { to: '/files', icon: FolderOpen, label: 'Arquivos' },
  { to: '/reports', icon: BarChart3, label: 'Relatórios' },
  { to: '/settings', icon: Settings, label: 'Ajustes' },
]

function SidebarContent({ expanded, onMobileClose }: { expanded: boolean; onMobileClose?: () => void }) {
  const { theme, toggleTheme } = useThemeStore()
  const location = useLocation()
  const sigaaConnected = useSigaaStore(s => s.status?.connected ?? false)

  return (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 px-4">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white font-display font-bold text-sm">
          AQ
        </div>
        <AnimatePresence>
          {expanded && (
            <motion.span
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              className="overflow-hidden whitespace-nowrap font-display text-lg font-bold text-[var(--text-primary)]"
            >
              AcademiQ
            </motion.span>
          )}
        </AnimatePresence>

        {/* Mobile close button */}
        {onMobileClose && (
          <button
            onClick={onMobileClose}
            className="ml-auto rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] lg:hidden"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Nav items */}
      <nav className="mt-2 flex-1 space-y-1 px-2">
        {navItems.map((item) => {
          const isActive =
            item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)

          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onMobileClose}
              className={`
                group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200
                ${
                  isActive
                    ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
                }
              `}
            >
              {/* Active bar */}
              {isActive && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-[var(--accent)]"
                  transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                />
              )}

              <item.icon size={20} className="flex-shrink-0" />

              <AnimatePresence>
                {expanded && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 'auto' }}
                    exit={{ opacity: 0, width: 0 }}
                    className="overflow-hidden whitespace-nowrap text-sm font-medium"
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </NavLink>
          )
        })}

        {/* SIGAA item */}
        {(() => {
          const isActive = location.pathname === '/sigaa'
          return (
            <NavLink
              to="/sigaa"
              onClick={onMobileClose}
              className={`
                group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200
                ${
                  isActive
                    ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
                }
              `}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-[var(--accent)]"
                  transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                />
              )}

              <div className="relative flex-shrink-0">
                <Zap size={20} />
                <span
                  className={`absolute -right-0.5 -top-0.5 w-2 h-2 rounded-full border border-[var(--sidebar-bg)] ${
                    sigaaConnected ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]/40'
                  }`}
                />
              </div>

              <AnimatePresence>
                {expanded && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 'auto' }}
                    exit={{ opacity: 0, width: 0 }}
                    className="overflow-hidden whitespace-nowrap text-sm font-medium"
                  >
                    SIGAA
                  </motion.span>
                )}
              </AnimatePresence>
            </NavLink>
          )
        })()}
      </nav>

      {/* Theme toggle */}
      <div className="border-t border-[var(--border)] p-3">
        <button
          onClick={toggleTheme}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[var(--text-secondary)] transition-colors hover:bg-white/5 hover:text-[var(--text-primary)]"
        >
          {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          <AnimatePresence>
            {expanded && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                className="overflow-hidden whitespace-nowrap text-sm font-medium"
              >
                {theme === 'light' ? 'Modo escuro' : 'Modo claro'}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
    </div>
  )
}

export default function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const [hovered, setHovered] = useState(false)

  return (
    <>
      {/* Desktop sidebar */}
      <motion.aside
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        animate={{ width: hovered ? 240 : 64 }}
        transition={{ duration: 0.2 }}
        className="fixed left-0 top-0 z-40 hidden h-screen border-r border-[var(--border)] backdrop-blur-xl lg:block"
        style={{ background: 'var(--sidebar-bg)' }}
      >
        <SidebarContent expanded={hovered} />
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
              onClick={onMobileClose}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed left-0 top-0 z-50 h-screen w-[240px] border-r border-[var(--border)] backdrop-blur-xl lg:hidden"
              style={{ background: 'var(--sidebar-bg)' }}
            >
              <SidebarContent expanded onMobileClose={onMobileClose} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
