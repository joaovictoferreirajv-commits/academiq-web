import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import MeshBackground from '../../components/mesh/MeshBackground'
import InteractiveAvatar from './InteractiveAvatar'

export default function LoginPage() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password, rememberMe)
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
        msg = 'Erro ao fazer login'
      }
      console.error('Login error:', err)
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <MeshBackground />

      <div className="relative z-10 flex w-full max-w-4xl flex-col items-center gap-8 lg:flex-row lg:gap-12">
        {/* Avatar */}
        <div className="flex w-full max-w-[320px] justify-center lg:max-w-[400px]">
          <InteractiveAvatar />
        </div>

        {/* Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="glass-card w-full max-w-md p-8"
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
            Entrar na conta
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Bem-vindo de volta!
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
            {/* Email */}
            <div className="relative">
              <Mail size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] py-3 pl-11 pr-4 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] backdrop-blur-[12px] outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-glow)]"
              />
            </div>

            {/* Password */}
            <div className="relative">
              <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type={showPw ? 'text' : 'password'}
                placeholder="Senha"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] py-3 pl-11 pr-11 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] backdrop-blur-[12px] outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-glow)]"
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {/* Remember me — custom glass checkbox */}
            <button
              type="button"
              onClick={() => setRememberMe(!rememberMe)}
              className="flex items-center gap-3 py-1"
            >
              <div
                className={`
                  flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-200
                  ${
                    rememberMe
                      ? 'border-[var(--accent)] bg-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--bg-card)] backdrop-blur-sm'
                  }
                `}
              >
                <AnimatePresence>
                  {rememberMe && (
                    <motion.svg
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      fill="none"
                    >
                      <path d="M2.5 6L5 8.5L9.5 3.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </motion.svg>
                  )}
                </AnimatePresence>
              </div>
              <span className="text-sm text-[var(--text-secondary)]">Manter conectado</span>
            </button>

            {/* Submit */}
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
                  Entrando...
                </span>
              ) : (
                'Entrar'
              )}
            </motion.button>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--border)]" />
            <span className="text-xs text-[var(--text-muted)]">ou</span>
            <div className="h-px flex-1 bg-[var(--border)]" />
          </div>

          {/* Register link */}
          <p className="text-center text-sm text-[var(--text-secondary)]">
            Não tem uma conta?{' '}
            <Link to="/register" className="font-medium text-[var(--accent)] hover:underline">
              Criar conta
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  )
}
