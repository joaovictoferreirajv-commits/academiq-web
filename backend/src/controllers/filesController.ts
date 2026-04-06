import { Response } from 'express'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import pool from '../config/database'
import { AuthRequest } from '../types'

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads')

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`
    const ext = path.extname(file.originalname)
    cb(null, `${uniqueSuffix}${ext}`)
  },
})

export const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
})

export async function getFiles(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { subject_id } = req.query
    let query = 'SELECT * FROM files WHERE user_id = $1'
    const params: unknown[] = [req.userId]

    if (subject_id) {
      query += ' AND subject_id = $2'
      params.push(subject_id)
    }

    query += ' ORDER BY created_at DESC'
    const result = await pool.query(query, params)
    res.json({ success: true, data: result.rows })
  } catch (err) {
    console.error('getFiles error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function uploadFile(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, error: 'Nenhum arquivo enviado' })
      return
    }

    const { subject_id } = req.body

    const result = await pool.query(
      `INSERT INTO files (user_id, subject_id, name, original_path, file_type, file_size)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        req.userId,
        subject_id || null,
        req.file.originalname,
        req.file.filename,
        req.file.mimetype,
        req.file.size,
      ],
    )
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('uploadFile error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function downloadFile(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'SELECT * FROM files WHERE id = $1 AND user_id = $2',
      [req.params.id, req.userId],
    )

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Arquivo não encontrado' })
      return
    }

    const file = result.rows[0]
    const filePath = path.join(UPLOAD_DIR, file.original_path)

    if (!fs.existsSync(filePath)) {
      res.status(404).json({ success: false, error: 'Arquivo não encontrado no disco' })
      return
    }

    res.download(filePath, file.name)
  } catch (err) {
    console.error('downloadFile error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function deleteFile(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      'DELETE FROM files WHERE id = $1 AND user_id = $2 RETURNING *',
      [req.params.id, req.userId],
    )

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Arquivo não encontrado' })
      return
    }

    // Remove physical file
    const filePath = path.join(UPLOAD_DIR, result.rows[0].original_path)
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }

    res.json({ success: true, message: 'Arquivo removido com sucesso' })
  } catch (err) {
    console.error('deleteFile error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
