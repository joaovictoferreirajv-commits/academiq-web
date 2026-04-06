import { Response } from 'express'
import pool from '../config/database'
import { AuthRequest } from '../types'

export async function getGrades(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { subject_id } = req.query
    const params: unknown[] = [req.userId]

    let query = `
      SELECT g.*, s.name AS subject_name, s.color
      FROM grades g
      JOIN subjects s ON s.id = g.subject_id
      WHERE g.user_id = $1`

    if (subject_id) {
      params.push(subject_id)
      query += ` AND g.subject_id = $${params.length}`
    }

    query += ' ORDER BY g.graded_at DESC'
    const result = await pool.query(query, params)
    res.json({ success: true, data: result.rows })
  } catch (err) {
    console.error('getGrades error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function createGrade(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { subject_id, assessment_id, title, grade, weight, max_grade, graded_at, notes } = req.body

    if (!subject_id || !title || grade === undefined || !graded_at) {
      res.status(400).json({ success: false, error: 'subject_id, title, grade e graded_at são obrigatórios' })
      return
    }

    const result = await pool.query(
      `INSERT INTO grades (subject_id, assessment_id, user_id, title, grade, weight, max_grade, graded_at, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        subject_id, assessment_id ?? null, req.userId,
        title, grade, weight ?? 1.0, max_grade ?? 100, graded_at, notes ?? null,
      ],
    )
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('createGrade error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function updateGrade(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { title, grade, weight, max_grade, graded_at, notes, assessment_id } = req.body

    const result = await pool.query(
      `UPDATE grades SET
         title         = COALESCE($1, title),
         grade         = COALESCE($2, grade),
         weight        = COALESCE($3, weight),
         max_grade     = COALESCE($4, max_grade),
         graded_at     = COALESCE($5, graded_at),
         notes         = COALESCE($6, notes),
         assessment_id = COALESCE($7, assessment_id)
       WHERE id = $8 AND user_id = $9
       RETURNING *`,
      [
        title, grade, weight, max_grade, graded_at,
        notes, assessment_id, req.params.id, req.userId,
      ],
    )

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Nota não encontrada' })
      return
    }
    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('updateGrade error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function deleteGrade(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'DELETE FROM grades WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Nota não encontrada' })
      return
    }
    res.json({ success: true, message: 'Nota removida' })
  } catch (err) {
    console.error('deleteGrade error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
