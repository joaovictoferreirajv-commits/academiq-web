import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Plus, Check, X, AlertTriangle } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import api from '../services/api'
import type { Attendance, Subject } from '../types'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import { useToast } from '../hooks/useToast'

const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

const STATUS_ICON = {
  present: <Check size={14} className="text-[var(--success)]" />,
  absent: <X size={14} className="text-[var(--danger)]" />,
  justified: <AlertTriangle size={14} className="text-[var(--warning)]" />,
}

const STATUS_LABEL: Record<string, string> = {
  present: 'Presente', absent: 'Falta', justified: 'Justificada',
}

export default function AttendancePage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [records, setRecords] = useState<Attendance[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ subject_id: '', class_date: '', status: 'present' as string, notes: '' })
  const { addToast } = useToast()

  const fetchData = async () => {
    try {
      const [sRes, aRes] = await Promise.all([
        api.get('/subjects'),
        api.get('/attendance'),
      ])
      setSubjects(sRes.data.data)
      setRecords(aRes.data.data)
    } catch {
      addToast('Erro ao carregar dados', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const handleSave = async () => {
    if (!form.subject_id || !form.class_date || !form.status) {
      addToast('Preencha todos os campos obrigatórios', 'warning')
      return
    }
    setSaving(true)
    try {
      await api.post('/attendance', {
        subject_id: form.subject_id,
        class_date: form.class_date,
        status: form.status,
        notes: form.notes || undefined,
      })
      addToast('Frequência registrada', 'success')
      setModalOpen(false)
      setForm({ subject_id: '', class_date: '', status: 'present', notes: '' })
      fetchData()
    } catch {
      addToast('Erro ao registrar frequência', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((n) => (
          <div key={n} className="glass-card p-5 h-28 animate-pulse">
            <div className="h-4 w-32 bg-[var(--border)] rounded mb-3" />
            <div className="h-2 w-full bg-[var(--border)] rounded" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">Frequência</h1>
        <Button variant="primary" icon={<Plus size={18} />} onClick={() => setModalOpen(true)}>
          Registrar
        </Button>
      </div>

      {subjects.length === 0 ? (
        <div className="glass-card p-8 text-center max-w-md mx-auto">
          <p className="text-4xl mb-4">📋</p>
          <p className="text-[var(--text-secondary)]">Cadastre matérias primeiro para registrar frequência.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <motion.div variants={container} initial="hidden" animate="show" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((s) => {
              const totalClasses = s.total_classes || Math.floor(s.workload_hours / s.hours_per_class)
              const maxAbsences = s.max_absences || Math.floor(totalClasses * (1 - s.min_attendance_pct / 100))
              const absences = s.absences_count || 0
              const remaining = maxAbsences - absences
              const pct = s.attendance_percent != null ? Number(s.attendance_percent) : (totalClasses > 0 ? ((totalClasses - absences) / totalClasses) * 100 : 100)

              let alertColor = 'var(--success)'
              if (remaining <= 0) alertColor = 'var(--danger)'
              else if (maxAbsences > 0 && absences / maxAbsences >= 0.9) alertColor = 'var(--danger)'
              else if (maxAbsences > 0 && absences / maxAbsences >= 0.75) alertColor = '#F97316'
              else if (maxAbsences > 0 && absences / maxAbsences >= 0.5) alertColor = 'var(--warning)'

              return (
                <motion.div key={s.id} variants={item} className="glass-card p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
                    <h3 className="font-display font-semibold text-sm text-[var(--text-primary)]">{s.name}</h3>
                  </div>

                  <div className="mb-2">
                    <div className="flex justify-between text-xs text-[var(--text-muted)] mb-1">
                      <span>{totalClasses - absences}/{totalClasses} presenças</span>
                      <span>{Math.round(pct)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--border)]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(pct, 100)}%` }}
                        transition={{ duration: 0.5 }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: pct >= 75 ? 'var(--success)' : pct >= 50 ? 'var(--warning)' : 'var(--danger)' }}
                      />
                    </div>
                  </div>

                  <p className="text-sm font-medium" style={{ color: alertColor }}>
                    {remaining > 0 ? `${remaining} falta${remaining !== 1 ? 's' : ''} restante${remaining !== 1 ? 's' : ''}` : 'Limite excedido!'}
                  </p>
                </motion.div>
              )
            })}
          </motion.div>

          <div className="glass-card p-5">
            <p className="label-caps mb-4">Registros Recentes</p>
            {records.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">Nenhum registro de frequência</p>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {records.slice(0, 20).map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-2 border-b border-[var(--border)] last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-[var(--bg-primary)]">
                        {STATUS_ICON[r.status]}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">{r.subject_name || 'Matéria'}</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {r.class_date ? format(parseISO(r.class_date), "dd 'de' MMM yyyy", { locale: ptBR }) : ''}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">{STATUS_LABEL[r.status]}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Registrar Frequência">
        <div className="space-y-4">
          <div>
            <label className="label-caps block mb-1">Matéria *</label>
            <select
              value={form.subject_id} onChange={(e) => setForm((p) => ({ ...p, subject_id: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value="">Selecione...</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label-caps block mb-1">Data *</label>
            <input type="date" value={form.class_date}
              onChange={(e) => setForm((p) => ({ ...p, class_date: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
          <div>
            <label className="label-caps block mb-1">Status *</label>
            <div className="flex gap-2">
              {(['present', 'absent', 'justified'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setForm((p) => ({ ...p, status: s }))}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all border ${
                    form.status === s
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                      : 'border-[var(--border)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                  }`}
                >
                  {STATUS_LABEL[s]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label-caps block mb-1">Observações</label>
            <input value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>Registrar</Button>
        </div>
      </Modal>
    </>
  )
}
