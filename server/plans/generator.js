import { MUSCLE_IDS, MUSCLE_LABELS } from "../constants/muscles.js";
import { extractJsonObject } from "../llm/analyze.js";

const DAY_NAMES = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

const LEVEL_RANK = {
  beginner: 1,
  intermediate: 2,
  advanced: 3
};

const GOAL_LABELS = {
  hypertrophy: "增肌",
  fat_loss: "减脂",
  shape: "塑形"
};

const LEVEL_LABELS = {
  beginner: "初级",
  intermediate: "中级",
  advanced: "高级"
};

const LEVEL_CONFIG = {
  beginner: { actions: 2, trainDays: new Set([0, 1, 3, 5]) },
  intermediate: { actions: 3, trainDays: new Set([0, 1, 2, 4, 5]) },
  advanced: { actions: 4, trainDays: new Set([0, 1, 2, 3, 5, 6]) }
};

function normalizeGoal(goal) {
  if (["hypertrophy", "fat_loss", "shape"].includes(goal)) return goal;
  if (goal === "增肌") return "hypertrophy";
  if (goal === "减脂") return "fat_loss";
  if (goal === "塑形") return "shape";
  return "shape";
}

function normalizeLevel(level) {
  if (["beginner", "intermediate", "advanced"].includes(level)) return level;
  if (level === "初级") return "beginner";
  if (level === "中级") return "intermediate";
  if (level === "高级") return "advanced";
  return "beginner";
}

function summarizeIntensity(videos) {
  if (videos.some((video) => video.analysis?.intensity === "high")) return "high";
  if (videos.some((video) => video.analysis?.intensity === "medium")) return "medium";
  return videos.length > 0 ? "low" : "recovery";
}

function compactVideo(video) {
  return {
    id: video.id,
    title: video.analysis?.name || video.title,
    intensity: video.analysis?.intensity ?? "medium",
    primaryMuscles: video.analysis?.primaryMuscles ?? [],
    secondaryMuscles: video.analysis?.secondaryMuscles ?? [],
    equipment: video.analysis?.equipment ?? []
  };
}

function uniqueMusclesFromVideos(videos) {
  return [
    ...new Set(
      videos.flatMap((video) => [
        ...(video.analysis?.primaryMuscles ?? []),
        ...(video.analysis?.secondaryMuscles ?? [])
      ])
    )
  ].filter((muscle) => MUSCLE_IDS.includes(muscle));
}

function eligibleVideos(videos, level) {
  const ready = videos.filter((video) => video.analysisStatus === "ready" && video.analysis);
  const rank = LEVEL_RANK[level] ?? 1;
  const levelMatched = ready.filter((video) => (LEVEL_RANK[video.analysis?.level ?? "beginner"] ?? 1) <= rank);
  return levelMatched.length > 0 ? levelMatched : ready;
}

