import { useEffect, useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Area, AreaChart,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import api from '../services/api'
import type { Subject, Grade, Assessment } from '../types'
import { useToast } from '../hooks/useToast'

const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

const PIE_COLORS = ['#38BDF8', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#EC4899']

const tooltipStyle = {
  background: 'var(--bg-card)', border: '1px solid var(--border)',
  borderRadius: '12px', backdropFilter: 'blur(20px)',
}

export default function ReportsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [loading, setLoading] = useState(true)
  const { addToast } = useToast()

  useEffect(() => {
    const fetch = async () => {
      try {
        const [sRes, gRes, aRes] = await Promise.all([
          api.get('/subjects'),
          api.get('/grades'),
          api.get('/assessments'),
        ])
        setSubjects(sRes.data.data)
        setGrades(gRes.data.data)
        setAssessments(aRes.data.data)
      } catch {
        addToast('Erro ao carregar relatórios', 'error')
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [addToast])

  // Attendance bar chart
  const attendanceData = useMemo(() =>
    subjects.map((s) => ({
      name: s.name.length > 12 ? s.name.slice(0, 12) + '...' : s.name,
      frequência: Math.round(Number(s.attendance_percent) || 0),
      fill: s.color,
    })),
  [subjects])

  // Grade evolution (area chart)
  const gradeEvolution = useMemo(() => {
    const byMonth = new Map<string, { sum: number; count: number }>()
    grades.forEach((g) => {
      const month = g.graded_at?.slice(0, 7)
      if (!month) return
      const entry = byMonth.get(month) || { sum: 0, count: 0 }
      entry.sum += Number(g.grade)
      entry.count++
      byMonth.set(month, entry)
    })
    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, { sum, count }]) => ({
        month: month.slice(5) + '/' + month.slice(2, 4),
        média: Number((sum / count).toFixed(1)),
      }))
  }, [grades])

  // Assessment type distribution
  const typeDistribution = useMemo(() => {
    const map = new Map<string, number>()
    assessments.forEach((a) => {
      const type = a.type || 'other'
      map.set(type, (map.get(type) || 0) + 1)
    })
    const labels: Record<string, string> = {
      exam: 'Provas', assignment: 'Trabalhos', seminar: 'Seminários',
      project: 'Projetos', other: 'Outros',
    }
    return Array.from(map.entries()).map(([type, count]) => ({
      name: labels[type] || type, value: count,
    }))
  }, [assessments])

  // Summary cards
  const summary = useMemo(() => {
    const totalHours = subjects.reduce((sum, s) => sum + s.workload_hours, 0)
    const avgs = subjects
      .filter((s) => s.weighted_avg !== null && s.weighted_avg !== undefined)
      .map((s) => ({ name: s.name, avg: Number(s.weighted_avg) }))
    const overallAvg = avgs.length > 0
      ? avgs.reduce((sum, s) => sum + s.avg, 0) / avgs.length
      : null
    const best = avgs.length > 0 ? avgs.reduce((a, b) => (a.avg > b.avg ? a : b)) : null
    const worst = avgs.length > 0 ? avgs.reduce((a, b) => (a.avg < b.avg ? a : b)) : null
    return { totalHours, overallAvg, best, worst }
  }, [subjects])

  const hasData = subjects.length > 0

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="glass-card p-5 h-24 animate-pulse">
            <div className="h-3 w-20 bg-[var(--border)] rounded mb-3" />
            <div className="h-8 w-16 bg-[var(--border)] rounded" />
          </div>
        ))}
      </div>
    )
  }

  if (!hasData) {
    return (
      <div className="glass-card p-8 text-center max-w-md mx-auto mt-12">
        <p className="text-4xl mb-4">📊</p>
        <p className="text-[var(--text-secondary)]">Cadastre matérias e notas para ver relatórios.</p>
      </div>
    )
  }

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] mb-6">Relatórios</h1>

      <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
        {/* Summary cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <motion.div variants={item} className="glass-card p-5">
            <p className="label-caps">Carga Horária Total</p>
            <p className="metric-number" style={{ fontSize: '2.5rem' }}>{summary.totalHours}h</p>
          </motion.div>
          <motion.div variants={item} className="glass-card p-5">
            <p className="label-caps">Média Geral</p>
            <p className="metric-number" style={{
              fontSize: '2.5rem',
              color: summary.overallAvg !== null
                ? (summary.overallAvg >= 60 ? 'var(--success)' : 'var(--danger)')
                : 'var(--text-muted)',
            }}>
              {summary.overallAvg !== null ? summary.overallAvg.toFixed(1) : '—'}
            </p>
          </motion.div>
          <motion.div variants={item} className="glass-card p-5">
            <p className="label-caps">Melhor Matéria</p>
            <p className="text-lg font-semibold text-[var(--success)] font-display">
              {summary.best?.name || '—'}
            </p>
            {summary.best && <p className="text-xs text-[var(--text-muted)]">Média: {summary.best.avg.toFixed(1)}</p>}
          </motion.div>
          <motion.div variants={item} className="glass-card p-5">
            <p className="label-caps">Pior Matéria</p>
            <p className="text-lg font-semibold text-[var(--danger)] font-display">
              {summary.worst?.name || '—'}
            </p>
            {summary.worst && <p className="text-xs text-[var(--text-muted)]">Média: {summary.worst.avg.toFixed(1)}</p>}
          </motion.div>
        </div>

        {/* Attendance chart */}
        {attendanceData.length > 0 && (
          <motion.div variants={item} className="glass-card p-5">
            <p className="label-caps mb-4">Frequência por Matéria</p>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={attendanceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="frequência" radius={[6, 6, 0, 0]}>
                  {attendanceData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </motion.div>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Grade evolution */}
          {gradeEvolution.length > 1 && (
            <motion.div variants={item} className="glass-card p-5">
              <p className="label-caps mb-4">Evolução da Média</p>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={gradeEvolution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="média" stroke="var(--accent)" fill="var(--accent-glow)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>
          )}

          {/* Type distribution */}
          {typeDistribution.length > 0 && (
            <motion.div variants={item} className="glass-card p-5">
              <p className="label-caps mb-4">Tipos de Avaliação</p>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={typeDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%"
                    outerRadius={80} innerRadius={40} paddingAngle={2} strokeWidth={0}>
                    {typeDistribution.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </motion.div>
          )}
        </div>
      </motion.div>
    </>
  )
}
