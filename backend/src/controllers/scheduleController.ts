import { Response } from 'express'
import pool from '../config/database'
import { AuthRequest } from '../types'

export async function getSchedule(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      `SELECT ss.*, s.name AS subject_name, s.color, s.professor, s.room
       FROM schedule_slots ss
       JOIN subjects s ON s.id = ss.subject_id
       WHERE ss.user_id = $1
       ORDER BY ss.day_of_week, ss.start_time`,
      [req.userId],
    )
    res.json({ success: true, data: result.rows })
  } catch (err) {
    console.error('getSchedule error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function createSlot(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { subject_id, day_of_week, start_time, end_time } = req.body

    if (subject_id === undefined || day_of_week === undefined || !start_time || !end_time) {
      res.status(400).json({
        success: false,
        error: 'subject_id, day_of_week, start_time e end_time são obrigatórios',
      })
      return
    }

    const subjectCheck = await pool.query(
      'SELECT id FROM subjects WHERE id = $1 AND user_id = $2',
      [subject_id, req.userId],
    )
    if (subjectCheck.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Matéria não encontrada' })
      return
    }

    // Conflict: existing slot on same day where ranges overlap
    const conflict = await pool.query(
      `SELECT id FROM schedule_slots
       WHERE user_id = $1 AND day_of_week = $2
         AND start_time < $4::time AND end_time > $3::time`,
      [req.userId, day_of_week, start_time, end_time],
    )
    if (conflict.rows.length > 0) {
      res.status(409).json({ success: false, error: 'Conflito de horário detectado' })
      return
    }

    const result = await pool.query(
      `INSERT INTO schedule_slots (subject_id, user_id, day_of_week, start_time, end_time)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [subject_id, req.userId, day_of_week, start_time, end_time],
    )
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('createSlot error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function updateSlot(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { day_of_week, start_time, end_time } = req.body

    if (day_of_week !== undefined && start_time && end_time) {
      const conflict = await pool.query(
        `SELECT id FROM schedule_slots
         WHERE user_id = $1 AND day_of_week = $2
           AND id != $5::uuid
           AND start_time < $4::time AND end_time > $3::time`,
        [req.userId, day_of_week, start_time, end_time, req.params.id],
      )
      if (conflict.rows.length > 0) {
        res.status(409).json({ success: false, error: 'Conflito de horário detectado' })
        return
      }
    }

    const result = await pool.query(
      `UPDATE schedule_slots SET
         day_of_week = COALESCE($1, day_of_week),
         start_time  = COALESCE($2, start_time),
         end_time    = COALESCE($3, end_time)
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [day_of_week ?? null, start_time ?? null, end_time ?? null, req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Slot não encontrado' })
      return
    }
    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('updateSlot error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function deleteSlot(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'DELETE FROM schedule_slots WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Slot não encontrado' })
      return
    }
    res.json({ success: true, message: 'Slot removido com sucesso' })
  } catch (err) {
    console.error('deleteSlot error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
