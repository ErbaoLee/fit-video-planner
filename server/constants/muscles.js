export const MUSCLES = [
  { id: "chest", label: "胸肌", side: "front" },
  { id: "lats", label: "背阔肌", side: "back" },
  { id: "quads", label: "股四头肌", side: "front" },
  { id: "glutes", label: "臀大肌", side: "back" },
  { id: "abs", label: "腹肌", side: "front" },
  { id: "shoulders", label: "肩部", side: "both" },
  { id: "biceps", label: "肱二头肌", side: "front" },
  { id: "triceps", label: "肱三头肌", side: "back" },
  { id: "hamstrings", label: "腘绳肌", side: "back" },
  { id: "calves", label: "小腿", side: "both" },
  { id: "lower_back", label: "下背部", side: "back" }
];

export const MUSCLE_IDS = MUSCLES.map((muscle) => muscle.id);

export const MUSCLE_LABELS = Object.fromEntries(
  MUSCLES.map((muscle) => [muscle.id, muscle.label])
);

const aliasEntries = [
  ["胸", "chest"],
  ["胸肌", "chest"],
  ["pectorals", "chest"],
  ["pecs", "chest"],
  ["背", "lats"],
  ["背部", "lats"],
  ["背阔肌", "lats"],
  ["latissimus", "lats"],
  ["lats", "lats"],
  ["大腿前侧", "quads"],
  ["股四头肌", "quads"],
  ["quadriceps", "quads"],
  ["quads", "quads"],
  ["臀", "glutes"],
  ["臀部", "glutes"],
  ["臀大肌", "glutes"],
  ["glutes", "glutes"],
  ["腹", "abs"],
  ["腹部", "abs"],
  ["腹肌", "abs"],
  ["核心", "abs"],
  ["core", "abs"],
  ["abs", "abs"],
  ["肩", "shoulders"],
  ["肩部", "shoulders"],
  ["三角肌", "shoulders"],
  ["delts", "shoulders"],
  ["shoulders", "shoulders"],
  ["二头", "biceps"],
  ["肱二头肌", "biceps"],
  ["biceps", "biceps"],
  ["三头", "triceps"],
  ["肱三头肌", "triceps"],
  ["triceps", "triceps"],
  ["大腿后侧", "hamstrings"],
  ["腘绳肌", "hamstrings"],
  ["hamstrings", "hamstrings"],
  ["小腿", "calves"],
  ["腓肠肌", "calves"],
  ["calves", "calves"],
  ["下背", "lower_back"],
  ["下背部", "lower_back"],
  ["竖脊肌", "lower_back"],
  ["lower back", "lower_back"],
  ["lower_back", "lower_back"]
];

const MUSCLE_ALIASES = new Map(
  aliasEntries.map(([key, value]) => [key.toLowerCase().replace(/\s+/g, "_"), value])
);

export function normalizeMuscleId(value) {
  if (!value || typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (MUSCLE_IDS.includes(normalized)) return normalized;
  return MUSCLE_ALIASES.get(normalized) ?? MUSCLE_ALIASES.get(value.trim().toLowerCase()) ?? null;
}

export function normalizeMuscleList(values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map(normalizeMuscleId).filter(Boolean))];
}

export function formatMuscles(values) {
  return normalizeMuscleList(values)
    .map((id) => MUSCLE_LABELS[id] ?? id)
    .join("、");
}
