import { login, authenticatedGet } from './sigaaSession'
import { parseStudentInfo, parseSubjects, parseNews, parseActivities } from './sigaaParser'
import { handlePendingNews } from './sigaaNewsHandler'
import type { SigaaSessionData, SigaaPortalData, SigaaNewsStatus } from './types'
import { SigaaError } from './types'

/**
 * Connects to SIGAA, handles pending news, and extracts all portal data.
 *
 * Flow:
 * 1. Login with CPF/senha
 * 2. Check for pending news (optionally auto-confirm)
 * 3. If news was confirmed, re-fetch the portal page
 * 4. Parse student info, subjects, news updates, activities
 * 5. Return structured data + session for further navigation
 */
export async function connect(
  cpf: string,
  senha: string,
  options: {
    baseUrl?: string
    autoConfirmNews?: boolean
  } = {}
): Promise<{
  session: SigaaSessionData
  data: SigaaPortalData
  newsStatus: SigaaNewsStatus
}> {
  const { baseUrl = 'https://sig.cefetmg.br/sigaa', autoConfirmNews = false } = options

  // Step 1: Login
  const session = await login(cpf, senha, baseUrl)

  if (!session.portalHtml) {
    throw new SigaaError('Não foi possível acessar o portal do discente.', 'SIGAA_UNAVAILABLE')
  }

  let portalHtml = session.portalHtml

  // Step 2: Handle pending news
  const newsStatus = await handlePendingNews(session, portalHtml, autoConfirmNews)

  // Step 3: If news was auto-confirmed, re-fetch the portal
  if (newsStatus.autoConfirmed) {
    const portalResult = await authenticatedGet(session, '/portais/discente/discente.jsf')
    portalHtml = portalResult.body
    session.portalHtml = portalHtml
  }

  // If news is still pending and couldn't be confirmed, throw
  if (newsStatus.needsManual) {
    throw new SigaaError(
      newsStatus.message || 'Há uma notícia pendente no SIGAA que precisa ser confirmada manualmente.',
      'PENDING_NEWS'
    )
  }

  // Step 4: Parse portal data
  const aluno = parseStudentInfo(portalHtml)
  const disciplinas = parseSubjects(portalHtml)
  const atualizacoes = parseNews(portalHtml)
  const atividades = parseActivities(portalHtml)

  return {
    session,
    data: { aluno, disciplinas, atualizacoes, atividades },
    newsStatus,
  }
}
