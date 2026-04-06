import { Response } from 'express'
import pool from '../config/database'
import { AuthRequest } from '../types'

const SUBJECT_STATS_SQL = `
  SELECT
    s.*,
    FLOOR(s.workload_hours::float / s.hours_per_class::float)::int           AS total_classes,
    FLOOR(
      FLOOR(s.workload_hours::float / s.hours_per_class::float)
      * (1 - s.min_attendance_percent::float / 100)
    )::int                                                                    AS max_absences,
    COUNT(CASE WHEN a.status = 'absent' THEN 1 END)::int                     AS absences_count,
    COALESCE(SUM(g.grade * g.weight) / NULLIF(SUM(g.weight), 0), 0)         AS weighted_avg
  FROM subjects s
  LEFT JOIN attendance a ON a.subject_id = s.id
  LEFT JOIN grades g     ON g.subject_id = s.id
`

function computeStatus(
  absences: number,
  total: number,
  maxAbsences: number,
  minPercent: number,
): string {
  if (absences > maxAbsences) return 'failed'
  if (maxAbsences - absences <= 1) return 'danger'
  const freq = ((total - absences) / total) * 100
  if (freq < minPercent + 5) return 'warning'
  return 'ok'
}

function enrichRow(row: Record<string, unknown>) {
  // Para matérias do SIGAA: usar dados do resumo oficial (sigaa_total_aulas, sigaa_freq_pct)
  // pois a tabela HTML só renderiza sessões recentes — registros históricos ficam faltando.
  //
  // Para absences_count: usar sigaa_faltas_sum (soma real de freq.faltas dos registros parseados)
  // NÃO usar (total_aulas - presencas) pois total_aulas inclui aulas futuras ainda não realizadas.
  // Ex: 21 presentes / 30 total CH = 70%, mas só 27 aulas aconteceram (6 faltas + 3 futuras).
  const hasSigaaSummary = row.sigaa_total_aulas != null
  const total = hasSigaaSummary
    ? Number(row.sigaa_total_aulas)
    : (Number(row.total_classes) || 0)
  const absences = hasSigaaSummary
    ? (row.sigaa_faltas_sum != null ? Number(row.sigaa_faltas_sum) : (Number(row.absences_count) || 0))
    : (Number(row.absences_count) || 0)
  const maxAbsences = total > 0
    ? Math.floor(total * (1 - Number(row.min_attendance_percent) / 100))
    : 0
  const attendancePct = hasSigaaSummary && row.sigaa_freq_pct != null
    ? Number(row.sigaa_freq_pct)
    : (total > 0 ? ((total - absences) / total) * 100 : 100)
  const status = total > 0
    ? computeStatus(absences, total, maxAbsences, Number(row.min_attendance_percent))
    : 'ok'

  return {
    ...row,
    total_classes: total,
    max_absences: maxAbsences,
    absences_count: absences,
    attendance_percent: Math.round(attendancePct * 10) / 10,
    weighted_avg: Math.round(Number(row.weighted_avg) * 10) / 10,
    status,
  }
}

export async function getSubjects(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      `${SUBJECT_STATS_SQL} WHERE s.user_id = $1 GROUP BY s.id ORDER BY s.name`,
      [req.userId],
    )
    res.json({ success: true, data: result.rows.map(enrichRow) })
  } catch (err) {
    console.error('getSubjects error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function getSubject(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      `${SUBJECT_STATS_SQL} WHERE s.id = $1 AND s.user_id = $2 GROUP BY s.id`,
      [req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Matéria não encontrada' })
      return
    }
    res.json({ success: true, data: enrichRow(result.rows[0]) })
  } catch (err) {
    console.error('getSubject error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function createSubject(req: AuthRequest, res: Response): Promise<void> {
  try {
    const {
      name, code, professor, color, workload_hours, hours_per_class,
      min_attendance_percent, min_grade, room, semester_id,
    } = req.body

    if (!name || !workload_hours) {
      res.status(400).json({ success: false, error: 'Nome e carga horária são obrigatórios' })
      return
    }

    const result = await pool.query(
      `INSERT INTO subjects
         (user_id, semester_id, name, code, professor, color,
          workload_hours, hours_per_class, min_attendance_percent, min_grade, room)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        req.userId, semester_id ?? null, name, code ?? null, professor ?? null,
        color ?? '#38BDF8', workload_hours, hours_per_class ?? 1.5,
        min_attendance_percent ?? 75, min_grade ?? 60, room ?? null,
      ],
    )
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('createSubject error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function updateSubject(req: AuthRequest, res: Response): Promise<void> {
  try {
    const {
      name, code, professor, color, workload_hours, hours_per_class,
      min_attendance_percent, min_grade, room, semester_id,
    } = req.body

    const result = await pool.query(
      `UPDATE subjects SET
         name                   = COALESCE($1,  name),
         code                   = COALESCE($2,  code),
         professor              = COALESCE($3,  professor),
         color                  = COALESCE($4,  color),
         workload_hours         = COALESCE($5,  workload_hours),
         hours_per_class        = COALESCE($6,  hours_per_class),
         min_attendance_percent = COALESCE($7,  min_attendance_percent),
         min_grade              = COALESCE($8,  min_grade),
         room                   = COALESCE($9,  room),
         semester_id            = COALESCE($10, semester_id),
         updated_at             = NOW()
       WHERE id = $11 AND user_id = $12
       RETURNING *`,
      [
        name, code, professor, color, workload_hours, hours_per_class,
        min_attendance_percent, min_grade, room, semester_id,
        req.params.id, req.userId,
      ],
    )

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Matéria não encontrada' })
      return
    }
    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('updateSubject error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function deleteSubject(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'DELETE FROM subjects WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Matéria não encontrada' })
      return
    }
    res.json({ success: true, message: 'Matéria removida com sucesso' })
  } catch (err) {
    console.error('deleteSubject error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
