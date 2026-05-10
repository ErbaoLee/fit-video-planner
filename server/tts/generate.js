import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function normalizeChatUrl(baseUrl) {
  const value = (baseUrl || "https://api.xiaomimimo.com/v1").replace(/\/+$/, "");
  return value.endsWith("/chat/completions") ? value : `${value}/chat/completions`;
}

function cleanList(values, limit) {
  return (Array.isArray(values) ? values : [])
    .map((item) => String(item).trim().replace(/[。；;]+$/g, ""))
    .filter(Boolean)
    .slice(0, limit);
}

export function normalizeReps(value) {
  const reps = Number(value);
  if (!Number.isFinite(reps)) return 12;
  return Math.min(60, Math.max(1, Math.round(reps)));
}

export function buildSetTrainingScript(video, repsInput = 12, setIndexInput = 1) {
  const reps = normalizeReps(repsInput);
  const setIndex = Math.max(1, Math.round(Number(setIndexInput) || 1));
  const analysis = video?.analysis;
  const name = analysis?.name || video?.title || "当前动作";
  const steps = cleanList(analysis?.steps, 4);
  const notes = cleanList(analysis?.notes, 3);
  const equipment = cleanList(analysis?.equipment, 2);
  const countText = Array.from({ length: reps }, (_, index) => `${index + 1}`).join("，");

  return [
    `开始训练吧，我们要做的是${name}。`,
    `这是第${setIndex}组，一共${reps}次。`,
    equipment.length > 0 ? `准备好${equipment.join("和")}。` : "",
    steps.length > 0 ? `动作要点：${steps.join("；")}。` : "",
    notes.length > 0 ? `注意事项：${notes.join("；")}。` : "",
    "调整呼吸，准备开始。",
    "开始动作。",
    countText,
    "这一组结束，放慢呼吸，休息一下。"
  ]
    .filter(Boolean)
    .join("");
}

export function buildAudioCacheKey({ videoId, reps, setIndex, model, voice, format, script }) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify({ videoId, reps, setIndex, model, voice, format, script }))
    .digest("hex");
}

async function readAudioBuffer(response) {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await response.json();
    const base64 =
      body?.choices?.[0]?.message?.audio?.data ||
      body?.choices?.[0]?.audio?.data ||
      body?.data ||
      body?.audio ||
      body?.audio_base64 ||
      body?.output?.[0]?.audio?.data;
    if (!base64 || typeof base64 !== "string") {
      throw new Error("TTS 返回了 JSON，但没有找到音频 base64 字段");
    }
    return Buffer.from(base64, "base64");
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function requestSpeechAudio(script, env = process.env) {
  const apiKey = env.TTS_API_KEY || env.OPENAI_API_KEY;
  const model = env.TTS_MODEL || "MiMo-V2.5-TTS";
  const voice = env.TTS_VOICE || "alloy";
  const format = env.TTS_FORMAT || "mp3";

  if (!apiKey) {
    throw new Error("缺少 TTS_API_KEY 或 OPENAI_API_KEY，无法生成语音");
  }

  const controller = new AbortController();
  const timeoutMs = Number(env.TTS_TIMEOUT_MS ?? env.OPENAI_TIMEOUT_MS ?? 120000);
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(normalizeChatUrl(env.TTS_BASE_URL || env.OPENAI_BASE_URL), {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content: "用专业健身教练的口吻，语气坚定有力，语速适中，节奏清晰，像在训练现场给学员发口令。"
          },
          { role: "assistant", content: script }
        ],
        audio: { format, voice }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`TTS 请求失败：${response.status} ${errorText.slice(0, 240)}`);
    }

    return {
      buffer: await readAudioBuffer(response),
      model,
      voice,
      format
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`TTS 生成超时：超过 ${Math.round(timeoutMs / 1000)} 秒未返回`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function createSetAudioFile({ video, reps, setIndex, env, uploadRoot }) {
  const model = env.TTS_MODEL || "MiMo-V2.5-TTS";
  const voice = env.TTS_VOICE || "alloy";
  const format = env.TTS_FORMAT || "mp3";
  const normalizedReps = normalizeReps(reps);
  const normalizedSetIndex = Math.max(1, Math.round(Number(setIndex) || 1));
  const script = buildSetTrainingScript(video, normalizedReps, normalizedSetIndex);
  const cacheKey = buildAudioCacheKey({
    videoId: video.id,
    reps: normalizedReps,
    setIndex: normalizedSetIndex,
    model,
    voice,
    format,
    script
  });

  const audioDir = path.join(uploadRoot, "audio");
  fs.mkdirSync(audioDir, { recursive: true });
  const audioFilename = `${cacheKey}.${format}`;
  const audioPath = path.join(audioDir, audioFilename);

  if (!fs.existsSync(audioPath)) {
    const result = await requestSpeechAudio(script, env);
    await fs.promises.writeFile(audioPath, result.buffer);
  }

  return {
    script,
    cacheKey,
    audioFilename,
    audioUrl: `/uploads/audio/${audioFilename}`,
    reps: normalizedReps,
    setIndex: normalizedSetIndex,
    model,
    voice,
    format
  };
}
