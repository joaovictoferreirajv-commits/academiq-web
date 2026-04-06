import { useEffect, useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Upload, Download, Trash2, FileText, Image, File, ChevronDown } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import api from '../services/api'
import type { FileRecord, Subject } from '../types'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import { useToast } from '../hooks/useToast'

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } }
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

function getFileIcon(type: string) {
  if (type?.startsWith('image/')) return <Image size={20} className="text-[var(--accent)]" />
  if (type?.includes('pdf')) return <FileText size={20} className="text-[var(--danger)]" />
  return <File size={20} className="text-[var(--text-muted)]" />
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function FilesPage() {
  const [files, setFiles] = useState<FileRecord[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [uploadSubject, setUploadSubject] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const { addToast } = useToast()

  const fetchData = async () => {
    try {
      const [fRes, sRes] = await Promise.all([
        api.get('/files'),
        api.get('/subjects'),
      ])
      setFiles(fRes.data.data)
      setSubjects(sRes.data.data)
    } catch {
      addToast('Erro ao carregar arquivos', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const grouped = useMemo(() => {
    const map = new Map<string, { name: string; files: FileRecord[] }>()
    map.set('none', { name: 'Sem matéria', files: [] })
    subjects.forEach((s) => map.set(s.id, { name: s.name, files: [] }))
    files.forEach((f) => {
      const key = f.subject_id || 'none'
      const entry = map.get(key)
      if (entry) entry.files.push(f)
      else map.get('none')!.files.push(f)
    })
    return Array.from(map.entries()).filter(([, v]) => v.files.length > 0)
  }, [files, subjects])

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setUploading(true)
    try {
      for (const file of Array.from(fileList)) {
        const formData = new FormData()
        formData.append('file', file)
        if (uploadSubject) formData.append('subject_id', uploadSubject)
        await api.post('/files/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      }
      addToast('Arquivo(s) enviado(s)', 'success')
      setModalOpen(false)
      fetchData()
    } catch {
      addToast('Erro ao enviar arquivo', 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleDownload = async (f: FileRecord) => {
    try {
      const res = await api.get(`/files/${f.id}/download`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = f.name
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      addToast('Erro ao baixar arquivo', 'error')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/files/${id}`)
      addToast('Arquivo removido', 'success')
      setConfirmDelete(null)
      fetchData()
    } catch {
      addToast('Erro ao remover arquivo', 'error')
    }
  }

  const toggleCollapse = (key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((n) => (
          <div key={n} className="glass-card p-5 h-32 animate-pulse">
            <div className="h-4 w-32 bg-[var(--border)] rounded mb-4" />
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
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">Arquivos</h1>
        <Button variant="primary" icon={<Upload size={18} />} onClick={() => setModalOpen(true)}>
          Upload
        </Button>
      </div>

      {files.length === 0 ? (
        <div className="glass-card p-8 text-center max-w-md mx-auto">
          <p className="text-4xl mb-4">📁</p>
          <p className="text-[var(--text-secondary)] mb-4">Nenhum arquivo enviado</p>
          <Button variant="primary" onClick={() => setModalOpen(true)}>Enviar primeiro arquivo</Button>
        </div>
      ) : (
        <motion.div variants={container} initial="hidden" animate="show" className="space-y-4">
          {grouped.map(([key, { name, files: groupFiles }]) => (
            <motion.div key={key} variants={item} className="glass-card overflow-hidden">
              <button
                onClick={() => toggleCollapse(key)}
                className="w-full flex items-center justify-between p-4 text-left"
              >
                <span className="font-display font-semibold text-sm text-[var(--text-primary)]">
                  {name} <span className="text-[var(--text-muted)] font-normal">({groupFiles.length})</span>
                </span>
                <motion.div animate={{ rotate: collapsed.has(key) ? -90 : 0 }} transition={{ duration: 0.2 }}>
                  <ChevronDown size={16} className="text-[var(--text-muted)]" />
                </motion.div>
              </button>

              {!collapsed.has(key) && (
                <div className="px-4 pb-4 space-y-2">
                  {groupFiles.map((f) => (
                    <div key={f.id} className="flex items-center justify-between py-2 border-b border-[var(--border)] last:border-0">
                      <div className="flex items-center gap-3 min-w-0">
                        {getFileIcon(f.file_type)}
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{f.name}</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {formatSize(f.file_size)} | {f.created_at ? format(parseISO(f.created_at), "dd/MM/yyyy", { locale: ptBR }) : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => handleDownload(f)}
                          className="p-1.5 rounded-lg hover:bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors">
                          <Download size={16} />
                        </button>
                        <button onClick={() => setConfirmDelete(f.id)}
                          className="p-1.5 rounded-lg hover:bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Upload Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Upload de Arquivo">
        <div className="space-y-4">
          <div>
            <label className="label-caps block mb-1">Matéria (opcional)</label>
            <select value={uploadSubject} onChange={(e) => setUploadSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value="">Nenhuma</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <label className="block cursor-pointer">
            <div className="border-2 border-dashed border-[var(--border)] rounded-2xl p-8 text-center hover:border-[var(--accent)] transition-colors">
              <Upload size={32} className="mx-auto mb-3 text-[var(--text-muted)]" />
              <p className="text-sm text-[var(--text-secondary)] mb-1">
                {uploading ? 'Enviando...' : 'Clique para selecionar ou arraste arquivos'}
              </p>
              <p className="text-xs text-[var(--text-muted)]">Máximo 50MB por arquivo</p>
            </div>
            <input type="file" multiple className="hidden"
              onChange={(e) => handleUpload(e.target.files)}
              disabled={uploading}
            />
          </label>
        </div>
      </Modal>

      <Modal isOpen={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Confirmar exclusão">
        <p className="text-sm text-[var(--text-secondary)] mb-6">Tem certeza que deseja excluir este arquivo?</p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirmDelete(null)}>Cancelar</Button>
          <Button variant="danger" onClick={() => confirmDelete && handleDelete(confirmDelete)}>Excluir</Button>
        </div>
      </Modal>
    </>
  )
}
