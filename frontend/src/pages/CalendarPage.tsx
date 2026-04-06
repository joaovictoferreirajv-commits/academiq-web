import { useEffect, useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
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
  parseISO,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, X, Clock, MapPin, BookOpen } from 'lucide-react'
import api from '../services/api'
import type { UpcomingAssessment, TodayClass } from '../types'

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
}

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
}

export default function CalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  const [assessments, setAssessments] = useState<UpcomingAssessment[]>([])
  const [todayClasses, setTodayClasses] = useState<TodayClass[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/dashboard')
        const data = res.data.data || res.data
        setAssessments(data.upcoming_assessments || [])
        setTodayClasses(data.today_classes || [])
      } catch {
        // silently fail — calendar still works without events
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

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

  const upcomingList = useMemo(() => {
    const now = new Date()
    return assessments
      .filter((a) => parseISO(a.due_date) >= now)
      .sort((a, b) => parseISO(a.due_date).getTime() - parseISO(b.due_date).getTime())
      .slice(0, 8)
  }, [assessments])

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={item} className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Calendário
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Visualize provas, trabalhos e aulas do semestre
          </p>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar */}
        <motion.div variants={item} className="glass-card p-6 lg:col-span-2">
          {/* Month navigation */}
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[var(--bg-primary)] transition-colors text-[var(--text-secondary)]"
            >
              <ChevronLeft size={20} />
            </button>
            <div className="text-center">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] capitalize">
                {format(currentMonth, 'MMMM', { locale: ptBR })}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {format(currentMonth, 'yyyy')}
              </p>
            </div>
            <button
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[var(--bg-primary)] transition-colors text-[var(--text-secondary)]"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 mb-2">
            {WEEKDAYS.map((d) => (
              <div key={d} className="label-caps text-center py-2">{d}</div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const inMonth = isSameMonth(day, currentMonth)
              const today = isToday(day)
              const selected = selectedDay && isSameDay(day, selectedDay)
              const key = format(day, 'yyyy-MM-dd')
              const dayAssessments = assessmentDates.get(key) || []
              const hasEvent = dayAssessments.length > 0

              return (
                <button
                  key={key}
                  onClick={() => setSelectedDay(selected ? null : day)}
                  className={`
                    relative flex flex-col items-center justify-center py-3 rounded-xl text-sm transition-all
                    ${!inMonth ? 'opacity-30' : ''}
                    ${today && !selected ? 'bg-[var(--accent)] text-white font-semibold' : ''}
                    ${selected ? 'bg-[var(--accent)] text-white font-semibold ring-2 ring-[var(--accent-glow)]' : ''}
                    ${!today && !selected && inMonth ? 'text-[var(--text-primary)] hover:bg-[var(--bg-primary)]' : ''}
                  `}
                >
                  {format(day, 'd')}
                  {hasEvent && (
                    <div className="flex gap-0.5 absolute bottom-1">
                      {dayAssessments.slice(0, 3).map((a, i) => (
                        <span
                          key={i}
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            backgroundColor: today || selected ? '#fff' : a.color || 'var(--accent)',
                          }}
                        />
                      ))}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </motion.div>

        {/* Right panel — selected day or upcoming */}
        <motion.div variants={item} className="space-y-6">
          {/* Selected day detail */}
          <AnimatePresence mode="wait">
            {selectedDay ? (
              <motion.div
                key="selected"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="glass-card p-5"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display font-semibold text-[var(--text-primary)]">
                    {format(selectedDay, "d 'de' MMMM", { locale: ptBR })}
                  </h3>
                  <button
                    onClick={() => setSelectedDay(null)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[var(--bg-primary)] text-[var(--text-muted)]"
                  >
                    <X size={16} />
                  </button>
                </div>

                {selectedDayClasses.length > 0 && (
                  <div className="mb-4">
                    <p className="label-caps mb-2">Aulas</p>
                    <div className="space-y-2">
                      {selectedDayClasses.map((c) => (
                        <div key={c.id} className="flex items-start gap-3 p-3 rounded-xl bg-[var(--bg-primary)]/50">
                          <span
                            className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">{c.subject_name}</p>
                            <div className="flex items-center gap-3 mt-1">
                              {c.start_time && (
                                <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                                  <Clock size={11} />
                                  {c.start_time.slice(0, 5)} - {c.end_time?.slice(0, 5)}
                                </span>
                              )}
                              {c.room && (
                                <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                                  <MapPin size={11} />
                                  {c.room}
                                </span>
                              )}
                            </div>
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
                        <div key={a.id} className="flex items-start gap-3 p-3 rounded-xl bg-[var(--bg-primary)]/50">
                          <span
                            className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: a.color }}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">{a.title}</p>
                            <p className="text-xs text-[var(--text-muted)] mt-0.5">{a.subject_name}</p>
                            <span className="inline-block mt-1 text-[0.65rem] px-2 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] font-medium">
                              {a.type}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedDayClasses.length === 0 && selectedDayAssessments.length === 0 && (
                  <p className="text-sm text-[var(--text-muted)] text-center py-6">
                    Nenhum evento neste dia
                  </p>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="upcoming"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="glass-card p-5"
              >
                <h3 className="font-display font-semibold text-[var(--text-primary)] mb-4">
                  Próximas Avaliações
                </h3>

                {loading ? (
                  <div className="flex justify-center py-8">
                    <svg className="h-6 w-6 animate-spin text-[var(--accent)]" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                  </div>
                ) : upcomingList.length > 0 ? (
                  <div className="space-y-3">
                    {upcomingList.map((a) => (
                      <div key={a.id} className="flex items-start gap-3">
                        <span
                          className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: a.color }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{a.title}</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {a.subject_name} &middot; {format(parseISO(a.due_date), "d 'de' MMM", { locale: ptBR })}
                          </p>
                        </div>
                        <span className="text-[0.65rem] px-2 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] font-medium shrink-0">
                          {a.type}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--text-muted)] text-center py-6">
                    Nenhuma avaliação próxima
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Today's classes */}
          <motion.div variants={item} className="glass-card p-5">
            <h3 className="font-display font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
              <BookOpen size={16} className="text-[var(--accent)]" />
              Aulas de Hoje
            </h3>
            {todayClasses.length > 0 ? (
              <div className="space-y-3">
                {todayClasses.map((c) => (
                  <div key={c.id} className="flex items-start gap-3">
                    <span
                      className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">{c.subject_name}</p>
                      <div className="flex items-center gap-3 mt-0.5">
                        {c.start_time && (
                          <span className="text-xs text-[var(--text-muted)]">
                            {c.start_time.slice(0, 5)} - {c.end_time?.slice(0, 5)}
                          </span>
                        )}
                        {c.room && (
                          <span className="text-xs text-[var(--text-muted)]">{c.room}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)] text-center py-4">
                Nenhuma aula hoje
              </p>
            )}
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  )
}
