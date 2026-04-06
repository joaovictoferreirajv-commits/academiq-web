/**
 * Dumps grades + attendance HTML for a specific discipline.
 * Also prints diagnostic info about the HTML structure.
 *
 * Usage: npx ts-node src/services/sigaa/test-dump-notas-freq.ts CPF SENHA [DISC_INDEX]
 *   DISC_INDEX defaults to 0 (first discipline)
 */
import fs from 'fs'
import path from 'path'
import * as cheerio from 'cheerio'
import { connect } from './sigaaPortal'
import { authenticatedPost } from './sigaaSession'

async function enterTurma(session: any, portalHtml: string, turmaId: string): Promise<string> {
  const $ = cheerio.load(portalHtml)
  const $link = $(`a[onclick*="'${turmaId}'"]`).first()
  const onclick = $link.attr('onclick') || ''

  const formIdMatch = onclick.match(/getElementById\(['"]([^'"]+)['"]\)/)
  if (!formIdMatch) throw new Error('Form ID not found')
  const formId = formIdMatch[1]

  const paramsMatch = onclick.match(/jsfcljs\([^,]+,\s*\{([^}]+)\}/)
  if (!paramsMatch) throw new Error('Params not found')

  const paramPairs: string[] = []
  const pairRegex = /'([^']+)'\s*:\s*'([^']*)'/g
  let m
  while ((m = pairRegex.exec(paramsMatch[1])) !== null) {
    paramPairs.push(`${encodeURIComponent(m[1])}=${encodeURIComponent(m[2])}`)
  }

  const $form = $(`#${formId}`)
  const action = $form.attr('action') || ''
  const formData: string[] = []
  $form.find('input[type="hidden"]').each((_, input) => {
    const name = $(input).attr('name')
    const value = $(input).attr('value') || ''
    if (name) formData.push(`${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
  })
  formData.push(...paramPairs)

  const result = await authenticatedPost(session, action, formData.join('&'))
  return result.body
}

async function navigateToSection(session: any, turmaHtml: string, menuText: string): Promise<string> {
  const $ = cheerio.load(turmaHtml)

  let targetOnclick = ''
  $('a').each((_, el) => {
    const $el = $(el)
    const menuDiv = $el.find('.itemMenu')
    if (menuDiv.length) {
      const text = menuDiv.text().trim()
      if (text.toLowerCase() === menuText.toLowerCase()) {
        targetOnclick = $el.attr('onclick') || ''
        return false as any
      }
    }
  })

  if (!targetOnclick) throw new Error(`Menu item "${menuText}" not found`)

  const formIdMatch = targetOnclick.match(/getElementById\(['"]([^'"]+)['"]\)/)
  if (!formIdMatch) throw new Error(`Form ID not found for "${menuText}"`)
  const formId = formIdMatch[1]

  const paramsMatch = targetOnclick.match(/jsfcljs\([^,]+,\s*\{([^}]+)\}/)
  if (!paramsMatch) throw new Error(`Params not found for "${menuText}"`)

  const paramPairs: string[] = []
  const pairRegex = /'([^']+)'\s*:\s*'([^']*)'/g
  let m
  while ((m = pairRegex.exec(paramsMatch[1])) !== null) {
    paramPairs.push(`${encodeURIComponent(m[1])}=${encodeURIComponent(m[2])}`)
  }

  const $form = $(`#${formId}`)
  const action = $form.attr('action') || ''
  const formData: string[] = []
  $form.find('input[type="hidden"]').each((_, input) => {
    const name = $(input).attr('name')
    const value = $(input).attr('value') || ''
    if (name) formData.push(`${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
  })
  formData.push(...paramPairs)

  const result = await authenticatedPost(session, action, formData.join('&'))
  return result.body
}

function diagnoseGradesHtml(html: string) {
  const $ = cheerio.load(html)
  console.log('\n  === GRADES DIAGNOSTICS ===')
  console.log(`  ul.warning text: "${$('ul.warning').text().slice(0, 100)}"`)
  console.log(`  tr#trAval exists: ${$('tr#trAval').length > 0}`)
  console.log(`  table.tabelaRelatorio exists: ${$('table.tabelaRelatorio').length > 0}`)
  console.log(`  All th[id] values: ${$('th[id]').map((_, el) => $(el).attr('id')).get().join(', ')}`)
  console.log(`  First tbody row tds: ${$('table.tabelaRelatorio tbody tr').first().find('td').length}`)
  // Print first 3 hidden inputs with id starting with 'denAval' or 'notaAval'
  const hiddens = $('input[id^="denAval"], input[id^="notaAval"], input[id^="aval"]')
  hiddens.slice(0, 6).each((_, el) => {
    console.log(`  Input: id=${$(el).attr('id')} val=${$(el).val()}`)
  })
  // If no tabelaRelatorio, look for any tables
  if (!$('table.tabelaRelatorio').length) {
    const tableClasses = $('table').map((_, el) => $(el).attr('class') || '(no class)').get()
    console.log(`  All table classes: ${tableClasses.slice(0, 5).join(', ')}`)
  }
}

function diagnoseAttendanceHtml(html: string) {
  const $ = cheerio.load(html)
  console.log('\n  === ATTENDANCE DIAGNOSTICS ===')
  console.log(`  table.listing exists: ${$('table.listing').length > 0}`)
  console.log(`  table.listing rows: ${$('table.listing tr').length}`)
  console.log(`  div.botoes-show exists: ${$('div.botoes-show').length > 0}`)
  console.log(`  div.botoes-show text: "${$('div.botoes-show').text().slice(0, 200)}"`)

  // Sample first 3 data rows
  let count = 0
  $('table.listing tr').each((_, tr) => {
    const $tds = $(tr).find('td')
    if ($tds.length >= 2 && $(tr).find('th').length === 0 && count < 4) {
      const date = $tds.eq(0).text().trim()
      const status = $tds.eq(1).text().trim()
      const statusHtml = $tds.eq(1).html()?.slice(0, 100) || ''
      console.log(`  Row ${count}: date="${date}" status="${status}" html="${statusHtml}"`)
      count++
    }
  })

  if (!$('table.listing').length) {
    const tableClasses = $('table').map((_, el) => $(el).attr('class') || '(no class)').get()
    console.log(`  All table classes: ${tableClasses.slice(0, 8).join(', ')}`)
  }
}

async function main() {
  const cpf = process.argv[2]
  const senha = process.argv[3]
  const discIndex = parseInt(process.argv[4] || '0', 10)

  if (!cpf || !senha) {
    console.error('Uso: npx ts-node src/services/sigaa/test-dump-notas-freq.ts CPF SENHA [DISC_INDEX]')
    process.exit(1)
  }

  console.log('Conectando ao SIGAA...')
  const { session, data } = await connect(cpf, senha, { autoConfirmNews: true })
  const portalHtml = session.portalHtml || ''

  console.log('\nDisciplinas disponíveis:')
  data.disciplinas.forEach((d, i) => console.log(`  [${i}] ${d.nome}`))

  const disc = data.disciplinas[discIndex]
  if (!disc) {
    console.error(`Índice ${discIndex} inválido`)
    process.exit(1)
  }

  console.log(`\nEntrando na turma [${discIndex}]: ${disc.nome}`)

  // --- GRADES ---
  const turmaHtml1 = await enterTurma(session, portalHtml, disc.turmaId)
  console.log('\nNavegando para "Ver Notas"...')
  try {
    const notasHtml = await navigateToSection(session, turmaHtml1, 'Ver Notas')
    const outPath = path.join(__dirname, `notas-dump-${discIndex}.html`)
    fs.writeFileSync(outPath, notasHtml, 'utf-8')
    console.log(`  Salvo: ${outPath} (${(notasHtml.length / 1024).toFixed(1)} KB)`)
    diagnoseGradesHtml(notasHtml)
  } catch (err: any) {
    console.error(`  Erro: ${err.message}`)
  }

  // Re-enter turma for attendance (session state changes after navigation)
  console.log('\nRe-entrando para frequência...')
  const turmaHtml2 = await enterTurma(session, portalHtml, disc.turmaId)
  console.log('Navegando para "Frequência"...')
  try {
    const freqHtml = await navigateToSection(session, turmaHtml2, 'Frequência')
    const outPath = path.join(__dirname, `frequencia-dump-${discIndex}.html`)
    fs.writeFileSync(outPath, freqHtml, 'utf-8')
    console.log(`  Salvo: ${outPath} (${(freqHtml.length / 1024).toFixed(1)} KB)`)
    diagnoseAttendanceHtml(freqHtml)
  } catch (err: any) {
    console.error(`  Erro: ${err.message}`)
  }

  console.log('\nDone!')
}

main().catch(err => {
  console.error(`Erro: ${err.message}`)
  process.exit(1)
})
