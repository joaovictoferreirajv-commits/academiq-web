import { create } from 'zustand'
import api, { clearTokens } from '../services/api'
import type { User, RegisterData } from '../types'

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string, rememberMe: boolean) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => void
  fetchMe: () => Promise<void>
  updateProfile: (data: { name?: string; institution?: string; course?: string }) => Promise<void>
}

function saveTokens(accessToken: string, refreshToken: string, remember: boolean) {
  const storage = remember ? localStorage : sessionStorage
  storage.setItem('accessToken', accessToken)
  storage.setItem('refreshToken', refreshToken)
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  login: async (email, password, rememberMe) => {
    const res = await api.post('/auth/login', { email, password })
    const { user, accessToken, refreshToken } = res.data.data
    saveTokens(accessToken, refreshToken, rememberMe)
    set({ user, isAuthenticated: true, isLoading: false })
  },

  register: async (data) => {
    const res = await api.post('/auth/register', data)
    const { user, accessToken, refreshToken } = res.data.data
    saveTokens(accessToken, refreshToken, true)
    set({ user, isAuthenticated: true, isLoading: false })
  },

  logout: () => {
    const refreshToken =
      localStorage.getItem('refreshToken') || sessionStorage.getItem('refreshToken')
    if (refreshToken) {
      api.post('/auth/logout', { refreshToken }).catch(() => {})
    }
    clearTokens()
    set({ user: null, isAuthenticated: false, isLoading: false })
  },

  updateProfile: async (data) => {
    const res = await api.put('/auth/me', data)
    set({ user: res.data.data })
  },

  fetchMe: async () => {
    const token =
      localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken')
    if (!token) {
      set({ isLoading: false })
      return
    }
    try {
      const res = await api.get('/auth/me')
      set({ user: res.data.data, isAuthenticated: true, isLoading: false })
    } catch {
      clearTokens()
      set({ user: null, isAuthenticated: false, isLoading: false })
    }
  },
}))
