import { Response } from 'express'
import { pool } from '../config/database'
import { AuthRequest } from '../types'
import {
  connect,
  getAllTurmaData,
  encryptCredentials,
  decryptCredentials,
  SigaaError,
} from '../services/sigaa'
import type {
  SigaaSessionData,
  SigaaPortalData,
  SigaaDisciplina,
} from '../services/sigaa'

// ── POST /api/sigaa/connect ─────────────────────────────────
// Preview: login + extract portal data. Does NOT persist anything.
export async function connectSigaa(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { cpf, senha, autoConfirmNews } = req.body

    if (!cpf || !senha) {
      res.status(400).json({ success: false, error: 'CPF e senha são obrigatórios' })
      return
    }

    const { data, newsStatus } = await connect(cpf, senha, { autoConfirmNews: !!autoConfirmNews })

    res.json({ success: true, data: { ...data, newsStatus } })
  } catch (err) {
    handleSigaaError(err, res, 'connectSigaa')
  }
}

// ── POST /api/sigaa/import ──────────────────────────────────
// Full import: login → create subjects → extract turma data → persist
export async function importSigaa(req: AuthRequest, res: Response): Promise<void> {
  try {
    const {
      cpf,
      senha,
      disciplinas,
      importGrades = true,
      importAttendance = true,
      importMaterials = false,
      saveCredentials = false,
      autoConfirmNews,
    } = req.body

    if (!cpf || !senha) {
      res.status(400).json({ success: false, error: 'CPF e senha são obrigatórios' })
      return
    }
    if (!disciplinas || !Array.isArray(disciplinas) || disciplinas.length === 0) {
      res.status(400).json({ success: false, error: 'Selecione ao menos uma disciplina' })
      return
    }

    const startTime = Date.now()
    const errors: string[] = []

    // 1. Connect to SIGAA
    const { session, data } = await connect(cpf, senha, { autoConfirmNews: !!autoConfirmNews })

    // 2. Filter selected disciplines
    const selectedDisciplinas = data.disciplinas.filter(d =>
      disciplinas.includes(d.codigo) || disciplinas.includes(d.turmaId)
    )

    if (selectedDisciplinas.length === 0) {
      res.status(400).json({ success: false, error: 'Nenhuma disciplina selecionada encontrada no SIGAA' })
      return
    }

    let subjectsImported = 0
    let gradesImported = 0
    let attendancesImported = 0
    let materialsImported = 0

    // 3. Import each discipline
    for (const disc of selectedDisciplinas) {
      try {
        // 3a. Upsert subject
        const subjectId = await upsertSubject(req.userId!, disc)
        subjectsImported++

        // 3b. Create schedule slots
        await upsertScheduleSlots(req.userId!, subjectId, disc)

        // 3c. Extract turma virtual data (grades, attendance, materials)
        const turmaData = await getAllTurmaData(session, disc.turmaId, session.portalHtml!, {
          grades: importGrades,
          attendance: importAttendance,
          materials: importMaterials,
        })

        // 3d. Import grades (delete existing SIGAA grades first for clean re-import)
        if (importGrades) {
          await pool.query(
            `DELETE FROM grades WHERE subject_id = $1 AND source = 'sigaa'`,
            [subjectId],
          )
          for (const nota of turmaData.notas) {
            if (nota.valor === null) continue // skip ungraded
            await pool.query(
              `INSERT INTO grades (subject_id, user_id, title, grade, weight, max_grade, graded_at, source)
               VALUES ($1, $2, $3, $4, $5, $6, NOW(), 'sigaa')`,
              [subjectId, req.userId, nota.titulo, nota.valor, 1, nota.maxValor],
            )
            gradesImported++
          }
        }

        // 3e. Import attendance (delete existing SIGAA attendance first for clean re-import)
        if (importAttendance) {
          await pool.query(
            `DELETE FROM attendance WHERE subject_id = $1 AND source = 'sigaa'`,
            [subjectId],
          )
          for (const freq of turmaData.frequencias) {
            if (freq.status === 'unregistered') continue
            await pool.query(
              `INSERT INTO attendance (subject_id, user_id, class_date, status, source)
               VALUES ($1, $2, $3, $4, 'sigaa')
               ON CONFLICT (subject_id, class_date) DO UPDATE SET status = EXCLUDED.status, source = 'sigaa'`,
              [subjectId, req.userId, freq.data, freq.status],
            )
            attendancesImported++
          }
          // Store authoritative SIGAA summary for accurate percentage calculation
          // (SIGAA only renders recent sessions in the HTML table, so the summary is more reliable)
          // sigaa_faltas_sum = SUM(freq.faltas) from parsed records = faltas reais ocorridas
          // NÃO usar (total_aulas - presencas) pois total_aulas inclui aulas futuras ainda não realizadas
          const faltasSum = turmaData.frequencias
            .filter(f => f.status === 'absent')
            .reduce((acc, f) => acc + f.faltas, 0)
          if (turmaData.frequenciaResumo) {
            const { totalAulas, presencas, percentual } = turmaData.frequenciaResumo
            await pool.query(
              `UPDATE subjects SET sigaa_total_aulas = $1, sigaa_presencas = $2, sigaa_freq_pct = $3, sigaa_faltas_sum = $4 WHERE id = $5`,
              [totalAulas, presencas, percentual, faltasSum, subjectId],
            )
          }
        }

        // 3f. Import materials
        if (importMaterials && turmaData.materiais.length > 0) {
          for (const mat of turmaData.materiais) {
            await pool.query(
              `INSERT INTO sigaa_materials (subject_id, user_id, title, description, material_type, sigaa_url, posted_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7)
               ON CONFLICT DO NOTHING`,
              [subjectId, req.userId, mat.titulo, mat.descricao ?? null, mat.tipo, mat.url ?? null, mat.dataPostagem ?? null],
            )
            materialsImported++
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        errors.push(`${disc.nome}: ${msg}`)
      }
    }

    // 4. Import activities from "Minhas Atividades" portal section → assessments table
    let assessmentsImported = 0
    if (data.atividades && data.atividades.length > 0) {
      // Fetch all subjects to fuzzy-match by discipline name
      const subjectRows = await pool.query(
        `SELECT id, name FROM subjects WHERE user_id = $1`,
        [req.userId],
      )
      // Replace all SIGAA assessments (clean slate)
      await pool.query(`DELETE FROM assessments WHERE user_id = $1 AND source = 'sigaa'`, [req.userId])

      for (const atv of data.atividades) {
        // Parse "DD/MM/YYYY HH:MM" or "DD/MM/YYYY"
        const prazoMatch = atv.prazo.match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/)
        if (!prazoMatch) continue

        const [, day, month, year, hour = '23', min = '59'] = prazoMatch
        const dueDate = `${year}-${month}-${day}T${hour}:${min}:00`

        // Fuzzy-match discipline name to a subject
        const atvLower = atv.disciplina.toLowerCase().trim()
        const matched = subjectRows.rows.find(s => {
          const sLower = s.name.toLowerCase()
          return atvLower.includes(sLower.slice(0, 15)) || sLower.includes(atvLower.slice(0, 15))
        })
        if (!matched) continue

        const typeMap: Record<string, string> = {
          'tarefa': 'assignment', 'avaliação': 'exam', 'avaliacao': 'exam',
          'seminário': 'seminar', 'seminario': 'seminar', 'projeto': 'project', 'quiz': 'exam',
        }
        const tipo = typeMap[atv.tipo.toLowerCase()] ?? 'other'

        await pool.query(
          `INSERT INTO assessments (subject_id, user_id, title, type, due_date, status, source)
           VALUES ($1, $2, $3, $4, $5, 'pending', 'sigaa')`,
          [matched.id, req.userId, atv.titulo, tipo, dueDate],
        )
        assessmentsImported++
      }
    }

    // 5. Save/update sigaa_connections (always store student info)
    await upsertSigaaConnection(req.userId!, data, saveCredentials ? { cpf, senha } : null)

    // 6. Record sync history
    const durationMs = Date.now() - startTime
    await pool.query(
      `INSERT INTO sigaa_sync_history
         (user_id, sync_type, status, subjects_imported, grades_imported, attendances_imported, assessments_imported, error_message, duration_ms)
       VALUES ($1, 'full', $2, $3, $4, $5, $6, $7, $8)`,
      [
        req.userId,
        'success',
        subjectsImported,
        gradesImported,
        attendancesImported,
        assessmentsImported,
        errors.length > 0 ? errors.join('; ') : null,
        durationMs,
      ],
    )

    res.status(201).json({
      success: true,
      data: {
        imported: {
          subjects: subjectsImported,
          grades: gradesImported,
          attendances: attendancesImported,
          materials: materialsImported,
          assessments: assessmentsImported,
        },
        errors,
      },
    })
  } catch (err) {
    handleSigaaError(err, res, 'importSigaa')
  }
}

// ── POST /api/sigaa/sync ────────────────────────────────────
// Re-sync: uses stored or provided credentials to refresh data
export async function syncSigaa(req: AuthRequest, res: Response): Promise<void> {
  try {
    let { cpf, senha } = req.body

    // If no credentials provided, fetch stored ones
    if (!cpf || !senha) {
      const conn = await pool.query(
        `SELECT encrypted_cpf, encrypted_senha FROM sigaa_connections WHERE user_id = $1`,
        [req.userId],
      )
      if (conn.rows.length === 0 || !conn.rows[0].encrypted_cpf) {
        res.status(400).json({
          success: false,
          error: 'Nenhuma credencial salva. Forneça CPF e senha ou salve as credenciais primeiro.',
        })
        return
      }
      const decrypted = decryptCredentials({
        encryptedCpf: conn.rows[0].encrypted_cpf,
        encryptedSenha: conn.rows[0].encrypted_senha,
      })
      cpf = decrypted.cpf
      senha = decrypted.senha
    }

    // Update connection status to in_progress
    await pool.query(
      `UPDATE sigaa_connections SET last_sync_status = 'in_progress', updated_at = NOW() WHERE user_id = $1`,
      [req.userId],
    )

    const startTime = Date.now()

    // Connect
    const { session, data } = await connect(cpf, senha, { autoConfirmNews: true })

    // Find all SIGAA-linked subjects for this user
    const existingSubjects = await pool.query(
      `SELECT id, sigaa_code, sigaa_turma_id FROM subjects WHERE user_id = $1 AND source = 'sigaa'`,
      [req.userId],
    )

    let gradesImported = 0
    let attendancesImported = 0
    const errors: string[] = []

    for (const subject of existingSubjects.rows) {
      // Find matching disciplina in fresh SIGAA data
      const disc = data.disciplinas.find(
        d => d.codigo === subject.sigaa_code || d.turmaId === subject.sigaa_turma_id,
      )
      if (!disc) continue

      try {
        const turmaData = await getAllTurmaData(session, disc.turmaId, session.portalHtml!, {
          grades: true,
          attendance: true,
          materials: false,
        })

        // Replace grades (delete + reinsert for clean sync)
        await pool.query(`DELETE FROM grades WHERE subject_id = $1 AND source = 'sigaa'`, [subject.id])
        for (const nota of turmaData.notas) {
          if (nota.valor === null) continue
          await pool.query(
            `INSERT INTO grades (subject_id, user_id, title, grade, weight, max_grade, graded_at, source)
             VALUES ($1, $2, $3, $4, $5, $6, NOW(), 'sigaa')`,
            [subject.id, req.userId, nota.titulo, nota.valor, 1, nota.maxValor],
          )
          gradesImported++
        }

        // Replace attendance (delete + reinsert for clean sync)
        await pool.query(`DELETE FROM attendance WHERE subject_id = $1 AND source = 'sigaa'`, [subject.id])
        for (const freq of turmaData.frequencias) {
          if (freq.status === 'unregistered') continue
          await pool.query(
            `INSERT INTO attendance (subject_id, user_id, class_date, status, source)
             VALUES ($1, $2, $3, $4, 'sigaa')
             ON CONFLICT (subject_id, class_date) DO UPDATE SET status = EXCLUDED.status, source = 'sigaa'`,
            [subject.id, req.userId, freq.data, freq.status],
          )
          attendancesImported++
        }
        // Store authoritative SIGAA summary
        const faltasSum = turmaData.frequencias
          .filter(f => f.status === 'absent')
          .reduce((acc, f) => acc + f.faltas, 0)
        if (turmaData.frequenciaResumo) {
          const { totalAulas, presencas, percentual } = turmaData.frequenciaResumo
          await pool.query(
            `UPDATE subjects SET sigaa_total_aulas = $1, sigaa_presencas = $2, sigaa_freq_pct = $3, sigaa_faltas_sum = $4 WHERE id = $5`,
            [totalAulas, presencas, percentual, faltasSum, subject.id],
          )
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        errors.push(`${disc.nome}: ${msg}`)
      }
    }

    // Also sync activities from "Minhas Atividades"
    let assessmentsImported = 0
    if (data.atividades && data.atividades.length > 0) {
      const subjectRows = await pool.query(
        `SELECT id, name FROM subjects WHERE user_id = $1`,
        [req.userId],
      )
      await pool.query(`DELETE FROM assessments WHERE user_id = $1 AND source = 'sigaa'`, [req.userId])

      for (const atv of data.atividades) {
        const prazoMatch = atv.prazo.match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/)
        if (!prazoMatch) continue
        const [, day, month, year, hour = '23', min = '59'] = prazoMatch
        const dueDate = `${year}-${month}-${day}T${hour}:${min}:00`

        const atvLower = atv.disciplina.toLowerCase().trim()
        const matched = subjectRows.rows.find(s => {
          const sLower = s.name.toLowerCase()
          return atvLower.includes(sLower.slice(0, 15)) || sLower.includes(atvLower.slice(0, 15))
        })
        if (!matched) continue

        const typeMap: Record<string, string> = {
          'tarefa': 'assignment', 'avaliação': 'exam', 'avaliacao': 'exam',
          'seminário': 'seminar', 'seminario': 'seminar', 'projeto': 'project', 'quiz': 'exam',
        }
        const tipo = typeMap[atv.tipo.toLowerCase()] ?? 'other'

        await pool.query(
          `INSERT INTO assessments (subject_id, user_id, title, type, due_date, status, source)
           VALUES ($1, $2, $3, $4, $5, 'pending', 'sigaa')`,
          [matched.id, req.userId, atv.titulo, tipo, dueDate],
        )
        assessmentsImported++
      }
    }

    const durationMs = Date.now() - startTime

    // Update connection status
    await pool.query(
      `UPDATE sigaa_connections
       SET last_sync_at = NOW(), last_sync_status = 'success', last_sync_error = NULL, updated_at = NOW()
       WHERE user_id = $1`,
      [req.userId],
    )

    // Record sync history
    await pool.query(
      `INSERT INTO sigaa_sync_history
         (user_id, sync_type, status, grades_imported, attendances_imported, assessments_imported, error_message, duration_ms)
       VALUES ($1, 'sync', $2, $3, $4, $5, $6, $7)`,
      [
        req.userId,
        'success',
        gradesImported,
        attendancesImported,
        assessmentsImported,
        errors.length > 0 ? errors.join('; ') : null,
        durationMs,
      ],
    )

    res.json({
      success: true,
      data: {
        changes: { gradesImported, attendancesImported },
        errors,
      },
    })
  } catch (err) {
    // Update connection status on failure
    await pool.query(
      `UPDATE sigaa_connections
       SET last_sync_status = 'failed', last_sync_error = $2, updated_at = NOW()
       WHERE user_id = $1`,
      [req.userId, err instanceof Error ? err.message : 'Erro desconhecido'],
    ).catch(() => {})

    handleSigaaError(err, res, 'syncSigaa')
  }
}

// ── GET /api/sigaa/status ───────────────────────────────────
export async function getSigaaStatus(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      `SELECT sigaa_nome, sigaa_matricula, sigaa_curso,
              auto_sync_enabled, last_sync_at, last_sync_status, last_sync_error,
              encrypted_cpf IS NOT NULL AS credentials_saved,
              created_at
       FROM sigaa_connections WHERE user_id = $1`,
      [req.userId],
    )

    if (result.rows.length === 0) {
      res.json({
        success: true,
        data: { connected: false },
      })
      return
    }

    const row = result.rows[0]
    res.json({
      success: true,
      data: {
        connected: true,
        credentialsSaved: row.credentials_saved,
        autoSyncEnabled: row.auto_sync_enabled,
        lastSync: row.last_sync_at,
        lastSyncStatus: row.last_sync_status,
        lastSyncError: row.last_sync_error,
        studentInfo: {
          nome: row.sigaa_nome,
          matricula: row.sigaa_matricula,
          curso: row.sigaa_curso,
        },
        connectedAt: row.created_at,
      },
    })
  } catch (err) {
    console.error('getSigaaStatus error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

// ── GET /api/sigaa/history ──────────────────────────────────
export async function getSigaaHistory(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      `SELECT id, sync_type, status, subjects_imported, grades_imported,
              attendances_imported, assessments_imported, error_message, duration_ms, created_at
       FROM sigaa_sync_history
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.userId],
    )

    res.json({ success: true, data: result.rows })
  } catch (err) {
    console.error('getSigaaHistory error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

// ── DELETE /api/sigaa/disconnect ─────────────────────────────
export async function disconnectSigaa(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = await pool.query(
      `DELETE FROM sigaa_connections WHERE user_id = $1 RETURNING id`,
      [req.userId],
    )

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: 'Nenhuma conexão SIGAA encontrada' })
      return
    }

    res.json({ success: true, data: { message: 'Conexão SIGAA removida. Dados importados foram mantidos.' } })
  } catch (err) {
    console.error('disconnectSigaa error:', err)
    res.status(500).json({ success: false, error: 'Erro interno do servidor' })
  }
}

// ═══════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════

/** Upsert a subject from SIGAA data. Returns the subject ID. */
async function upsertSubject(userId: string, disc: SigaaDisciplina): Promise<string> {
  // Use sigaa_turma_id as the dedup key — sigaa_code is often empty in CEFET-MG
  const existing = await pool.query(
    `SELECT id FROM subjects WHERE user_id = $1 AND sigaa_turma_id = $2`,
    [userId, disc.turmaId],
  )

  if (existing.rows.length > 0) {
    // Update existing
    await pool.query(
      `UPDATE subjects
       SET name = $1, professor = $2, room = $3, sigaa_turma_id = $4,
           sigaa_horario_raw = $5, source = 'sigaa', updated_at = NOW()
       WHERE id = $6`,
      [disc.nome, disc.professor ?? null, disc.sala, disc.turmaId, disc.horarioRaw, existing.rows[0].id],
    )
    return existing.rows[0].id
  }

  // Create new
  const result = await pool.query(
    `INSERT INTO subjects
       (user_id, name, code, professor, room, sigaa_code, sigaa_turma_id, sigaa_horario_raw, source,
        workload_hours, hours_per_class, min_attendance_percent, min_grade, color)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'sigaa', 60, 1, 75, 60, $9)
     RETURNING id`,
    [
      userId,
      disc.nome,
      disc.codigo,
      disc.professor ?? null,
      disc.sala,
      disc.codigo,
      disc.turmaId,
      disc.horarioRaw,
      getRandomColor(),
    ],
  )
  return result.rows[0].id
}

/** Upsert schedule slots from parsed SIGAA schedule. */
async function upsertScheduleSlots(userId: string, subjectId: string, disc: SigaaDisciplina): Promise<void> {
  if (!disc.horarios || disc.horarios.length === 0) return

  // Remove old SIGAA-generated slots for this subject
  await pool.query(
    `DELETE FROM schedule_slots WHERE subject_id = $1 AND user_id = $2`,
    [subjectId, userId],
  )

  for (const h of disc.horarios) {
    await pool.query(
      `INSERT INTO schedule_slots (subject_id, user_id, day_of_week, start_time, end_time)
       VALUES ($1, $2, $3, $4, $5)`,
      [subjectId, userId, h.dayOfWeek, h.startTime, h.endTime],
    )
  }
}

/** Upsert the SIGAA connection record. */
async function upsertSigaaConnection(
  userId: string,
  data: SigaaPortalData,
  credentials: { cpf: string; senha: string } | null,
): Promise<void> {
  const encrypted = credentials ? encryptCredentials(credentials.cpf, credentials.senha) : null

  const existing = await pool.query(
    `SELECT id FROM sigaa_connections WHERE user_id = $1`,
    [userId],
  )

  if (existing.rows.length > 0) {
    if (encrypted) {
      await pool.query(
        `UPDATE sigaa_connections
         SET sigaa_nome = $1, sigaa_matricula = $2, sigaa_curso = $3,
             encrypted_cpf = $4, encrypted_senha = $5,
             last_sync_at = NOW(), last_sync_status = 'success', updated_at = NOW()
         WHERE user_id = $6`,
        [data.aluno.nome, data.aluno.matricula, data.aluno.curso,
         encrypted.encryptedCpf, encrypted.encryptedSenha, userId],
      )
    } else {
      await pool.query(
        `UPDATE sigaa_connections
         SET sigaa_nome = $1, sigaa_matricula = $2, sigaa_curso = $3,
             last_sync_at = NOW(), last_sync_status = 'success', updated_at = NOW()
         WHERE user_id = $4`,
        [data.aluno.nome, data.aluno.matricula, data.aluno.curso, userId],
      )
    }
  } else {
    await pool.query(
      `INSERT INTO sigaa_connections
         (user_id, sigaa_nome, sigaa_matricula, sigaa_curso,
          encrypted_cpf, encrypted_senha, last_sync_at, last_sync_status)
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), 'success')`,
      [
        userId,
        data.aluno.nome,
        data.aluno.matricula,
        data.aluno.curso,
        encrypted?.encryptedCpf ?? null,
        encrypted?.encryptedSenha ?? null,
      ],
    )
  }
}

/** Map SigaaError codes to HTTP status codes. */
function handleSigaaError(err: unknown, res: Response, context: string): void {
  if (err instanceof SigaaError) {
    const statusMap: Record<string, number> = {
      INVALID_CREDENTIALS: 401,
      PENDING_NEWS: 409,
      TIMEOUT: 504,
      SIGAA_UNAVAILABLE: 503,
      RECAPTCHA_DETECTED: 503,
      SESSION_EXPIRED: 401,
      PARSE_ERROR: 502,
      NETWORK_ERROR: 503,
    }
    const status = statusMap[err.code] || 500
    res.status(status).json({ success: false, error: err.message, code: err.code })
    return
  }

  console.error(`${context} error:`, err)
  res.status(500).json({ success: false, error: 'Erro interno do servidor' })
}

/** Random color for new subjects. */
function getRandomColor(): string {
  const colors = [
    '#38BDF8', '#34D399', '#F472B6', '#FBBF24', '#A78BFA',
    '#FB923C', '#2DD4BF', '#E879F9', '#F87171', '#818CF8',
  ]
  return colors[Math.floor(Math.random() * colors.length)]
}
