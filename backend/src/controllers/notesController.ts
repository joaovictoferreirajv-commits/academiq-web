import { Response } from 'express'
import pool from '../config/database'
import { AuthRequest } from '../types'

export async function getNotes(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { q, subject_id } = req.query
    const params: unknown[] = [req.userId]

    let query = `
      SELECT n.*, s.name AS subject_name, s.color
      FROM notes n
      LEFT JOIN subjects s ON s.id = n.subject_id
      WHERE n.user_id = $1`

    if (q) {
      params.push(`%${q}%`)
      // PostgreSQL allows the same positional parameter to appear twice
      query += ` AND (n.title ILIKE $${params.length} OR n.content ILIKE $${params.length})`
    }

    if (subject_id) {
      params.push(subject_id)
      query += ` AND n.subject_id = $${params.length}`
    }

    query += ' ORDER BY n.is_pinned DESC, n.updated_at DESC'
    const result = await pool.query(query, params)
    res.json({ success: true, data: result.rows })
  } catch (err) {
    console.error('getNotes error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function createNote(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { subject_id, title, content, is_pinned, tags } = req.body

    if (!title) {
      res.status(400).json({ success: false, error: 'Título é obrigatório' })
      return
    }

    const result = await pool.query(
      `INSERT INTO notes (subject_id, user_id, title, content, is_pinned, tags)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [subject_id ?? null, req.userId, title, content ?? null, is_pinned ?? false, tags ?? []],
    )
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('createNote error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function updateNote(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { title, content, is_pinned, tags, subject_id } = req.body

    const result = await pool.query(
      `UPDATE notes SET
         title      = COALESCE($1, title),
         content    = COALESCE($2, content),
         is_pinned  = COALESCE($3, is_pinned),
         tags       = COALESCE($4, tags),
         subject_id = COALESCE($5, subject_id),
         updated_at = NOW()
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [
        title ?? null, content ?? null, is_pinned ?? null,
        tags ?? null, subject_id ?? null,
        req.params.id, req.userId,
      ],
    )

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Nota não encontrada' })
      return
    }
    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('updateNote error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function deleteNote(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'DELETE FROM notes WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId],
    )
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Nota não encontrada' })
      return
    }
    res.json({ success: true, message: 'Nota removida' })
  } catch (err) {
    console.error('deleteNote error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
