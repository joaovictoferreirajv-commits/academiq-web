import crypto from 'crypto'
import type { SigaaEncryptedCredentials } from './types'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 16
const TAG_LENGTH = 16

function getEncryptionKey(): Buffer {
  const key = process.env.SIGAA_ENCRYPTION_KEY
  if (!key) {
    throw new Error('SIGAA_ENCRYPTION_KEY not set in environment variables')
  }
  // Derive a 32-byte key from the secret using SHA-256
  return crypto.createHash('sha256').update(key).digest()
}

function encrypt(text: string): string {
  const key = getEncryptionKey()
  const iv = crypto.randomBytes(IV_LENGTH)
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)

  let encrypted = cipher.update(text, 'utf8', 'hex')
  encrypted += cipher.final('hex')

  const tag = cipher.getAuthTag()

  // Format: iv:tag:encrypted (all hex)
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`
}

function decrypt(encryptedText: string): string {
  const key = getEncryptionKey()
  const [ivHex, tagHex, encrypted] = encryptedText.split(':')

  const iv = Buffer.from(ivHex, 'hex')
  const tag = Buffer.from(tagHex, 'hex')
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(tag)

  let decrypted = decipher.update(encrypted, 'hex', 'utf8')
  decrypted += decipher.final('utf8')

  return decrypted
}

export function encryptCredentials(cpf: string, senha: string): SigaaEncryptedCredentials {
  return {
    encryptedCpf: encrypt(cpf),
    encryptedSenha: encrypt(senha),
  }
}

export function decryptCredentials(encrypted: SigaaEncryptedCredentials): { cpf: string; senha: string } {
  return {
    cpf: decrypt(encrypted.encryptedCpf),
    senha: decrypt(encrypted.encryptedSenha),
  }
}
