import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { User, Mail, Lock, Building2, GraduationCap } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import MeshBackground from '../../components/mesh/MeshBackground'

export default function RegisterPage() {
  const navigate = useNavigate()
  const register = useAuthStore((s) => s.register)

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    institution: '',
    course: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function set(field: string) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')

    if (form.password !== form.confirmPassword) {
      setError('As senhas não coincidem')
      return
    }
    if (form.password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres')
      return
    }

    setLoading(true)
    try {
      await register({
        name: form.name,
        email: form.email,
        password: form.password,
        institution: form.institution || undefined,
        course: form.course || undefined,
      })
      navigate('/', { replace: true })
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string }, status?: number }, message?: string }
      let msg: string
      if (axiosErr?.response?.data?.error) {
        msg = axiosErr.response.data.error
      } else if (axiosErr?.response?.status) {
        msg = `Erro do servidor (${axiosErr.response.status})`
      } else if (axiosErr?.message) {
        msg = `Erro de conexão: ${axiosErr.message}`
      } else {
        msg = 'Erro ao criar conta'
      }
      console.error('Register error:', err)
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] py-3 pl-11 pr-4 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] backdrop-blur-[12px] outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-glow)]'

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <MeshBackground />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="glass-card relative z-10 w-full max-w-md p-8"
      >
        {/* Logo */}
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#38BDF8] to-[#818CF8] font-display text-lg font-bold text-white">
            AQ
          </div>
          <span className="font-display text-xl font-bold text-[var(--text-primary)]">
            AcademiQ
          </span>
        </div>

        <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
          Criar conta
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Comece a organizar sua vida acadêmica
        </p>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 rounded-xl border border-[var(--danger)]/20 bg-[var(--danger)]/10 px-4 py-2.5 text-sm text-[var(--danger)]"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="relative">
            <User size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input type="text" placeholder="Nome completo" value={form.name} onChange={set('name')} required className={inputClass} />
          </div>

          <div className="relative">
            <Mail size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input type="email" placeholder="Email" value={form.email} onChange={set('email')} required className={inputClass} />
          </div>

          <div className="relative">
            <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input type="password" placeholder="Senha" value={form.password} onChange={set('password')} required className={inputClass} />
          </div>

          <div className="relative">
            <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input type="password" placeholder="Confirmar senha" value={form.confirmPassword} onChange={set('confirmPassword')} required className={inputClass} />
          </div>

          <div className="relative">
            <Building2 size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input type="text" placeholder="Instituição (opcional)" value={form.institution} onChange={set('institution')} className={inputClass} />
          </div>

          <div className="relative">
            <GraduationCap size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input type="text" placeholder="Curso (opcional)" value={form.course} onChange={set('course')} className={inputClass} />
          </div>

          <motion.button
            type="submit"
            disabled={loading}
            whileTap={{ scale: 0.97 }}
            className={`btn-primary w-full py-3 text-center font-semibold ${loading ? 'opacity-60 pointer-events-none' : ''}`}
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                  <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-75" />
                </svg>
                Criando conta...
              </span>
            ) : (
              'Criar conta'
            )}
          </motion.button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-[var(--border)]" />
          <span className="text-xs text-[var(--text-muted)]">ou</span>
          <div className="h-px flex-1 bg-[var(--border)]" />
        </div>

        <p className="text-center text-sm text-[var(--text-secondary)]">
          Já tem uma conta?{' '}
          <Link to="/login" className="font-medium text-[var(--accent)] hover:underline">
            Entrar
          </Link>
        </p>
      </motion.div>
    </div>
  )
}
