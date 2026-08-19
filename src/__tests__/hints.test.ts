import { describe, it, expect } from "vitest";
import { generateHints, nextHint, type HintChallengeInput } from "../../supabase/functions/_shared/hints";

const baseJS: HintChallengeInput = {
  title: "Reverse a String",
  category: "JavaScript",
  difficulty: "Easy",
  function_signature: "function reverseString(str) {\n  // your code here\n}",
  expected_elements: {
    function_name: "reverseString",
    test_cases: [
      { input: "hello", output: "olleh" },
      { input: "", output: "" },
    ],
  },
};

describe("generateHints", () => {
  it("produces exactly three progressive hints", () => {
    const hints = generateHints(baseJS);
    expect(hints).toHaveLength(3);
  });

  it("produces task-specific hints that reference the function name", () => {
    const hints = generateHints(baseJS);
    expect(hints[1]).toContain("reverseString");
    expect(hints[0]).not.toContain("reverseString");
  });

  it("never reveals full solution code", () => {
    const hints = generateHints(baseJS);
    for (const hint of hints) {
      expect(hint).not.toContain("function reverseString(str)");
      expect(hint).not.toMatch(/return\s+str\.split/);
    }
  });

  it("references actual test-case I/O in the stronger hints", () => {
    const hints = generateHints(baseJS);
    expect(hints[1]).toContain("hello");
    expect(hints[1]).toContain("olleh");
  });

  it("generates HTML hints that mention required tags", () => {
    const html: HintChallengeInput = {
      title: "Create a Login Form",
      category: "HTML",
      difficulty: "Easy",
      expected_elements: { required_tags: ["form", "input", "button"] },
    };
    const hints = generateHints(html);
    expect(hints[1]).toContain("<form");
    expect(hints[1]).toContain("<input");
    expect(hints[1]).toContain("<button");
  });

  it("generates CSS hints that mention required properties", () => {
    const css: HintChallengeInput = {
      title: "Button Hover Effect",
      category: "CSS",
      difficulty: "Easy",
      expected_elements: { required_properties: ["border-radius", "transition", "transform"] },
    };
    const hints = generateHints(css);
    expect(hints[1]).toContain("border-radius");
    expect(hints[1]).toContain("transition");
  });

  it("honors hand-authored hints stored on the challenge", () => {
    const seeded: HintChallengeInput = {
      ...baseJS,
      hints: ["custom 1", "custom 2", "custom 3"],
    };
    const hints = generateHints(seeded);
    expect(hints).toEqual(["custom 1", "custom 2", "custom 3"]);
  });
});

describe("nextHint", () => {
  it("advances progressively from hint 1 to hint 3", () => {
    expect(nextHint(baseJS, 0).level).toBe(0);
    expect(nextHint(baseJS, 1).level).toBe(1);
    expect(nextHint(baseJS, 2).level).toBe(2);
    expect(nextHint(baseJS, 2).isLastHint).toBe(true);
  });

  it("caps at the final hint on repeated requests", () => {
    const result = nextHint(baseJS, 99);
    expect(result.level).toBe(2);
    expect(result.isLastHint).toBe(true);
  });

  it("labels hints with a human-readable tier", () => {
    expect(nextHint(baseJS, 0).label).toBe("Hint 1 of 3");
  });
});
