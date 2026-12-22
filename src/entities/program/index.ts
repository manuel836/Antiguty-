export type ProgressionMode = "double" | "linear" | "manual";

export interface TrainingProgramSummary {
  id: string;
  name: string;
  description: string | null;
  category: string;
  durationWeeks: number;
  isArchived: boolean;
}

export interface TemplateExercisePrescription {
  id: string;
  templateId: string;
  exerciseId: string;
  orderIndex: number;
  supersetGroup: string | null;
  targetSets: number;
  repMin: number | null;
  repMax: number | null;
  targetRir: number | null;
  restSeconds: number | null;
  firstLimbRestSeconds: number | null;
  tempo: string | null;
  progressionMode: ProgressionMode;
}
