/**
 * Faz dump das seções de notas e frequência de múltiplas matérias.
 *
 * Uso: npx ts-node src/services/sigaa/test-dump-multi.ts CPF SENHA
 */
import fs from 'fs'
import path from 'path'
import { connect } from './sigaaPortal'
import { authenticatedPost } from './sigaaSession'
import * as cheerio from 'cheerio'

const TARGETS = [
  { name: 'quimica', label: 'QUÍMICA BÁSICA', turmaId: 'F44F3B6B6A2BADBE43CCE4DFA5D49802935B30C4' },
  { name: 'progweb', label: 'PROGRAMAÇÃO WEB', turmaId: '0B00D79478E0810F74D43E6658AA55C2BB6DAEDC' },
  { name: 'ingles', label: 'INGLÊS INSTRUMENTAL II', turmaId: '432CC9213015C4B95F04046E4A0C9AEB7C76184C' },
]

async function enterTurma(session: any, portalHtml: string, turmaId: string) {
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

async function navigateToSection(session: any, turmaHtml: string, menuText: string) {
  const $ = cheerio.load(turmaHtml)

  let targetOnclick = ''
  $('a').each((_, el) => {
    const $el = $(el)
    const menuDiv = $el.find('.itemMenu')
    if (menuDiv.length) {
      const text = menuDiv.text().trim()
      if (text.toLowerCase() === menuText.toLowerCase()) {
        targetOnclick = $el.attr('onclick') || ''
        return false
      }
    }
  })

  if (!targetOnclick) throw new Error(`Menu "${menuText}" não encontrado`)

  const formIdMatch = targetOnclick.match(/getElementById\(['"]([^'"]+)['"]\)/)
  if (!formIdMatch) throw new Error(`Form ID para "${menuText}" não encontrado`)
  const formId = formIdMatch[1]

  const paramsMatch = targetOnclick.match(/jsfcljs\([^,]+,\s*\{([^}]+)\}/)
  if (!paramsMatch) throw new Error(`Params para "${menuText}" não encontrados`)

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

async function main() {
  const cpf = process.argv[2]
  const senha = process.argv[3]

  if (!cpf || !senha) {
    console.error('Uso: npx ts-node src/services/sigaa/test-dump-multi.ts CPF SENHA')
    process.exit(1)
  }

  console.log('Conectando ao SIGAA...')
  const { session } = await connect(cpf, senha, { autoConfirmNews: true })
  const portalHtml = session.portalHtml || ''
  const outDir = __dirname

  for (const target of TARGETS) {
    console.log(`\n=== ${target.label} ===`)

    // Notas
    try {
      console.log('  Entrando na turma...')
      const turmaHtml = await enterTurma(session, portalHtml, target.turmaId)

      console.log('  Navegando para "Ver Notas"...')
      const notasHtml = await navigateToSection(session, turmaHtml, 'Ver Notas')
      const notasFile = path.join(outDir, `notas-${target.name}.html`)
      fs.writeFileSync(notasFile, notasHtml, 'utf-8')
      console.log(`  Notas: ${(notasHtml.length / 1024).toFixed(1)} KB → ${notasFile}`)
    } catch (err: any) {
      console.error(`  Erro notas: ${err.message}`)
    }

    // Frequência
    try {
      console.log('  Re-entrando na turma...')
      const turmaHtml2 = await enterTurma(session, portalHtml, target.turmaId)

      console.log('  Navegando para "Frequência"...')
      const freqHtml = await navigateToSection(session, turmaHtml2, 'Frequência')
      const freqFile = path.join(outDir, `frequencia-${target.name}.html`)
      fs.writeFileSync(freqFile, freqHtml, 'utf-8')
      console.log(`  Frequência: ${(freqHtml.length / 1024).toFixed(1)} KB → ${freqFile}`)
    } catch (err: any) {
      console.error(`  Erro frequência: ${err.message}`)
    }
  }

  console.log('\nDumps concluídos!')
}

main().catch(err => {
  console.error(`Erro: ${err.message}`)
  process.exit(1)
})
