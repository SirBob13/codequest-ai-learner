// Shared, framework-agnostic hint generation for BOBQuest.
//
// This module is the single source of truth for producing progressive,
// context-aware hints from a challenge's actual content. It is imported by:
//   - supabase/functions/challenge-hint/index.ts  (Deno edge function)
//   - src/__tests__/hints.test.ts                 (Vitest)
//
// IMPORTANT: keep this file free of any runtime imports so it works in both
// Deno and Node/Vitest environments.

export type HintLanguage = "html" | "css" | "javascript" | string;

export interface HintChallengeInput {
  title?: string;
  description?: string;
  problem_statement?: string;
  difficulty?: string;
  category?: string;
  function_signature?: string | null;
  example_input?: string | null;
  example_output?: string | null;
  expected_elements?: Record<string, unknown> | null;
  /** Optional hand-written hints stored on the challenge record. */
  hints?: string[] | null;
}

export interface HintResult {
  /** 0-based index of the hint that was produced. */
  level: number;
  /** Human-readable level label, e.g. "Hint 1 of 3". */
  label: string;
  text: string;
  /** Total number of progressive hints available for this challenge. */
  totalHints: number;
  /** True when this is the final (strongest) hint. */
  isLastHint: boolean;
}

const MAX_HINTS = 3;

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
}

function extractFunctionName(expected_elements: Record<string, unknown> | undefined): string | null {
  if (!expected_elements) return null;
  const name = expected_elements.function_name;
  if (typeof name === "string" && name.trim()) return name.trim();
  return null;
}

function extractTestCases(expected_elements: Record<string, unknown> | undefined): Array<{ input: unknown; output: unknown }> {
  if (!expected_elements) return [];
  const cases = expected_elements.test_cases;
  if (!Array.isArray(cases)) return [];
  return cases
    .filter((c): c is { input?: unknown; output?: unknown } => !!c && typeof c === "object")
    .map((c) => ({ input: c.input, output: c.output }));
}

function extractRequiredTags(expected_elements: Record<string, unknown> | undefined): string[] {
  if (!expected_elements) return [];
  return asStringArray(expected_elements.required_tags);
}

function extractRequiredProperties(expected_elements: Record<string, unknown> | undefined): string[] {
  if (!expected_elements) return [];
  return asStringArray(expected_elements.required_properties);
}

