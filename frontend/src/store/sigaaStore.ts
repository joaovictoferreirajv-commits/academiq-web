import { create } from 'zustand'
import api from '../services/api'

export type SigaaStep = 'disconnected' | 'connecting' | 'preview' | 'importing' | 'connected'

export interface SigaaDisciplina {
  nome: string
  codigo: string
  turmaId: string
  sala: string
  horarioRaw: string
  periodo: string
  professor?: string
}

export interface SigaaPortalPreview {
  aluno: { nome: string; matricula: string; curso: string }
  disciplinas: SigaaDisciplina[]
}

export interface SigaaStatus {
  connected: boolean
  credentialsSaved: boolean
  autoSyncEnabled: boolean
  lastSync: string | null
  lastSyncStatus: string | null
  lastSyncError: string | null
  studentInfo: { nome: string; matricula: string; curso: string } | null
}

export interface SigaaSyncRecord {
  id: string
  sync_type: string
  status: string
  subjects_imported: number
  grades_imported: number
  attendances_imported: number
  duration_ms: number
  error_message: string | null
  created_at: string
}

export interface SigaaImportResult {
  imported: {
    subjects: number
    grades: number
    attendances: number
    materials: number
  }
  errors: string[]
}

export interface ImportParams {
  cpf: string
  senha: string
  disciplinas: string[]
  importGrades: boolean
  importAttendance: boolean
  importMaterials: boolean
  saveCredentials: boolean
  autoConfirmNews: boolean
}

interface SigaaStore {
  step: SigaaStep
  connectProgress: string
  portalPreview: SigaaPortalPreview | null
  status: SigaaStatus | null
  history: SigaaSyncRecord[]
  importResult: SigaaImportResult | null
  error: string | null
  syncing: boolean

  fetchStatus: () => Promise<void>
  fetchHistory: () => Promise<void>
  connectPreview: (cpf: string, senha: string, autoConfirmNews: boolean) => Promise<void>
  importDisciplinas: (params: ImportParams) => Promise<void>
  syncNow: (cpf?: string, senha?: string) => Promise<void>
  disconnect: () => Promise<void>
  resetToForm: () => void
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export const useSigaaStore = create<SigaaStore>((set, get) => ({
  step: 'disconnected',
  connectProgress: '',
  portalPreview: null,
  status: null,
  history: [],
  importResult: null,
  error: null,
  syncing: false,

  fetchStatus: async () => {
    try {
      const res = await api.get('/sigaa/status')
      const status: SigaaStatus = res.data.data
      set({ status })
      if (status.connected && get().step === 'disconnected') {
        set({ step: 'connected' })
      }
    } catch {
      // not connected or network error — stay disconnected silently
    }
  },

  fetchHistory: async () => {
    try {
      const res = await api.get('/sigaa/history')
      set({ history: res.data.data })
    } catch {
      // ignore
    }
  },

  connectPreview: async (cpf, senha, autoConfirmNews) => {
    set({ step: 'connecting', error: null, connectProgress: 'Conectando ao SIGAA...' })
    await delay(700)
    set({ connectProgress: 'Autenticando...' })
    await delay(500)
    set({ connectProgress: 'Extraindo disciplinas...' })
    try {
      const res = await api.post('/sigaa/connect', { cpf, senha, autoConfirmNews })
      const { aluno, disciplinas } = res.data.data
      set({
        step: 'preview',
        portalPreview: { aluno, disciplinas },
        connectProgress: '',
        error: null,
      })
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      set({
        step: 'disconnected',
        connectProgress: '',
        error: e?.response?.data?.error ?? 'Erro ao conectar. Verifique CPF e senha.',
      })
    }
  },

  importDisciplinas: async (params) => {
    set({ step: 'importing', error: null })
    try {
      const res = await api.post('/sigaa/import', params)
      set({ importResult: res.data.data })
      await get().fetchStatus()
      await get().fetchHistory()
      set({ step: 'connected' })
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      set({ step: 'preview', error: e?.response?.data?.error ?? 'Erro ao importar dados.' })
    }
  },

  syncNow: async (cpf?: string, senha?: string) => {
    set({ syncing: true, error: null })
    try {
      await api.post('/sigaa/sync', cpf && senha ? { cpf, senha } : {})
      await get().fetchStatus()
      await get().fetchHistory()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      set({ error: e?.response?.data?.error ?? 'Erro ao sincronizar.' })
      throw err
    } finally {
      set({ syncing: false })
    }
  },

  disconnect: async () => {
    try {
      await api.delete('/sigaa/disconnect')
    } catch {
      // proceed with local cleanup even if request fails
    }
    set({
      step: 'disconnected',
      portalPreview: null,
      status: null,
      history: [],
      importResult: null,
      error: null,
    })
  },

  resetToForm: () => {
    set({ step: 'disconnected', error: null, portalPreview: null, connectProgress: '' })
  },
}))
