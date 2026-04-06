import { create } from 'zustand'
import api from '../services/api'
import type { DashboardData } from '../types'

interface DashboardState {
  data: DashboardData | null
  isLoading: boolean
  error: string | null
  fetchDashboard: () => Promise<void>
}

export const useDashboardStore = create<DashboardState>((set) => ({
  data: null,
  isLoading: false,
  error: null,

  fetchDashboard: async () => {
    set({ isLoading: true, error: null })
    try {
      const res = await api.get('/dashboard')
      set({ data: res.data.data, isLoading: false })
    } catch {
      set({ error: 'Erro ao carregar dashboard', isLoading: false })
    }
  },
}))
