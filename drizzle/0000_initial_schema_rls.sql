CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Perfil y preferencias del usuario
CREATE TABLE public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  weight_unit TEXT NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lb')),
  effort_scale TEXT NOT NULL DEFAULT 'rir' CHECK (effort_scale IN ('rir', 'rpe')),
  default_rest_seconds INTEGER NOT NULL DEFAULT 180 CHECK (default_rest_seconds BETWEEN 15 AND 900),
  warmup_rest_seconds INTEGER CHECK (warmup_rest_seconds IS NULL OR warmup_rest_seconds BETWEEN 0 AND 600),
  default_unilateral_rest_seconds INTEGER NOT NULL DEFAULT 180 CHECK (default_unilateral_rest_seconds BETWEEN 0 AND 600),
  hide_previous_reps_effort BOOLEAN NOT NULL DEFAULT FALSE,
  rest_timer_sound_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  keep_screen_awake BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Catálogo de ejercicios (semilla pública JSON + personalizados)
CREATE TABLE public.exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL = catálogo global
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('strength', 'cardio', 'plyometrics', 'stretching', 'olympic', 'strongman')),
  equipment TEXT NOT NULL DEFAULT 'barbell',
  mechanic TEXT CHECK (mechanic IN ('compound', 'isolation')),
  force_type TEXT CHECK (force_type IN ('push', 'pull', 'static')),
  is_unilateral BOOLEAN NOT NULL DEFAULT FALSE,
  is_bodyweight BOOLEAN NOT NULL DEFAULT FALSE,
  weight_increment_kg NUMERIC(5,2) NOT NULL DEFAULT 2.50,
  primary_muscles TEXT[] NOT NULL DEFAULT '{}',
  secondary_muscles TEXT[] NOT NULL DEFAULT '{}',
  joints_involved TEXT[] NOT NULL DEFAULT '{}',
  movement_pattern TEXT,
  anatomical_coverage_complete BOOLEAN NOT NULL DEFAULT TRUE,
  instructions TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, slug)
);

-- 3. NIVEL 1 (MUTABLE): Programas periodizados y plantillas
CREATE TABLE public.programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'hypertrophy',
  duration_weeks INTEGER NOT NULL CHECK (duration_weeks BETWEEN 1 AND 52),
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.workout_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  program_id UUID REFERENCES public.programs(id) ON DELETE SET NULL,
  mesocycle_index INTEGER NOT NULL DEFAULT 1,
  microcycle_week INTEGER NOT NULL DEFAULT 1,
  day_index INTEGER NOT NULL DEFAULT 1,
  folder_name TEXT,
  name TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.template_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.workout_templates(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  order_index INTEGER NOT NULL,
  superset_group TEXT,
  target_sets INTEGER NOT NULL DEFAULT 3 CHECK (target_sets BETWEEN 1 AND 30),
  rep_min INTEGER CHECK (rep_min IS NULL OR rep_min > 0),
  rep_max INTEGER CHECK (rep_max IS NULL OR rep_max >= rep_min),
  target_rir NUMERIC(3,1) CHECK (target_rir IS NULL OR target_rir BETWEEN 0 AND 10),
  rest_seconds INTEGER CHECK (rest_seconds IS NULL OR rest_seconds BETWEEN 15 AND 900),
  first_limb_rest_seconds INTEGER CHECK (first_limb_rest_seconds IS NULL OR first_limb_rest_seconds BETWEEN 0 AND 600),
  tempo TEXT,
  progression_mode TEXT NOT NULL DEFAULT 'double' CHECK (progression_mode IN ('double', 'linear', 'manual')),
  notes TEXT
);

-- 4. NIVEL 2 (CON ESTADO): Sesiones ejecutadas (instantánea desacoplada)
CREATE TABLE public.workout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  template_id UUID REFERENCES public.workout_templates(id) ON DELETE SET NULL,
  template_snapshot_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'paused', 'completed', 'abandoned')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  readiness_sleep SMALLINT CHECK (readiness_sleep BETWEEN 1 AND 5),
  readiness_energy SMALLINT CHECK (readiness_energy BETWEEN 1 AND 5),
  readiness_soreness SMALLINT CHECK (readiness_soreness BETWEEN 1 AND 5),
  reflection_notes TEXT CHECK (char_length(reflection_notes) <= 600),
  bodyweight_snapshot_kg NUMERIC(6,2),
  client_mutation_id UUID UNIQUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. NIVEL 3 (LIBRO MAYOR INMUTABLE): Series registradas
