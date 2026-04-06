import { useEffect, useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, ChevronDown, Trash2 } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import api from '../services/api'
import type { Grade, Subject } from '../types'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import Badge from '../components/ui/Badge'
import { useToast } from '../hooks/useToast'

const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

export default function GradesPage() {
  const [grades, setGrades] = useState<Grade[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    subject_id: '', title: '', grade: '', weight: '1', graded_at: '', notes: '',
  })
  const { addToast } = useToast()

  const fetchData = async () => {
    try {
      const [gRes, sRes] = await Promise.all([
        api.get('/grades'),
        api.get('/subjects'),
      ])
      setGrades(gRes.data.data)
      setSubjects(sRes.data.data)
    } catch {
      addToast('Erro ao carregar dados', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const grouped = useMemo(() => {
    const map = new Map<string, { subject: Subject; grades: Grade[]; avg: number | null }>()
    subjects.forEach((s) => {
      map.set(s.id, { subject: s, grades: [], avg: s.weighted_avg ?? null })
    })
    grades.forEach((g) => {
      const entry = map.get(g.subject_id)
      if (entry) entry.grades.push(g)
    })
    return Array.from(map.values())
  }, [grades, subjects])

  const chartData = useMemo(() => {
    const dateMap = new Map<string, Record<string, number>>()
    grades.forEach((g) => {
      const d = g.graded_at?.slice(0, 10) || ''
      if (!d) return
      const entry = dateMap.get(d) || {}
      entry[g.subject_id] = Number(g.grade)
      dateMap.set(d, entry)
    })
    return Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({ date: format(parseISO(date), 'dd/MM', { locale: ptBR }), ...vals }))
  }, [grades])

  const handleSave = async () => {
    if (!form.subject_id || !form.title || !form.grade || !form.graded_at) {
      addToast('Preencha todos os campos obrigatórios', 'warning')
      return
    }
    setSaving(true)
    try {
      await api.post('/grades', {
        subject_id: form.subject_id,
        title: form.title,
        grade: parseFloat(form.grade),
        weight: parseFloat(form.weight) || 1,
        graded_at: form.graded_at,
        notes: form.notes || undefined,
      })
      addToast('Nota adicionada', 'success')
      setModalOpen(false)
      setForm({ subject_id: '', title: '', grade: '', weight: '1', graded_at: '', notes: '' })
      fetchData()
    } catch {
      addToast('Erro ao salvar nota', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/grades/${id}`)
      addToast('Nota removida', 'success')
      fetchData()
    } catch {
      addToast('Erro ao remover nota', 'error')
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((n) => (
          <div key={n} className="glass-card p-5 h-20 animate-pulse">
            <div className="h-4 w-48 bg-[var(--border)] rounded" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">Notas</h1>
        <Button variant="primary" icon={<Plus size={18} />} onClick={() => setModalOpen(true)}>
          Adicionar Nota
        </Button>
      </div>

      {subjects.length === 0 ? (
        <div className="glass-card p-8 text-center max-w-md mx-auto">
          <p className="text-4xl mb-4">📝</p>
          <p className="text-[var(--text-secondary)]">Cadastre matérias primeiro para adicionar notas.</p>
        </div>
      ) : (
        <>
          {chartData.length > 1 && (
            <motion.div variants={item} initial="hidden" animate="show" className="glass-card p-5 mb-6">
              <p className="label-caps mb-4">Evolução das Notas</p>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-card)', border: '1px solid var(--border)',
                      borderRadius: '12px', backdropFilter: 'blur(20px)',
                    }}
                  />
                  <Legend />
                  {subjects.map((s) => (
                    <Line
                      key={s.id} type="monotone" dataKey={s.id}
                      name={s.name} stroke={s.color} strokeWidth={2}
                      dot={{ r: 3 }} connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </motion.div>
          )}

          <motion.div variants={container} initial="hidden" animate="show" className="space-y-3">
            {grouped.map(({ subject, grades: sg, avg }) => (
              <motion.div key={subject.id} variants={item} className="glass-card overflow-hidden">
                <button
                  onClick={() => setExpanded(expanded === subject.id ? null : subject.id)}
                  className="w-full flex items-center justify-between p-5 text-left"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: subject.color }} />
                    <div>
                      <span className="font-display font-semibold text-[var(--text-primary)]">{subject.name}</span>
                      <span className="ml-3 text-xs text-[var(--text-muted)]">{sg.length} nota{sg.length !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="metric-number" style={{
                      fontSize: '1.8rem',
                      color: avg !== null ? (Number(avg) >= subject.min_grade ? 'var(--success)' : 'var(--danger)') : 'var(--text-muted)',
                    }}>
                      {avg !== null ? Number(avg).toFixed(1) : '—'}
                    </span>
                    <Badge variant={avg !== null ? (Number(avg) >= subject.min_grade ? 'success' : 'danger') : 'neutral'} size="sm">
                      {avg !== null ? (Number(avg) >= subject.min_grade ? 'Aprovado' : 'Abaixo') : 'Sem nota'}
                    </Badge>
                    <motion.div animate={{ rotate: expanded === subject.id ? 180 : 0 }} transition={{ duration: 0.2 }}>
                      <ChevronDown size={18} className="text-[var(--text-muted)]" />
                    </motion.div>
                  </div>
                </button>

                <AnimatePresence>
                  {expanded === subject.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-5 border-t border-[var(--border)]">
                        {sg.length === 0 ? (
                          <p className="text-sm text-[var(--text-muted)] py-4">Nenhuma nota registrada</p>
                        ) : (
                          <div className="space-y-2 mt-3">
                            {sg.map((g) => (
                              <div key={g.id} className="flex items-center justify-between py-2 border-b border-[var(--border)] last:border-0">
                                <div>
                                  <p className="text-sm font-medium text-[var(--text-primary)]">{g.title}</p>
                                  <p className="text-xs text-[var(--text-muted)]">
                                    Peso: {g.weight} | {g.graded_at ? format(parseISO(g.graded_at), "dd 'de' MMM yyyy", { locale: ptBR }) : ''}
                                  </p>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="font-mono font-medium text-lg" style={{
                                    color: Number(g.grade) >= subject.min_grade ? 'var(--success)' : 'var(--danger)',
                                  }}>
                                    {Number(g.grade).toFixed(1)}
                                  </span>
                                  <button onClick={() => handleDelete(g.id)} className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors">
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </motion.div>
        </>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Adicionar Nota">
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
            <label className="label-caps block mb-1">Título *</label>
            <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              placeholder="Ex: Prova 1"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-caps block mb-1">Nota *</label>
              <input type="number" min="0" max="100" step="0.1" value={form.grade}
                onChange={(e) => setForm((p) => ({ ...p, grade: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label className="label-caps block mb-1">Peso</label>
              <input type="number" min="0.1" step="0.1" value={form.weight}
                onChange={(e) => setForm((p) => ({ ...p, weight: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label className="label-caps block mb-1">Data *</label>
              <input type="date" value={form.graded_at}
                onChange={(e) => setForm((p) => ({ ...p, graded_at: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
          </div>
          <div>
            <label className="label-caps block mb-1">Observações</label>
            <textarea value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-none h-20"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>Adicionar</Button>
        </div>
      </Modal>
    </>
  )
}
