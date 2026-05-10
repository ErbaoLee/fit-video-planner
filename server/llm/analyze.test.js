// @vitest-environment node
import { describe, expect, it } from "vitest";
import { extractJsonObject, validateAnalysisPayload } from "./analyze.js";

describe("analysis validation", () => {
  it("normalizes valid model output", () => {
    const result = validateAnalysisPayload({
      name: "俯卧撑",
      primaryMuscles: ["胸肌", "triceps"],
      secondaryMuscles: ["肩部"],
      intensity: "中等强度",
      steps: ["收紧核心", "屈肘下降", "推起回到起点"],
      notes: ["不要塌腰"],
      equipment: ["自重"],
      level: "初级"
    });

    expect(result.valid).toBe(true);
    expect(result.analysis.primaryMuscles).toEqual(["chest", "triceps"]);
    expect(result.analysis.secondaryMuscles).toEqual(["shoulders"]);
    expect(result.analysis.intensity).toBe("medium");
    expect(result.analysis.level).toBe("beginner");
  });

  it("marks missing required fields as invalid", () => {
    const result = validateAnalysisPayload({
      name: "",
      primaryMuscles: ["unknown"],
      intensity: "very hard",
      steps: []
    });

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(3);
  });

  it("extracts JSON even when wrapped in a code fence", () => {
    expect(extractJsonObject("```json\n{\"name\":\"深蹲\"}\n```")).toEqual({ name: "深蹲" });
  });
});
