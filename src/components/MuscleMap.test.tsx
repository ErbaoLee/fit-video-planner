import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MuscleMap } from "./MuscleMap";

describe("MuscleMap", () => {
  it("renders front and back figures", () => {
    render(<MuscleMap primary={["chest", "quads"]} secondary={["shoulders"]} />);

    expect(screen.getByLabelText("正面肌肉图")).toBeInTheDocument();
    expect(screen.getByLabelText("背面肌肉图")).toBeInTheDocument();
  });
});
