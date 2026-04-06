import https from 'https'
import http from 'http'
import { URL } from 'url'
import { SigaaError } from './types'
import type { SigaaSessionData } from './types'

const REQUEST_TIMEOUT = 30_000 // 30s

/**
 * HTTPS agent that skips TLS verification ONLY for SIGAA requests.
 * The CEFET-MG SIGAA has an unverifiable SSL certificate.
 */
const sigaaAgent = new https.Agent({ rejectUnauthorized: false })

/** Cookie jar — stores cookies as key=value strings */
function parseCookies(headers: http.IncomingHttpHeaders, existingCookies: string[]): string[] {
  const setCookies = headers['set-cookie'] || []
  const cookieMap = new Map<string, string>()

  // Parse existing cookies
  for (const c of existingCookies) {
    const [key] = c.split('=')
    cookieMap.set(key, c)
  }

  // Parse new cookies from Set-Cookie headers
  for (const raw of setCookies) {
    const cookiePart = raw.split(';')[0].trim()
    const [key] = cookiePart.split('=')
    cookieMap.set(key, cookiePart)
  }

  return Array.from(cookieMap.values())
}

function cookieHeader(cookies: string[]): string {
  return cookies.join('; ')
}

interface RequestOptions {
  method?: 'GET' | 'POST'
  body?: string
  cookies?: string[]
  followRedirects?: boolean
  maxRedirects?: number
}

interface RequestResult {
  statusCode: number
  headers: http.IncomingHttpHeaders
  body: string
  cookies: string[]
  finalUrl: string
}

/**
 * Makes an HTTP/HTTPS request to the SIGAA server.
 * Handles cookies, redirects, and TLS bypass.
 */
function makeRequest(url: string, options: RequestOptions = {}): Promise<RequestResult> {
  const {
    method = 'GET',
    body,
    cookies = [],
    followRedirects = true,
    maxRedirects = 10,
  } = options

  return new Promise((resolve, reject) => {
    let redirectCount = 0
    let currentCookies = [...cookies]

    function doRequest(currentUrl: string, reqMethod: string, reqBody?: string) {
      const parsed = new URL(currentUrl)
      const isHttps = parsed.protocol === 'https:'
      const lib = isHttps ? https : http

      const reqOptions: https.RequestOptions = {
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: reqMethod,
        agent: isHttps ? sigaaAgent : undefined,
        timeout: REQUEST_TIMEOUT,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
          ...(currentCookies.length > 0 && { Cookie: cookieHeader(currentCookies) }),
          ...(reqMethod === 'POST' && {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': Buffer.byteLength(reqBody || '').toString(),
          }),
        },
      }

      const req = lib.request(reqOptions, (res) => {
        currentCookies = parseCookies(res.headers, currentCookies)

        // Handle redirects (301, 302, 303, 307)
        if (followRedirects && res.statusCode && [301, 302, 303, 307].includes(res.statusCode)) {
          if (redirectCount >= maxRedirects) {
            reject(new SigaaError('Too many redirects', 'NETWORK_ERROR'))
            return
          }
          redirectCount++

          const location = res.headers.location
          if (!location) {
            reject(new SigaaError('Redirect without Location header', 'NETWORK_ERROR'))
            return
          }

          // Resolve relative URLs
          const redirectUrl = location.startsWith('http')
            ? location
            : new URL(location, currentUrl).toString()

          // Consume response body before redirecting
          res.resume()
          // 303 always redirects as GET
          const nextMethod = res.statusCode === 303 ? 'GET' : reqMethod
          doRequest(redirectUrl, nextMethod)
          return
        }

        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf-8'),
            cookies: currentCookies,
            finalUrl: currentUrl,
          })
        })
      })

      req.on('timeout', () => {
        req.destroy()
        reject(new SigaaError(
          'O SIGAA está demorando para responder. Tente novamente em alguns minutos.',
          'TIMEOUT'
        ))
      })

      req.on('error', (err) => {
        if ((err as NodeJS.ErrnoException).code === 'ECONNREFUSED' ||
            (err as NodeJS.ErrnoException).code === 'ENOTFOUND') {
          reject(new SigaaError(
            'O SIGAA está indisponível no momento.',
            'SIGAA_UNAVAILABLE'
          ))
        } else {
          reject(new SigaaError(
            `Erro de rede: ${err.message}`,
            'NETWORK_ERROR',
            err.message
          ))
        }
      })

      if (reqBody) req.write(reqBody)
      req.end()
    }

    doRequest(url, method, body)
  })
}

