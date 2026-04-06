import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import pool from '../config/database'
import { AuthRequest, JWTPayload } from '../types'

function generateAccessToken(userId: string, email: string): string {
  return jwt.sign(
    { userId, email } as JWTPayload,
    process.env.JWT_SECRET!,
    { expiresIn: process.env.JWT_EXPIRES_IN ?? '7d' } as jwt.SignOptions,
  )
}

function generateRefreshToken(userId: string, email: string): string {
  return jwt.sign(
    { userId, email } as JWTPayload,
    process.env.JWT_SECRET!,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d' } as jwt.SignOptions,
  )
}

async function saveRefreshToken(userId: string, token: string): Promise<void> {
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 30)
  await pool.query(
    'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
    [userId, token, expiresAt],
  )
}

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { name, email, password, institution, course } = req.body

    if (!name || !email || !password) {
      res.status(400).json({ success: false, error: 'Nome, email e senha são obrigatórios' })
      return
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email])
    if (existing.rows.length > 0) {
      res.status(409).json({ success: false, error: 'Email já cadastrado' })
      return
    }

    const password_hash = await bcrypt.hash(password, 10)
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, institution, course)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, institution, course, theme, startup_enabled, created_at`,
      [name, email, password_hash, institution ?? null, course ?? null],
    )

    const user = result.rows[0]
    const accessToken = generateAccessToken(user.id, user.email)
    const refreshToken = generateRefreshToken(user.id, user.email)
    await saveRefreshToken(user.id, refreshToken)

    res.status(201).json({ success: true, data: { user, accessToken, refreshToken } })
  } catch (err) {
    console.error('register error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      res.status(400).json({ success: false, error: 'Email e senha são obrigatórios' })
      return
    }

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email])
    if (result.rows.length === 0) {
      res.status(401).json({ success: false, error: 'Credenciais inválidas' })
      return
    }

    const user = result.rows[0]
    const valid = await bcrypt.compare(password, user.password_hash)
    if (!valid) {
      res.status(401).json({ success: false, error: 'Credenciais inválidas' })
      return
    }

    const accessToken = generateAccessToken(user.id, user.email)
    const refreshToken = generateRefreshToken(user.id, user.email)
    await saveRefreshToken(user.id, refreshToken)

    const { password_hash: _ph, ...userSafe } = user
    res.json({ success: true, data: { user: userSafe, accessToken, refreshToken } })
  } catch (err) {
    console.error('login error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function refreshToken(req: Request, res: Response): Promise<void> {
  try {
    const { refreshToken: token } = req.body

    if (!token) {
      res.status(400).json({ success: false, error: 'Refresh token não fornecido' })
      return
    }

    const stored = await pool.query(
      'SELECT * FROM refresh_tokens WHERE token = $1 AND expires_at > NOW()',
      [token],
    )
    if (stored.rows.length === 0) {
      res.status(401).json({ success: false, error: 'Refresh token inválido ou expirado' })
      return
    }

    let payload: JWTPayload
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload
    } catch {
      await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [token])
      res.status(401).json({ success: false, error: 'Refresh token inválido' })
      return
    }

    const accessToken = generateAccessToken(payload.userId, payload.email)
    res.json({ success: true, data: { accessToken } })
  } catch (err) {
    console.error('refreshToken error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  try {
    const { refreshToken: token } = req.body
    if (token) {
      await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [token])
    }
    res.json({ success: true, message: 'Logout realizado com sucesso' })
  } catch (err) {
    console.error('logout error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function updateMe(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { name, institution, course } = req.body
    const fields: string[] = []
    const values: unknown[] = []
    let idx = 1

    if (name !== undefined) { fields.push(`name = $${idx++}`); values.push(name) }
    if (institution !== undefined) { fields.push(`institution = $${idx++}`); values.push(institution) }
    if (course !== undefined) { fields.push(`course = $${idx++}`); values.push(course) }

    if (fields.length === 0) {
      res.status(400).json({ success: false, error: 'Nenhum campo para atualizar' })
      return
    }

    fields.push(`updated_at = NOW()`)
    values.push(req.userId)

    const result = await pool.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx}
       RETURNING id, name, email, institution, course, theme, created_at, updated_at`,
      values,
    )

    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('updateMe error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

export async function getMe(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      `SELECT id, name, email, institution, course, theme, startup_enabled, created_at, updated_at
       FROM users WHERE id = $1`,
      [req.userId],
    )

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Usuário não encontrado' })
      return
    }

    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('getMe error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}
