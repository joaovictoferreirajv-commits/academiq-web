import * as cheerio from 'cheerio'
import { authenticatedPost } from './sigaaSession'
import type {
  SigaaSessionData,
  SigaaNota,
  SigaaFrequencia,
  SigaaFrequenciaResumo,
  SigaaMaterial,
  SigaaTurmaVirtualData,
} from './types'
import { SigaaError } from './types'

/**
 * Enters a turma virtual by submitting the form with frontEndIdTurma.
 * Returns the HTML of the turma virtual main page.
 *
 * The SIGAA onclick uses jsfcljs:
 * jsfcljs(document.getElementById('FORM_ID'), {
 *   'FORM_ID:BUTTON_ID':'FORM_ID:BUTTON_ID',
 *   'frontEndIdTurma':'HEX_HASH'
 * }, '')
 */
async function enterTurmaVirtual(
  session: SigaaSessionData,
  turmaId: string,
  portalHtml: string
): Promise<string> {
  const $ = cheerio.load(portalHtml)

  // Find the link with this specific turmaId
  const $link = $(`a[onclick*="'${turmaId}'"]`).first()
  if (!$link.length) {
    throw new SigaaError(`Turma virtual ${turmaId} não encontrada no portal`, 'PARSE_ERROR')
  }

  const onclick = $link.attr('onclick') || ''

  // Extract form ID from: document.getElementById('form_acessarTurmaVirtual...')
  const formIdMatch = onclick.match(/getElementById\(['"]([^'"]+)['"]\)/)
  if (!formIdMatch) {
    throw new SigaaError(`Formulário da turma ${turmaId} não encontrado`, 'PARSE_ERROR')
  }
  const formId = formIdMatch[1]

  // Extract the jsfcljs key-value pairs: {'key1':'val1','key2':'val2'}
  const paramsMatch = onclick.match(/jsfcljs\([^,]+,\s*\{([^}]+)\}/)
  if (!paramsMatch) {
    throw new SigaaError(`Parâmetros jsfcljs da turma ${turmaId} não encontrados`, 'PARSE_ERROR')
  }

  // Parse the params object: 'key':'value' pairs
  const paramsStr = paramsMatch[1]
  const paramPairs: string[] = []
  const pairRegex = /'([^']+)'\s*:\s*'([^']*)'/g
  let pairMatch
  while ((pairMatch = pairRegex.exec(paramsStr)) !== null) {
    paramPairs.push(`${encodeURIComponent(pairMatch[1])}=${encodeURIComponent(pairMatch[2])}`)
  }

  // Get the form element for action URL and hidden fields
  const $form = $(`#${formId}`)
  if (!$form.length) {
    throw new SigaaError(`Formulário ${formId} não encontrado no HTML`, 'PARSE_ERROR')
  }

  const action = $form.attr('action') || ''

  // Collect hidden form fields
  const formData: string[] = []
  $form.find('input[type="hidden"]').each((_, input) => {
    const name = $(input).attr('name')
    const value = $(input).attr('value') || ''
    if (name) {
      formData.push(`${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    }
  })

  // Merge jsfcljs params (they override/add to hidden fields)
  formData.push(...paramPairs)

  const result = await authenticatedPost(session, action, formData.join('&'))
  return result.body
}

/**
 * Navigates to a section within a turma virtual by clicking a menu item.
 * The menu uses jsfcljs form submissions via formMenu.
 *
 * Example onclick for "Ver Notas":
 * jsfcljs(document.getElementById('formMenu'),
 *   {'formMenu:j_id_jsp_311393315_97':'formMenu:j_id_jsp_311393315_97'},'')
 */
async function navigateToSection(
  session: SigaaSessionData,
  turmaHtml: string,
  menuItemText: string
): Promise<string> {
  const $ = cheerio.load(turmaHtml)

  // Find menu item by text content inside .itemMenu divs
  let targetOnclick = ''

  $('a').each((_, el) => {
    const $el = $(el)
    const menuDiv = $el.find('.itemMenu')
    if (menuDiv.length) {
      const text = menuDiv.text().trim().toLowerCase()
      if (text === menuItemText.toLowerCase()) {
        targetOnclick = $el.attr('onclick') || ''
        return false // break
      }
    }
  })

  if (!targetOnclick) {
    throw new SigaaError(
      `Menu item "${menuItemText}" não encontrado na turma virtual`,
      'PARSE_ERROR'
    )
  }

  const onclick = targetOnclick

  // Extract form ID: document.getElementById('formMenu')
  const formIdMatch = onclick.match(/getElementById\(['"]([^'"]+)['"]\)/)
  if (!formIdMatch) {
    throw new SigaaError(`Formulário do menu "${menuItemText}" não encontrado`, 'PARSE_ERROR')
  }
  const formId = formIdMatch[1]

  // Extract jsfcljs params
  const paramsMatch = onclick.match(/jsfcljs\([^,]+,\s*\{([^}]+)\}/)
  if (!paramsMatch) {
    throw new SigaaError(`Parâmetros jsfcljs de "${menuItemText}" não encontrados`, 'PARSE_ERROR')
  }

  const paramPairs: string[] = []
  const pairRegex = /'([^']+)'\s*:\s*'([^']*)'/g
  let pairMatch
  while ((pairMatch = pairRegex.exec(paramsMatch[1])) !== null) {
    paramPairs.push(`${encodeURIComponent(pairMatch[1])}=${encodeURIComponent(pairMatch[2])}`)
  }

  // Get form for action and hidden fields
  const $form = $(`#${formId}`)
  if (!$form.length) {
    throw new SigaaError(`Formulário ${formId} não encontrado`, 'PARSE_ERROR')
  }

  const action = $form.attr('action') || ''

  const formData: string[] = []
  $form.find('input[type="hidden"]').each((_, input) => {
    const name = $(input).attr('name')
    const value = $(input).attr('value') || ''
    if (name) {
      formData.push(`${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    }
  })

  formData.push(...paramPairs)

  const result = await authenticatedPost(session, action, formData.join('&'))
  return result.body
}

/**
 * Navigates to the grades section within a turma virtual.
 * Parses the grades table and returns structured data.
 */
export async function getGrades(
  session: SigaaSessionData,
  turmaId: string,
  portalHtml: string
): Promise<SigaaNota[]> {
  try {
    const turmaHtml = await enterTurmaVirtual(session, turmaId, portalHtml)

    // Navigate to "Ver Notas" via menu form submission
    const gradesHtml = await navigateToSection(session, turmaHtml, 'Ver Notas')

    return parseGradesHtml(gradesHtml)
  } catch (err) {
    if (err instanceof SigaaError) throw err
    return [] // Silently fail for individual turmas
  }
}

/**
 * Parses grades from the SIGAA "Ver Notas" page.
 *
 * Real SIGAA structure (CEFET-MG):
 * - Table: table.tabelaRelatorio
 * - Header row #1: Matrícula | Nome | Unid. 1 (colspan=N) | Reposição | Resultado | Faltas | Sit.
 * - Header row #2 (id="trAval"): Assessment columns with hidden inputs:
 *     <th id="aval_[ID]">AV1</th>
 *     <input id="denAval_[ID]" value="Assessment Name"/>
 *     <input id="notaAval_[ID]" value="5.0"/>  (max score)
 *     <input id="pesoAval_[ID]" value="1"/>
 *   Then <th id="unid">Nota</th> for unit total
 * - Data rows: Matrícula | Nome | grade1 | grade2 | ... | unitTotal | reposição | resultado | faltas | sit.
 * - Only one data row (the logged-in student)
 * - Grades use comma as decimal separator (5,0)
 */
function parseGradesHtml(html: string): SigaaNota[] {
  const $ = cheerio.load(html)
  const notas: SigaaNota[] = []

  // Check for "no grades" message
  if ($('ul.warning').text().includes('não foram lançadas notas')) {
    return []
  }

  // Extract assessment metadata from hidden inputs in the trAval header row
  // Structure: <th id="aval_[ID]">AV1</th> followed by hidden inputs:
  //   denAval_[ID] = full name, notaAval_[ID] = max score
  interface AssessmentMeta {
    id: string
    abrev: string
    nome: string
    maxNota: number
  }
  const assessments: AssessmentMeta[] = []

  const $trAval = $('tr#trAval')
  if (!$trAval.length) return []

  $trAval.find('th').each((_, th) => {
    const thId = $(th).attr('id') || ''
    if (thId.startsWith('aval_')) {
      const avalId = thId.replace('aval_', '')
      const abrev = $(th).text().trim()
      const nome = $(`#denAval_${avalId}`).val()?.toString() || abrev
      const maxNota = parseFloat($(`#notaAval_${avalId}`).val()?.toString() || '100')

      assessments.push({
        id: avalId,
        abrev,
        nome,
        maxNota: isNaN(maxNota) ? 100 : maxNota,
      })
    }
  })

  if (assessments.length === 0) return []

  // Find the student's data row (first data row in tbody)
  const $dataRow = $('table.tabelaRelatorio tbody tr').first()
  if (!$dataRow.length) return []

  const $tds = $dataRow.find('td')

  // Data columns start after Matrícula (0) and Nome (1)
  for (let i = 0; i < assessments.length; i++) {
    const meta = assessments[i]
    const tdIndex = 2 + i
    const cellText = $tds.eq(tdIndex).text().trim().replace(',', '.')
    const valor = cellText ? parseFloat(cellText) : null

    notas.push({
      titulo: meta.nome,
      abreviacao: meta.abrev,
      valor: valor !== null && !isNaN(valor) ? valor : null,
      maxValor: meta.maxNota,
    })
  }

  return notas
}

/**
 * Navigates to the attendance section within a turma virtual.
 * Parses the attendance records and returns structured data.
 */
export async function getAttendance(
  session: SigaaSessionData,
  turmaId: string,
  portalHtml: string
): Promise<{ frequencias: SigaaFrequencia[]; resumo?: SigaaFrequenciaResumo }> {
  try {
    const turmaHtml = await enterTurmaVirtual(session, turmaId, portalHtml)

    // Navigate to "Frequência" via menu form submission
    const attendanceHtml = await navigateToSection(session, turmaHtml, 'Frequência')

    return parseAttendanceHtml(attendanceHtml)
  } catch (err) {
    if (err instanceof SigaaError) throw err
    return { frequencias: [] }
  }
}

/**
 * Parses attendance records from the SIGAA "Frequência" page.
 *
 * Real SIGAA structure (CEFET-MG):
 * - Table: table.listing with 2 columns: "Data" + "Situação"
 * - Row classes: linhaPar / linhaImpar
 * - Status formats:
 *   - "Presente" → present
 *   - "2 Falta(s)" → absent (number indicates how many absences)
 *   - "<span style='color: red;'>Não Registrada</span>" → unregistered
 *   - "Justificada" / "Justificado" → justified
 * - Summary: div.botoes-show with "Presenças Registradas: N",
 *   "Número de Aulas definidas pela CH: N", "Porcentagem de Frequência: N%"
 */
function parseAttendanceHtml(html: string): { frequencias: SigaaFrequencia[]; resumo?: SigaaFrequenciaResumo } {
  const $ = cheerio.load(html)
  const frequencias: SigaaFrequencia[] = []

  $('table.listing tr').each((_, tr) => {
    const $tds = $(tr).find('td')
    if ($tds.length < 2) return
    if ($(tr).find('th').length > 0) return

    const dateText = $tds.eq(0).text().trim()
    const dateMatch = dateText.match(/(\d{2})\/(\d{2})\/(\d{4})/)
    if (!dateMatch) return

    const data = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}` // ISO format

    // Parse status from second column
    const statusRaw = $tds.eq(1).text().trim()
    const statusLower = statusRaw.toLowerCase()
    const cellHtml = $tds.eq(1).html()?.toLowerCase() || ''

    let status: SigaaFrequencia['status'] = 'present'
    let faltas = 0

    if (statusLower.includes('falta')) {
      // "2 Falta(s)" or "1 Falta(s)" — extract the count
      status = 'absent'
      const countMatch = statusRaw.match(/(\d+)\s*Falta/i)
      faltas = countMatch ? parseInt(countMatch[1]) : 1
    } else if (statusLower.includes('não registrada') || statusLower.includes('nao registrada') ||
               cellHtml.includes('não registrada') || cellHtml.includes('nao registrada')) {
      status = 'unregistered'
    } else if (statusLower.includes('justificad')) {
      status = 'justified'
    }
    // else: "Presente" → status remains 'present', faltas = 0

    frequencias.push({ data, status, faltas })
  })

  // Parse summary section: div.botoes-show
  let resumo: SigaaFrequenciaResumo | undefined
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

/**
 * Navigates to the materials section within a turma virtual.
 * Returns links to files, videos, and other materials.
 */
export async function getMaterials(
  session: SigaaSessionData,
  turmaId: string,
  portalHtml: string
): Promise<SigaaMaterial[]> {
  try {
    const turmaHtml = await enterTurmaVirtual(session, turmaId, portalHtml)

    // The main turma virtual page already shows topic content with materials.
    // Also try navigating to explicit sections.
    const materiais: SigaaMaterial[] = []

    // Parse materials from the main page (topic content)
    materiais.push(...parseMaterialsHtml(turmaHtml))

    // Try to get files from "Arquivos" section
    try {
      const arquivosHtml = await navigateToSection(session, turmaHtml, 'Arquivos')
      materiais.push(...parseMaterialsHtml(arquivosHtml))
    } catch {
      // Section may not exist
    }

    return materiais
  } catch (err) {
    if (err instanceof SigaaError) throw err
    return []
  }
}

/**
 * Parses materials/files from the turma virtual HTML.
 */
function parseMaterialsHtml(html: string): SigaaMaterial[] {
  const $ = cheerio.load(html)
  const materiais: SigaaMaterial[] = []

  // Materials are in topic content divs or listing tables
  $('table.listing tr, div.conteudotopico a, li.material').each((_, el) => {
    const $el = $(el)
    const $link = $el.is('a') ? $el : $el.find('a').first()
    const titulo = $link.text().trim() || $el.find('td').first().text().trim()

    if (!titulo) return

    const url = $link.attr('href') || ''
    const descricao = $el.find('td').last().text().trim()

    // Detect material type
    let tipo: SigaaMaterial['tipo'] = 'arquivo'
    const textoLower = (titulo + descricao).toLowerCase()
    if (textoLower.includes('vídeo') || textoLower.includes('video') || textoLower.includes('youtube')) {
      tipo = 'video'
    } else if (textoLower.includes('link') || textoLower.includes('site') || url.includes('http')) {
      tipo = 'link'
    } else if (textoLower.includes('tarefa') || textoLower.includes('atividade')) {
      tipo = 'tarefa'
    }

    // Try to extract posting date
    const dateMatch = $el.text().match(/(\d{2}\/\d{2}\/\d{4})/)
    const dataPostagem = dateMatch ? dateMatch[1] : undefined

    materiais.push({
      titulo,
      descricao: descricao !== titulo ? descricao : undefined,
      tipo,
      url: url || undefined,
      dataPostagem,
    })
  })

  return materiais
}

/**
 * Extracts all data from a turma virtual (grades, attendance, materials).
 */
export async function getAllTurmaData(
  session: SigaaSessionData,
  turmaId: string,
  portalHtml: string,
  options: { grades?: boolean; attendance?: boolean; materials?: boolean } = {}
): Promise<SigaaTurmaVirtualData> {
  const { grades = true, attendance = true, materials = true } = options

  const results: SigaaTurmaVirtualData = {
    notas: [],
    frequencias: [],
    materiais: [],
  }

  // Execute requests sequentially to maintain session state
  if (grades) {
    results.notas = await getGrades(session, turmaId, portalHtml)
  }
  if (attendance) {
    const attendanceData = await getAttendance(session, turmaId, portalHtml)
    results.frequencias = attendanceData.frequencias
    results.frequenciaResumo = attendanceData.resumo
  }
  if (materials) {
    results.materiais = await getMaterials(session, turmaId, portalHtml)
  }

  return results
}
