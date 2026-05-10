import { normalizeMuscleList, MUSCLE_IDS } from "../constants/muscles.js";

const INTENSITY_ALIASES = new Map([
  ["low", "low"],
  ["低", "low"],
  ["低强度", "low"],
  ["medium", "medium"],
  ["moderate", "medium"],
  ["中", "medium"],
  ["中等", "medium"],
  ["中等强度", "medium"],
  ["high", "high"],
  ["高", "high"],
  ["高强度", "high"]
]);

const LEVEL_ALIASES = new Map([
  ["beginner", "beginner"],
  ["初级", "beginner"],
  ["新手", "beginner"],
  ["intermediate", "intermediate"],
  ["中级", "intermediate"],
  ["advanced", "advanced"],
  ["高级", "advanced"],
  ["进阶", "advanced"]
]);

function normalizeIntensity(value) {
  if (!value || typeof value !== "string") return null;
  return INTENSITY_ALIASES.get(value.trim().toLowerCase()) ?? null;
}

function normalizeLevel(value) {
  if (!value || typeof value !== "string") return "beginner";
  return LEVEL_ALIASES.get(value.trim().toLowerCase()) ?? "beginner";
}

function asStringArray(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/\n|[;；。]/)
      .map((item) => item.replace(/^\s*\d+[.)、]\s*/, "").trim())
      .filter(Boolean);
  }
  return [];
}

export function extractJsonObject(content) {
  if (!content || typeof content !== "string") {
    throw new Error("模型没有返回可解析文本");
  }

  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : content;

  for (let start = raw.indexOf("{"); start >= 0; start = raw.indexOf("{", start + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let index = start; index < raw.length; index += 1) {
      const char = raw[index];

      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === "\"") inString = false;
        continue;
      }

      if (char === "\"") inString = true;
      else if (char === "{") depth += 1;
      else if (char === "}") {
        depth -= 1;
        if (depth === 0) {
          const candidate = raw.slice(start, index + 1);
          try {
            return JSON.parse(candidate);
          } catch {
            break;
          }
        }
      }
    }
  }

  const arrayMatch = raw.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    const parsed = JSON.parse(arrayMatch[0]);
    if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === "object") return parsed[0];
  }

  if (!raw.includes("{")) {
    throw new Error("模型返回中没有 JSON 对象");
  }
  throw new Error("模型返回的 JSON 对象不完整或格式错误");
}

export function validateAnalysisPayload(payload) {
  const errors = [];
  const primaryMuscles = normalizeMuscleList(
    payload.primaryMuscles ?? payload.primary_muscles ?? payload.mainMuscles ?? payload.trainingParts
  );
  const secondaryMuscles = normalizeMuscleList(
    payload.secondaryMuscles ?? payload.secondary_muscles ?? payload.assistMuscles ?? []
  ).filter((id) => !primaryMuscles.includes(id));
  const intensity = normalizeIntensity(payload.intensity ?? payload.trainingIntensity);
  const steps = asStringArray(payload.steps ?? payload.keySteps ?? payload.instructions);
  const notes = asStringArray(payload.notes ?? payload.cautions ?? payload.precautions);
  const equipment = asStringArray(payload.equipment ?? payload.tools);
  const level = normalizeLevel(payload.level ?? payload.suitableLevel);
  const name = String(payload.name ?? payload.exerciseName ?? payload.title ?? "").trim();

  if (!name) errors.push("缺少动作名称");
  if (primaryMuscles.length === 0) errors.push(`缺少主要肌群，允许值：${MUSCLE_IDS.join(", ")}`);
  if (!intensity) errors.push("训练强度必须是 low、medium 或 high");
  if (steps.length === 0) errors.push("缺少步骤要领");

  return {
    valid: errors.length === 0,
    errors,
    analysis: {
      name,
      primaryMuscles,
      secondaryMuscles,
      intensity: intensity ?? "medium",
      steps,
      notes,
      equipment,
      level
    }
  };
}