/**
 * Performs login to SIGAA and returns a session with cookies.
 *
 * Flow:
 * 1. GET /sigaa/verTelaLogin.do → extract action URL with jsessionid
 * 2. POST credentials → follow redirect chain
 * 3. Arrive at portal page → return session + portal HTML
 */
export async function login(
  cpf: string,
  senha: string,
  baseUrl: string = 'https://sig.cefetmg.br/sigaa'
): Promise<SigaaSessionData> {
  // Step 1: GET login page to get jsessionid and form action
  const loginPageUrl = `${baseUrl}/verTelaLogin.do`
  let loginPage: RequestResult

  try {
    loginPage = await makeRequest(loginPageUrl)
  } catch (err) {
    if (err instanceof SigaaError) throw err
    throw new SigaaError('O SIGAA está indisponível no momento.', 'SIGAA_UNAVAILABLE')
  }

  // Extract form action URL (contains jsessionid)
  const actionMatch = loginPage.body.match(/action="([^"]*logar\.do[^"]*)"/)
  if (!actionMatch) {
    // Check for reCAPTCHA
    if (loginPage.body.includes('recaptcha') || loginPage.body.includes('g-recaptcha')) {
      throw new SigaaError(
        'O SIGAA adicionou verificação de segurança. Acesse diretamente pelo navegador.',
        'RECAPTCHA_DETECTED'
      )
    }
    throw new SigaaError(
      'Não foi possível acessar a página de login do SIGAA.',
      'SIGAA_UNAVAILABLE'
    )
  }

  // Build the full action URL
  let actionUrl = actionMatch[1]
  if (actionUrl.startsWith('/')) {
    const parsed = new URL(baseUrl)
    actionUrl = `${parsed.protocol}//${parsed.host}${actionUrl}`
  } else if (!actionUrl.startsWith('http')) {
    actionUrl = `${baseUrl}/${actionUrl}`
  }

  // Step 2: POST login credentials
  const formBody = [
    `user.login=${encodeURIComponent(cpf)}`,
    `user.senha=${encodeURIComponent(senha)}`,
    'width=1920',
    'height=1080',
    'urlRedirect=',
    'subsistemaRedirect=',
    'acao=',
    'acessibilidade=',
  ].join('&')

  const loginResult = await makeRequest(actionUrl, {
    method: 'POST',
    body: formBody,
    cookies: loginPage.cookies,
    followRedirects: true,
  })

  // Check for login failure
  if (loginResult.body.includes('Usuário e/ou senha inválidos') ||
      loginResult.body.includes('Login e/ou senha inv') ||
      loginResult.body.includes('CPF inv')) {
    throw new SigaaError(
      'Credenciais inválidas. Verifique seu CPF e senha.',
      'INVALID_CREDENTIALS'
    )
  }

  // Check for reCAPTCHA on login attempt
  if (loginResult.body.includes('recaptcha') || loginResult.body.includes('g-recaptcha')) {
    throw new SigaaError(
      'O SIGAA adicionou verificação de segurança. Acesse diretamente pelo navegador.',
      'RECAPTCHA_DETECTED'
    )
  }

  // Extract JSESSIONID from cookies
  const jsessionCookie = loginResult.cookies.find(c => c.startsWith('JSESSIONID='))
  const jsessionId = jsessionCookie?.split('=')[1]?.split(';')[0] || ''

  return {
    jsessionId,
    cookies: loginResult.cookies,
    baseUrl,
    portalHtml: loginResult.body,
  }
}

/**
 * Resolves a path relative to the SIGAA base URL.
 * Handles absolute paths (starting with /) by using just the origin.
 */
function resolveUrl(baseUrl: string, path: string): string {
  if (path.startsWith('http')) return path
  // Absolute path like "/sigaa/portais/..." → use origin only
  if (path.startsWith('/')) {
    const parsed = new URL(baseUrl)
    return `${parsed.origin}${path}`
  }
  return `${baseUrl}/${path}`
}

/**
 * Makes an authenticated GET request using an existing session.
 */
export async function authenticatedGet(
  session: SigaaSessionData,
  path: string
): Promise<RequestResult> {
  const url = resolveUrl(session.baseUrl, path)
  return makeRequest(url, { cookies: session.cookies })
}

/**
 * Makes an authenticated POST request using an existing session.
 */
export async function authenticatedPost(
  session: SigaaSessionData,
  path: string,
  body: string
): Promise<RequestResult> {
  const url = resolveUrl(session.baseUrl, path)
  return makeRequest(url, {
    method: 'POST',
    body,
    cookies: session.cookies,
  })
}
