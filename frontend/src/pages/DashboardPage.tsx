import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addMonths,
  subMonths,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  formatDistanceToNow,
  parseISO,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { useDashboardStore } from '../store/dashboardStore'
import type { UpcomingAssessment, TodayClass, SubjectAttendance } from '../types'

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
}

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export default function DashboardPage() {
  const { data, isLoading, fetchDashboard } = useDashboardStore()

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  // Notify about upcoming assessments (< 2 days)
  useEffect(() => {
    if (!data?.upcoming_assessments?.length) return
    if (!('Notification' in window) || Notification.permission !== 'granted') return

    const now = new Date().getTime()
    const twoDays = 2 * 24 * 60 * 60 * 1000
    const upcoming = data.upcoming_assessments.filter((a) => {
      const due = new Date(a.due_date).getTime()
      return due - now > 0 && due - now < twoDays
    })

    upcoming.forEach((a) => {
      new Notification('AcademiQ — Avaliação Próxima', {
        body: `${a.title} (${a.subject_name}) em breve!`,
        icon: '/icons/icon-192.png',
      })
    })
  }, [data])

  if (isLoading && !data) {
    return <LoadingSkeleton />
  }

  if (!data) {
    return <EmptyState />
  }

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="grid gap-[14px] lg:grid-cols-3 lg:grid-rows-[280px_200px]"
    >
      <motion.div variants={item} className="lg:col-span-2 lg:row-span-2">
        <CalendarCard
          todayClasses={data.today_classes}
          assessments={data.upcoming_assessments}
        />
      </motion.div>

      <motion.div variants={item}>
        <AverageCard average={data.overall_average} />
      </motion.div>

      <motion.div variants={item}>
        <AbsencesCarousel subjects={data.all_subjects_attendance || []} />
      </motion.div>

      <motion.div variants={item} className="lg:col-span-3">
        <UpcomingTasksCard assessments={data.upcoming_assessments} />
      </motion.div>
    </motion.div>
  )
}

