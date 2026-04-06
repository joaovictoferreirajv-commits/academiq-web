import { ReactNode } from 'react'
import { motion } from 'framer-motion'

interface CardProps {
  className?: string
  children: ReactNode
  hover?: boolean
}

export default function Card({ className = '', children, hover = false }: CardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      whileHover={hover ? { y: -2, boxShadow: '0 12px 40px var(--shadow-color)' } : undefined}
      className={`glass-card p-5 ${className}`}
    >
      {children}
    </motion.div>
  )
}
