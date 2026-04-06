/**
 * Script de teste manual do scraper SIGAA.
 *
 * Uso: npx ts-node src/services/sigaa/test-connection.ts SEU_CPF SUA_SENHA
 */
import { connect } from './sigaaPortal'
import { formatSchedule } from './sigaaScheduleParser'

async function main() {
  const cpf = process.argv[2]
  const senha = process.argv[3]

  if (!cpf || !senha) {
    console.error('Uso: npx ts-node src/services/sigaa/test-connection.ts CPF SENHA')
    process.exit(1)
  }

  console.log('🔌 Conectando ao SIGAA do CEFET-MG...\n')

  try {
    const { data, newsStatus } = await connect(cpf, senha, {
      autoConfirmNews: true,
    })

    // Aluno
    console.log('=== ALUNO ===')
    console.log(`Nome: ${data.aluno.nome || '(não extraído)'}`)
    console.log(`Matrícula: ${data.aluno.matricula || '(não extraída)'}`)
    console.log(`Curso: ${data.aluno.curso || '(não extraído)'}`)

    // News
    if (newsStatus.hadPending) {
      console.log(`\n⚠️  Notícia pendente: ${newsStatus.autoConfirmed ? 'auto-confirmada' : 'precisa confirmação manual'}`)
    }

    // Disciplinas
    console.log(`\n=== DISCIPLINAS (${data.disciplinas.length}) ===`)
    for (const d of data.disciplinas) {
      console.log(`\n📘 ${d.nome}`)
      if (d.codigo) console.log(`   Código: ${d.codigo}`)
      console.log(`   Turma ID: ${d.turmaId}`)
      if (d.sala) console.log(`   Sala: ${d.sala}`)
      if (d.horarioRaw) console.log(`   Horário raw: ${d.horarioRaw}`)
      if (d.horarios.length) console.log(`   Horário: ${formatSchedule(d.horarios)}`)
      if (d.periodo) console.log(`   Período: ${d.periodo}`)
    }

    // Atualizações
    console.log(`\n=== ATUALIZAÇÕES (${data.atualizacoes.length}) ===`)
    for (const a of data.atualizacoes.slice(0, 5)) {
      console.log(`  ${a.data} - ${a.disciplina}: ${a.descricao}`)
    }
    if (data.atualizacoes.length > 5) {
      console.log(`  ... e mais ${data.atualizacoes.length - 5}`)
    }

    // Atividades
    console.log(`\n=== ATIVIDADES PENDENTES (${data.atividades.length}) ===`)
    for (const a of data.atividades) {
      console.log(`  ${a.titulo} - ${a.disciplina} (prazo: ${a.prazo || 'sem prazo'})`)
    }

    console.log('\n✅ Teste concluído com sucesso!')

  } catch (err: any) {
    console.error(`\n❌ Erro: ${err.message}`)
    if (err.code) console.error(`   Código: ${err.code}`)
    if (err.details) console.error(`   Detalhes: ${err.details}`)
    process.exit(1)
  }
}

main()
