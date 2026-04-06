import { ReactNode } from 'react'

interface BadgeProps {
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral'
  size?: 'sm' | 'md'
  children: ReactNode
}

const variantStyles: Record<string, string> = {
  success: 'bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/20',
  warning: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/20',
  danger: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/20',
  info: 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/20',
  neutral: 'bg-[var(--text-muted)]/10 text-[var(--text-secondary)] border-[var(--border)]',
}

const sizeStyles = {
  sm: 'px-2 py-0.5 text-[0.65rem]',
  md: 'px-2.5 py-1 text-xs',
}

export default function Badge({ variant = 'neutral', size = 'sm', children }: BadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center rounded-full border font-medium
        ${variantStyles[variant]}
        ${sizeStyles[size]}
      `}
    >
      {children}
    </span>
  )
}
