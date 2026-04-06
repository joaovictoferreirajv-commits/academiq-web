import type { SigaaHorario } from './types'

/**
 * Tabela de horários do CEFET-MG
 * Cada slot mapeia turno+aula para horário de início e fim
 */
const HORARIOS_CEFET: Record<string, { start: string; end: string }> = {
  M1: { start: '07:00', end: '07:50' },
  M2: { start: '07:50', end: '08:40' },
  M3: { start: '08:55', end: '09:45' },
  M4: { start: '09:45', end: '10:35' },
  M5: { start: '10:50', end: '11:40' },
  M6: { start: '11:40', end: '12:30' },
  T1: { start: '13:50', end: '14:40' },
  T2: { start: '14:40', end: '15:30' },
  T3: { start: '15:50', end: '16:40' },
  T4: { start: '16:40', end: '17:30' },
  N1: { start: '19:00', end: '19:50' },
  N2: { start: '19:50', end: '20:40' },
  N3: { start: '20:55', end: '21:45' },
  N4: { start: '21:45', end: '22:35' },
}

/**
 * Converte dia SIGAA (2-7) para day_of_week (0-6, Dom=0)
 * SIGAA: 2=Seg, 3=Ter, 4=Qua, 5=Qui, 6=Sex, 7=Sab
 * JS:    0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sab
 */
function sigaaDayToWeekDay(sigaaDay: number): number {
  return sigaaDay - 1 // 2→1(Seg), 3→2(Ter), ..., 7→6(Sab)
}

/**
 * Parseia um único código de horário SIGAA.
 * Ex: "4M34" → [{ dayOfWeek: 3, startTime: "08:55", endTime: "10:35" }]
 *
 * O formato é: DIA + TURNO + AULAS
 * - DIA: dígito 2-7
 * - TURNO: M, T ou N
 * - AULAS: dígitos dos tempos (ex: 34 = tempos 3 e 4)
 *
 * Aulas consecutivas são agrupadas em um único bloco.
 * Aulas não-consecutivas geram blocos separados.
 */
function parseSingleCode(code: string): SigaaHorario[] {
  const match = code.match(/^(\d)([MTN])(\d+)$/)
  if (!match) return []

  const sigaaDay = parseInt(match[1])
  const turno = match[2]
  const aulas = match[3].split('').map(Number)

  if (sigaaDay < 2 || sigaaDay > 7) return []

  const dayOfWeek = sigaaDayToWeekDay(sigaaDay)

  // Group consecutive aulas into blocks
  const blocks: number[][] = []
  let currentBlock: number[] = [aulas[0]]

  for (let i = 1; i < aulas.length; i++) {
    if (aulas[i] === aulas[i - 1] + 1) {
      currentBlock.push(aulas[i])
    } else {
      blocks.push(currentBlock)
      currentBlock = [aulas[i]]
    }
  }
  blocks.push(currentBlock)

  return blocks.map(block => {
    const firstSlot = `${turno}${block[0]}`
    const lastSlot = `${turno}${block[block.length - 1]}`
    const startInfo = HORARIOS_CEFET[firstSlot]
    const endInfo = HORARIOS_CEFET[lastSlot]

    if (!startInfo || !endInfo) return null

    return {
      dayOfWeek,
      startTime: startInfo.start,
      endTime: endInfo.end,
    }
  }).filter((h): h is SigaaHorario => h !== null)
}

/**
 * Parseia string completa de horário SIGAA.
 * Suporta múltiplos códigos separados por espaço.
 *
 * Ex: "4M34 5T34" → [
 *   { dayOfWeek: 3, startTime: "08:55", endTime: "10:35" },
 *   { dayOfWeek: 4, startTime: "15:50", endTime: "17:30" }
 * ]
 */
export function parseScheduleCode(rawCode: string): SigaaHorario[] {
  if (!rawCode || !rawCode.trim()) return []

  const codes = rawCode.trim().split(/\s+/)
  const horarios: SigaaHorario[] = []

  for (const code of codes) {
    horarios.push(...parseSingleCode(code))
  }

  return horarios
}

/**
 * Formata horários parseados em string legível.
 * Ex: "Qua 08:55-10:35, Qui 15:50-17:30"
 */
const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab']

export function formatSchedule(horarios: SigaaHorario[]): string {
  return horarios
    .map(h => `${DIAS_SEMANA[h.dayOfWeek]} ${h.startTime}-${h.endTime}`)
    .join(', ')
}
