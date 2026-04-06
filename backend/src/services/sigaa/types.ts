// =============================================
// Tipos TypeScript do módulo SIGAA
// =============================================

/** Dados do aluno extraídos do portal */
export interface SigaaStudent {
  nome: string
  matricula: string
  curso: string
}

/** Disciplina extraída do portal */
export interface SigaaDisciplina {
  nome: string
  codigo: string
  turmaId: string          // frontEndIdTurma hash
  sala: string
  horarioRaw: string       // ex: "4M34 5T34"
  horarios: SigaaHorario[] // parsed
  periodo: string          // ex: "10/03/2026 - 12/07/2026"
  professor?: string
}

/** Horário parseado de um código como "4M34" */
export interface SigaaHorario {
  dayOfWeek: number   // 0=Dom, 1=Seg ... 6=Sab
  startTime: string   // "08:55"
  endTime: string     // "10:35"
}

/** Atualização/notícia do portal */
export interface SigaaAtualizacao {
  data: string
  disciplina: string
  semestre: string
  descricao: string
  tipo: 'tarefa' | 'noticia' | 'site' | 'video' | 'topico' | 'outro'
}

/** Atividade pendente do portal */
export interface SigaaAtividade {
  titulo: string
  disciplina: string
  prazo: string         // data/hora como string
  tipo: string
}

/** Nota extraída da turma virtual */
export interface SigaaNota {
  titulo: string        // ex: "Método científico (evidências e hipóteses)"
  abreviacao: string    // ex: "AV1", "TH"
  valor: number | null  // nota obtida (null se ainda não lançada)
  maxValor: number      // nota máxima da avaliação (ex: 5.0, 6.0, 3.0)
}

/** Registro de frequência extraído da turma virtual */
export interface SigaaFrequencia {
  data: string          // "2026-03-15"
  status: 'present' | 'absent' | 'justified' | 'unregistered'
  faltas: number        // quantidade de faltas (0 se presente, N se "N Falta(s)")
}

/** Material/link extraído da turma virtual */
export interface SigaaMaterial {
  titulo: string
  descricao?: string
  tipo: 'arquivo' | 'link' | 'video' | 'tarefa'
  url?: string
  dataPostagem?: string
}

/** Resumo de frequência extraído da seção de resumo */
export interface SigaaFrequenciaResumo {
  presencas: number        // total de presenças registradas
  totalAulas: number       // nº de aulas definidas pela CH
  percentual: number       // percentual de frequência (ex: 90)
}

/** Dados completos da turma virtual */
export interface SigaaTurmaVirtualData {
  notas: SigaaNota[]
  frequencias: SigaaFrequencia[]
  frequenciaResumo?: SigaaFrequenciaResumo
  materiais: SigaaMaterial[]
}

/** Resultado completo da conexão ao portal */
export interface SigaaPortalData {
  aluno: SigaaStudent
  disciplinas: SigaaDisciplina[]
  atualizacoes: SigaaAtualizacao[]
  atividades: SigaaAtividade[]
}

/** Status de notícias pendentes */
export interface SigaaNewsStatus {
  hadPending: boolean
  autoConfirmed: boolean
  needsManual: boolean
  message?: string
}

/** Resultado da importação */
export interface SigaaImportResult {
  subjectsImported: number
  gradesImported: number
  attendancesImported: number
  assessmentsImported: number
  materialsImported: number
  errors: string[]
}

/** Sessão ativa do SIGAA (cookies + metadata) */
export interface SigaaSessionData {
  jsessionId: string
  cookies: string[]
  baseUrl: string
  portalHtml?: string
}

/** Credenciais criptografadas */
export interface SigaaEncryptedCredentials {
  encryptedCpf: string
  encryptedSenha: string
}

/** Erros específicos do SIGAA */
export class SigaaError extends Error {
  constructor(
    message: string,
    public code: SigaaErrorCode,
    public details?: string
  ) {
    super(message)
    this.name = 'SigaaError'
  }
}

export type SigaaErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'PENDING_NEWS'
  | 'TIMEOUT'
  | 'SIGAA_UNAVAILABLE'
  | 'RECAPTCHA_DETECTED'
  | 'SESSION_EXPIRED'
  | 'PARSE_ERROR'
  | 'NETWORK_ERROR'
