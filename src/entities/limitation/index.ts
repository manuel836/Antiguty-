export type LimitationSeverity = "avoid" | "caution";
export type LimitationStatus = "active" | "recovering" | "resolved";
export type LimitationTargetType = "joint" | "movement_pattern" | "muscle" | "exercise";

export interface TrainingLimitation {
  id: string;
  title: string;
  notes: string | null;
  severity: LimitationSeverity;
  status: LimitationStatus;
  targetType: LimitationTargetType;
  targetValue: string;
  resolvedAt: string | null;
}
