/**
 * Testa os parsers contra os dumps HTML salvos (sem conectar ao SIGAA).
 *
 * Uso: npx ts-node src/services/sigaa/test-parse-dumps.ts
 */
import fs from 'fs'
import path from 'path'
import * as cheerio from 'cheerio'

// ---- Grades parser (copy from sigaaTurmaVirtual.ts) ----

function parseGradesHtml(html: string) {
  const $ = cheerio.load(html)

  if ($('ul.warning').text().includes('não foram lançadas notas')) {
    return { notas: [], message: 'Ainda não foram lançadas notas' }
  }

  interface AssessmentMeta {
    id: string; abrev: string; nome: string; maxNota: number
  }
  const assessments: AssessmentMeta[] = []

  const $trAval = $('tr#trAval')
  if (!$trAval.length) return { notas: [], message: 'Tabela de notas não encontrada' }

  let colIdx = 0
  $trAval.find('th').each((_, th) => {
    const thId = $(th).attr('id') || ''
    if (thId.startsWith('aval_')) {
      const avalId = thId.replace('aval_', '')
      const abrev = $(th).text().trim()
      const nome = $(`#denAval_${avalId}`).val()?.toString() || abrev
      const maxNota = parseFloat($(`#notaAval_${avalId}`).val()?.toString() || '100')
      assessments.push({
        id: avalId, abrev, nome,
        maxNota: isNaN(maxNota) ? 100 : maxNota,
      })
    }
    colIdx++
  })

  if (assessments.length === 0) return { notas: [], message: 'Nenhuma avaliação encontrada' }

  const $dataRow = $('table.tabelaRelatorio tbody tr').first()
  if (!$dataRow.length) return { notas: [], message: 'Dados do aluno não encontrados' }

  const $tds = $dataRow.find('td')
  const notas: Array<{ abrev: string; titulo: string; valor: number | null; maxValor: number }> = []

  for (let i = 0; i < assessments.length; i++) {
    const meta = assessments[i]
    const tdIndex = 2 + i
    const cellText = $tds.eq(tdIndex).text().trim().replace(',', '.')
    const valor = cellText ? parseFloat(cellText) : null

    notas.push({
      abrev: meta.abrev,
      titulo: meta.nome,
      valor: valor !== null && !isNaN(valor) ? valor : null,
      maxValor: meta.maxNota,
    })
  }

  return { notas }
}

// ---- Attendance parser (copy from sigaaTurmaVirtual.ts) ----

function parseAttendanceHtml(html: string) {
  const $ = cheerio.load(html)
  const frequencias: Array<{ data: string; status: string; faltas: number }> = []

  $('table.listing tr').each((_, tr) => {
    const $tds = $(tr).find('td')
    if ($tds.length < 2) return
    if ($(tr).find('th').length > 0) return

    const dateText = $tds.eq(0).text().trim()
    const dateMatch = dateText.match(/(\d{2})\/(\d{2})\/(\d{4})/)
    if (!dateMatch) return

    const data = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`

    const statusRaw = $tds.eq(1).text().trim()
    const statusLower = statusRaw.toLowerCase()
    const cellHtml = $tds.eq(1).html()?.toLowerCase() || ''

    let status = 'present'
    let faltas = 0

    if (statusLower.includes('falta')) {
      status = 'absent'
      const countMatch = statusRaw.match(/(\d+)\s*Falta/i)
      faltas = countMatch ? parseInt(countMatch[1]) : 1
    } else if (statusLower.includes('não registrada') || statusLower.includes('nao registrada') ||
               cellHtml.includes('não registrada') || cellHtml.includes('nao registrada')) {
      status = 'unregistered'
    } else if (statusLower.includes('justificad')) {
      status = 'justified'
    }

    frequencias.push({ data, status, faltas })
  })

  let resumo: any = null
  const summaryText = $('div.botoes-show').text()
  if (summaryText) {
    const presencasMatch = summaryText.match(/Presen[çc]as\s*Registradas:\s*(\d+)/i)
    const totalMatch = summaryText.match(/Aulas\s*definidas.*?:\s*(\d+)/i)
    const percentMatch = summaryText.match(/Porcentagem.*?:\s*(\d+)%/i)
    if (presencasMatch && totalMatch) {
      resumo = {
        presencas: parseInt(presencasMatch[1]),
        totalAulas: parseInt(totalMatch[1]),
        percentual: percentMatch ? parseInt(percentMatch[1]) : 0,
      }
    }
  }

  return { frequencias, resumo }
}

// ---- Run tests ----

const subjects = [
  { name: 'Química Básica', notas: 'notas-quimica.html', freq: 'frequencia-quimica.html' },
  { name: 'Programação Web', notas: 'notas-progweb.html', freq: 'frequencia-progweb.html' },
  { name: 'Inglês Instrumental II', notas: 'notas-ingles.html', freq: 'frequencia-ingles.html' },
  { name: 'Empreendedorismo (dump anterior)', notas: 'notas-dump.html', freq: 'frequencia-dump.html' },
]

console.log('=== Teste dos Parsers contra Dumps Reais ===\n')

for (const subj of subjects) {
  console.log(`── ${subj.name} ──`)

  const notasPath = path.join(__dirname, subj.notas)
  if (fs.existsSync(notasPath)) {
    const html = fs.readFileSync(notasPath, 'utf-8')
    const result = parseGradesHtml(html)
    if ((result as any).message) {
      console.log(`  NOTAS: ${(result as any).message}`)
    } else if (result.notas.length > 0) {
      console.log(`  NOTAS: ${result.notas.length} avaliação(ões)`)
      for (const n of result.notas) {
        console.log(`    → [${n.abrev}] ${n.titulo}: ${n.valor ?? '—'}/${n.maxValor}`)
      }
    } else {
      console.log('  NOTAS: nenhuma')
    }
  } else {
    console.log(`  NOTAS: arquivo não encontrado (${subj.notas})`)
  }

  const freqPath = path.join(__dirname, subj.freq)
  if (fs.existsSync(freqPath)) {
    const html = fs.readFileSync(freqPath, 'utf-8')
    const result = parseAttendanceHtml(html)
    const absent = result.frequencias.filter(f => f.status === 'absent')
    const present = result.frequencias.filter(f => f.status === 'present')
    const unreg = result.frequencias.filter(f => f.status === 'unregistered')
    console.log(`  FREQ: ${result.frequencias.length} registros (${present.length} presentes, ${absent.length} faltas, ${unreg.length} não registradas)`)
    for (const f of result.frequencias) {
      const icon = f.status === 'present' ? '✅' : f.status === 'absent' ? '❌' : f.status === 'unregistered' ? '⚠️' : '🔵'
      console.log(`    ${icon} ${f.data} → ${f.status}${f.faltas > 0 ? ` (${f.faltas} falta${f.faltas > 1 ? 's' : ''})` : ''}`)
    }
    if (result.resumo) {
      console.log(`  RESUMO: ${result.resumo.presencas} presenças / ${result.resumo.totalAulas} aulas = ${result.resumo.percentual}%`)
    }
  } else {
    console.log(`  FREQ: arquivo não encontrado (${subj.freq})`)
  }

  console.log('')
}
