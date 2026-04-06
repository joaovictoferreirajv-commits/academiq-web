import { Response } from 'express'
import pool from '../config/database'
import { AuthRequest } from '../types'

export async function getDashboard(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.userId
    const todayDow = new Date().getDay() // 0 = Sunday

    const [todayClasses, upcomingAssessments, subjectsRaw, totalAbsences, hoursPerDay] =
      await Promise.all([
        // Today's classes
        pool.query(
          `SELECT ss.*, s.name AS subject_name, s.color, s.professor, s.room
           FROM schedule_slots ss
           JOIN subjects s ON s.id = ss.subject_id
           WHERE ss.user_id = $1 AND ss.day_of_week = $2
           ORDER BY ss.start_time`,
          [userId, todayDow],
        ),

        // Next 5 upcoming assessments
        pool.query(
          `SELECT a.*, s.name AS subject_name, s.color
           FROM assessments a
           JOIN subjects s ON s.id = a.subject_id
           WHERE a.user_id = $1 AND a.due_date > NOW() AND a.status != 'cancelled'
           ORDER BY a.due_date
           LIMIT 5`,
          [userId],
        ),

        // Subjects with computed stats
        pool.query(
          `SELECT
             s.id, s.name, s.color, s.min_attendance_percent, s.min_grade,
             s.sigaa_total_aulas, s.sigaa_presencas, s.sigaa_freq_pct, s.sigaa_faltas_sum,
             FLOOR(s.workload_hours::float / s.hours_per_class::float)::int          AS total_classes,
             FLOOR(
               FLOOR(s.workload_hours::float / s.hours_per_class::float)
               * (1 - s.min_attendance_percent::float / 100)
             )::int                                                                   AS max_absences,
             COUNT(CASE WHEN a.status = 'absent' THEN 1 END)::int                    AS absences_count,
             COALESCE(SUM(g.grade * g.weight) / NULLIF(SUM(g.weight), 0), NULL)      AS weighted_avg
           FROM subjects s
           LEFT JOIN attendance a ON a.subject_id = s.id
           LEFT JOIN grades g     ON g.subject_id = s.id
           WHERE s.user_id = $1
           GROUP BY s.id`,
          [userId],
        ),

        // Total absences (all time)
        pool.query(
          `SELECT COUNT(*) AS total FROM attendance WHERE user_id = $1 AND status = 'absent'`,
          [userId],
        ),

        // Weekly hours per day of week
        pool.query(
          `SELECT day_of_week,
                  SUM(EXTRACT(EPOCH FROM (end_time - start_time)) / 3600) AS hours
           FROM schedule_slots
           WHERE user_id = $1
           GROUP BY day_of_week
           ORDER BY day_of_week`,
          [userId],
        ),
      ])

    // Process subjects
    const subjectsAtRisk: unknown[] = []
    const allSubjectsAttendance: unknown[] = []
    let sumAvg = 0
    let countWithGrades = 0

    for (const row of subjectsRaw.rows) {
      const hasSigaaSummary = row.sigaa_total_aulas != null
      const total = hasSigaaSummary ? Number(row.sigaa_total_aulas) : (Number(row.total_classes) || 0)
      const absences = hasSigaaSummary
        ? (row.sigaa_faltas_sum != null ? Number(row.sigaa_faltas_sum) : (Number(row.absences_count) || 0))
        : (Number(row.absences_count) || 0)
      const maxAbsences = total > 0
        ? Math.floor(total * (1 - Number(row.min_attendance_percent) / 100))
        : 0
      const freqPct = hasSigaaSummary && row.sigaa_freq_pct != null
        ? Number(row.sigaa_freq_pct)
        : (total > 0 ? ((total - absences) / total) * 100 : 100)

      let status = 'ok'
      if (total > 0) {
        if (absences > maxAbsences) status = 'failed'
        else if (maxAbsences - absences <= 1) status = 'danger'
        else if (freqPct < Number(row.min_attendance_percent) + 5) status = 'warning'
      }

      allSubjectsAttendance.push({
        id: row.id,
        name: row.name,
        color: row.color,
        status,
        absences_count: absences,
        max_absences: maxAbsences,
        attendance_percent: Math.round(freqPct * 10) / 10,
      })

      if (status !== 'ok') {
        subjectsAtRisk.push({ ...row, status, attendance_percent: Math.round(freqPct * 10) / 10 })
      }

      if (row.weighted_avg !== null) {
        sumAvg += Number(row.weighted_avg)
        countWithGrades++
      }
    }

    const overall_average =
      countWithGrades > 0 ? Math.round((sumAvg / countWithGrades) * 10) / 10 : null

    res.json({
      success: true,
      data: {
        today_classes: todayClasses.rows,
        upcoming_assessments: upcomingAssessments.rows,
        overall_average,
        total_absences: Number(totalAbsences.rows[0].total),
        subjects_at_risk: subjectsAtRisk,
        all_subjects_attendance: allSubjectsAttendance,
        hours_per_day: hoursPerDay.rows,
      },
    })
  } catch (err) {
    console.error('getDashboard error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
