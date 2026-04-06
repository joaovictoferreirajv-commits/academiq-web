/**
 * Salva o HTML da turma virtual para análise dos parsers.
 *
 * Uso: npx ts-node src/services/sigaa/test-dump-turma.ts CPF SENHA
 */
import fs from 'fs'
import path from 'path'
import { connect } from './sigaaPortal'
import { authenticatedPost } from './sigaaSession'
import * as cheerio from 'cheerio'

async function main() {
  const cpf = process.argv[2]
  const senha = process.argv[3]

  if (!cpf || !senha) {
    console.error('Uso: npx ts-node src/services/sigaa/test-dump-turma.ts CPF SENHA')
    process.exit(1)
  }

  console.log('Conectando ao SIGAA...')

  const { session, data } = await connect(cpf, senha, { autoConfirmNews: true })
  const portalHtml = session.portalHtml || ''

  const disc = data.disciplinas.find(d => d.turmaId)
  if (!disc) {
    console.log('Nenhuma disciplina com turmaId.')
    return
  }

  console.log(`Entrando na turma: ${disc.nome}`)

  // Reproduce enterTurmaVirtual logic to get HTML
  const $ = cheerio.load(portalHtml)
  const $link = $(`a[onclick*="'${disc.turmaId}'"]`).first()
  const onclick = $link.attr('onclick') || ''

  const formIdMatch = onclick.match(/getElementById\(['"]([^'"]+)['"]\)/)
  if (!formIdMatch) { console.log('Form ID not found'); return }
  const formId = formIdMatch[1]

  const paramsMatch = onclick.match(/jsfcljs\([^,]+,\s*\{([^}]+)\}/)
  if (!paramsMatch) { console.log('Params not found'); return }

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

  const outPath = path.join(__dirname, 'turma-dump.html')
  fs.writeFileSync(outPath, result.body, 'utf-8')
  console.log(`\nHTML da turma virtual salvo em: ${outPath}`)
  console.log(`Tamanho: ${(result.body.length / 1024).toFixed(1)} KB`)
}

main().catch(err => {
  console.error(`Erro: ${err.message}`)
  process.exit(1)
})
