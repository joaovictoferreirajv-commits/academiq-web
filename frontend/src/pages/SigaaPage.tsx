import { useState, useEffect, FormEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Link2,
  Eye,
  EyeOff,
  RefreshCw,
  LogOut,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  User,
  Clock,
} from 'lucide-react'
import { useSigaaStore, ImportParams } from '../store/sigaaStore'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import { useToast } from '../hooks/useToast'

// ── Helpers ────────────────────────────────────────────────────────────────

function maskCpf(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

function relativeTime(iso: string | null): string {
  if (!iso) return 'nunca'
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'agora mesmo'
  const m = Math.floor(s / 60)
  if (m < 60) return `há ${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `há ${h}h`
  return `há ${Math.floor(h / 24)}d`
}

function formatDuration(ms: number): string {
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`
}

// ── Toggle switch ──────────────────────────────────────────────────────────

function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <span className="text-sm text-[var(--text-secondary)]">{label}</span>
      <button
        type="button"
        onClick={onChange}
        className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors duration-200 ${
          on ? 'bg-[var(--accent)]' : 'bg-[var(--text-muted)]/30'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
            on ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  )
}

// ── Spinner ────────────────────────────────────────────────────────────────

function Spinner({ size = 32 }: { size?: number }) {
  return (
    <svg
      className="animate-spin text-[var(--accent)]"
      style={{ width: size, height: size }}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

// ── DisconnectedView ───────────────────────────────────────────────────────

function DisconnectedView({
  onConnect,
}: {
  onConnect: (cpf: string, senha: string, autoConfirm: boolean) => void
}) {
  const [cpf, setCpf] = useState('')
  const [senha, setSenha] = useState('')
  const [showSenha, setShowSenha] = useState(false)
  const [autoConfirm, setAutoConfirm] = useState(true)
  const error = useSigaaStore(s => s.error)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const raw = cpf.replace(/\D/g, '')
    if (raw.length !== 11 || !senha) return
    onConnect(raw, senha, autoConfirm)
  }

  const inputCls =
    'w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all'

  return (
    <div className="flex justify-center">
      <div className="glass-card p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--accent)]/10 mb-4">
            <Link2 size={28} className="text-[var(--accent)]" />
          </div>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Conectar ao SIGAA
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Importe disciplinas, notas e frequência do portal do CEFET-MG
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-caps block mb-1">CPF</label>
            <input
              type="text"
              value={cpf}
              onChange={e => setCpf(maskCpf(e.target.value))}
              placeholder="000.000.000-00"
              inputMode="numeric"
              autoComplete="off"
              className={inputCls}
            />
          </div>

          <div>
            <label className="label-caps block mb-1">Senha SIGAA</label>
            <div className="relative">
              <input
                type={showSenha ? 'text' : 'password'}
                value={senha}
                onChange={e => setSenha(e.target.value)}
                placeholder="Sua senha do portal"
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowSenha(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                {showSenha ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-3 cursor-pointer select-none">
            <button
              type="button"
              onClick={() => setAutoConfirm(v => !v)}
              className={`flex-shrink-0 w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                autoConfirm
                  ? 'border-[var(--accent)] bg-[var(--accent)]'
                  : 'border-[var(--border)] bg-transparent'
              }`}
            >
              {autoConfirm && (
                <svg
                  viewBox="0 0 10 8"
                  className="w-3 h-3"
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="1,4 4,7 9,1" />
                </svg>
              )}
            </button>
            <span className="text-sm text-[var(--text-secondary)]">
              Auto-confirmar notícias pendentes
            </span>
          </label>

          <div className="rounded-xl border border-[var(--accent)]/20 bg-[var(--accent)]/5 p-3 flex gap-2">
            <AlertCircle size={15} className="text-[var(--accent)] flex-shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Suas credenciais são usadas apenas para autenticação nesta sessão e podem ser
              descartadas após a importação.
            </p>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="rounded-xl border border-[var(--danger)]/20 bg-[var(--danger)]/10 px-4 py-2.5 text-sm text-[var(--danger)]">
                  {error}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            disabled={cpf.replace(/\D/g, '').length !== 11 || !senha}
            className="btn-primary w-full py-3 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Conectar ao SIGAA
          </motion.button>
        </form>
      </div>
    </div>
  )
}

// ── ConnectingView ─────────────────────────────────────────────────────────

function ConnectingView() {
  const progress = useSigaaStore(s => s.connectProgress)
  const steps = ['Conectando ao SIGAA...', 'Autenticando...', 'Extraindo disciplinas...']
  const currentIdx = steps.indexOf(progress)

  return (
    <div className="flex justify-center">
      <div className="glass-card p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--accent)]/10 mb-4">
            <Spinner size={32} />
          </div>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Conectando ao SIGAA
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">Aguarde alguns instantes</p>
        </div>

        <div className="space-y-3">
          {steps.map((step, i) => (
            <motion.div
              key={step}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.15 }}
              className="flex items-center gap-3"
            >
              {i < currentIdx ? (
                <CheckCircle2 size={18} className="text-[var(--success)] flex-shrink-0" />
              ) : i === currentIdx ? (
                <div className="flex-shrink-0">
                  <Spinner size={18} />
                </div>
              ) : (
                <div className="w-[18px] h-[18px] rounded-full border-2 border-[var(--border)] flex-shrink-0" />
              )}
              <span
                className={`text-sm ${
                  i <= currentIdx ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {step}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── PreviewView ────────────────────────────────────────────────────────────

function PreviewView({ cpf, senha }: { cpf: string; senha: string }) {
  const portalPreview = useSigaaStore(s => s.portalPreview)
  const importDisciplinas = useSigaaStore(s => s.importDisciplinas)
  const resetToForm = useSigaaStore(s => s.resetToForm)
  const error = useSigaaStore(s => s.error)

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(portalPreview?.disciplinas.map(d => d.turmaId) ?? []),
  )
  const [importGrades, setImportGrades] = useState(true)
  const [importAttendance, setImportAttendance] = useState(true)
  const [importMaterials, setImportMaterials] = useState(false)
  const [saveCredentials, setSaveCredentials] = useState(false)

  if (!portalPreview) return null
  const { aluno, disciplinas } = portalPreview

  function toggleDisc(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleImport() {
    const params: ImportParams = {
      cpf,
      senha,
      disciplinas: Array.from(selectedIds),
      importGrades,
      importAttendance,
      importMaterials,
      saveCredentials,
      autoConfirmNews: true,
    }
    importDisciplinas(params)
  }

  const allSelected = selectedIds.size === disciplinas.length

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Student card */}
      <div className="glass-card p-5 flex items-center gap-4">
        <div className="w-11 h-11 rounded-2xl bg-[var(--accent)]/10 flex items-center justify-center flex-shrink-0">
          <User size={22} className="text-[var(--accent)]" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display font-semibold text-[var(--text-primary)] truncate">
            {aluno.nome}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            {aluno.matricula} · {aluno.curso.split('/')[0]}
          </p>
        </div>
        <Badge variant="success" size="sm">
          Conectado
        </Badge>
      </div>

      {/* Disciplines */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="label-caps">Disciplinas ({disciplinas.length})</h3>
          <button
            type="button"
            onClick={() =>
              setSelectedIds(allSelected ? new Set() : new Set(disciplinas.map(d => d.turmaId)))
            }
            className="text-xs text-[var(--accent)] hover:underline"
          >
            {allSelected ? 'Desmarcar todas' : 'Marcar todas'}
          </button>
        </div>

        <div className="space-y-1">
          {disciplinas.map(disc => (
            <label
              key={disc.turmaId}
              className="flex items-center gap-3 cursor-pointer rounded-xl p-2.5 hover:bg-white/5 transition-colors"
            >
              <button
                type="button"
                onClick={() => toggleDisc(disc.turmaId)}
                className={`flex-shrink-0 w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                  selectedIds.has(disc.turmaId)
                    ? 'border-[var(--accent)] bg-[var(--accent)]'
                    : 'border-[var(--border)] bg-transparent'
                }`}
              >
                {selectedIds.has(disc.turmaId) && (
                  <svg
                    viewBox="0 0 10 8"
                    className="w-3 h-3"
                    fill="none"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="1,4 4,7 9,1" />
                  </svg>
                )}
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                  {disc.nome}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {disc.sala} · {disc.horarioRaw}
                </p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Import options */}
      <div className="glass-card p-5">
        <h3 className="label-caps mb-1">Opções de importação</h3>
        <div className="divide-y divide-[var(--border)]">
          <Toggle
            on={importGrades}
            onChange={() => setImportGrades(v => !v)}
            label="Importar notas"
          />
          <Toggle
            on={importAttendance}
            onChange={() => setImportAttendance(v => !v)}
            label="Importar frequência"
          />
          <Toggle
            on={importMaterials}
            onChange={() => setImportMaterials(v => !v)}
            label="Importar materiais (links)"
          />
          <Toggle
            on={saveCredentials}
            onChange={() => setSaveCredentials(v => !v)}
            label="Salvar credenciais para sync automático"
          />
        </div>

        <AnimatePresence>
          {saveCredentials && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-3 rounded-xl border border-[var(--warning)]/20 bg-[var(--warning)]/5 p-3 flex gap-2">
                <AlertCircle size={15} className="text-[var(--warning)] flex-shrink-0 mt-0.5" />
                <p className="text-xs text-[var(--text-secondary)]">
                  Credenciais armazenadas com criptografia AES-256. Revogáveis a qualquer momento
                  em "Desconectar".
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-xl border border-[var(--danger)]/20 bg-[var(--danger)]/10 px-4 py-2.5 text-sm text-[var(--danger)]">
              {error}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions */}
      <div className="flex gap-3">
        <Button variant="ghost" onClick={resetToForm}>
          Voltar
        </Button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleImport}
          disabled={selectedIds.size === 0}
          className="btn-primary flex-1 py-3 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Importar Selecionadas ({selectedIds.size})
        </motion.button>
      </div>
    </div>
  )
}

// ── ImportingView ──────────────────────────────────────────────────────────

function ImportingView() {
  return (
    <div className="flex justify-center">
      <div className="glass-card p-8 w-full max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--accent)]/10 mb-4">
          <Spinner size={32} />
        </div>
        <h2 className="font-display text-xl font-bold text-[var(--text-primary)] mb-1">
          Importando dados
        </h2>
        <p className="text-sm text-[var(--text-muted)]">
          Acessando turmas virtuais, notas e frequência...
        </p>
        <p className="text-xs text-[var(--text-muted)] mt-1">Isso pode levar 30–60 segundos</p>

        <div className="mt-6 h-1 w-full rounded-full bg-[var(--border)] overflow-hidden">
          <motion.div
            className="h-full w-1/3 bg-gradient-to-r from-[var(--accent)] to-purple-400 rounded-full"
            initial={{ x: '-100%' }}
            animate={{ x: '400%' }}
            transition={{ repeat: Infinity, duration: 1.6, ease: 'linear' }}
          />
        </div>
      </div>
    </div>
  )
}

// ── ConnectedView ──────────────────────────────────────────────────────────

function ConnectedView({ onDisconnect }: { onDisconnect: () => void }) {
  const status = useSigaaStore(s => s.status)
  const history = useSigaaStore(s => s.history)
  const importResult = useSigaaStore(s => s.importResult)
  const syncing = useSigaaStore(s => s.syncing)
  const syncNow = useSigaaStore(s => s.syncNow)
  const resetToForm = useSigaaStore(s => s.resetToForm)

  const [historyOpen, setHistoryOpen] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [showSyncForm, setShowSyncForm] = useState(false)
  const [syncCpf, setSyncCpf] = useState('')
  const [syncSenha, setSyncSenha] = useState('')
  const [showSyncSenha, setShowSyncSenha] = useState(false)
  const { addToast } = useToast()

  const inputCls =
    'w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all'

  async function handleSync(e?: FormEvent) {
    e?.preventDefault()
    try {
      if (status?.credentialsSaved) {
        await syncNow()
      } else {
        const raw = syncCpf.replace(/\D/g, '')
        await syncNow(raw, syncSenha)
        setShowSyncForm(false)
        setSyncCpf('')
        setSyncSenha('')
      }
      addToast('Sincronização concluída', 'success')
    } catch {
      addToast('Erro ao sincronizar', 'error')
    }
  }

  function handleSyncClick() {
    if (status?.credentialsSaved) {
      handleSync()
    } else {
      setShowSyncForm(v => !v)
    }
  }

  if (!status) return null

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Status card */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[var(--success)]/10 flex items-center justify-center">
              <User size={22} className="text-[var(--success)]" />
            </div>
            <div>
              <p className="font-display font-semibold text-[var(--text-primary)]">
                {status.studentInfo?.nome ?? '—'}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {status.studentInfo?.matricula} · {status.studentInfo?.curso?.split('/')[0]}
              </p>
            </div>
          </div>
          <Badge variant="success" size="sm">
            Conectado
          </Badge>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Clock size={13} />
            <span>Última sync: {relativeTime(status.lastSync)}</span>
            {status.lastSyncStatus === 'success' && (
              <CheckCircle2 size={13} className="text-[var(--success)]" />
            )}
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />}
            loading={syncing}
            onClick={handleSyncClick}
          >
            Sincronizar
          </Button>
        </div>
      </div>

      {/* Sync credentials form (shown when no credentials saved) */}
      <AnimatePresence>
        {showSyncForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <form onSubmit={handleSync} className="glass-card p-5 space-y-3">
              <p className="text-sm text-[var(--text-secondary)]">
                Credenciais não salvas. Informe-as para sincronizar agora:
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-caps block mb-1">CPF</label>
                  <input
                    type="text"
                    value={syncCpf}
                    onChange={e => setSyncCpf(maskCpf(e.target.value))}
                    placeholder="000.000.000-00"
                    inputMode="numeric"
                    autoComplete="off"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="label-caps block mb-1">Senha SIGAA</label>
                  <div className="relative">
                    <input
                      type={showSyncSenha ? 'text' : 'password'}
                      value={syncSenha}
                      onChange={e => setSyncSenha(e.target.value)}
                      placeholder="Sua senha"
                      className={`${inputCls} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSyncSenha(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {showSyncSenha ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowSyncForm(false)}>
                  Cancelar
                </Button>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  disabled={syncCpf.replace(/\D/g, '').length !== 11 || !syncSenha || syncing}
                  className="btn-primary flex-1 py-2 text-sm disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {syncing ? 'Sincronizando...' : 'Sincronizar agora'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Import result summary */}
      <AnimatePresence>
        {importResult && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-5"
          >
            <h3 className="label-caps mb-3 text-[var(--success)]">Importação concluída</h3>
            <div className="grid grid-cols-4 gap-3">
              {[
                { label: 'Matérias', value: importResult.imported.subjects },
                { label: 'Notas', value: importResult.imported.grades },
                { label: 'Frequências', value: importResult.imported.attendances },
                { label: 'Materiais', value: importResult.imported.materials },
              ].map(({ label, value }) => (
                <div
                  key={label}
                  className="text-center rounded-xl bg-[var(--bg-primary)] py-3 px-2"
                >
                  <p className="text-2xl font-display font-bold text-[var(--text-primary)]">
                    {value}
                  </p>
                  <p className="label-caps mt-1">{label}</p>
                </div>
              ))}
            </div>
            {importResult.errors.length > 0 && (
              <p className="mt-3 text-xs text-[var(--warning)]">
                {importResult.errors.length} erro(s): {importResult.errors.join(', ')}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sync history */}
      <div className="glass-card overflow-hidden">
        <button
          onClick={() => setHistoryOpen(v => !v)}
          className="w-full flex items-center justify-between p-5 text-left"
        >
          <h3 className="label-caps">Histórico de sincronizações</h3>
          <motion.div
            animate={{ rotate: historyOpen ? 180 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <ChevronDown size={16} className="text-[var(--text-muted)]" />
          </motion.div>
        </button>

        <AnimatePresence>
          {historyOpen && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              className="overflow-hidden"
            >
              <div className="px-5 pb-5 border-t border-[var(--border)] pt-3">
                {history.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">
                    Nenhuma sincronização registrada.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {history.slice(0, 5).map(h => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between py-2 text-sm border-b border-[var(--border)] last:border-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full flex-shrink-0 ${
                              h.status === 'success'
                                ? 'bg-[var(--success)]'
                                : 'bg-[var(--danger)]'
                            }`}
                          />
                          <span className="text-[var(--text-secondary)] capitalize">
                            {h.sync_type}
                          </span>
                          <span className="text-xs text-[var(--text-muted)] truncate">
                            {h.subjects_imported > 0 && `${h.subjects_imported} mat. `}
                            {h.grades_imported > 0 && `${h.grades_imported} notas `}
                            {h.attendances_imported > 0 && `${h.attendances_imported} freq.`}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] flex-shrink-0 ml-2">
                          <span>{formatDuration(h.duration_ms)}</span>
                          <span>{relativeTime(h.created_at)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer actions */}
      <div className="flex items-center justify-between">
        <button
          onClick={resetToForm}
          className="text-sm text-[var(--accent)] hover:underline transition-colors"
        >
          Importar mais disciplinas
        </button>

        <AnimatePresence mode="wait">
          {confirmDisconnect ? (
            <motion.div
              key="confirm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2"
            >
              <span className="text-sm text-[var(--text-muted)]">Confirmar?</span>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDisconnect(false)}>
                Não
              </Button>
              <Button variant="danger" size="sm" onClick={onDisconnect}>
                Sim, desconectar
              </Button>
            </motion.div>
          ) : (
            <motion.div
              key="btn"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <Button
                variant="ghost"
                size="sm"
                icon={<LogOut size={14} />}
                onClick={() => setConfirmDisconnect(true)}
              >
                Desconectar
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────

export default function SigaaPage() {
  const [cpf, setCpf] = useState('')
  const [senha, setSenha] = useState('')

  const step = useSigaaStore(s => s.step)
  const fetchStatus = useSigaaStore(s => s.fetchStatus)
  const fetchHistory = useSigaaStore(s => s.fetchHistory)
  const disconnect = useSigaaStore(s => s.disconnect)
  const { addToast } = useToast()

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  useEffect(() => {
    if (step === 'connected') {
      fetchHistory()
    }
  }, [step, fetchHistory])

  function handleConnect(rawCpf: string, rawSenha: string, autoConfirm: boolean) {
    setCpf(rawCpf)
    setSenha(rawSenha)
    useSigaaStore.getState().connectPreview(rawCpf, rawSenha, autoConfirm)
  }

  async function handleDisconnect() {
    await disconnect()
    addToast('Conexão SIGAA removida. Dados importados foram mantidos.', 'success')
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">SIGAA</h1>
        <p className="text-sm text-[var(--text-muted)] mt-0.5">
          Integração com o sistema acadêmico do CEFET-MG
        </p>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.25 }}
        >
          {step === 'disconnected' && <DisconnectedView onConnect={handleConnect} />}
          {step === 'connecting' && <ConnectingView />}
          {step === 'preview' && <PreviewView cpf={cpf} senha={senha} />}
          {step === 'importing' && <ImportingView />}
          {step === 'connected' && <ConnectedView onDisconnect={handleDisconnect} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
