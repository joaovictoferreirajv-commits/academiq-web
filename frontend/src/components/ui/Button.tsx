import { ButtonHTMLAttributes, ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: ReactNode
}

const sizeClasses = {
  sm: 'px-3 py-1.5 text-sm rounded-lg gap-1.5',
  md: 'px-5 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-7 py-3 text-base rounded-xl gap-2.5',
}

const variantClasses = {
  primary: 'btn-primary text-white font-medium',
  secondary:
    'glass-card border border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors',
  ghost:
    'bg-transparent text-[var(--text-secondary)] hover:bg-white/5 transition-colors rounded-xl',
  danger:
    'bg-[var(--danger)] text-white font-medium hover:brightness-110 transition-all rounded-xl',
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  disabled,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      className={`
        relative inline-flex items-center justify-center overflow-hidden
        ${sizeClasses[size]}
        ${variantClasses[variant]}
        ${disabled || loading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}
        ${className}
      `}
      disabled={disabled || loading}
      {...(props as object)}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : icon ? (
        <span className="flex-shrink-0">{icon}</span>
      ) : null}
      {children && <span>{children}</span>}
    </motion.button>
  )
}
