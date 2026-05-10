// @vitest-environment node
import { describe, expect, it } from "vitest";
import { classifyFile, pairUploadedFiles } from "./pairing.js";

function file(originalname) {
  return { originalname, path: `tmp/${originalname}` };
}

describe("pairUploadedFiles", () => {
  it("pairs videos and markdown files by same base name", () => {
    const result = pairUploadedFiles([file("squat.mp4"), file("squat.md"), file("press.webm"), file("notes.txt")]);

    expect(result.pairs).toHaveLength(1);
    expect(result.pairs[0].video.originalname).toBe("squat.mp4");
    expect(result.pairs[0].doc.originalname).toBe("squat.md");
    expect(result.unmatchedVideos.map((item) => item.originalname)).toEqual(["press.webm"]);
    expect(result.rejectedFiles.map((item) => item.originalname)).toEqual(["notes.txt"]);
  });

  it("classifies supported extensions", () => {
    expect(classifyFile("demo.MOV")).toBe("video");
    expect(classifyFile("demo.markdown")).toBe("doc");
    expect(classifyFile("demo.pdf")).toBe("rejected");
  });
});
