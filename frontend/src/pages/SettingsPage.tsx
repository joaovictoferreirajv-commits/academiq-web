import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Sun, Moon, LogOut, Plus, Trash2, Bell, BellOff } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import { useAuthStore } from '../store/authStore'
import { useThemeStore } from '../store/themeStore'
import type { Semester } from '../types'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import { useToast } from '../hooks/useToast'

const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

export default function SettingsPage() {
  const { user, updateProfile, logout } = useAuthStore()
  const { theme, toggleTheme } = useThemeStore()
  const navigate = useNavigate()
  const { addToast } = useToast()

  const [profile, setProfile] = useState({
    name: user?.name || '',
    institution: user?.institution || '',
    course: user?.course || '',
  })
  const [savingProfile, setSavingProfile] = useState(false)

  const [semesters, setSemesters] = useState<Semester[]>([])
  const [semesterModal, setSemesterModal] = useState(false)
  const [editSemester, setEditSemester] = useState<Semester | null>(null)
  const [semForm, setSemForm] = useState({ name: '', start_date: '', end_date: '', is_current: false })
  const [savingSemester, setSavingSemester] = useState(false)

  const [logoutModal, setLogoutModal] = useState(false)
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(
    'Notification' in window ? Notification.permission : 'denied'
  )

  const handleRequestNotifications = useCallback(async () => {
    if (!('Notification' in window)) {
      addToast('Seu navegador não suporta notificações', 'warning')
      return
    }
    const perm = await Notification.requestPermission()
    setNotifPermission(perm)
    if (perm === 'granted') {
      addToast('Notificações ativadas!', 'success')
    } else if (perm === 'denied') {
      addToast('Permissão de notificação negada', 'warning')
    }
  }, [addToast])

  useEffect(() => {
    if (user) {
      setProfile({ name: user.name, institution: user.institution || '', course: user.course || '' })
    }
  }, [user])

  useEffect(() => {
    api.get('/semesters').then((res) => setSemesters(res.data.data)).catch(() => {})
  }, [])

  const handleSaveProfile = async () => {
    if (!profile.name) {
      addToast('Nome é obrigatório', 'warning')
      return
    }
    setSavingProfile(true)
    try {
      await updateProfile(profile)
      addToast('Perfil atualizado', 'success')
    } catch {
      addToast('Erro ao atualizar perfil', 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const openSemesterCreate = () => {
    setEditSemester(null)
    setSemForm({ name: '', start_date: '', end_date: '', is_current: false })
    setSemesterModal(true)
  }

  const openSemesterEdit = (s: Semester) => {
    setEditSemester(s)
    setSemForm({
      name: s.name,
      start_date: s.start_date?.slice(0, 10) || '',
      end_date: s.end_date?.slice(0, 10) || '',
      is_current: s.is_current,
    })
    setSemesterModal(true)
  }

  const handleSaveSemester = async () => {
    if (!semForm.name || !semForm.start_date || !semForm.end_date) {
      addToast('Preencha todos os campos', 'warning')
      return
    }
    setSavingSemester(true)
    try {
      if (editSemester) {
        await api.put(`/semesters/${editSemester.id}`, semForm)
        addToast('Semestre atualizado', 'success')
      } else {
        await api.post('/semesters', semForm)
        addToast('Semestre criado', 'success')
      }
      setSemesterModal(false)
      const res = await api.get('/semesters')
      setSemesters(res.data.data)
    } catch {
      addToast('Erro ao salvar semestre', 'error')
    } finally {
      setSavingSemester(false)
    }
  }

  const handleDeleteSemester = async (id: string) => {
    try {
      await api.delete(`/semesters/${id}`)
      addToast('Semestre removido', 'success')
      const res = await api.get('/semesters')
      setSemesters(res.data.data)
    } catch {
      addToast('Erro ao remover semestre', 'error')
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const inputClass = "w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] mb-6">Configurações</h1>

      <motion.div variants={container} initial="hidden" animate="show" className="space-y-6 max-w-2xl">
        {/* Profile */}
        <motion.div variants={item} className="glass-card p-6">
          <h2 className="font-display font-semibold text-[var(--text-primary)] mb-4">Perfil</h2>
          <div className="space-y-4">
            <div>
              <label className="label-caps block mb-1">Nome</label>
              <input value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="label-caps block mb-1">Email</label>
              <input value={user?.email || ''} readOnly
                className={`${inputClass} opacity-50 cursor-not-allowed`}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-caps block mb-1">Instituição</label>
                <input value={profile.institution} onChange={(e) => setProfile((p) => ({ ...p, institution: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="label-caps block mb-1">Curso</label>
                <input value={profile.course} onChange={(e) => setProfile((p) => ({ ...p, course: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" loading={savingProfile} onClick={handleSaveProfile}>
                Salvar
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Appearance */}
        <motion.div variants={item} className="glass-card p-6">
          <h2 className="font-display font-semibold text-[var(--text-primary)] mb-4">Aparência</h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[var(--text-primary)]">Tema</p>
              <p className="text-xs text-[var(--text-muted)]">
                {theme === 'light' ? 'Modo claro ativado' : 'Modo escuro ativado'}
              </p>
            </div>
            <button
              onClick={toggleTheme}
              className="relative w-16 h-8 rounded-full transition-colors duration-300"
              style={{
                backgroundColor: theme === 'dark' ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <motion.div
                className="absolute top-1 w-6 h-6 rounded-full bg-white flex items-center justify-center shadow-md"
                animate={{ left: theme === 'dark' ? '2rem' : '0.25rem' }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              >
                {theme === 'dark' ? <Moon size={14} className="text-[var(--accent)]" /> : <Sun size={14} className="text-amber-500" />}
              </motion.div>
            </button>
          </div>
        </motion.div>

        {/* Notifications */}
        <motion.div variants={item} className="glass-card p-6">
          <h2 className="font-display font-semibold text-[var(--text-primary)] mb-4">Notificações</h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[var(--text-primary)]">Alertas de avaliações</p>
              <p className="text-xs text-[var(--text-muted)]">
                {notifPermission === 'granted'
                  ? 'Notificações ativadas'
                  : notifPermission === 'denied'
                    ? 'Permissão negada pelo navegador'
                    : 'Receba alertas de provas e trabalhos próximos'}
              </p>
            </div>
            {notifPermission === 'granted' ? (
              <div className="flex items-center gap-2 text-[var(--success)]">
                <Bell size={18} />
                <span className="text-sm font-medium">Ativo</span>
              </div>
            ) : (
              <Button
                variant={notifPermission === 'denied' ? 'ghost' : 'primary'}
                size="sm"
                icon={notifPermission === 'denied' ? <BellOff size={16} /> : <Bell size={16} />}
                onClick={handleRequestNotifications}
                disabled={notifPermission === 'denied'}
              >
                {notifPermission === 'denied' ? 'Bloqueado' : 'Ativar'}
              </Button>
            )}
          </div>
        </motion.div>

        {/* Semesters */}
        <motion.div variants={item} className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-[var(--text-primary)]">Semestres</h2>
            <Button variant="ghost" size="sm" icon={<Plus size={16} />} onClick={openSemesterCreate}>
              Novo
            </Button>
          </div>
          {semesters.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nenhum semestre cadastrado</p>
          ) : (
            <div className="space-y-2">
              {semesters.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2 border-b border-[var(--border)] last:border-0">
                  <div className="cursor-pointer" onClick={() => openSemesterEdit(s)}>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {s.name}
                      {s.is_current && (
                        <span className="ml-2 px-1.5 py-0.5 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-[10px] font-medium">
                          Atual
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {s.start_date?.slice(0, 10)} — {s.end_date?.slice(0, 10)}
                    </p>
                  </div>
                  <button onClick={() => handleDeleteSemester(s.id)}
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Account */}
        <motion.div variants={item} className="glass-card p-6">
          <h2 className="font-display font-semibold text-[var(--text-primary)] mb-4">Conta</h2>
          <Button variant="danger" icon={<LogOut size={18} />} onClick={() => setLogoutModal(true)}>
            Sair da conta
          </Button>
        </motion.div>
      </motion.div>

      {/* Semester Modal */}
      <Modal isOpen={semesterModal} onClose={() => setSemesterModal(false)}
        title={editSemester ? 'Editar Semestre' : 'Novo Semestre'}>
        <div className="space-y-4">
          <div>
            <label className="label-caps block mb-1">Nome *</label>
            <input value={semForm.name} onChange={(e) => setSemForm((p) => ({ ...p, name: e.target.value }))}
              className={inputClass} placeholder="Ex: 2026.1"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-caps block mb-1">Início *</label>
              <input type="date" value={semForm.start_date}
                onChange={(e) => setSemForm((p) => ({ ...p, start_date: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="label-caps block mb-1">Fim *</label>
              <input type="date" value={semForm.end_date}
                onChange={(e) => setSemForm((p) => ({ ...p, end_date: e.target.value }))}
                className={inputClass}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={semForm.is_current}
              onChange={(e) => setSemForm((p) => ({ ...p, is_current: e.target.checked }))}
              className="rounded"
            />
            <span className="text-sm text-[var(--text-secondary)]">Semestre atual</span>
          </label>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="ghost" onClick={() => setSemesterModal(false)}>Cancelar</Button>
          <Button variant="primary" loading={savingSemester} onClick={handleSaveSemester}>
            {editSemester ? 'Salvar' : 'Criar'}
          </Button>
        </div>
      </Modal>

      {/* Logout confirmation */}
      <Modal isOpen={logoutModal} onClose={() => setLogoutModal(false)} title="Confirmar saída">
        <p className="text-sm text-[var(--text-secondary)] mb-6">Tem certeza que deseja sair da sua conta?</p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setLogoutModal(false)}>Cancelar</Button>
          <Button variant="danger" onClick={handleLogout}>Sair</Button>
        </div>
      </Modal>
    </>
  )
}
