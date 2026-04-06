import { InputHTMLAttributes, ReactNode, useId, useState } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  icon?: ReactNode
}

export default function Input({
  label,
  error,
  icon,
  className = '',
  ...props
}: InputProps) {
  const id = useId()
  const [focused, setFocused] = useState(false)
  const hasValue = !!props.value || !!props.defaultValue

  return (
    <div className={`relative ${className}`}>
      {icon && (
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
          {icon}
        </span>
      )}

      <input
        id={id}
        className={`
          peer w-full rounded-2xl border bg-[var(--bg-card)] px-4 py-3
          text-[var(--text-primary)] placeholder-transparent
          backdrop-blur-[12px] transition-all duration-200 outline-none
          ${icon ? 'pl-11' : ''}
          ${
            error
              ? 'border-[var(--danger)] focus:ring-2 focus:ring-[var(--danger)]/20'
              : `border-[var(--border)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-glow)]`
          }
        `}
        placeholder={label || ' '}
        onFocus={(e) => {
          setFocused(true)
          props.onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          props.onBlur?.(e)
        }}
        {...props}
      />

      {label && (
        <label
          htmlFor={id}
          className={`
            pointer-events-none absolute left-${icon ? '11' : '4'} transition-all duration-200
            ${
              focused || hasValue
                ? '-top-2.5 text-xs bg-[var(--bg-primary)] px-1.5 rounded'
                : 'top-3 text-sm'
            }
            ${
              error
                ? 'text-[var(--danger)]'
                : focused
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)]'
            }
          `}
        >
          {label}
        </label>
      )}

      {error && (
        <p className="mt-1.5 text-xs text-[var(--danger)]">{error}</p>
      )}
    </div>
  )
}
