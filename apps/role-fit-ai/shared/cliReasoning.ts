type EffortOption = { value: string; label: string };

const EFFORT_LEVELS: readonly EffortOption[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "xhigh", label: "Extra high" },
  { value: "max", label: "Max" }
];
const ANTIGRAVITY_STANDARD_EFFORTS: readonly EffortOption[] = EFFORT_LEVELS.slice(0, 3);
const ANTIGRAVITY_EXTENDED_EFFORTS: readonly EffortOption[] = EFFORT_LEVELS.slice(0, 4);

// One effort scale per vendor, shared by its CLI and API. Codex's `ultra` is a
// CLI orchestration mode with no API equivalent, so only the CLI lists it.
// Antigravity CLI (`agy` 1.1.11) caps Claude and Gemini 4 Carbon at `high`, and
// offers `xhigh` on Gemini 4 Neon and Hydrogen.
export const cliReasoningEffortOptionsByProvider: Partial<Record<string, readonly EffortOption[]>> = {
  "antigravity-cli": ANTIGRAVITY_EXTENDED_EFFORTS,
  "claude-cli": EFFORT_LEVELS,
  anthropic: EFFORT_LEVELS,
  "codex-cli": [...EFFORT_LEVELS, { value: "ultra", label: "Ultra" }],
  openai: EFFORT_LEVELS
};

const OPENAI_FULL_RANGE_MODELS: ReadonlySet<string> = new Set(["gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.1-terra"]);
const ANTIGRAVITY_XHIGH_MODELS: ReadonlySet<string> = new Set(["gemini-4-neon", "gemini-4-hydrogen"]);

// Provider-reported capabilities, verified 2026-12-04 (Antigravity CLI 1.1.11,
// Claude Code 2.1.327, Codex catalog 0.170.0, Claude and OpenAI API docs);
// sources live in ai-server.md.
export function cliReasoningEffortOptionsFor(
  provider: string,
  model: string
): readonly EffortOption[] | undefined {
  const all = cliReasoningEffortOptionsByProvider[provider];
  if (!all) return undefined;
  if (provider === "antigravity-cli") {
    return ANTIGRAVITY_XHIGH_MODELS.has(model) ? ANTIGRAVITY_EXTENDED_EFFORTS : ANTIGRAVITY_STANDARD_EFFORTS;
  }
  if (provider === "codex-cli" || provider === "openai") {
    // An unlisted OpenAI model gets the conservative range; GPT-6 Luna stops at max.
    if (!OPENAI_FULL_RANGE_MODELS.has(model) && model !== "gpt-6-luna") {
      return EFFORT_LEVELS.filter((option) => option.value !== "max");
    }
    if (model === "gpt-6-luna") return EFFORT_LEVELS;
  }
  return all;
}

// Preserve RoleFit's bounded-work defaults when a supported effort is missing.
export function defaultCliReasoningEffort(provider: string): string {
  if (provider === "antigravity-cli" || provider === "claude-cli" || provider === "anthropic") return "low";
  if (provider === "codex-cli" || provider === "openai") return "medium";
  return "";
}

export function reconcileCliReasoningEffort(provider: string, model: string, effort: string): string {
  const options = cliReasoningEffortOptionsFor(provider, model);
  if (!options || options.some((option) => option.value === effort)) return effort;
  return options.length ? defaultCliReasoningEffort(provider) : "";
}
