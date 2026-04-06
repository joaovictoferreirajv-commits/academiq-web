import { Response } from 'express'
import pool from '../config/database'
import { AuthRequest } from '../types'

export async function getAttendance(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { subject_id } = req.query
    const params: unknown[] = [req.userId]
    let query = `SELECT a.*, s.name AS subject_name, s.color
       FROM attendance a
       JOIN subjects s ON s.id = a.subject_id
       WHERE a.user_id = $1`

    if (subject_id) {
      params.push(subject_id)
      query += ` AND a.subject_id = $${params.length}`
    }

    query += ' ORDER BY a.class_date DESC'
    const result = await pool.query(query, params)
    res.json({ success: true, data: result.rows })
  } catch (err) {
    console.error('getAttendance error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function createAttendance(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { subject_id, class_date, status, notes } = req.body

    if (!subject_id || !class_date || !status) {
      res.status(400).json({ success: false, error: 'subject_id, class_date e status são obrigatórios' })
      return
    }

    // Upsert: if a record already exists for (subject_id, class_date), update it
    const result = await pool.query(
      `INSERT INTO attendance (subject_id, user_id, class_date, status, notes)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (subject_id, class_date)
       DO UPDATE SET status = EXCLUDED.status, notes = EXCLUDED.notes
       RETURNING *`,
      [subject_id, req.userId, class_date, status, notes ?? null],
    )
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('createAttendance error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function updateAttendance(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { status, notes } = req.body
    const result = await pool.query(
      `UPDATE attendance
       SET status = COALESCE($1, status), notes = COALESCE($2, notes)
       WHERE id = $3 AND user_id = $4
       RETURNING *`,
      [status ?? null, notes ?? null, req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Registro não encontrado' })
      return
    }
    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('updateAttendance error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function deleteAttendance(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'DELETE FROM attendance WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Registro não encontrado' })
      return
    }
    res.json({ success: true, message: 'Registro removido' })
  } catch (err) {
    console.error('deleteAttendance error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function getAttendanceSummary(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { subjectId } = req.params
    const result = await pool.query(
      `SELECT
         COUNT(*)                                              AS total,
         COUNT(CASE WHEN status = 'present'   THEN 1 END)    AS present,
         COUNT(CASE WHEN status = 'absent'    THEN 1 END)    AS absent,
         COUNT(CASE WHEN status = 'justified' THEN 1 END)    AS justified
       FROM attendance
       WHERE subject_id = $1 AND user_id = $2`,
      [subjectId, req.userId],
    )

    const row = result.rows[0]
    const total = Number(row.total)
    const present = Number(row.present)
    const absent = Number(row.absent)
    const justified = Number(row.justified)
    const attendance_percent = total > 0 ? Math.round((present / total) * 1000) / 10 : 0

    res.json({ success: true, data: { total, present, absent, justified, attendance_percent } })
  } catch (err) {
    console.error('getAttendanceSummary error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