function compactJson(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Normalize a category string into a lower-case key. */
function categoryKey(category?: string): HintLanguage {
  const c = (category || "").toLowerCase();
  if (c === "html" || c === "css") return c;
  return "javascript";
}

/**
 * Build 3 progressive, task-specific hints.
 *
 * The three tiers follow the requested "subtle -> stronger" arc:
 *   Hint 1: conceptual nudge grounded in the task's domain/category.
 *   Hint 2: concrete direction referencing the task's actual identifiers
 *           (function name, required tags/properties, test cases).
 *   Hint 3: strong, near-solution guidance with concrete examples/edge cases.
 *
 * The generator never emits the full solution code.
 */
export function generateHints(challenge: HintChallengeInput): string[] {
  // Hand-authored hints on the record always win (full control for content editors).
  const seeded = challenge.hints && Array.isArray(challenge.hints) ? asStringArray(challenge.hints as unknown) : [];
  if (seeded.length >= MAX_HINTS) {
    return seeded.slice(0, MAX_HINTS);
  }

  const key = categoryKey(challenge.category);
  const title = challenge.title?.trim() || "this challenge";
  const difficulty = challenge.difficulty?.trim() || "";

  if (key === "html") {
    return htmlHints(challenge);
  }
  if (key === "css") {
    return cssHints(challenge);
  }
  return javascriptHints(challenge);
}

function htmlHints(challenge: HintChallengeInput): string[] {
  const requiredTags = extractRequiredTags(challenge.expected_elements);
  const tagsText = requiredTags.length
    ? requiredTags.join(", ")
    : "semantic elements like <form>, <input>, <button> and <nav>";

  const hint1 =
    `Start by thinking in plain, semantic HTML. "${challenge.title}" is about structure, ` +
    `not styling yet — identify the building blocks the UI needs (e.g. ${tagsText}) and lay them out before adding attributes.`;

  const hint2 = requiredTags.length
    ? `Break it into pieces and build each required element explicitly. Your solution must include the following tags: ` +
      `<${requiredTags.join(">, <")}>. Give inputs meaningful type and placeholder attributes, and use a proper ` +
      `submit button inside the form.`
    : `Break the requirement into a checklist of elements. For a form you need an <input type="text">, an ` +
      `<input type="password">, and a <button type="submit">. Wrap them in a single <form> element.`;

  const hint3 = requiredTags.length
    ? `You're almost there. A complete structure looks like: <form> containing the required inputs and a ` +
      `<button type="submit">. The validator checks for these tags: <${requiredTags.join(">, <")}>. ` +
      `Make sure every required tag is present with correct casing and a closing tag.`
    : `Nearly done. A working example is: <form><input type="text" placeholder="Username" required><input ` +
      `type="password" placeholder="Password" required><button type="submit">Login</button></form>. ` +
      `Keep the hierarchy flat and correct — no unclosed tags.`;

  return [hint1, hint2, hint3];
}

function cssHints(challenge: HintChallengeInput): string[] {
  const props = extractRequiredProperties(challenge.expected_elements);
  const propsText = props.length ? props.join(", ") : "border-radius, background, transition and transform";

  const hint1 =
    `Focus on the visual outcome: "${challenge.title}". Think about which CSS properties control it — ` +
    `you'll likely need ${propsText}. Style first, then add the interaction.`;

  const hint2 = props.length
    ? `The validator checks for these properties: ${props.join(", ")}. ` +
      `Add a :hover rule and a transition so the change animates smoothly rather than snapping.`
    : `Apply the core properties (${propsText}) to the element, then add a :hover state and a ` +
      `transition property so the hover effect animates smoothly.`;

  const hint3 = props.length
    ? `Almost there — ensure each of these appears in your CSS: ${props.join(", ")}. ` +
      `A minimal working style includes a base rule plus a :hover rule that changes background and uses ` +
      `transform: scale(...) with transition: all 0.3s ease.`
    : `Nearly done. A minimal working rule: button { border-radius: 8px; background: #007bff; ` +
      `transition: all 0.3s ease; } and button:hover { background: #0056b3; transform: scale(1.05); }. ` +
      `Check the required properties list against your code.`;

  return [hint1, hint2, hint3];
}

function javascriptHints(challenge: HintChallengeInput): string[] {
  const fnName = extractFunctionName(challenge.expected_elements) || "your function";
  const testCases = extractTestCases(challenge.expected_elements);

  const caseSummary = testCases.length
    ? testCases
        .slice(0, 3)
        .map((t) => `${compactJson(t.input)} → ${compactJson(t.output)}`)
        .join(", ")
    : null;

  const hint1 =
    `Think about the core operation behind "${challenge.title}". State the transformation in one sentence, then ` +
    `choose the right built-in/loop for it. Don't start typing until the approach is clear.`;

  const hint2 =
    `Implement ${fnName} step by step. Your solution must define a function and return a value.` +
    (caseSummary ? ` The test cases expect: ${caseSummary}.` : "") +
    ` Consider the time complexity and whether an extra variable (accumulator, pointer, map, etc.) helps.`;

  const hint3 =
    `Strong hint: walk through each example by hand.` +
    (testCases.length ? ` For input ${compactJson(testCases[0]?.input)} you must return ${compactJson(testCases[0]?.output)}.` : "") +
    ` Handle edge cases explicitly (e.g. empty input). ` +
    (challenge.title?.toLowerCase().includes("reverse")
      ? `A simple approach: build the result backwards — iterate the input and prepend/accumulate characters in reverse order.`
      : challenge.title?.toLowerCase().includes("sum")
        ? `Use a running total starting at 0 and add each element; return 0 for an empty array.`
        : challenge.title?.toLowerCase().includes("largest")
          ? `Track the maximum seen so far; start it from the first element and update it as you iterate.`
          : `Return the computed result from ${fnName} — make sure every code path returns a value.`);

  return [hint1, hint2, hint3];
}

/**
 * Given the number of hints a user has already consumed, return the next hint.
 * Caps at the strongest hint (repeats the final hint on further requests).
 */
export function nextHint(challenge: HintChallengeInput, hintsUsed: number): HintResult {
  const hints = generateHints(challenge);
  const totalHints = hints.length;
  const level = Math.min(Math.max(hintsUsed, 0), totalHints - 1);
  return {
    level,
    label: `Hint ${level + 1} of ${totalHints}`,
    text: hints[level],
    totalHints,
    isLastHint: level >= totalHints - 1,
  };
}
