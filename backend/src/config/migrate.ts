import { pool } from './database'

const SQL = `
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  institution VARCHAR(150),
  course VARCHAR(150),
  theme VARCHAR(10) DEFAULT 'light',
  startup_enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS semesters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(50) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subjects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  semester_id UUID REFERENCES semesters(id) ON DELETE SET NULL,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(20),
  professor VARCHAR(100),
  color VARCHAR(7) DEFAULT '#38BDF8',
  workload_hours INTEGER NOT NULL,
  hours_per_class NUMERIC(4,1) DEFAULT 1.5,
  min_attendance_percent INTEGER DEFAULT 75,
  min_grade INTEGER DEFAULT 60,
  room VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schedule_slots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_date DATE NOT NULL,
  status VARCHAR(10) NOT NULL CHECK (status IN ('present','absent','justified')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(subject_id, class_date)
);

CREATE TABLE IF NOT EXISTS assessments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  type VARCHAR(20) DEFAULT 'exam' CHECK (type IN ('exam','assignment','seminar','project','other')),
  due_date TIMESTAMPTZ NOT NULL,
  weight NUMERIC(5,2),
  max_grade INTEGER DEFAULT 100,
  grade_received NUMERIC(5,2),
  status VARCHAR(15) DEFAULT 'pending' CHECK (status IN ('pending','submitted','graded','cancelled')),
  description TEXT,
  notify_before_hours INTEGER DEFAULT 24,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS grades (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  assessment_id UUID REFERENCES assessments(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(100) NOT NULL,
  grade NUMERIC(5,2) NOT NULL,
  weight NUMERIC(5,2) DEFAULT 1.0,
  max_grade INTEGER DEFAULT 100,
  graded_at DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  content TEXT,
  is_pinned BOOLEAN DEFAULT false,
  tags TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  original_path TEXT NOT NULL,
  file_type VARCHAR(50),
  file_size BIGINT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subjects_user ON subjects(user_id);
CREATE INDEX IF NOT EXISTS idx_schedule_user ON schedule_slots(user_id);
CREATE INDEX IF NOT EXISTS idx_attendance_subject ON attendance(subject_id);
CREATE INDEX IF NOT EXISTS idx_assessments_due ON assessments(user_id, due_date);
CREATE INDEX IF NOT EXISTS idx_grades_subject ON grades(subject_id);

-- =============================================
-- SIGAA Integration Tables & Columns
-- =============================================

-- Conexão SIGAA (por usuário)
CREATE TABLE IF NOT EXISTS sigaa_connections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sigaa_url VARCHAR(255) NOT NULL DEFAULT 'https://sig.cefetmg.br/sigaa',
  encrypted_cpf TEXT,
  encrypted_senha TEXT,
  sigaa_nome VARCHAR(200),
  sigaa_matricula VARCHAR(50),
  sigaa_curso VARCHAR(200),
  auto_sync_enabled BOOLEAN DEFAULT false,
  last_sync_at TIMESTAMPTZ,
  last_sync_status VARCHAR(20) DEFAULT 'never',
  last_sync_error TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Histórico de sincronizações
CREATE TABLE IF NOT EXISTS sigaa_sync_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sync_type VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL,
  subjects_imported INTEGER DEFAULT 0,
  grades_imported INTEGER DEFAULT 0,
  attendances_imported INTEGER DEFAULT 0,
  assessments_imported INTEGER DEFAULT 0,
  error_message TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Materiais/links do SIGAA
CREATE TABLE IF NOT EXISTS sigaa_materials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(300) NOT NULL,
  description TEXT,
  material_type VARCHAR(30),
  sigaa_url TEXT,
  posted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Campos SIGAA nas tabelas existentes
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS sigaa_code VARCHAR(50);
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS sigaa_turma_id VARCHAR(100);
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS sigaa_horario_raw VARCHAR(50);
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS source VARCHAR(20) DEFAULT 'manual';

ALTER TABLE assessments ADD COLUMN IF NOT EXISTS source VARCHAR(20) DEFAULT 'manual';
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS sigaa_id VARCHAR(100);

ALTER TABLE attendance ADD COLUMN IF NOT EXISTS source VARCHAR(20) DEFAULT 'manual';

ALTER TABLE grades ADD COLUMN IF NOT EXISTS source VARCHAR(20) DEFAULT 'manual';

-- SIGAA attendance summary (reliable totals from SIGAA's own summary section)
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS sigaa_total_aulas INTEGER;
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS sigaa_presencas INTEGER;
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS sigaa_freq_pct NUMERIC(5,2);
-- Sum of freq.faltas from parsed records (actual missed aulas, NOT total - presencas which includes future unscheduled)
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS sigaa_faltas_sum INTEGER;

-- Índices SIGAA
CREATE INDEX IF NOT EXISTS idx_sigaa_conn_user ON sigaa_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_sigaa_history_user ON sigaa_sync_history(user_id);
CREATE INDEX IF NOT EXISTS idx_subjects_sigaa_code ON subjects(sigaa_code);
CREATE INDEX IF NOT EXISTS idx_sigaa_materials_subject ON sigaa_materials(subject_id);
`

async function migrate() {
  console.log('Running migrations...')
  try {
    await pool.query(SQL)
    console.log('✓ Migrations completed successfully')
  } catch (err) {
    console.error('Migration failed:', err)
    process.exit(1)
  } finally {
    await pool.end()
  }
}

migrate()
