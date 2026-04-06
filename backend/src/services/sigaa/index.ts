// =============================================
// SIGAA Module — Public API
// =============================================

// Main connection/portal
export { connect } from './sigaaPortal'

// Session management
export { login, authenticatedGet, authenticatedPost } from './sigaaSession'

// HTML parsing
export { parseStudentInfo, parseSubjects, parseNews, parseActivities } from './sigaaParser'

// Schedule code parsing
export { parseScheduleCode, formatSchedule } from './sigaaScheduleParser'

// Turma virtual navigation
export { getGrades, getAttendance, getMaterials, getAllTurmaData } from './sigaaTurmaVirtual'

// News handling
export { detectPendingNews, autoConfirmNews, handlePendingNews } from './sigaaNewsHandler'

// Credential encryption
export { encryptCredentials, decryptCredentials } from './sigaaCrypto'

// Types
export * from './types'
