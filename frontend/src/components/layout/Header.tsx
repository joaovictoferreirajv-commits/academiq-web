import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { Menu, Settings, LogOut } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '../../store/authStore'

interface HeaderProps {
  userName?: string
  onMenuClick: () => void
}

function getGreeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

export default function Header({ userName, onMenuClick }: HeaderProps) {
  const today = format(new Date(), "EEEE, d 'de' MMMM", { locale: ptBR })
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()

  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
      setDropdownOpen(false)
    }
  }, [])

  useEffect(() => {
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [dropdownOpen, handleClickOutside])

  const handleSettings = () => {
    setDropdownOpen(false)
    navigate('/settings')
  }

  const handleLogout = () => {
    setDropdownOpen(false)
    logout()
    navigate('/login')
  }

  const initials = userName ? getInitials(userName) : '?'

  return (
    <header className="flex h-16 items-center justify-between px-4 lg:px-6">
      {/* Left: hamburger (mobile) + greeting */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div>
          <h1 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {getGreeting()}{userName ? `, ${userName}` : ''}
          </h1>
          <p className="text-xs text-[var(--text-muted)] capitalize">{today}</p>
        </div>
      </div>

      {/* Right: avatar + dropdown */}
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setDropdownOpen((prev) => !prev)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] text-white text-sm font-semibold transition-all hover:scale-105 hover:shadow-lg"
          style={{ boxShadow: dropdownOpen ? '0 0 0 2px var(--accent-glow)' : undefined }}
        >
          {initials}
        </button>

        <AnimatePresence>
          {dropdownOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -4 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-12 z-50 w-64 glass-card p-2 origin-top-right"
            >
              {/* User info */}
              <div className="px-3 py-2.5 mb-1">
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {user?.name || userName || 'Usuário'}
                </p>
                <p className="text-xs text-[var(--text-muted)] truncate">
                  {user?.email || ''}
                </p>
              </div>

              <div className="h-px bg-[var(--border)] mx-2 mb-1" />

              {/* Settings */}
              <button
                onClick={handleSettings}
                className="flex items-center gap-3 w-full px-3 py-2.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-primary)] rounded-xl transition-colors"
              >
                <Settings size={16} className="text-[var(--text-muted)]" />
                Configurações
              </button>

              <div className="h-px bg-[var(--border)] mx-2 my-1" />

              {/* Logout */}
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 w-full px-3 py-2.5 text-sm text-[var(--danger)] hover:bg-[var(--bg-primary)] rounded-xl transition-colors"
              >
                <LogOut size={16} />
                Sair
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  )
}
