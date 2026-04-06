import { Router, Request, Response } from 'express'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest } from '../types'
import * as auth from '../controllers/authController'
import * as subjects from '../controllers/subjectsController'
import * as schedule from '../controllers/scheduleController'
import * as attendance from '../controllers/attendanceController'
import * as assessments from '../controllers/assessmentsController'
import * as grades from '../controllers/gradesController'
import * as notes from '../controllers/notesController'
import * as dashboard from '../controllers/dashboardController'
import * as semesters from '../controllers/semestersController'
import * as files from '../controllers/filesController'
import * as sigaa from '../controllers/sigaaController'

const router = Router()

// Helper to cast Express Request → AuthRequest for protected handlers
const auth$ = (handler: (req: AuthRequest, res: Response) => Promise<void>) =>
  (req: Request, res: Response) => handler(req as AuthRequest, res)

// ── Auth (public) ─────────────────────────────────────────────
router.post('/auth/register', auth.register)
router.post('/auth/login', auth.login)
router.post('/auth/refresh', auth.refreshToken)
router.post('/auth/logout', auth.logout)
router.get('/auth/me', authMiddleware, auth$(auth.getMe))
router.put('/auth/me', authMiddleware, auth$(auth.updateMe))

// ── Dashboard ─────────────────────────────────────────────────
router.get('/dashboard', authMiddleware, auth$(dashboard.getDashboard))

// ── Subjects ──────────────────────────────────────────────────
router.get('/subjects',     authMiddleware, auth$(subjects.getSubjects))
router.post('/subjects',    authMiddleware, auth$(subjects.createSubject))
router.get('/subjects/:id', authMiddleware, auth$(subjects.getSubject))
router.put('/subjects/:id', authMiddleware, auth$(subjects.updateSubject))
router.delete('/subjects/:id', authMiddleware, auth$(subjects.deleteSubject))

// ── Schedule ──────────────────────────────────────────────────
router.get('/schedule',      authMiddleware, auth$(schedule.getSchedule))
router.post('/schedule',     authMiddleware, auth$(schedule.createSlot))
router.put('/schedule/:id',  authMiddleware, auth$(schedule.updateSlot))
router.delete('/schedule/:id', authMiddleware, auth$(schedule.deleteSlot))

// ── Attendance ────────────────────────────────────────────────
// NOTE: /summary/:subjectId must come before /:id to avoid route shadowing
router.get('/attendance/summary/:subjectId', authMiddleware, auth$(attendance.getAttendanceSummary))
router.get('/attendance',      authMiddleware, auth$(attendance.getAttendance))
router.post('/attendance',     authMiddleware, auth$(attendance.createAttendance))
router.put('/attendance/:id',  authMiddleware, auth$(attendance.updateAttendance))
router.delete('/attendance/:id', authMiddleware, auth$(attendance.deleteAttendance))

// ── Assessments ───────────────────────────────────────────────
router.get('/assessments',      authMiddleware, auth$(assessments.getAssessments))
router.post('/assessments',     authMiddleware, auth$(assessments.createAssessment))
router.put('/assessments/:id',  authMiddleware, auth$(assessments.updateAssessment))
router.delete('/assessments/:id', authMiddleware, auth$(assessments.deleteAssessment))

// ── Grades ────────────────────────────────────────────────────
router.get('/grades',        authMiddleware, auth$(grades.getGrades))
router.post('/grades',       authMiddleware, auth$(grades.createGrade))
router.put('/grades/:id',   authMiddleware, auth$(grades.updateGrade))
router.delete('/grades/:id', authMiddleware, auth$(grades.deleteGrade))

// ── Notes ─────────────────────────────────────────────────────
router.get('/notes',      authMiddleware, auth$(notes.getNotes))
router.post('/notes',     authMiddleware, auth$(notes.createNote))
router.put('/notes/:id',  authMiddleware, auth$(notes.updateNote))
router.delete('/notes/:id', authMiddleware, auth$(notes.deleteNote))

// ── Semesters ─────────────────────────────────────────────────
router.get('/semesters',      authMiddleware, auth$(semesters.getSemesters))
router.post('/semesters',     authMiddleware, auth$(semesters.createSemester))
router.put('/semesters/:id',  authMiddleware, auth$(semesters.updateSemester))
router.delete('/semesters/:id', authMiddleware, auth$(semesters.deleteSemester))

// ── Files ─────────────────────────────────────────────────────
router.get('/files',              authMiddleware, auth$(files.getFiles))
router.post('/files/upload',      authMiddleware, files.upload.single('file'), auth$(files.uploadFile))
router.get('/files/:id/download', authMiddleware, auth$(files.downloadFile))
router.delete('/files/:id',       authMiddleware, auth$(files.deleteFile))

// ── SIGAA Integration ────────────────────────────────────────
router.post('/sigaa/connect',      authMiddleware, auth$(sigaa.connectSigaa))
router.post('/sigaa/import',       authMiddleware, auth$(sigaa.importSigaa))
router.post('/sigaa/sync',         authMiddleware, auth$(sigaa.syncSigaa))
router.get('/sigaa/status',        authMiddleware, auth$(sigaa.getSigaaStatus))
router.get('/sigaa/history',       authMiddleware, auth$(sigaa.getSigaaHistory))
router.delete('/sigaa/disconnect', authMiddleware, auth$(sigaa.disconnectSigaa))

export default router
