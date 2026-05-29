import { describe, expect, it } from "vitest";
import { builtInProfiles, getDefaultProfile, getProfileById } from "../../src/core/styleProfiles";

describe("style profiles", () => {
  it("provides the required built-in profiles", () => {
    expect(Object.keys(builtInProfiles)).toEqual([
      "competitive",
      "interviewClear",
      "engineeringReadable",
      "minimalPatch",
      "learningCommented"
    ]);
    expect(getDefaultProfile().id).toBe("competitive");
    expect(getProfileById("engineering-readable").structure.preferHelperFunctions).toBe(true);
    expect(getProfileById("minimal-patch").formatting.compactBlankLines).toBe(true);
    expect(getProfileById("learning-commented").comments.level).toBe("detailed");
    expect(getProfileById("missing").id).toBe("competitive");
  });
});
