export const muscleLabels = {
  chest: "胸肌",
  lats: "背阔肌",
  quads: "股四头肌",
  glutes: "臀大肌",
  abs: "腹肌",
  shoulders: "肩部",
  biceps: "肱二头肌",
  triceps: "肱三头肌",
  hamstrings: "腘绳肌",
  calves: "小腿",
  lower_back: "下背部"
} as const;

export type MuscleId = keyof typeof muscleLabels;

export function labelMuscles(muscles: string[] = []) {
  return muscles.map((id) => muscleLabels[id as MuscleId] ?? id).join("、") || "未标注";
}

export function intensityLabel(intensity?: string) {
  if (intensity === "high") return "高强度";
  if (intensity === "medium") return "中等强度";
  if (intensity === "low") return "低强度";
  if (intensity === "recovery") return "恢复";
  return "待分析";
}

export function levelLabel(level?: string) {
  if (level === "advanced") return "高级";
  if (level === "intermediate") return "中级";
  return "初级";
}