function normalizeBaseUrl(baseUrl) {
  const value = (baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  return value.endsWith("/chat/completions") ? value : `${value}/chat/completions`;
}

function buildPrompt(transcript) {
  return [
    "你是 Fit Forge 的训练视频文稿结构化抽取引擎。",
    "任务：只根据下方 Markdown 文稿，抽取一个最主要的训练动作信息，用于健身 App 的视频详情页和周计划生成。",
    "",
    "【最高优先级输出规则】",
    "1. 只能输出一个 JSON 对象，不能输出 Markdown，不能使用 ```json 代码块，不能输出解释、前言、后记或多余文字。",
    "2. JSON 必须能被 JSON.parse 直接解析。",
    "3. 所有 key 必须使用英文驼峰命名，必须完整包含指定字段，不能增加额外字段。",
    "4. 所有中文内容必须使用简体中文。",
    "5. 如果文稿列出多个动作，选择文稿中最核心、最适合作为本视频代表动作的一个动作；不要返回动作数组。",
    "6. 不允许根据常识补充视频画面中没有、文稿中也没有的信息；可以基于文稿做必要归纳。",
    "",
    "【必须返回的 JSON 结构】",
    "{",
    "  \"name\": \"中文动作名称\",",
    "  \"primaryMuscles\": [\"chest\"],",
    "  \"secondaryMuscles\": [],",
    "  \"intensity\": \"medium\",",
    "  \"steps\": [\"步骤 1\", \"步骤 2\", \"步骤 3\"],",
    "  \"notes\": [\"注意事项 1\"],",
    "  \"equipment\": [\"自重\"],",
    "  \"level\": \"beginner\"",
    "}",
    "",
    "【字段约束】",
    `- primaryMuscles: 数组，1 到 3 个值，只能从这些枚举选择：${MUSCLE_IDS.join(", ")}`,
    `- secondaryMuscles: 数组，0 到 4 个值，只能从这些枚举选择：${MUSCLE_IDS.join(", ")}；不能和 primaryMuscles 重复`,
    "- intensity: 只能是 low、medium、high。根据动作难度、负重、爆发性、动作风险综合判断。",
    "- steps: 数组，3 到 8 条。每条必须是具体动作要领，不要写营销语、夸张比喻或空泛口号。",
    "- notes: 数组，0 到 5 条。写安全注意事项、常见错误或姿态提醒。",
    "- equipment: 数组，1 到 4 条。无器械时必须返回 [\"自重\"]。",
    "- level: 只能是 beginner、intermediate、advanced。按文稿动作复杂度和风险判断。",
    "",
    "【肌群枚举含义】",
    "- chest: 胸肌",
    "- lats: 背阔肌/背部",
    "- quads: 股四头肌/大腿前侧",
    "- glutes: 臀部",
    "- abs: 腹肌/核心",
    "- shoulders: 肩部/三角肌",
    "- biceps: 肱二头肌",
    "- triceps: 肱三头肌",
    "- hamstrings: 腘绳肌/大腿后侧",
    "- calves: 小腿",
    "- lower_back: 下背部/竖脊肌",
    "",
    "【质量要求】",
    "- steps 和 notes 要像健身教练给用户看的要点，清楚、短句、可执行。",
    "- 不要保留文稿中的夸张宣传表达，例如“撕裂”“爆炸”“天花板”等。",
    "- 如果文稿信息不足，仍返回最保守的结构化结果，但 notes 中说明“文稿缺少完整安全提示”。",
    "",
    "【Markdown 文稿】",
    transcript
  ].join("\n");
}

export async function analyzeTranscriptWithLLM(transcript, env = process.env) {
  const apiKey = env.OPENAI_API_KEY;
  const model = env.OPENAI_MODEL;
  if (!apiKey || !model) {
    return {
      status: "failed",
      analysis: null,
      error: "缺少 OPENAI_API_KEY 或 OPENAI_MODEL，无法调用 OpenAI 兼容 LLM"
    };
  }

  const controller = new AbortController();
  const timeoutMs = Number(env.OPENAI_TIMEOUT_MS ?? 60000);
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
            content: buildPrompt(transcript)
          }
        ]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        status: "failed",
        analysis: null,
        error: `LLM 请求失败：${response.status} ${errorText.slice(0, 240)}`
      };
    }

    const body = await response.json();
    const content = body?.choices?.[0]?.message?.content ?? body?.choices?.[0]?.text;
    const payload = extractJsonObject(content);
    const result = validateAnalysisPayload(payload);
    return {
      status: result.valid ? "ready" : "needs_review",
      analysis: result.analysis,
      error: result.valid ? null : result.errors.join("；")
    };
  } catch (error) {
    return {
      status: "failed",
      analysis: null,
      error: error instanceof Error && error.name === "AbortError"
        ? `LLM 分析超时：超过 ${Math.round(timeoutMs / 1000)} 秒未返回`
        : error instanceof Error
          ? error.message
          : "LLM 分析失败"
    };
  } finally {
    clearTimeout(timeout);
  }
}
