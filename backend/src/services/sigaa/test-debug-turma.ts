/**
 * Debug da entrada na turma virtual — mostra status HTTP, redirects, e URL final.
 *
 * Uso: npx ts-node src/services/sigaa/test-debug-turma.ts CPF SENHA
 */
import https from 'https'
import { URL } from 'url'
import { connect } from './sigaaPortal'
import * as cheerio from 'cheerio'

const sigaaAgent = new https.Agent({ rejectUnauthorized: false })

function debugPost(url: string, body: string, cookies: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    let redirectCount = 0

    function doRequest(currentUrl: string, method: string, reqBody?: string) {
      const parsed = new URL(currentUrl)
      const options: https.RequestOptions = {
        hostname: parsed.hostname,
        port: 443,
        path: parsed.pathname + parsed.search,
        method,
        agent: sigaaAgent,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Cookie': cookies.join('; '),
          ...(method === 'POST' && {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': Buffer.byteLength(reqBody || '').toString(),
          }),
        },
      }

      console.log(`\n→ ${method} ${currentUrl}`)
      if (reqBody) console.log(`  Body (first 200 chars): ${reqBody.substring(0, 200)}`)

      const req = https.request(options, (res) => {
        console.log(`← Status: ${res.statusCode}`)
        if (res.headers.location) console.log(`  Location: ${res.headers.location}`)

        // Collect cookies
        const newCookies = res.headers['set-cookie']
        if (newCookies) {
          for (const c of newCookies) {
            console.log(`  Set-Cookie: ${c.split(';')[0]}`)
          }
        }

        if (res.statusCode && [301, 302, 303, 307].includes(res.statusCode) && res.headers.location) {
          redirectCount++
          if (redirectCount > 10) { console.log('Too many redirects'); resolve(); return }
          const loc = res.headers.location.startsWith('http')
            ? res.headers.location
            : `${parsed.protocol}//${parsed.host}${res.headers.location}`
          res.resume()
          doRequest(loc, res.statusCode === 303 ? 'GET' : 'GET') // Browser follows 302 as GET
          return
        }

        const chunks: Buffer[] = []
        res.on('data', (c: Buffer) => chunks.push(c))
        res.on('end', () => {
          const html = Buffer.concat(chunks).toString('utf-8')
          console.log(`  Response size: ${(html.length / 1024).toFixed(1)} KB`)

          // Check what page we landed on
          const $ = cheerio.load(html)
          const title = $('title').text().trim()
          console.log(`  Page title: ${title || '(no title)'}`)

          // Check for turma virtual indicators
          const hasTurmaMenu = html.includes('menuTurmaVirtual') || html.includes('turma_virtual')
          const hasPortal = html.includes('form_acessarTurmaVirtual')
          console.log(`  Is turma virtual: ${hasTurmaMenu}`)
          console.log(`  Is portal: ${hasPortal}`)

          // Look for any navigation/menu links specific to turma virtual
          const links = $('a').map((_, a) => $(a).text().trim()).get().filter(t =>
            t.match(/notas|frequência|materiais|participantes|tarefas|fórum/i)
          )
          if (links.length) console.log(`  Turma links found: ${links.join(', ')}`)

          resolve()
        })
      })

      req.on('error', (err) => { console.error(`Error: ${err.message}`); reject(err) })
      if (reqBody) req.write(reqBody)
      req.end()
    }

    doRequest(url, 'POST', body)
  })
}

async function main() {
  const cpf = process.argv[2]
  const senha = process.argv[3]

  if (!cpf || !senha) {
    console.error('Uso: npx ts-node src/services/sigaa/test-debug-turma.ts CPF SENHA')
    process.exit(1)
  }

  console.log('Conectando ao SIGAA...')
  const { session, data } = await connect(cpf, senha, { autoConfirmNews: true })

  const disc = data.disciplinas[0]
  console.log(`\nTestando entrada na turma: ${disc.nome}`)
  console.log(`Turma ID: ${disc.turmaId}`)

  const portalHtml = session.portalHtml || ''
  const $ = cheerio.load(portalHtml)
  const $link = $(`a[onclick*="'${disc.turmaId}'"]`).first()
  const onclick = $link.attr('onclick') || ''

  // Extract form ID
  const formIdMatch = onclick.match(/getElementById\(['"]([^'"]+)['"]\)/)
  const formId = formIdMatch![1]
  console.log(`Form ID: ${formId}`)

  // Extract jsfcljs params
  const paramsMatch = onclick.match(/jsfcljs\([^,]+,\s*\{([^}]+)\}/)
  const paramPairs: string[] = []
  const pairRegex = /'([^']+)'\s*:\s*'([^']*)'/g
  let m
  while ((m = pairRegex.exec(paramsMatch![1])) !== null) {
    paramPairs.push(`${encodeURIComponent(m[1])}=${encodeURIComponent(m[2])}`)
  }

  // Build form data
  const $form = $(`#${formId}`)
  const action = $form.attr('action') || ''
  const formData: string[] = []
  $form.find('input[type="hidden"]').each((_, input) => {
    const name = $(input).attr('name')
    const value = $(input).attr('value') || ''
    if (name) formData.push(`${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
  })
  formData.push(...paramPairs)

  const fullUrl = `https://sig.cefetmg.br${action}`
  const body = formData.join('&')

  console.log(`\nAction URL: ${fullUrl}`)
  console.log(`Form data fields: ${formData.length}`)
  console.log(`Full body: ${body}`)

  await debugPost(fullUrl, body, session.cookies)
}

main().catch(err => console.error(err.message))
