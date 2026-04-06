export interface User {
  id: string
  name: string
  email: string
  institution?: string
  course?: string
  theme: string
  created_at: string
  updated_at: string
}

export interface RegisterData {
  name: string
  email: string
  password: string
  institution?: string
  course?: string
}

export interface TodayClass {
  id: string
  subject_name: string
  color: string
  professor: string
  room: string
  day_of_week: number
  start_time: string
  end_time: string
}

export interface UpcomingAssessment {
  id: string
  subject_name: string
  color: string
  due_date: string
  title: string
  type: string
  status: string
}

export interface SubjectAtRisk {
  id: string
  name: string
  color: string
  status: 'ok' | 'warning' | 'danger' | 'failed'
  attendance_percent: number
  weighted_avg: number | null
}

export interface HoursPerDay {
  day_of_week: number
  hours: number
}

export interface SubjectAttendance {
  id: string
  name: string
  color: string
  status: 'ok' | 'warning' | 'danger' | 'failed'
  absences_count: number
  max_absences: number
  attendance_percent: number
}

export interface DashboardData {
  today_classes: TodayClass[]
  upcoming_assessments: UpcomingAssessment[]
  overall_average: number | null
  total_absences: number
  subjects_at_risk: SubjectAtRisk[]
  all_subjects_attendance: SubjectAttendance[]
  hours_per_day: HoursPerDay[]
}

export interface Subject {
  id: string
  name: string
  code?: string
  professor?: string
  color: string
  workload_hours: number
  hours_per_class: number
  min_attendance_pct: number
  min_grade: number
  room?: string
  semester_id?: string
  total_classes?: number
  max_absences?: number
  absences_count?: number
  attendance_percent?: number
  weighted_avg?: number | null
  status?: 'ok' | 'warning' | 'danger' | 'failed'
  created_at: string
  updated_at: string
}

export interface Grade {
  id: string
  subject_id: string
  subject_name?: string
  color?: string
  assessment_id?: string
  title: string
  grade: number
  weight: number
  max_grade: number
  graded_at: string
  notes?: string
  created_at: string
}

export interface Attendance {
  id: string
  subject_id: string
  subject_name?: string
  color?: string
  class_date: string
  status: 'present' | 'absent' | 'justified'
  notes?: string
  created_at: string
}

export interface AttendanceSummary {
  total: number
  present: number
  absent: number
  justified: number
  attendance_percent: number
}

export interface Note {
  id: string
  subject_id?: string
  subject_name?: string
  title: string
  content?: string
  is_pinned: boolean
  tags?: string[]
  created_at: string
  updated_at: string
}

export interface FileRecord {
  id: string
  subject_id?: string
  subject_name?: string
  name: string
  original_path: string
  file_type: string
  file_size: number
  created_at: string
}

export interface Assessment {
  id: string
  subject_id: string
  subject_name?: string
  color?: string
  title: string
  type: string
  due_date: string
  weight?: number
  max_grade?: number
  grade_received?: number
  status: string
  description?: string
  created_at: string
  updated_at: string
}

export interface Semester {
  id: string
  name: string
  start_date: string
  end_date: string
  is_current: boolean
  created_at: string
}
