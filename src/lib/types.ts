export type AnalysisStatus = "pending" | "ready" | "needs_review" | "failed";
export type TrainingGoal = "hypertrophy" | "fat_loss" | "shape";
export type TrainingLevel = "beginner" | "intermediate" | "advanced";

export interface VideoAnalysis {
  name: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  intensity: "low" | "medium" | "high";
  steps: string[];
  notes: string[];
  equipment: string[];
  level: TrainingLevel;
}

export interface VideoItem {
  id: number;
  slug: string;
  title: string;
  originalVideoName: string;
  videoFilename: string;
  videoUrl: string;
  transcriptFilename: string;
  transcript: string;
  analysisStatus: AnalysisStatus;
  analysis: VideoAnalysis | null;
  analysisError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ImportResponse {
  imported: VideoItem[];
  unmatchedVideos: string[];
  unmatchedDocs: string[];
  rejectedFiles: string[];
}

export interface DayVideo {
  id: number;
  title: string;
  intensity: "low" | "medium" | "high";
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string[];
}

export interface PlanDay {
  dayIndex: number;
  dayName: string;
  type: "training" | "recovery";
  theme: string;
  targetMuscles: string[];
  intensity: "low" | "medium" | "high" | "recovery";
  videos: DayVideo[];
  missingSlots: number;
  status: "ready" | "partial" | "recovery";
}

export interface WeeklyPlan {
  goal: TrainingGoal;
  goalLabel: string;
  level: TrainingLevel;
  levelLabel: string;
  planSource?: "llm" | "rules" | "rules_fallback" | "empty";
  llmError?: string | null;
  generatedAt: string;
  days: PlanDay[];
}

export interface SavedPlan {
  id: number;
  goal: TrainingGoal;
  level: TrainingLevel;
  plan: WeeklyPlan;
  createdAt: string;
}

export interface SetAudioResponse {
  audioUrl: string;
  script: string;
  cached: boolean;
}

export interface WorkoutSession {
  id: number;
  planId: number | null;
  dayIndex: number | null;
  status: "in_progress" | "completed";
  startedAt: string;
  completedAt: string | null;
  completedDate: string | null;
}

export interface HeatmapDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3;
}

export interface ProfileStats {
  trainedDays: number;
  totalSessions: number;
  lastTrainingDate: string | null;
  heatmap: HeatmapDay[];
}
