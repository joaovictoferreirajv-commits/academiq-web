import { useEffect, useState, useMemo, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Plus, MoreVertical, Pencil, Trash2 } from 'lucide-react'
import api from '../services/api'
import type { Subject } from '../types'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import Badge from '../components/ui/Badge'
import { useToast } from '../hooks/useToast'

const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

const COLOR_OPTIONS = [
  '#38BDF8', '#8B5CF6', '#10B981', '#F59E0B',
  '#EF4444', '#EC4899', '#06B6D4', '#F97316',
]

const emptyForm = {
  name: '', code: '', professor: '', color: '#38BDF8',
  workload_hours: '', hours_per_class: '1.5',
  min_attendance_pct: '75', min_grade: '60', room: '',
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [menuOpen, setMenuOpen] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const { addToast } = useToast()

  // Close menu on click outside
  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
      setMenuOpen(null)
    }
  }, [])

  useEffect(() => {
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [menuOpen, handleClickOutside])

  const fetchSubjects = async () => {
    try {
      const res = await api.get('/subjects')
      setSubjects(res.data.data)
    } catch {
      addToast('Erro ao carregar matérias', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchSubjects() }, [])

  const preview = useMemo(() => {
    const wh = parseFloat(form.workload_hours) || 0
    const hpc = parseFloat(form.hours_per_class) || 1.5
    const minAtt = parseFloat(form.min_attendance_pct) || 75
    const totalClasses = wh > 0 ? Math.floor(wh / hpc) : 0
    const maxAbsences = Math.floor(totalClasses * (1 - minAtt / 100))
    return { totalClasses, maxAbsences }
  }, [form.workload_hours, form.hours_per_class, form.min_attendance_pct])

  const openCreate = () => {
    setEditId(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  const openEdit = (s: Subject) => {
    setEditId(s.id)
    setForm({
      name: s.name, code: s.code || '', professor: s.professor || '',
      color: s.color, workload_hours: String(s.workload_hours),
      hours_per_class: String(s.hours_per_class),
      min_attendance_pct: String(s.min_attendance_pct),
      min_grade: String(s.min_grade), room: s.room || '',
    })
    setMenuOpen(null)
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!form.name || !form.workload_hours) {
      addToast('Nome e carga horária são obrigatórios', 'warning')
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: form.name, code: form.code || undefined,
        professor: form.professor || undefined, color: form.color,
        workload_hours: parseInt(form.workload_hours),
        hours_per_class: parseFloat(form.hours_per_class),
        min_attendance_pct: parseInt(form.min_attendance_pct),
        min_grade: parseInt(form.min_grade),
        room: form.room || undefined,
      }
      if (editId) {
        await api.put(`/subjects/${editId}`, payload)
        addToast('Matéria atualizada', 'success')
      } else {
        await api.post('/subjects', payload)
        addToast('Matéria criada', 'success')
      }
      setModalOpen(false)
      fetchSubjects()
    } catch {
      addToast('Erro ao salvar matéria', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/subjects/${id}`)
      addToast('Matéria removida', 'success')
      setConfirmDelete(null)
      fetchSubjects()
    } catch {
      addToast('Erro ao remover matéria', 'error')
    }
  }

  const updateField = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="glass-card p-5 h-48 animate-pulse">
            <div className="h-4 w-32 bg-[var(--border)] rounded mb-4" />
            <div className="h-12 w-20 bg-[var(--border)] rounded" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">Matérias</h1>
        <Button variant="primary" icon={<Plus size={18} />} onClick={openCreate}>
          Nova Matéria
        </Button>
      </div>

      {subjects.length === 0 ? (
        <div className="glass-card p-8 text-center max-w-md mx-auto">
          <p className="text-4xl mb-4">📚</p>
          <p className="text-[var(--text-secondary)] mb-4">Nenhuma matéria cadastrada</p>
          <Button variant="primary" onClick={openCreate}>Cadastrar primeira matéria</Button>
        </div>
      ) : (
        <motion.div
          variants={container} initial="hidden" animate="show"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {subjects.map((s) => (
            <motion.div key={s.id} variants={item} className="glass-card p-5 relative">
              <div className="absolute top-0 left-0 w-full h-1 rounded-t-[20px]" style={{ backgroundColor: s.color }} />

              <div className="absolute top-3 right-3" ref={menuOpen === s.id ? menuRef : undefined}>
                <button
                  onClick={() => setMenuOpen(menuOpen === s.id ? null : s.id)}
                  className="p-1 rounded-lg hover:bg-[var(--bg-primary)] text-[var(--text-muted)] transition-colors"
                >
                  <MoreVertical size={16} />
                </button>
                {menuOpen === s.id && (
                  <div className="absolute right-0 top-8 glass-card p-1 min-w-[120px] z-20">
                    <button
                      onClick={() => openEdit(s)}
                      className="flex items-center gap-2 w-full px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-primary)] rounded-lg transition-colors"
                    >
                      <Pencil size={14} /> Editar
                    </button>
                    <button
                      onClick={() => { setConfirmDelete(s.id); setMenuOpen(null) }}
                      className="flex items-center gap-2 w-full px-3 py-2 text-sm text-[var(--danger)] hover:bg-[var(--bg-primary)] rounded-lg transition-colors"
                    >
                      <Trash2 size={14} /> Excluir
                    </button>
                  </div>
                )}
              </div>

              <h3 className="font-display font-semibold text-[var(--text-primary)] pr-8">{s.name}</h3>
              {s.professor && (
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{s.professor}</p>
              )}

              <div className="mt-3 flex items-end justify-between">
                <div>
                  <p className="label-caps">Média</p>
                  <p className="metric-number" style={{
                    fontSize: '2.5rem',
                    color: s.weighted_avg !== null && s.weighted_avg !== undefined
                      ? (Number(s.weighted_avg) >= s.min_grade ? 'var(--success)' : 'var(--danger)')
                      : 'var(--text-muted)',
                  }}>
                    {s.weighted_avg !== null && s.weighted_avg !== undefined
                      ? Number(s.weighted_avg).toFixed(1) : '—'}
                  </p>
                </div>
                <Badge variant={
                  s.status === 'ok' ? 'success'
                    : s.status === 'warning' ? 'warning'
                    : s.status === 'danger' || s.status === 'failed' ? 'danger'
                    : 'neutral'
                } size="sm">
                  {s.status === 'ok' ? 'Cursando' : s.status === 'warning' ? 'Atenção' : s.status === 'danger' ? 'Risco' : s.status === 'failed' ? 'Reprovado' : 'Cursando'}
                </Badge>
              </div>

              <div className="mt-3">
                <div className="flex justify-between text-xs text-[var(--text-muted)] mb-1">
                  <span>Frequência</span>
                  <span>{s.attendance_percent !== undefined ? `${Math.round(Number(s.attendance_percent))}%` : '—'}</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--border)]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(Number(s.attendance_percent) || 0, 100)}%` }}
                    transition={{ duration: 0.5 }}
                    className="h-full rounded-full"
                    style={{
                      backgroundColor: (Number(s.attendance_percent) || 0) >= 75 ? 'var(--success)'
                        : (Number(s.attendance_percent) || 0) >= 50 ? 'var(--warning)' : 'var(--danger)',
                    }}
                  />
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Editar Matéria' : 'Nova Matéria'}>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          <div>
            <label className="label-caps block mb-1">Nome *</label>
            <input
              value={form.name} onChange={(e) => updateField('name', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              placeholder="Ex: Cálculo I"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-caps block mb-1">Código</label>
              <input value={form.code} onChange={(e) => updateField('code', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                placeholder="MAT101"
              />
            </div>
            <div>
              <label className="label-caps block mb-1">Professor</label>
              <input value={form.professor} onChange={(e) => updateField('professor', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
          </div>
          <div>
            <label className="label-caps block mb-1">Cor</label>
            <div className="flex gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button key={c} onClick={() => updateField('color', c)}
                  className={`w-8 h-8 rounded-full transition-all ${form.color === c ? 'ring-2 ring-offset-2 ring-[var(--accent)] scale-110' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-caps block mb-1">Carga Horária (h) *</label>
              <input type="number" value={form.workload_hours} onChange={(e) => updateField('workload_hours', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                placeholder="60"
              />
            </div>
            <div>
              <label className="label-caps block mb-1">Horas por Aula</label>
              <input type="number" step="0.5" value={form.hours_per_class} onChange={(e) => updateField('hours_per_class', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-caps block mb-1">Freq. Mín. (%)</label>
              <input type="number" value={form.min_attendance_pct} onChange={(e) => updateField('min_attendance_pct', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label className="label-caps block mb-1">Nota Mín.</label>
              <input type="number" value={form.min_grade} onChange={(e) => updateField('min_grade', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label className="label-caps block mb-1">Sala</label>
              <input value={form.room} onChange={(e) => updateField('room', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
          </div>

          {parseFloat(form.workload_hours) > 0 && (
            <div className="rounded-xl bg-[var(--bg-primary)] p-3 text-sm text-[var(--text-secondary)]">
              {preview.totalClasses} aulas no semestre, máximo {preview.maxAbsences} faltas
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>
            {editId ? 'Salvar alterações' : 'Criar'}
          </Button>
        </div>
      </Modal>

      <Modal isOpen={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Confirmar exclusão">
        <p className="text-sm text-[var(--text-secondary)] mb-6">
          Tem certeza que deseja excluir esta matéria? Todas as notas, faltas e avaliações relacionadas serão removidas.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirmDelete(null)}>Cancelar</Button>
          <Button variant="danger" onClick={() => confirmDelete && handleDelete(confirmDelete)}>Excluir</Button>
        </div>
      </Modal>
    </>
  )
}
