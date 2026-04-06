import * as cheerio from 'cheerio'
import { authenticatedPost } from './sigaaSession'
import type { SigaaSessionData, SigaaNewsStatus } from './types'
import { SigaaError } from './types'

/**
 * Detects if SIGAA is showing a pending news/notification that blocks navigation.
 * This happens when a professor posts a mandatory notice that requires confirmation.
 */
export function detectPendingNews(html: string): boolean {
  const $ = cheerio.load(html)

  // Common indicators of pending news blocking the portal
  const indicators = [
    'lida e confirmada',
    'Confirmar Leitura',
    'confirmarLeitura',
    'noticia_pendente',
    'confirmar a leitura',
  ]

  const bodyText = $('body').text().toLowerCase()
  const bodyHtml = html.toLowerCase()

  return indicators.some(ind =>
    bodyText.includes(ind.toLowerCase()) || bodyHtml.includes(ind.toLowerCase())
  )
}

/**
 * Attempts to auto-confirm pending news on SIGAA.
 * Searches the HTML for the confirmation form/button and submits it.
 */
export async function autoConfirmNews(
  session: SigaaSessionData,
  html: string
): Promise<SigaaNewsStatus> {
  const $ = cheerio.load(html)

  // Look for the confirmation form
  const confirmForm = $('form[action*="confirmar"], form[action*="leitura"]')

  if (!confirmForm.length) {
    // Try finding a confirmation link/button
    const confirmLink = $('a[onclick*="confirmar"], input[value*="Confirmar"]')

    if (!confirmLink.length) {
      return {
        hadPending: true,
        autoConfirmed: false,
        needsManual: true,
        message: 'Há uma notícia pendente no SIGAA. Acesse diretamente pelo navegador para confirmá-la.',
      }
    }

    // Try to extract the onclick action
    const onclick = confirmLink.attr('onclick') || ''
    const formIdMatch = onclick.match(/['"]([^'"]*form[^'"]*)['"]/i)

    if (formIdMatch) {
      const formId = formIdMatch[1]
      const $form = $(`#${formId}`)
      if ($form.length) {
        const action = $form.attr('action') || ''
        if (action) {
          try {
            await authenticatedPost(session, action, '')
            return {
              hadPending: true,
              autoConfirmed: true,
              needsManual: false,
            }
          } catch {
            return {
              hadPending: true,
              autoConfirmed: false,
              needsManual: true,
              message: 'Não foi possível confirmar a notícia automaticamente.',
            }
          }
        }
      }
    }

    return {
      hadPending: true,
      autoConfirmed: false,
      needsManual: true,
      message: 'Há uma notícia pendente no SIGAA. Acesse diretamente pelo navegador para confirmá-la.',
    }
  }

  // Submit the confirmation form
  const action = confirmForm.attr('action') || ''
  const formData: string[] = []

  confirmForm.find('input[type="hidden"]').each((_, input) => {
    const name = $(input).attr('name')
    const value = $(input).attr('value') || ''
    if (name) {
      formData.push(`${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    }
  })

  try {
    const postUrl = action.startsWith('/')
      ? action
      : `/${action}`

    await authenticatedPost(session, postUrl, formData.join('&'))

    return {
      hadPending: true,
      autoConfirmed: true,
      needsManual: false,
    }
  } catch {
    return {
      hadPending: true,
      autoConfirmed: false,
      needsManual: true,
      message: 'Não foi possível confirmar a notícia automaticamente.',
    }
  }
}

/**
 * Checks for pending news and optionally auto-confirms it.
 */
export async function handlePendingNews(
  session: SigaaSessionData,
  html: string,
  autoConfirm: boolean
): Promise<SigaaNewsStatus> {
  const hasPending = detectPendingNews(html)

  if (!hasPending) {
    return {
      hadPending: false,
      autoConfirmed: false,
      needsManual: false,
    }
  }

  if (!autoConfirm) {
    return {
      hadPending: true,
      autoConfirmed: false,
      needsManual: true,
      message: 'Há uma notícia pendente no SIGAA. Deseja que confirmemos automaticamente?',
    }
  }

  return autoConfirmNews(session, html)
}
