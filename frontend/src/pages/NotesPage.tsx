import { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Plus, Pin, Search, Trash2, X } from 'lucide-react'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import api from '../services/api'
import type { Note, Subject } from '../types'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import { useToast } from '../hooks/useToast'

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } }
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

export default function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterSubject, setFilterSubject] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editNote, setEditNote] = useState<Note | null>(null)
  const [saving, setSaving] = useState(false)
  const [tagInput, setTagInput] = useState('')
  const [form, setForm] = useState({
    title: '', content: '', subject_id: '', tags: [] as string[], is_pinned: false,
  })
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const { addToast } = useToast()

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (search) params.set('q', search)
      if (filterSubject) params.set('subject_id', filterSubject)
      const [nRes, sRes] = await Promise.all([
        api.get(`/notes?${params}`),
        api.get('/subjects'),
      ])
      setNotes(nRes.data.data)
      setSubjects(sRes.data.data)
    } catch {
      addToast('Erro ao carregar anotações', 'error')
    } finally {
      setLoading(false)
    }
  }, [search, filterSubject, addToast])

  useEffect(() => { fetchData() }, [fetchData])

  const openCreate = () => {
    setEditNote(null)
    setForm({ title: '', content: '', subject_id: '', tags: [], is_pinned: false })
    setTagInput('')
    setModalOpen(true)
  }

  const openEdit = (n: Note) => {
    setEditNote(n)
    setForm({
      title: n.title, content: n.content || '',
      subject_id: n.subject_id || '', tags: n.tags || [],
      is_pinned: n.is_pinned,
    })
    setTagInput('')
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!form.title) {
      addToast('Título é obrigatório', 'warning')
      return
    }
    setSaving(true)
    try {
      const payload = {
        title: form.title,
        content: form.content || undefined,
        subject_id: form.subject_id || undefined,
        tags: form.tags.length > 0 ? form.tags : undefined,
        is_pinned: form.is_pinned,
      }
      if (editNote) {
        await api.put(`/notes/${editNote.id}`, payload)
        addToast('Nota atualizada', 'success')
      } else {
        await api.post('/notes', payload)
        addToast('Nota criada', 'success')
      }
      setModalOpen(false)
      fetchData()
    } catch {
      addToast('Erro ao salvar nota', 'error')
    } finally {
      setSaving(false)
    }
  }

  const togglePin = async (n: Note) => {
    try {
      await api.put(`/notes/${n.id}`, { is_pinned: !n.is_pinned })
      fetchData()
    } catch {
      addToast('Erro ao atualizar nota', 'error')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/notes/${id}`)
      addToast('Nota removida', 'success')
      setConfirmDelete(null)
      fetchData()
    } catch {
      addToast('Erro ao remover nota', 'error')
    }
  }

  const addTag = () => {
    const tag = tagInput.trim()
    if (tag && !form.tags.includes(tag)) {
      setForm((p) => ({ ...p, tags: [...p.tags, tag] }))
      setTagInput('')
    }
  }

  const removeTag = (tag: string) => {
    setForm((p) => ({ ...p, tags: p.tags.filter((t) => t !== tag) }))
  }

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="glass-card p-5 h-36 animate-pulse">
            <div className="h-4 w-32 bg-[var(--border)] rounded mb-3" />
            <div className="h-3 w-full bg-[var(--border)] rounded mb-2" />
            <div className="h-3 w-2/3 bg-[var(--border)] rounded" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">Anotações</h1>
        <Button variant="primary" icon={<Plus size={18} />} onClick={openCreate}>
          Nova Nota
        </Button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar notas..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>
        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        >
          <option value="">Todas as matérias</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      {notes.length === 0 ? (
        <div className="glass-card p-8 text-center max-w-md mx-auto">
          <p className="text-4xl mb-4">📝</p>
          <p className="text-[var(--text-secondary)] mb-4">
            {search || filterSubject ? 'Nenhuma nota encontrada' : 'Nenhuma anotação ainda'}
          </p>
          {!search && !filterSubject && (
            <Button variant="primary" onClick={openCreate}>Criar primeira nota</Button>
          )}
        </div>
      ) : (
        <motion.div
          variants={container} initial="hidden" animate="show"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {notes.map((n) => (
            <motion.div
              key={n.id} variants={item}
              className="glass-card p-5 cursor-pointer hover:border-[var(--accent)] transition-colors relative group"
              onClick={() => openEdit(n)}
            >
              {n.is_pinned && (
                <Pin size={14} className="absolute top-3 right-3 text-[var(--accent)]" />
              )}
              <h3 className="font-display font-semibold text-sm text-[var(--text-primary)] mb-1 pr-6">
                {n.title}
              </h3>
              {n.content && (
                <p className="text-xs text-[var(--text-secondary)] line-clamp-3 mb-2">
                  {n.content}
                </p>
              )}
              {n.tags && n.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {n.tags.map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-[10px] font-medium">
                      {t}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-[10px] text-[var(--text-muted)]">
                {formatDistanceToNow(parseISO(n.updated_at), { addSuffix: true, locale: ptBR })}
              </p>

              {/* Hover actions */}
              <div className="absolute top-3 right-3 hidden group-hover:flex gap-1">
                <button
                  onClick={(e) => { e.stopPropagation(); togglePin(n) }}
                  className={`p-1 rounded-md hover:bg-[var(--bg-primary)] ${n.is_pinned ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}
                >
                  <Pin size={14} />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); setConfirmDelete(n.id) }}
                  className="p-1 rounded-md hover:bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--danger)]"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Create/Edit Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editNote ? 'Editar Nota' : 'Nova Nota'}>
        <div className="space-y-4">
          <div>
            <label className="label-caps block mb-1">Título *</label>
            <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
          <div>
            <label className="label-caps block mb-1">Matéria</label>
            <select value={form.subject_id} onChange={(e) => setForm((p) => ({ ...p, subject_id: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value="">Nenhuma</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label-caps block mb-1">Conteúdo</label>
            <textarea value={form.content} onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-none h-32"
            />
          </div>
          <div>
            <label className="label-caps block mb-1">Tags</label>
            <div className="flex gap-2 mb-2 flex-wrap">
              {form.tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-xs">
                  {t}
                  <button onClick={() => removeTag(t)}><X size={12} /></button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }}
                placeholder="Adicionar tag..."
                className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
              <Button variant="ghost" size="sm" onClick={addTag}>+</Button>
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.is_pinned}
              onChange={(e) => setForm((p) => ({ ...p, is_pinned: e.target.checked }))}
              className="rounded"
            />
            <span className="text-sm text-[var(--text-secondary)]">Fixar nota</span>
          </label>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>
            {editNote ? 'Salvar' : 'Criar'}
          </Button>
        </div>
      </Modal>

      <Modal isOpen={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Confirmar exclusão">
        <p className="text-sm text-[var(--text-secondary)] mb-6">Tem certeza que deseja excluir esta nota?</p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirmDelete(null)}>Cancelar</Button>
          <Button variant="danger" onClick={() => confirmDelete && handleDelete(confirmDelete)}>Excluir</Button>
        </div>
      </Modal>
    </>
  )
}