/* ─── Calendar Card ─── */
function CalendarCard({
  todayClasses,
  assessments,
}: {
  todayClasses: TodayClass[]
  assessments: UpcomingAssessment[]
}) {
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)

  const days = useMemo(() => {
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(currentMonth)
    const calStart = startOfWeek(monthStart, { locale: ptBR })
    const calEnd = endOfWeek(monthEnd, { locale: ptBR })
    return eachDayOfInterval({ start: calStart, end: calEnd })
  }, [currentMonth])

  const assessmentDates = useMemo(() => {
    const map = new Map<string, UpcomingAssessment[]>()
    assessments.forEach((a) => {
      const key = format(parseISO(a.due_date), 'yyyy-MM-dd')
      const arr = map.get(key) || []
      arr.push(a)
      map.set(key, arr)
    })
    return map
  }, [assessments])

  const selectedDayAssessments = useMemo(() => {
    if (!selectedDay) return []
    const key = format(selectedDay, 'yyyy-MM-dd')
    return assessmentDates.get(key) || []
  }, [selectedDay, assessmentDates])

  const selectedDayClasses = useMemo(() => {
    if (!selectedDay) return []
    const dow = selectedDay.getDay()
    return todayClasses.filter((c) => c.day_of_week === dow)
  }, [selectedDay, todayClasses])

  return (
    <div className="glass-card p-5 h-full flex flex-col relative overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--bg-primary)] transition-colors text-[var(--text-secondary)]"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M10 12L6 8L10 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h3 className="font-display font-semibold text-[var(--text-primary)] capitalize">
          {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
        </h3>
        <button
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--bg-primary)] transition-colors text-[var(--text-secondary)]"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {WEEKDAYS.map((d) => (
          <div key={d} className="label-caps text-center py-1">{d}</div>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 flex-1 content-start">
        {days.map((day) => {
          const inMonth = isSameMonth(day, currentMonth)
          const today = isToday(day)
          const selected = selectedDay && isSameDay(day, selectedDay)
          const key = format(day, 'yyyy-MM-dd')
          const hasEvent = assessmentDates.has(key)

          return (
            <button
              key={key}
              onClick={() => setSelectedDay(selected ? null : day)}
              className={`
                relative flex flex-col items-center justify-center py-1.5 rounded-xl text-sm transition-all
                ${!inMonth ? 'opacity-30' : ''}
                ${today && !selected ? 'bg-[var(--accent)] text-white font-semibold' : ''}
                ${selected ? 'bg-[var(--accent)] text-white font-semibold ring-2 ring-[var(--accent-glow)]' : ''}
                ${hasEvent && !today && !selected && inMonth ? 'bg-[var(--accent)]/15 text-[var(--accent)] font-semibold ring-1 ring-[var(--accent)]/30' : ''}
                ${!today && !selected && !hasEvent && inMonth ? 'text-[var(--text-primary)] hover:bg-[var(--bg-primary)]' : ''}
              `}
            >
              {format(day, 'd')}
              {hasEvent && (
                <span
                  className="absolute bottom-0.5 w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: today || selected ? '#fff' : 'var(--accent)',
                  }}
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Side panel */}
      <AnimatePresence>
        {selectedDay && (
          <motion.div
            initial={{ x: 300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 300, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="absolute top-0 right-0 w-64 h-full bg-[var(--bg-secondary)] border-l border-[var(--border)] p-4 overflow-y-auto z-10"
            style={{ backdropFilter: 'blur(20px)' }}
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-display font-semibold text-sm text-[var(--text-primary)]">
                {format(selectedDay, "d 'de' MMMM", { locale: ptBR })}
              </h4>
              <button
                onClick={() => setSelectedDay(null)}
                className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-[var(--bg-primary)] text-[var(--text-muted)]"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M11 3L3 11M3 3L11 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {selectedDayClasses.length > 0 && (
              <div className="mb-4">
                <p className="label-caps mb-2">Aulas</p>
                <div className="space-y-2">
                  {selectedDayClasses.map((c) => (
                    <div key={c.id} className="flex items-start gap-2">
                      <span
                        className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                        style={{ backgroundColor: c.color }}
                      />
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">{c.subject_name}</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {c.start_time?.slice(0, 5)} - {c.end_time?.slice(0, 5)} {c.room && `| ${c.room}`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedDayAssessments.length > 0 && (
              <div>
                <p className="label-caps mb-2">Avaliações</p>
                <div className="space-y-2">
                  {selectedDayAssessments.map((a) => (
                    <div key={a.id} className="flex items-start gap-2">
                      <span
                        className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                        style={{ backgroundColor: a.color }}
                      />
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">{a.title}</p>
                        <p className="text-xs text-[var(--text-muted)]">{a.subject_name}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedDayClasses.length === 0 && selectedDayAssessments.length === 0 && (
              <p className="text-sm text-[var(--text-muted)] mt-4">Nenhum evento neste dia.</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ─── Average Card ─── */
function AverageCard({ average }: { average: number | null }) {
  const hasData = average !== null && average !== undefined
  const color = hasData
    ? average >= 7 ? 'var(--success)' : 'var(--danger)'
    : 'var(--text-muted)'

  return (
    <div className="glass-card p-5 h-full flex flex-col justify-between">
      <p className="label-caps">Média Geral</p>
      <div>
        <p className="metric-number" style={{ color }}>
          {hasData ? average.toFixed(1) : '—'}
        </p>
        <p className="text-xs mt-1" style={{ color: hasData ? color : 'var(--text-muted)' }}>
          {hasData ? (average >= 7 ? 'Aprovado' : 'Abaixo da média') : 'Sem dados'}
        </p>
      </div>
    </div>
  )
}

/* ─── Absences Carousel ─── */
const STATUS_COLOR: Record<string, string> = {
  ok: 'var(--success)',
  warning: 'var(--warning)',
  danger: '#F97316',
  failed: 'var(--danger)',
}

const STATUS_TEXT: Record<string, string> = {
  ok: 'Dentro do limite',
  warning: 'Atenção com faltas',
  danger: 'Limite próximo',
  failed: 'Limite excedido',
}

function AbsencesCarousel({ subjects }: { subjects: SubjectAttendance[] }) {
  const [current, setCurrent] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (subjects.length <= 1) return
    timerRef.current = setInterval(() => {
      setCurrent((prev) => (prev + 1) % subjects.length)
    }, 4000)
  }, [subjects.length])

  useEffect(() => {
    startTimer()
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [startTimer])

  if (subjects.length === 0) {
    return (
      <div className="glass-card p-5 h-full flex flex-col justify-between">
        <p className="label-caps">Faltas</p>
        <div>
          <p className="metric-number" style={{ color: 'var(--text-muted)' }}>—</p>
          <p className="text-xs mt-1 text-[var(--text-muted)]">Sem matérias</p>
        </div>
      </div>
    )
  }

  const subj = subjects[current]
  const color = STATUS_COLOR[subj.status] || 'var(--text-muted)'
  const remaining = Math.max(0, subj.max_absences - subj.absences_count)

  return (
    <div className="glass-card p-5 h-full flex flex-col justify-between overflow-hidden">
      <div className="flex items-center justify-between">
        <p className="label-caps">Faltas</p>
        {subjects.length > 1 && (
          <div className="flex gap-1">
            {subjects.map((_, i) => (
              <button
                key={i}
                onClick={() => { setCurrent(i); startTimer() }}
                className="w-1.5 h-1.5 rounded-full transition-all"
                style={{
                  backgroundColor: i === current ? 'var(--accent)' : 'var(--border)',
                  transform: i === current ? 'scale(1.3)' : 'scale(1)',
                }}
              />
            ))}
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={subj.id}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.3 }}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: subj.color }} />
            <p className="text-sm font-medium text-[var(--text-primary)] truncate">{subj.name}</p>
          </div>
          <p className="metric-number" style={{ color, fontSize: '3.5rem' }}>
            {subj.absences_count}
            <span className="text-lg font-normal text-[var(--text-muted)]">/{subj.max_absences}</span>
          </p>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs" style={{ color }}>
              {STATUS_TEXT[subj.status]}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {remaining} restante{remaining !== 1 ? 's' : ''}
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/* ─── Upcoming Tasks Card ─── */
function UpcomingTasksCard({ assessments }: { assessments: UpcomingAssessment[] }) {
  const sorted = useMemo(
    () =>
      [...assessments]
        .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime())
        .slice(0, 5),
    [assessments],
  )

  return (
    <div className="glass-card p-5 h-full flex flex-col">
      <p className="label-caps mb-3">Próximas Tarefas</p>
      {sorted.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] flex-1 flex items-center">
          Nenhuma avaliação próxima
        </p>
      ) : (
        <div className="space-y-2.5 flex-1 overflow-y-auto">
          {sorted.map((a) => (
            <div key={a.id} className="flex items-start gap-2.5">
              <span
                className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                style={{ backgroundColor: a.color }}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                  {a.title}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {formatDistanceToNow(parseISO(a.due_date), {
                    addSuffix: true,
                    locale: ptBR,
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
      {sorted.length > 0 && (
        <Link
          to="/calendar"
          className="text-xs text-[var(--accent)] hover:text-[var(--accent-hover)] mt-2 inline-block transition-colors"
        >
          Ver todas &rarr;
        </Link>
      )}
    </div>
  )
}

/* ─── Loading Skeleton ─── */
function LoadingSkeleton() {
  return (
    <div className="grid gap-[14px] lg:grid-cols-3 lg:grid-rows-[280px_200px]">
      <div className="glass-card p-5 lg:col-span-2 lg:row-span-2 animate-pulse">
        <div className="h-4 w-32 bg-[var(--border)] rounded mb-4" />
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: 35 }).map((_, i) => (
            <div key={i} className="h-8 bg-[var(--border)] rounded opacity-30" />
          ))}
        </div>
      </div>
      {[1, 2].map((n) => (
        <div key={n} className="glass-card p-5 animate-pulse">
          <div className="h-3 w-20 bg-[var(--border)] rounded mb-4" />
          <div className="h-12 w-24 bg-[var(--border)] rounded" />
        </div>
      ))}
      <div className="glass-card p-5 animate-pulse lg:col-span-3">
        <div className="h-3 w-20 bg-[var(--border)] rounded mb-4" />
        <div className="h-12 w-full bg-[var(--border)] rounded" />
      </div>
    </div>
  )
}

/* ─── Empty State ─── */
function EmptyState() {
  return (
    <div className="glass-card p-8 text-center max-w-md mx-auto mt-12">
      <div className="text-5xl mb-4">📚</div>
      <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mb-2">
        Bem-vindo ao AcademiQ!
      </h2>
      <p className="text-sm text-[var(--text-secondary)] mb-6">
        Cadastre sua primeira matéria para começar a acompanhar suas notas, faltas e horários.
      </p>
      <Link
        to="/subjects"
        className="btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-xl font-medium text-white transition-all"
      >
        Cadastrar primeira matéria
      </Link>
    </div>
  )
}
