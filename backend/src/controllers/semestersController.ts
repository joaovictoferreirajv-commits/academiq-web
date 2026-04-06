import { Response } from 'express'
import pool from '../config/database'
import { AuthRequest } from '../types'

export async function getSemesters(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'SELECT * FROM semesters WHERE user_id = $1 ORDER BY start_date DESC',
      [req.userId],
    )
    res.json({ success: true, data: result.rows })
  } catch (err) {
    console.error('getSemesters error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function createSemester(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { name, start_date, end_date, is_current } = req.body

    if (!name || !start_date || !end_date) {
      res.status(400).json({ success: false, error: 'Nome, data de início e fim são obrigatórios' })
      return
    }

    // If marking as current, unset other current semesters
    if (is_current) {
      await pool.query(
        'UPDATE semesters SET is_current = false WHERE user_id = $1',
        [req.userId],
      )
    }

    const result = await pool.query(
      `INSERT INTO semesters (user_id, name, start_date, end_date, is_current)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.userId, name, start_date, end_date, is_current ?? false],
    )
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('createSemester error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function updateSemester(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { name, start_date, end_date, is_current } = req.body

    // If marking as current, unset other current semesters
    if (is_current) {
      await pool.query(
        'UPDATE semesters SET is_current = false WHERE user_id = $1 AND id != $2',
        [req.userId, req.params.id],
      )
    }

    const result = await pool.query(
      `UPDATE semesters SET
         name       = COALESCE($1, name),
         start_date = COALESCE($2, start_date),
         end_date   = COALESCE($3, end_date),
         is_current = COALESCE($4, is_current)
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [name, start_date, end_date, is_current, req.params.id, req.userId],
    )

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Semestre não encontrado' })
      return
    }
    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('updateSemester error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function deleteSemester(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'DELETE FROM semesters WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Semestre não encontrado' })
      return
    }
    res.json({ success: true, message: 'Semestre removido com sucesso' })
  } catch (err) {
    console.error('deleteSemester error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
