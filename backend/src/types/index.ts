import { Request } from 'express'

export interface User {
  id: string
  name: string
  email: string
  password_hash: string
  institution?: string
  course?: string
  theme: string
  startup_enabled: boolean
  created_at: Date
  updated_at: Date
}

export interface Semester {
  id: string
  user_id: string
  name: string
  start_date: Date
  end_date: Date
  is_current: boolean
  created_at: Date
}

export interface Subject {
  id: string
  user_id: string
  semester_id?: string
  name: string
  code?: string
  professor?: string
  color: string
  workload_hours: number
  hours_per_class: number
  min_attendance_percent: number
  min_grade: number
  room?: string
  created_at: Date
  updated_at: Date
}

export interface ScheduleSlot {
  id: string
  subject_id: string
  user_id: string
  day_of_week: number
  start_time: string
  end_time: string
  created_at: Date
}

export interface Attendance {
  id: string
  subject_id: string
  user_id: string
  class_date: Date
  status: 'present' | 'absent' | 'justified'
  notes?: string
  created_at: Date
}

export interface Assessment {
  id: string
  subject_id: string
  user_id: string
  title: string
  type: 'exam' | 'assignment' | 'seminar' | 'project' | 'other'
  due_date: Date
  weight?: number
  max_grade: number
  grade_received?: number
  status: 'pending' | 'submitted' | 'graded' | 'cancelled'
  description?: string
  notify_before_hours: number
  created_at: Date
  updated_at: Date
}

export interface Grade {
  id: string
  subject_id: string
  assessment_id?: string
  user_id: string
  title: string
  grade: number
  weight: number
  max_grade: number
  graded_at: Date
  notes?: string
  created_at: Date
}

export interface Note {
  id: string
  subject_id?: string
  user_id: string
  title: string
  content?: string
  is_pinned: boolean
  tags?: string[]
  created_at: Date
  updated_at: Date
}

export interface UserFile {
  id: string
  subject_id?: string
  user_id: string
  name: string
  original_path: string
  file_type?: string
  file_size?: number
  created_at: Date
}

export interface RefreshToken {
  id: string
  user_id: string
  token: string
  expires_at: Date
  created_at: Date
}

export interface AuthRequest extends Request {
  userId?: string
  userEmail?: string
}

export interface JWTPayload {
  userId: string
  email: string
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> {
  success: boolean
  data: T[]
  total: number
  page: number
  limit: number
}