CREATE TABLE public.workout_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  exercise_order INTEGER NOT NULL,
  set_number INTEGER NOT NULL CHECK (set_number >= 1),
  is_warmup BOOLEAN NOT NULL DEFAULT FALSE,
  limb_side TEXT NOT NULL DEFAULT 'both' CHECK (limb_side IN ('both', 'left', 'right')),
  weight_kg NUMERIC(7,3) CHECK (weight_kg IS NULL OR weight_kg >= 0),
  added_bodyweight_kg NUMERIC(7,3),
  reps INTEGER CHECK (reps IS NULL OR reps >= 0),
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  effort_scale TEXT CHECK (effort_scale IN ('rir', 'rpe')),
  effort_value NUMERIC(3,1) CHECK (effort_value IS NULL OR effort_value BETWEEN 0 AND 10),
  reached_failure BOOLEAN NOT NULL DEFAULT FALSE,
  actual_rest_seconds INTEGER CHECK (actual_rest_seconds IS NULL OR actual_rest_seconds >= 0),
  set_note TEXT,
  performed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  client_mutation_id UUID UNIQUE
);

-- 6. Lesiones, limitaciones y métricas corporales
CREATE TABLE public.training_limitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  notes TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('avoid', 'caution')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'recovering', 'resolved')),
  target_type TEXT NOT NULL CHECK (target_type IN ('joint', 'movement_pattern', 'muscle', 'exercise')),
  target_value TEXT NOT NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.body_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recorded_date DATE NOT NULL,
  weight_kg NUMERIC(6,2) CHECK (weight_kg > 0),
  body_fat_pct NUMERIC(4,1) CHECK (body_fat_pct BETWEEN 2 AND 70),
  notes TEXT,
  client_mutation_id UUID UNIQUE,
  UNIQUE (user_id, recorded_date)
);

-- Índices de consulta de alta frecuencia
CREATE INDEX idx_sessions_user_started ON public.workout_sessions (user_id, started_at DESC);
CREATE INDEX idx_sets_user_exercise_performed ON public.workout_sets (user_id, exercise_id, performed_at DESC) WHERE is_warmup = FALSE;
CREATE INDEX idx_sets_session_order ON public.workout_sets (session_id, exercise_order, set_number);
CREATE INDEX idx_limitations_user_active ON public.training_limitations (user_id, status) WHERE status IN ('active', 'recovering');

-- ACTIVACIÓN OBLIGATORIA DE ROW LEVEL SECURITY (RLS)
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_limitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.body_metrics ENABLE ROW LEVEL SECURITY;

-- Políticas de aislamiento estricto por usuario autenticado
CREATE POLICY "profiles_owner" ON public.user_profiles FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "exercises_read_global_or_own" ON public.exercises FOR SELECT USING (owner_user_id IS NULL OR auth.uid() = owner_user_id);
CREATE POLICY "exercises_insert_own" ON public.exercises FOR INSERT WITH CHECK (auth.uid() = owner_user_id);
CREATE POLICY "exercises_update_own" ON public.exercises FOR UPDATE USING (auth.uid() = owner_user_id) WITH CHECK (auth.uid() = owner_user_id);
CREATE POLICY "exercises_delete_own" ON public.exercises FOR DELETE USING (auth.uid() = owner_user_id);
CREATE POLICY "programs_owner" ON public.programs FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "templates_owner" ON public.workout_templates FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "template_ex_owner" ON public.template_exercises FOR ALL
  USING (EXISTS (SELECT 1 FROM public.workout_templates t WHERE t.id = template_id AND t.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.workout_templates t WHERE t.id = template_id AND t.user_id = auth.uid()));
CREATE POLICY "sessions_owner" ON public.workout_sessions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "sets_owner" ON public.workout_sets FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "limitations_owner" ON public.training_limitations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "metrics_owner" ON public.body_metrics FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