function normalizeBaseUrl(baseUrl) {
  const value = (baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  return value.endsWith("/chat/completions") ? value : `${value}/chat/completions`;
}

function themeFromVideos(videos) {
  const muscles = uniqueMusclesFromVideos(videos).slice(0, 2).map((id) => MUSCLE_LABELS[id] ?? id);
  if (muscles.length === 0) return "主动恢复";
  return `${muscles.join("")}训练`.slice(0, 12);
}

function buildPlannerPrompt(videos, goal, level) {
  const config = LEVEL_CONFIG[level];
  const candidates = videos.map((video) => ({
    id: video.id,
    name: video.analysis?.name || video.title,
    primaryMuscles: video.analysis?.primaryMuscles ?? [],
    secondaryMuscles: video.analysis?.secondaryMuscles ?? [],
    intensity: video.analysis?.intensity ?? "medium",
    equipment: video.analysis?.equipment ?? [],
    level: video.analysis?.level ?? "beginner"
  }));

  return [
    "你是 Fit Forge 的周训练计划编排引擎。",
    "任务：只根据候选动作列表中真实存在的视频，生成 7 天训练计划。",
    "",
    "【最高优先级输出规则】",
    "1. 只能输出一个 JSON 对象，不能输出 Markdown、代码块、解释、注释或 JSON 之外的任何字符。",
    "2. 所有 videoIds 必须来自候选动作列表，严禁编造 id。",
    "3. 只能使用候选动作已有内容安排训练；不能编造动作、肌群、强度、器械或不存在的视频。",
    "4. 肌群高亮由服务端根据所选 videoIds 自动计算，你不要单独输出肌群。",
    "5. 输出必须包含 7 天，dayIndex 必须是 0 到 6，不能缺天。",
    "6. 候选视频少时，允许同一个真实 videoId 出现在多个训练日；但同一天不要重复同一个 videoId。",
    "7. 如果某一天没有合适的视频，必须设为 recovery 且 videoIds 为空；不要输出没有视频的 training。",
    "8. 不需要补齐目标动作数。视频库里有几个合适动作就安排几个，严禁用缺失动作、占位动作或库外动作补足。",
    "",
    "【用户目标】",
    `- goal: ${goal}（${GOAL_LABELS[goal]}）`,
    `- level: ${level}（${LEVEL_LABELS[level]}）`,
    `- 每个训练日目标动作数：${config.actions}`,
    `- 建议训练日索引：${[...config.trainDays].join(", ")}`,
    "",
    "【必须返回的 JSON 结构】",
    "{",
    "  \"days\": [",
    "    { \"dayIndex\": 0, \"type\": \"training\", \"theme\": \"中文主题\", \"videoIds\": [1, 2] },",
    "    { \"dayIndex\": 1, \"type\": \"training\", \"theme\": \"中文主题\", \"videoIds\": [1] },",
    "    { \"dayIndex\": 2, \"type\": \"recovery\", \"theme\": \"主动恢复\", \"videoIds\": [] }",
    "  ]",
    "}",
    "",
    "【字段约束】",
    "- type 只能是 training 或 recovery。",
    "- recovery 日 videoIds 必须是空数组。",
    "- training 日 videoIds 最多使用目标动作数，不要超过。",
    "- theme 必须是简体中文，长度 2 到 8 个汉字，并且要反映所选视频的真实训练内容。",
    "",
    "【候选动作 JSON】",
    JSON.stringify(candidates)
  ].join("\n");
}

async function requestLLMPlan(videos, goal, level, env) {
  const apiKey = env.OPENAI_API_KEY;
  const model = env.OPENAI_MODEL;
  if (!apiKey || !model) {
    throw new Error("缺少 OPENAI_API_KEY 或 OPENAI_MODEL，无法调用 LLM 生成训练计划");
  }

  const controller = new AbortController();
  const timeoutMs = Number(env.OPENAI_TIMEOUT_MS ?? 180000);
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(normalizeBaseUrl(env.OPENAI_BASE_URL), {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: [
              "你是严格的 JSON API，不是聊天助手。",
              "你只能输出一个合法 JSON 对象。",
              "禁止输出 Markdown、代码块、解释性文字、注释或 JSON 之外的任何字符。"
            ].join("\n")
          },
          {
            role: "user",
            content: buildPlannerPrompt(videos, goal, level)
          }
        ]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`LLM 计划生成失败：${response.status} ${errorText.slice(0, 240)}`);
    }

    const body = await response.json();
    const content = body?.choices?.[0]?.message?.content ?? body?.choices?.[0]?.text;
    return extractJsonObject(content);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`LLM 计划生成超时：超过 ${Math.round(timeoutMs / 1000)} 秒未返回`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function fallbackSelection(videos, goal, level) {
  const config = LEVEL_CONFIG[level];
  const trainDays = [...config.trainDays];
  return DAY_NAMES.map((_dayName, index) => {
    if (!trainDays.includes(index) || videos.length === 0) {
      return { dayIndex: index, type: "recovery", theme: "主动恢复", videoIds: [] };
    }

    const chosen = [];
    for (let offset = 0; offset < Math.min(config.actions, videos.length); offset += 1) {
      const video = videos[(trainDays.indexOf(index) + offset) % videos.length];
      if (video && !chosen.includes(video.id)) chosen.push(video.id);
    }

    const chosenVideos = chosen.map((id) => videos.find((video) => video.id === id)).filter(Boolean);
    return {
      dayIndex: index,
      type: "training",
      theme: themeFromVideos(chosenVideos),
      videoIds: chosen
    };
  });
}

