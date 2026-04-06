import * as cheerio from 'cheerio'
import { parseScheduleCode } from './sigaaScheduleParser'
import type {
  SigaaStudent,
  SigaaDisciplina,
  SigaaAtualizacao,
  SigaaAtividade,
} from './types'

/**
 * Extrai dados do aluno (nome, matrícula, curso) do HTML do portal.
 */
export function parseStudentInfo(html: string): SigaaStudent {
  const $ = cheerio.load(html)

  let nome = ''
  let matricula = ''
  let curso = ''

  // Try common selectors for student info
  const infoP = $('p.info-docente, p.info-aluno, .usuario').first()
  if (infoP.length) {
    nome = infoP.text().trim()
  }

  // Fallback: "Olá, NOME" pattern
  if (!nome) {
    const bodyText = $('body').text()
    const olaMatch = bodyText.match(/Ol[áa],?\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+?)(?:\s*[,!.\n]|$)/i)
    if (olaMatch) {
      nome = olaMatch[1].trim()
    }
  }

  const bodyText = $('body').text()
  const matMatch = bodyText.match(/Matr[íi]cula:\s*(\d+)/i)
  if (matMatch) matricula = matMatch[1]

  const cursoMatch = bodyText.match(/Curso:\s*([^\n]+)/i)
  if (cursoMatch) curso = cursoMatch[1].trim()

  return { nome, matricula, curso }
}

/**
 * Extrai disciplinas da tabela de turmas no portal do discente.
 *
 * HTML real do CEFET-MG:
 * <td class="descricao">
 *   <form id="form_acessarTurmaVirtual[j_id_N]">
 *     <a onclick="...frontEndIdTurma':'HEX_HASH'...">NOME</a>
 *   </form>
 * </td>
 * <td class="info" style="text-align:left">SALA</td>
 * <td class="info"><center>HORARIO (DATA - DATA)</center></td>
 */
export function parseSubjects(html: string): SigaaDisciplina[] {
  const $ = cheerio.load(html)
  const disciplinas: SigaaDisciplina[] = []

  // Find all subject links that contain frontEndIdTurma
  $('td.descricao a[onclick*="frontEndIdTurma"]').each((_, el) => {
    const $a = $(el)
    const nome = $a.text().trim()
    if (!nome) return

    // Extract turmaId — hash is HEXADECIMAL, not just digits
    const onclick = $a.attr('onclick') || ''
    const turmaMatch = onclick.match(/frontEndIdTurma['"]\s*:\s*['"]([A-Fa-f0-9]+)['"]/)
    const turmaId = turmaMatch ? turmaMatch[1] : ''

    // Extract the form ID for later turma virtual navigation
    const $form = $a.closest('form')
    const formId = $form.attr('id') || ''

    // Navigate to parent row
    const $tr = $a.closest('tr')
    const $infoTds = $tr.find('td.info')

    let sala = ''
    let horarioRaw = ''
    let periodo = ''

    // First info td: sala
    if ($infoTds.length >= 1) {
      sala = $infoTds.eq(0).text().trim()
    }

    // Second info td: horário "4M34 5T34 (23/02/2026 - 04/07/2026)"
    if ($infoTds.length >= 2) {
      const horarioText = $infoTds.eq(1).text().trim()
      // Match: code(s) followed by optional (date - date)
      const horarioMatch = horarioText.match(/^([\dMTN\s]+?)\s*\((.+)\)\s*$/)
      if (horarioMatch) {
        horarioRaw = horarioMatch[1].trim()
        periodo = horarioMatch[2].trim()
      } else {
        horarioRaw = horarioText.replace(/\(.*\)/, '').trim()
      }
    }

    // Extract code from nome (if format is "CODIGO - NOME")
    let codigo = ''
    const codeMatch = nome.match(/^([A-Z]{2,}\d*[-\s]?\d*)\s*[-–]\s*/)
    if (codeMatch) {
      codigo = codeMatch[1].trim()
    }

    const horarios = parseScheduleCode(horarioRaw)

    disciplinas.push({
      nome,
      codigo,
      turmaId,
      sala,
      horarioRaw,
      horarios,
      periodo,
    })
  })

  return disciplinas
}

