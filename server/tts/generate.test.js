// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildAudioCacheKey, buildSetTrainingScript } from "./generate.js";

const readyVideo = {
  id: 8,
  title: "高位下拉",
  analysis: {
    name: "高位下拉",
    primaryMuscles: ["lats"],
    secondaryMuscles: ["biceps"],
    intensity: "medium",
    steps: ["挺胸坐稳", "肩胛下沉后向下拉", "控制还原到起点"],
    notes: ["不要耸肩", "不要用身体后仰借力"],
    equipment: ["绳索器械"],
    level: "beginner"
  }
};

describe("set audio generation", () => {
  it("builds a one-set coaching script with action cues and counting", () => {
    const script = buildSetTrainingScript(readyVideo, 5, 1);

    expect(script).toContain("开始训练吧");
    expect(script).toContain("高位下拉");
    expect(script).toContain("肩胛下沉后向下拉");
    expect(script).toContain("不要耸肩");
    expect(script).toContain("1，2，3，4，5");
    expect(script).toContain("这一组结束");
  });

  it("changes cache key when set parameters change", () => {
    const script = buildSetTrainingScript(readyVideo, 12, 1);
    const first = buildAudioCacheKey({
      videoId: 8,
      reps: 12,
      setIndex: 1,
      model: "MiMo-V2.5-TTS",
      voice: "alloy",
      format: "mp3",
      script
    });
    const second = buildAudioCacheKey({
      videoId: 8,
      reps: 10,
      setIndex: 1,
      model: "MiMo-V2.5-TTS",
      voice: "alloy",
      format: "mp3",
      script: buildSetTrainingScript(readyVideo, 10, 1)
    });

    expect(first).not.toEqual(second);
  });
});