function normalizePlannerDays(payload, videos, goal, level) {
  const config = LEVEL_CONFIG[level];
  const byId = new Map(videos.map((video) => [Number(video.id), video]));
  const rawDays = Array.isArray(payload?.days) ? payload.days : [];
  const byDayIndex = new Map();

  for (const rawDay of rawDays) {
    const dayIndex = Number(rawDay?.dayIndex);
    if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6 || byDayIndex.has(dayIndex)) continue;
    const type = rawDay?.type === "recovery" ? "recovery" : "training";
    const videoIds = Array.isArray(rawDay?.videoIds)
      ? rawDay.videoIds.map((id) => Number(id)).filter((id) => byId.has(id))
      : [];
    const uniqueDayIds = [...new Set(videoIds)].slice(0, config.actions);
    const chosenVideos = uniqueDayIds.map((id) => byId.get(id)).filter(Boolean);

    byDayIndex.set(dayIndex, {
      dayIndex,
      type: uniqueDayIds.length > 0 ? "training" : type,
      theme: typeof rawDay?.theme === "string" && rawDay.theme.trim()
        ? rawDay.theme.trim().slice(0, 12)
        : themeFromVideos(chosenVideos),
      videoIds: uniqueDayIds
    });
  }

  const fallback = fallbackSelection(videos, goal, level);
  return DAY_NAMES.map((_dayName, index) => byDayIndex.get(index) ?? fallback[index]);
}

function buildPlanFromSelection(videos, selectionDays, goal, level, source, llmError = null) {
  const config = LEVEL_CONFIG[level];
  const byId = new Map(videos.map((video) => [Number(video.id), video]));

  const days = DAY_NAMES.map((dayName, index) => {
    const selected = selectionDays.find((day) => day.dayIndex === index) ?? { type: "recovery", theme: "主动恢复", videoIds: [] };
    const chosen = [...new Set(selected.videoIds ?? [])].map((id) => byId.get(Number(id))).filter(Boolean);
    const targetMuscles = uniqueMusclesFromVideos(chosen);
    const type = chosen.length > 0 ? "training" : "recovery";

    return {
      dayIndex: index,
      dayName,
      type,
      theme: chosen.length > 0 ? selected.theme || themeFromVideos(chosen) : "主动恢复",
      targetMuscles,
      intensity: type === "recovery" ? "recovery" : summarizeIntensity(chosen),
      videos: chosen.map(compactVideo),
      missingSlots: 0,
      status: type === "recovery" ? "recovery" : "ready"
    };
  });

  return {
    goal,
    goalLabel: GOAL_LABELS[goal],
    level,
    levelLabel: LEVEL_LABELS[level],
    planSource: source,
    llmError,
    generatedAt: new Date().toISOString(),
    days
  };
}

export function generateWeeklyPlan(videos, options = {}) {
  const goal = normalizeGoal(options.goal);
  const level = normalizeLevel(options.level);
  const candidates = eligibleVideos(videos, level);
  const selection = fallbackSelection(candidates, goal, level);
  return buildPlanFromSelection(candidates, selection, goal, level, "rules");
}

export async function generateWeeklyPlanWithLLM(videos, options = {}, env = process.env) {
  const goal = normalizeGoal(options.goal);
  const level = normalizeLevel(options.level);
  const candidates = eligibleVideos(videos, level);

  if (candidates.length === 0) {
    return buildPlanFromSelection(candidates, fallbackSelection(candidates, goal, level), goal, level, "empty");
  }

  try {
    const payload = await requestLLMPlan(candidates, goal, level, env);
    const selection = normalizePlannerDays(payload, candidates, goal, level);
    return buildPlanFromSelection(candidates, selection, goal, level, "llm");
  } catch (error) {
    if (env.ALLOW_PLAN_FALLBACK === "false") throw error;
    const selection = fallbackSelection(candidates, goal, level);
    return buildPlanFromSelection(
      candidates,
      selection,
      goal,
      level,
      "rules_fallback",
      error instanceof Error ? error.message : "LLM 计划生成失败，已使用本地规则兜底"
    );
  }
}
