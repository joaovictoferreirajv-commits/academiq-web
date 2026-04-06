import { Response } from 'express'
import pool from '../config/database'
import { AuthRequest } from '../types'

export async function getAssessments(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { upcoming, subject_id } = req.query
    const params: unknown[] = [req.userId]

    let query = `
      SELECT a.*, s.name AS subject_name, s.color
      FROM assessments a
      JOIN subjects s ON s.id = a.subject_id
      WHERE a.user_id = $1`

    if (upcoming === 'true') {
      query += ` AND a.due_date > NOW()
                 AND a.due_date <= NOW() + INTERVAL '7 days'
                 AND a.status != 'cancelled'`
    }

    if (subject_id) {
      params.push(subject_id)
      query += ` AND a.subject_id = $${params.length}`
    }

    query += ' ORDER BY a.due_date'
    const result = await pool.query(query, params)
    res.json({ success: true, data: result.rows })
  } catch (err) {
    console.error('getAssessments error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function createAssessment(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { subject_id, title, type, due_date, weight, max_grade, description, notify_before_hours } = req.body

    if (!subject_id || !title || !due_date) {
      res.status(400).json({ success: false, error: 'subject_id, title e due_date são obrigatórios' })
      return
    }

    const result = await pool.query(
      `INSERT INTO assessments
         (subject_id, user_id, title, type, due_date, weight, max_grade, description, notify_before_hours)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        subject_id, req.userId, title, type ?? 'exam', due_date,
        weight ?? null, max_grade ?? 100, description ?? null, notify_before_hours ?? 24,
      ],
    )
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('createAssessment error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function updateAssessment(req: AuthRequest, res: Response): Promise<void> {
  try {
    const {
      title, type, due_date, weight, max_grade,
      grade_received, status, description, notify_before_hours,
    } = req.body

    const result = await pool.query(
      `UPDATE assessments SET
         title                = COALESCE($1,  title),
         type                 = COALESCE($2,  type),
         due_date             = COALESCE($3,  due_date),
         weight               = COALESCE($4,  weight),
         max_grade            = COALESCE($5,  max_grade),
         grade_received       = COALESCE($6,  grade_received),
         status               = COALESCE($7,  status),
         description          = COALESCE($8,  description),
         notify_before_hours  = COALESCE($9,  notify_before_hours),
         updated_at           = NOW()
       WHERE id = $10 AND user_id = $11
       RETURNING *`,
      [
        title ?? null, type ?? null, due_date ?? null, weight ?? null, max_grade ?? null,
        grade_received ?? null, status ?? null, description ?? null, notify_before_hours ?? null,
        req.params.id, req.userId,
      ],
    )

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Avaliação não encontrada' })
      return
    }
    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('updateAssessment error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function deleteAssessment(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'DELETE FROM assessments WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Avaliação não encontrada' })
      return
    }
    res.json({ success: true, message: 'Avaliação removida' })
  } catch (err) {
    console.error('deleteAssessment error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
