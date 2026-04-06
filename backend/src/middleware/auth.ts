import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { AuthRequest, JWTPayload } from '../types'

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization

  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Token não fornecido' })
    return
  }

  const token = header.slice(7)

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload
    ;(req as AuthRequest).userId = payload.userId
    ;(req as AuthRequest).userEmail = payload.email
    next()
  } catch {
    res.status(401).json({ success: false, error: 'Token inválido ou expirado' })
  }
}