/**
 * Extrai atualizações/notícias da seção "Últimas Atualizações" do portal.
 *
 * HTML real: dentro de #atualizacoes-turma > div.rotator,
 * cada atualização é uma <table> com 2 rows:
 *   row 1: "DD/MM/YYYY - <a>DISCIPLINA (SEMESTRE)</a>"
 *   row 2: "Descrição (Nova tarefa:, Nova Notícia:, etc)"
 */
export function parseNews(html: string): SigaaAtualizacao[] {
  const $ = cheerio.load(html)
  const atualizacoes: SigaaAtualizacao[] = []

  // Each update is a <table> inside div.rotator
  $('#atualizacoes-turma div.rotator table').each((_, table) => {
    const $rows = $(table).find('tr')
    if ($rows.length < 2) return

    // Row 1: date and discipline
    const firstRowText = $rows.eq(0).find('td').text().trim()
    // Row 2: description
    const descricao = $rows.eq(1).find('td').text().trim()

    if (!descricao) return

    // Parse: "30/03/2026 - INTRODUÇÃO À SOCIOLOGIA (2026.1)"
    const dateMatch = firstRowText.match(/(\d{2}\/\d{2}\/\d{4})\s*[-–]\s*(.+?)(?:\s*\((\d{4}\.\d)\))?\s*$/)
    if (!dateMatch) return

    const data = dateMatch[1]
    const disciplina = dateMatch[2].trim()
    const semestre = dateMatch[3] || ''

    // Detect type from description
    let tipo: SigaaAtualizacao['tipo'] = 'outro'
    const descLower = descricao.toLowerCase()
    if (descLower.includes('tarefa') || descLower.includes('atividade')) tipo = 'tarefa'
    else if (descLower.includes('notícia') || descLower.includes('noticia')) tipo = 'noticia'
    else if (descLower.includes('site') || descLower.includes('link')) tipo = 'site'
    else if (descLower.includes('vídeo') || descLower.includes('video')) tipo = 'video'
    else if (descLower.includes('tópico') || descLower.includes('topico')) tipo = 'topico'

    atualizacoes.push({ data, disciplina, semestre, descricao, tipo })
  })

  return atualizacoes
}

/**
 * Extrai atividades pendentes da seção "Minhas atividades" do portal.
 *
 * HTML real: dentro de #avaliacao-portal > table > tbody,
 * cada atividade é um <tr> com 3 <td>:
 *   td[0]: ícone (img)
 *   td[1]: data + hora + "(Hoje)" ou "(X dias)"
 *   td[2]: <small> DISCIPLINA<br> <strong>Tarefa:</strong> <a>TITULO</a> </small>
 */
export function parseActivities(html: string): SigaaAtividade[] {
  const $ = cheerio.load(html)
  const atividades: SigaaAtividade[] = []

  $('#avaliacao-portal table tbody tr').each((_, tr) => {
    const $tds = $(tr).find('td')
    // Skip semester header rows (they have colspan)
    if ($tds.length < 3) return
    if ($tds.eq(0).attr('colspan')) return

    // td[1]: date and time
    const dateTd = $tds.eq(1).text().trim()
    const dateMatch = dateTd.match(/(\d{2}\/\d{2}\/\d{4})\s*(\d{2}:\d{2})?/)
    const prazo = dateMatch
      ? `${dateMatch[1]}${dateMatch[2] ? ' ' + dateMatch[2] : ''}`
      : ''

    // td[2]: discipline + type + title
    const $small = $tds.eq(2).find('small')
    const smallHtml = $small.html() || ''

    // Extract discipline name (text before <br>)
    const discMatch = smallHtml.match(/^\s*([^<]+?)\s*<br/i)
    const disciplina = discMatch
      ? cheerio.load(discMatch[1])('body').text().trim()
      : ''

    // Extract type (text inside <strong>)
    const $strong = $small.find('strong')
    const tipoRaw = $strong.text().replace(':', '').trim()

    // Extract title (text of the <a> link)
    const $link = $small.find('a')
    const titulo = $link.text().trim() || $small.text().trim()

    if (!titulo) return

    atividades.push({
      titulo,
      disciplina,
      prazo,
      tipo: tipoRaw || 'tarefa',
    })
  })

  return atividades
}
