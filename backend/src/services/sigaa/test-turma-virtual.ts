/**
 * Testa navegação em turma virtual (notas, frequência, materiais).
 *
 * Uso:
 *   npx ts-node src/services/sigaa/test-turma-virtual.ts CPF SENHA
 *   npx ts-node src/services/sigaa/test-turma-virtual.ts CPF SENHA "quimica" "ingles"
 */
import { connect } from './sigaaPortal'
import { getGrades, getAttendance, getMaterials } from './sigaaTurmaVirtual'
import type { SigaaDisciplina } from './types'

async function testTurma(
  session: any,
  disc: SigaaDisciplina,
  portalHtml: string
) {
  console.log(`\n${'═'.repeat(60)}`)
  console.log(`  ${disc.nome}`)
  console.log(`  Turma ID: ${disc.turmaId}`)
  console.log('═'.repeat(60))

  // Notas
  console.log('\n── NOTAS ──')
  try {
    const notas = await getGrades(session, disc.turmaId, portalHtml)
    if (notas.length === 0) {
      console.log('  (nenhuma nota lançada)')
    }
    for (const n of notas) {
      console.log(`  [${n.abreviacao}] ${n.titulo}: ${n.valor !== null ? n.valor : '—'} / ${n.maxValor}`)
    }
  } catch (err: any) {
    console.error(`  ERRO: ${err.message}`)
  }

  // Frequência
  console.log('\n── FREQUÊNCIA ──')
  try {
    const { frequencias, resumo } = await getAttendance(session, disc.turmaId, portalHtml)
    if (frequencias.length === 0) {
      console.log('  (nenhum registro na tabela)')
    }
    for (const f of frequencias) {
      const icon = f.status === 'present' ? '✅' : f.status === 'absent' ? '❌' : f.status === 'unregistered' ? '⚠️' : '🔵'
      console.log(`  ${icon} ${f.data} → ${f.status}${f.faltas > 0 ? ` (${f.faltas} falta${f.faltas > 1 ? 's' : ''})` : ''}`)
    }
    if (resumo) {
      const alert = resumo.percentual < 75 ? ' ⚠️ ABAIXO DO MÍNIMO (75%)' : ''
      console.log(`  ── Resumo: ${resumo.presencas} presenças / ${resumo.totalAulas} aulas = ${resumo.percentual}%${alert}`)
    }
  } catch (err: any) {
    console.error(`  ERRO: ${err.message}`)
  }

  // Materiais
  console.log('\n── MATERIAIS ──')
  try {
    const materiais = await getMaterials(session, disc.turmaId, portalHtml)
    if (materiais.length === 0) {
      console.log('  (nenhum material encontrado)')
    }
    for (const m of materiais.slice(0, 5)) {
      console.log(`  📎 ${m.titulo} [${m.tipo}]`)
    }
    if (materiais.length > 5) {
      console.log(`  ... e mais ${materiais.length - 5}`)
    }
  } catch (err: any) {
    console.error(`  ERRO: ${err.message}`)
  }
}

async function main() {
  const cpf = process.argv[2]
  const senha = process.argv[3]
  const filters = process.argv.slice(4).map(f => f.toLowerCase())

  if (!cpf || !senha) {
    console.error('Uso: npx ts-node src/services/sigaa/test-turma-virtual.ts CPF SENHA [filtro1] [filtro2]')
    console.error('Exemplo: npx ts-node src/services/sigaa/test-turma-virtual.ts 12345 senha "quimica" "ingles"')
    process.exit(1)
  }

  console.log('Conectando ao SIGAA...')

  const { session, data } = await connect(cpf, senha, { autoConfirmNews: true })
  const portalHtml = session.portalHtml || ''

  // Filter disciplines
  let discs = data.disciplinas.filter(d => d.turmaId)
  if (filters.length > 0) {
    discs = discs.filter(d =>
      filters.some(f => d.nome.toLowerCase().includes(f))
    )
  }

  if (discs.length === 0) {
    console.log('Nenhuma disciplina encontrada com os filtros informados.')
    console.log('Disponíveis:', data.disciplinas.map(d => d.nome).join(', '))
    return
  }

  console.log(`Testando ${discs.length} disciplina(s)...`)

  for (const disc of discs) {
    await testTurma(session, disc, portalHtml)
  }

  console.log('\n✅ Teste concluído!')
}

main().catch(err => {
  console.error(`\nErro: ${err.message}`)
  if (err.code) console.error(`Código: ${err.code}`)
  process.exit(1)
})
