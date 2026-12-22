import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const userProfiles = pgTable("user_profiles", {
  id: uuid("id").primaryKey(),
  displayName: text("display_name").notNull(),
  weightUnit: text("weight_unit").notNull().default("kg"),
  effortScale: text("effort_scale").notNull().default("rir"),
  defaultRestSeconds: integer("default_rest_seconds").notNull().default(180),
  warmupRestSeconds: integer("warmup_rest_seconds"),
  defaultUnilateralRestSeconds: integer("default_unilateral_rest_seconds").notNull().default(180),
  hidePreviousRepsEffort: boolean("hide_previous_reps_effort").notNull().default(false),
  restTimerSoundEnabled: boolean("rest_timer_sound_enabled").notNull().default(false),
  keepScreenAwake: boolean("keep_screen_awake").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const exercises = pgTable(
  "exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerUserId: uuid("owner_user_id"),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    equipment: text("equipment").notNull().default("barbell"),
    mechanic: text("mechanic"),
    forceType: text("force_type"),
    isUnilateral: boolean("is_unilateral").notNull().default(false),
    isBodyweight: boolean("is_bodyweight").notNull().default(false),
    weightIncrementKg: numeric("weight_increment_kg", { precision: 5, scale: 2 })
      .notNull()
      .default("2.50"),
    primaryMuscles: text("primary_muscles").array().notNull().default([]),
    secondaryMuscles: text("secondary_muscles").array().notNull().default([]),
    jointsInvolved: text("joints_involved").array().notNull().default([]),
    movementPattern: text("movement_pattern"),
    anatomicalCoverageComplete: boolean("anatomical_coverage_complete").notNull().default(true),
    instructions: text("instructions").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("exercises_owner_slug_unique").on(table.ownerUserId, table.slug)],
);

export const programs = pgTable("programs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull().default("hypertrophy"),
  durationWeeks: integer("duration_weeks").notNull(),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workoutTemplates = pgTable("workout_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  programId: uuid("program_id").references(() => programs.id, { onDelete: "set null" }),
  mesocycleIndex: integer("mesocycle_index").notNull().default(1),
  microcycleWeek: integer("microcycle_week").notNull().default(1),
  dayIndex: integer("day_index").notNull().default(1),
  folderName: text("folder_name"),
  name: text("name").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const templateExercises = pgTable("template_exercises", {
  id: uuid("id").primaryKey().defaultRandom(),
  templateId: uuid("template_id")
    .notNull()
    .references(() => workoutTemplates.id, { onDelete: "cascade" }),
  exerciseId: uuid("exercise_id")
    .notNull()
    .references(() => exercises.id, { onDelete: "restrict" }),
  orderIndex: integer("order_index").notNull(),
  supersetGroup: text("superset_group"),
  targetSets: integer("target_sets").notNull().default(3),
  repMin: integer("rep_min"),
  repMax: integer("rep_max"),
  targetRir: numeric("target_rir", { precision: 3, scale: 1 }),
  restSeconds: integer("rest_seconds"),
  firstLimbRestSeconds: integer("first_limb_rest_seconds"),
  tempo: text("tempo"),
  progressionMode: text("progression_mode").notNull().default("double"),
  notes: text("notes"),
});

export const workoutSessions = pgTable(
  "workout_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    templateId: uuid("template_id").references(() => workoutTemplates.id, { onDelete: "set null" }),
    templateSnapshotName: text("template_snapshot_name").notNull(),
    status: text("status").notNull().default("in_progress"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    durationSeconds: integer("duration_seconds"),
    readinessSleep: smallint("readiness_sleep"),
    readinessEnergy: smallint("readiness_energy"),
    readinessSoreness: smallint("readiness_soreness"),
    reflectionNotes: text("reflection_notes"),
    bodyweightSnapshotKg: numeric("bodyweight_snapshot_kg", { precision: 6, scale: 2 }),
    clientMutationId: uuid("client_mutation_id").unique(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_sessions_user_started").on(table.userId, table.startedAt)],
);

export const workoutSets = pgTable(
  "workout_sets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "restrict" }),
    exerciseOrder: integer("exercise_order").notNull(),
    setNumber: integer("set_number").notNull(),
    isWarmup: boolean("is_warmup").notNull().default(false),
    limbSide: text("limb_side").notNull().default("both"),
    weightKg: numeric("weight_kg", { precision: 7, scale: 3 }),
    addedBodyweightKg: numeric("added_bodyweight_kg", { precision: 7, scale: 3 }),
    reps: integer("reps"),
    durationSeconds: integer("duration_seconds"),
    effortScale: text("effort_scale"),
    effortValue: numeric("effort_value", { precision: 3, scale: 1 }),
    reachedFailure: boolean("reached_failure").notNull().default(false),
    actualRestSeconds: integer("actual_rest_seconds"),
    setNote: text("set_note"),
    performedAt: timestamp("performed_at", { withTimezone: true }).notNull().defaultNow(),
    clientMutationId: uuid("client_mutation_id").unique(),
  },
  (table) => [
    index("idx_sets_session_order").on(table.sessionId, table.exerciseOrder, table.setNumber),
  ],
);

export const trainingLimitations = pgTable(
  "training_limitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    title: text("title").notNull(),
    notes: text("notes"),
    severity: text("severity").notNull(),
    status: text("status").notNull().default("active"),
    targetType: text("target_type").notNull(),
    targetValue: text("target_value").notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_limitations_user_active").on(table.userId, table.status)],
);

export const bodyMetrics = pgTable(
  "body_metrics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    recordedDate: date("recorded_date").notNull(),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 }),
    bodyFatPct: numeric("body_fat_pct", { precision: 4, scale: 1 }),
    notes: text("notes"),
    clientMutationId: uuid("client_mutation_id").unique(),
  },
  (table) => [unique("body_metrics_user_date_unique").on(table.userId, table.recordedDate)],
);
