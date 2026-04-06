/**
 * Salva o HTML do portal SIGAA em arquivo para análise.
 *
 * Uso: npx ts-node src/services/sigaa/test-dump-html.ts CPF SENHA
 */
import fs from 'fs'
import path from 'path'
import { login } from './sigaaSession'

async function main() {
  const cpf = process.argv[2]
  const senha = process.argv[3]

  if (!cpf || !senha) {
    console.error('Uso: npx ts-node src/services/sigaa/test-dump-html.ts CPF SENHA')
    process.exit(1)
  }

  console.log('Conectando ao SIGAA...')

  try {
    const session = await login(cpf, senha)
    const html = session.portalHtml || ''

    const outPath = path.join(__dirname, 'portal-dump.html')
    fs.writeFileSync(outPath, html, 'utf-8')

    console.log(`\nHTML salvo em: ${outPath}`)
    console.log(`Tamanho: ${(html.length / 1024).toFixed(1)} KB`)
  } catch (err: any) {
    console.error(`Erro: ${err.message}`)
    process.exit(1)
  }
}

main()
