import { create } from 'zustand'

interface ThemeState {
  theme: 'light' | 'dark'
  isTransitioning: boolean
  toggleTheme: () => void
  setTheme: (theme: 'light' | 'dark') => void
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: (localStorage.getItem('academiq-theme') as 'light' | 'dark') || 'light',
  isTransitioning: false,

  toggleTheme: () => {
    const next = get().theme === 'light' ? 'dark' : 'light'
    set({ isTransitioning: true })

    setTimeout(() => {
      document.documentElement.className = next
      localStorage.setItem('academiq-theme', next)
      set({ theme: next })

      setTimeout(() => set({ isTransitioning: false }), 600)
    }, 200)
  },

  setTheme: (theme) => {
    document.documentElement.className = theme
    localStorage.setItem('academiq-theme', theme)
    set({ theme })
  },
}))
