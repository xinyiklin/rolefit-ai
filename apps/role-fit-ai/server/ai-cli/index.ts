// Subscription-CLI providers. Lets the polish route use Antigravity (`agy`),
// Claude Max (via Claude Code), or ChatGPT/Codex Plus (via Codex CLI) without
// burning paid API tokens. Each helper spawns the local CLI binary and returns
// the model response as a string (the polish route then parses it as JSON).

import { cliReasoningEffortOptionsFor } from "../../shared/cliReasoning.ts";
import { spawnSync } from "node:child_process";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
import { StringDecoder } from "node:string_decoder";
import crossSpawn from "cross-spawn";

import {
  CLAUDE_CLI_AUTH_MESSAGE,
  CLAUDE_CLI_FAILED_MESSAGE,
  CLAUDE_CLI_TIMEOUT_MESSAGE,
  UserSafeAiError
} from "../ai/errors.ts";
import { RequestAbortedError } from "../http.ts";
import { readProviderUsage, recordProviderUsage, totalOnlyUsage, type UsageSink } from "../ai/providerUsage.ts";

type RunCliOptions = { timeoutMs?: number; cwd?: string; signal?: AbortSignal };
type RunCliResult = { stdout: string; stderr: string };
// The CLI was never started because its argv could not reach it intact.
type CliLaunchRefusal = "too-long" | "multi-line-script";
// runCli rejects with a plain Error carrying captured streams / classification
// flags so callers (classifyClaudeFailure) can inspect them.
type CliError = Error & {
  timedOut?: boolean;
  code?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number | null;
  launchRefused?: CliLaunchRefusal;
};
// The resolved provider config passed to each CLI helper (subset of the shared
// dispatch args; the CLIs use their own subscription auth, no apiKey).
type CliArgs = {
  model?: string;
  reasoningEffort?: string | null;
  systemPrompt?: string;
  userPrompt?: string;
  signal?: AbortSignal;
};

// Subscription CLIs should never be able to exhaust the local server by writing
// an unbounded transcript or diagnostic stream. Normal structured replies are a
// few KB; this leaves ample headroom while bounding both captured streams.
const MAX_CLI_STREAM_BYTES = 2_000_000;

// Account-backed provider CLIs need executable discovery, their provider-owned
// config/session locations, ordinary locale/temp state, and explicit network
// trust configuration. Copy only that closed set: a denylist would inevitably
// forward unrelated cloud, package-registry, database, or application secrets.
// Keep this policy aligned with desktop/cli-providers.cts.
const AI_CLI_CHILD_ALLOWED_ENV_KEYS = new Set([
  "PATH",
  "HOME",
  "USERPROFILE",
  "USER",
  "LOGNAME",
  "SHELL",
  "HOMEDRIVE",
  "HOMEPATH",
  "TMPDIR",
  "TMP",
  "TEMP",
  "LANG",
  "LC_ALL",
  "LC_CTYPE",
  "TZ",
  "TERM",
  "COLORTERM",
  "XDG_CONFIG_HOME",
  "XDG_DATA_HOME",
  "XDG_CACHE_HOME",
  "APPDATA",
  "LOCALAPPDATA",
  "SYSTEMROOT",
  "WINDIR",
  "COMSPEC",
  "PATHEXT",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "ALL_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "all_proxy",
  "no_proxy",
  "SSL_CERT_FILE",
  "SSL_CERT_DIR",
  "NODE_EXTRA_CA_CERTS",
  "CODEX_HOME",
  "CLAUDE_CONFIG_DIR"
]);

export function buildAiCliProcessEnvironment(
  source: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform
): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  if (platform === "win32") {
    const sourceByName = new Map(
      Object.entries(source).map(([key, value]) => [key.toUpperCase(), value] as const)
    );
    for (const allowedKey of AI_CLI_CHILD_ALLOWED_ENV_KEYS) {
      const key = allowedKey.toUpperCase();
      const value = sourceByName.get(key);
      if (!(key in environment) && value !== undefined) environment[key] = value;
    }
  } else {
    for (const [key, value] of Object.entries(source)) {
      if (AI_CLI_CHILD_ALLOWED_ENV_KEYS.has(key) && value !== undefined) {
        environment[key] = value;
      }
    }
  }
  return environment;
}

function environmentValue(
  environment: Readonly<NodeJS.ProcessEnv>,
  name: string
): string | undefined {
  const key = Object.keys(environment).find((candidate) => candidate.toUpperCase() === name);
  return key ? environment[key] : undefined;
}

export function resolveWindowsCliTreeKill(
  pid: number,
  environment: Readonly<NodeJS.ProcessEnv>
): Readonly<{ executable: string; args: readonly string[] }> {
  if (!Number.isInteger(pid) || pid <= 0) throw new Error("Invalid owned AI CLI process id.");
  const configuredRoot = environmentValue(environment, "SYSTEMROOT");
  const systemRoot = configuredRoot && win32.isAbsolute(configuredRoot) && !configuredRoot.includes("\0")
    ? configuredRoot
    : "C:\\Windows";
  return Object.freeze({
    executable: win32.join(systemRoot, "System32", "taskkill.exe"),
    args: Object.freeze(["/pid", String(pid), "/t", "/f"])
  });
}

function terminateChild(
  child: ChildProcessWithoutNullStreams,
  environment: Readonly<NodeJS.ProcessEnv>
): void {
  if (process.platform === "win32" && child.pid !== undefined) {
    const launch = resolveWindowsCliTreeKill(child.pid, environment);
    const outcome = spawnSync(launch.executable, [...launch.args], {
      stdio: "ignore",
      windowsHide: true,
      env: { ...environment },
      timeout: 5_000,
      killSignal: "SIGKILL"
    });
    if (!outcome.error && outcome.status === 0) return;
  }
  child.kill("SIGTERM");
  setTimeout(() => child.kill("SIGKILL"), 2_000).unref?.();
}

async function readBoundedFile(path: string): Promise<string> {
  const info = await stat(path).catch(() => null);
  if (!info) return "";
  if (info.size > MAX_CLI_STREAM_BYTES) {
    throw new Error("Codex returned too much output. Try again or choose another provider.");
  }
  return readFile(path, "utf8");
}

// cmd.exe runs Windows command scripts, including npm's .cmd shims. It ends its
// command line at the first newline and refuses one over 8,191 characters, its
// own path and switches included. (A script's own expansion can fail sooner.)
const CMD_EXE_MAX_COMMAND_LINE = 8_191;

function cliLaunchRefusedError(command: string, refusal: CliLaunchRefusal): CliError {
  const error = new Error(
    refusal === "too-long"
      ? `${command} could not be started because its command line is too long.`
      : `${command} is a Windows command script, which cannot pass a multi-line argument intact.`
  ) as CliError;
  error.launchRefused = refusal;
  return error;
}

// cross-spawn runs a resolved script through cmd.exe with one escaped line.
// Probe resolution with empty args first so cross-spawn 7.1.2+'s line-break
// guard never throws a raw TypeError on multi-line prompts before we classify
// a resolved script as multi-line-script or an unresolved command as missing.
export function windowsCliLaunchRefusal(
  command: string,
  args: string[],
  options: { cwd?: string; env: NodeJS.ProcessEnv },
  parseLaunch: typeof crossSpawn._parse = crossSpawn._parse
): CliLaunchRefusal | "not-installed" | null {
  const resolved = parseLaunch(command, [], options);
  if (!resolved.options.windowsVerbatimArguments) return null;
  const hasLineBreak = args.some((arg) => /[\r\n]/.test(arg));
  if (!resolved.file) return hasLineBreak ? "not-installed" : null;
  if (hasLineBreak) return "multi-line-script";
  const launch = parseLaunch(command, args, options);
  const commandLine = [launch.command, ...launch.args].join(" ");
  return commandLine.length > CMD_EXE_MAX_COMMAND_LINE ? "too-long" : null;
}

export function runCli(
  command: string,
  args: string[],
  stdinPayload?: string,
  { timeoutMs = 240_000, cwd, signal }: RunCliOptions = {}
): Promise<RunCliResult> {
  if (signal?.aborted) return Promise.reject(new RequestAbortedError());
  return new Promise<RunCliResult>((resolve, reject) => {
    const childEnvironment = buildAiCliProcessEnvironment(process.env);
    const refusal = process.platform === "win32"
      ? windowsCliLaunchRefusal(command, args, { cwd, env: childEnvironment })
      : null;
    if (refusal === "not-installed") {
      reject(new Error(`${command} is not installed or not on PATH.`));
      return;
    }
    if (refusal) {
      reject(cliLaunchRefusedError(command, refusal));
      return;
    }
    // stdio ["pipe","pipe","pipe"] guarantees non-null stdin/stdout/stderr at runtime.
    // cross-spawn preserves argv-array semantics on native binaries and safely
    // resolves/escapes npm .cmd shims on Windows. Never replace it with a joined
    // shell string: args can contain paths, model labels, and private prompts.
    let child: ChildProcessWithoutNullStreams;
    try {
      child = crossSpawn(command, args, {
        stdio: ["pipe", "pipe", "pipe"],
        cwd,
        env: childEnvironment
      }) as ChildProcessWithoutNullStreams;
    } catch (error) {
      // An over-long command line throws here, before the CLI runs:
      // ENAMETOOLONG from Windows CreateProcess, E2BIG from POSIX exec.
      const code = (error as CliError).code;
      reject(code === "ENAMETOOLONG" || code === "E2BIG"
        ? cliLaunchRefusedError(command, "too-long")
        : new Error(`${command} could not be started. Check the CLI installation and try again.`));
      return;
    }
    let stdout = "";
    let stderr = "";
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let settled = false;
    let timer: NodeJS.Timeout;
    const cleanup = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    const rejectOnce = (error: Error): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const onAbort = (): void => {
      terminateChild(child, childEnvironment);
      rejectOnce(new RequestAbortedError());
    };
    // Decode each stream through a StringDecoder so a multibyte UTF-8 character
    // split across pipe-chunk boundaries survives intact instead of collapsing
    // into U+FFFD (http.ts readBody documents the same hazard). The byte caps
    // still count raw chunk bytes.
    const stdoutDecoder = new StringDecoder("utf8");
    const stderrDecoder = new StringDecoder("utf8");
    const flushDecoders = (): void => {
      stdout += stdoutDecoder.end();
      stderr += stderrDecoder.end();
    };
    const appendBounded = (stream: "stdout" | "stderr", chunk: Buffer): void => {
      if (settled) return;
      const bytes = chunk.length;
      if (stream === "stdout") stdoutBytes += bytes;
      else stderrBytes += bytes;
      if ((stream === "stdout" ? stdoutBytes : stderrBytes) > MAX_CLI_STREAM_BYTES) {
        terminateChild(child, childEnvironment);
        rejectOnce(new Error(`${command} returned too much output. Try again or choose another provider.`));
        return;
      }
      if (stream === "stdout") stdout += stdoutDecoder.write(chunk);
      else stderr += stderrDecoder.write(chunk);
    };
    timer = setTimeout(() => {
      terminateChild(child, childEnvironment);
      flushDecoders();
      const error = new Error(`${command} timed out after ${Math.round(timeoutMs / 1000)}s. Try again or switch to a faster model.`) as CliError;
      error.timedOut = true;
      error.stdout = stdout;
      error.stderr = stderr;
      rejectOnce(error);
    }, timeoutMs);
    signal?.addEventListener("abort", onAbort, { once: true });
    child.stdout.on("data", (chunk: Buffer) => appendBounded("stdout", chunk));
    child.stderr.on("data", (chunk: Buffer) => appendBounded("stderr", chunk));
    child.on("error", (err) => {
      const code = (err as CliError).code;
      if (code === "ENOENT") {
        rejectOnce(new Error(`${command} is not installed or not on PATH.`));
      } else if (code === "ENAMETOOLONG" || code === "E2BIG") {
        rejectOnce(cliLaunchRefusedError(command, "too-long"));
      } else {
        rejectOnce(new Error(`${command} could not be started. Check the CLI installation and try again.`));
      }
    });
    child.on("close", (code) => {
      if (settled) return;
      flushDecoders();
      if (code === 0) {
        settled = true;
        cleanup();
        resolve({ stdout, stderr });
      } else {
        // Never put raw CLI stderr into the Error message: route-level logging
        // records that message, and a CLI diagnostic may echo sensitive prompt
        // text. Claude classification still receives bounded stdout privately.
        const error = new Error(`${command} exited with code ${code}. Check CLI authentication and model access, then try again.`) as CliError;
        // Attach the captured streams so callers can classify the failure — e.g.
        // claude writes its JSON result (incl. auth/401 errors) to stdout even on
        // a non-zero exit, which would otherwise be lost.
        error.stdout = stdout;
        error.stderr = stderr;
        error.exitCode = code;
        rejectOnce(error);
      }
    });
    // Swallow EPIPE if the child exits before draining stdin — the real failure is
    // already surfaced by the 'error'/'close' handlers above. Without this handler
    // the unhandled stream error would crash the whole server process.
    child.stdin.on("error", () => {});
    if (stdinPayload) child.stdin.write(stdinPayload);
    child.stdin.end();
  });
}

// ----- Claude Code (claude --print) -----

export function buildClaudeCliArgs({ model, reasoningEffort }: CliArgs, systemPromptFile?: string): string[] {
  const args = [
    "-p", "--tools", "", "--no-session-persistence",
    "--setting-sources", "", "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}',
    "--disable-slash-commands", "--no-chrome", "--output-format", "json"
  ];
  // The system prompt never enters argv: through an npm .cmd shim, cmd.exe would
  // keep only its first line and drop every argument after it.
  if (systemPromptFile) args.push("--append-system-prompt-file", systemPromptFile);
  if (model && model !== "default") args.push("--model", model);
  if (cliReasoningEffortOptionsFor("claude-cli", model ?? "")?.length) {
    args.push("--effort", reasoningEffort || "low");
  }
  return args;
}

export async function callClaudeCli({ model, reasoningEffort, systemPrompt, userPrompt, signal }: CliArgs, sink?: UsageSink): Promise<string> {
  const workdir = await mkdtemp(join(tmpdir(), "rolefit-claude-"));
  let stdout;
  try {
    let systemPromptFile: string | undefined;
    if (systemPrompt) {
      systemPromptFile = join(workdir, "system-prompt.txt");
      await writeFile(systemPromptFile, systemPrompt, { encoding: "utf8", mode: 0o600, flag: "wx" });
    }
    // Keep bounded JSON work at low effort unless the caller chooses another level.
    const args = buildClaudeCliArgs({ model, reasoningEffort }, systemPromptFile);
    try {
      ({ stdout } = await runCli("claude", args, userPrompt, { cwd: workdir, signal }));
    } catch (error) {
      // Keep the actionable "not installed" hint (it's in the SAFE set). claude
      // also writes its JSON result — including auth/401 errors — to stdout even on
      // a non-zero exit (attached to the error by runCli), so classify from that.
      // Pass the error too so a timeout (no CLI stdout) maps to its own hint
      // instead of the generic auth-flavored failure message.
      const err = error as CliError;
      if (err?.name === "AbortError") throw error;
      if (/is not installed or not on PATH/.test(err?.message ?? "")) throw error;
      throw classifyClaudeFailure(typeof err?.stdout === "string" ? err.stdout : "", err);
    }
  } finally {
    await rm(workdir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }

  let envelope;
  try {
    envelope = JSON.parse(stdout);
  } catch (parseError) {
    throw new Error("Claude Code returned output the app could not read. Try again or choose another provider.");
  }

  if (envelope.is_error) throw classifyClaudeFailure(stdout);
  recordProviderUsage(sink, readProviderUsage(envelope.usage, envelope.total_cost_usd));

  return String(envelope.result ?? "");
}

const CLAUDE_CLI_RATE_LIMIT_MESSAGE =
  "Claude Code reached a rate limit or usage quota. Wait, then retry or switch providers.";
const CLAUDE_CLI_OVERLOADED_MESSAGE =
  "Claude is temporarily overloaded. Wait a moment, then retry or switch providers.";

// Map a claude CLI failure (its JSON `stdout` and the rejected runCli error) to a
// UserSafeAiError that routes pass through verbatim.
export function classifyClaudeFailure(stdout: string, sourceError?: CliError): Error {
  let message = "";
  let authStatus = 0;
  try {
    const envelope = JSON.parse(stdout) as Record<string, unknown>;
    message = String(envelope.result ?? envelope.error ?? "");
    authStatus = Number(envelope.api_error_status) || 0;
  } catch {
    // stdout wasn't JSON (e.g. an empty/garbled non-zero exit).
  }
  // Stderr remains private and is only matched against the same narrow auth,
  // limit and overload categories as Claude's JSON envelope. Never return or log it.
  const diagnostic = `${message}\n${sourceError?.stderr ?? ""}`;
  if (
    authStatus === 401 ||
    /not logged in|please run \/login|invalid authentication|failed to authenticate|unauthorized|\b401\b/i.test(diagnostic)
  ) {
    return new UserSafeAiError(CLAUDE_CLI_AUTH_MESSAGE, 401);
  }
  // A usage or rate limit clears with time; a working CLI must not be sent to reinstall.
  if (authStatus === 429 || /usage limit|rate.?limit|too many requests|quota|\b429\b/i.test(diagnostic)) {
    return new UserSafeAiError(CLAUDE_CLI_RATE_LIMIT_MESSAGE, 429);
  }
  if (authStatus === 529 || /overloaded|\b529\b/i.test(diagnostic)) {
    return new UserSafeAiError(CLAUDE_CLI_OVERLOADED_MESSAGE, 503);
  }
  // No CLI-reported error to classify and the call timed out → the actionable
  // cause is the timeout, not a generic CLI error.
  if (!message && (sourceError?.timedOut || /timed out/i.test(sourceError?.message ?? ""))) {
    return new UserSafeAiError(CLAUDE_CLI_TIMEOUT_MESSAGE, 504);
  }
  return new UserSafeAiError(CLAUDE_CLI_FAILED_MESSAGE, 500);
}

// ----- Codex CLI (codex exec) -----

export function buildCodexCliArgs({ model, reasoningEffort }: CliArgs, workdir: string, outputPath: string): string[] {
  const args = [
    "exec",
    "--skip-git-repo-check",
    "--sandbox", "read-only",
    "--ephemeral",
    "--ignore-user-config",
    "--ignore-rules",
    "-C", workdir,
    "--output-last-message", outputPath
  ];
  if (model && model !== "default") args.push("--model", model);
  if (reasoningEffort) args.push("-c", `model_reasoning_effort="${reasoningEffort}"`);
  return args;
}

export async function callCodexCli({ model, reasoningEffort, systemPrompt, userPrompt, signal }: CliArgs, sink?: UsageSink): Promise<string> {
  const combined = systemPrompt
    ? `${systemPrompt}\n\n---\n\n${userPrompt}`
    : userPrompt;

  const workdir = await mkdtemp(join(tmpdir(), "rolefit-codex-"));
  const outputPath = join(workdir, "last-message.txt");
  const args = buildCodexCliArgs({ model, reasoningEffort }, workdir, outputPath);

  try {
    let stdout;
    try {
      ({ stdout } = await runCli("codex", args, combined, { cwd: workdir, signal }));
    } catch (error) {
      throw classifyCodexFailure(error as CliError, combined);
    }
    recordProviderUsage(sink, totalOnlyUsage(extractCodexTokensUsed(stdout)));
    const directOutput = await readBoundedFile(outputPath);
    return directOutput.trim() || extractCodexFinalOutput(stdout);
  } finally {
    await rm(workdir, { recursive: true, force: true }).catch(() => {});
  }
}

const CODEX_CLI_AUTH_MESSAGE =
  "Codex couldn't authenticate (401). Open RoleFit Companion, sign in or reconnect Codex, then check providers and retry.";
const CODEX_CLI_RATE_LIMIT_MESSAGE =
  "Codex reached a rate limit or usage quota. Wait, check the ChatGPT plan's usage, or switch providers.";
const CODEX_CLI_MODEL_MESSAGE =
  "Codex rejected the selected model. Choose another model in AI settings and retry.";

// Classify a non-zero codex exit from its private streams. Codex echoes the
// prompt, so the prompt is removed and only error-marked lines are read; an
// unrecognized failure, timeout, or abort is returned unchanged for the route.
export function classifyCodexFailure(error: CliError, prompt = ""): Error {
  if (typeof error?.exitCode !== "number") return error;
  const normalize = (text: string): string => text.replace(/\r\n?/g, "\n");
  const echoed = normalize(prompt).trim();
  const streams = normalize(`${error.stdout ?? ""}\n${error.stderr ?? ""}`);
  const diagnostic = (echoed ? streams.split(echoed).join("\n") : streams)
    .split("\n")
    .filter((line) => /^\s*(?:\[[^\]]*\]\s*)?(?:error|stream error)\b/i.test(line))
    .join("\n");
  if (/not logged in|log ?in again|codex login|\b401\b|unauthori[sz]ed|refresh token|token (?:has )?expired/i.test(diagnostic)) {
    return new UserSafeAiError(CODEX_CLI_AUTH_MESSAGE, 401);
  }
  if (/usage limit|rate.?limit|too many requests|quota|\b429\b/i.test(diagnostic)) {
    return new UserSafeAiError(CODEX_CLI_RATE_LIMIT_MESSAGE, 429);
  }
  if (/model_not_found|unknown model|model\b[^\n]{0,120}\b(?:not supported|not found|does not exist|not available|unavailable)/i.test(diagnostic)) {
    return new UserSafeAiError(CODEX_CLI_MODEL_MESSAGE, 400);
  }
  return error;
}

// The transcript's last "tokens used" line carries one total; codex reports no
// split, and the echoed prompt earlier in the transcript may contain the phrase.
export function extractCodexTokensUsed(stdout: string): number | null {
  const index = stdout.lastIndexOf("tokens used");
  if (index < 0) return null;
  const match = /^tokens used\s*\n\s*([\d,]+)/.exec(stdout.slice(index));
  return match ? Number(match[1].replace(/,/g, "")) : null;
}

// Codex exec writes a structured transcript: preamble → "user" → prompt →
// "codex" → response → "tokens used" → count → final response. Strategy:
// prefer the trailing block after "tokens used N", else fall back to the
// block after the last "codex" marker.
function extractCodexFinalOutput(stdout: string): string {
  const tokensIdx = stdout.lastIndexOf("tokens used");
  if (tokensIdx >= 0) {
    const tail = stdout.slice(tokensIdx).split("\n");
    // Skip the "tokens used" header + numeric line.
    const result = tail.slice(2).join("\n").trim();
    if (result) return result;
  }
  const codexMarker = "\ncodex\n";
  const codexIdx = stdout.lastIndexOf(codexMarker);
  if (codexIdx >= 0) {
    return stdout.slice(codexIdx + codexMarker.length).trim();
  }
  return stdout.trim();
}

// ----- Antigravity CLI (agy --print=...) -----

const ANTIGRAVITY_CLI_AUTH_MESSAGE =
  "Antigravity CLI couldn't authenticate (401). Run `agy` in a terminal to sign in with Google, then retry.";
const ANTIGRAVITY_CLI_RATE_LIMIT_MESSAGE =
  "Antigravity CLI reached a rate limit or usage quota. Wait, then retry or switch providers.";
const ANTIGRAVITY_CLI_MODEL_MESSAGE =
  "Antigravity CLI rejected the selected model or reasoning effort. Choose another model or effort in AI settings and retry.";
const ANTIGRAVITY_CLI_TIMEOUT_MESSAGE =
  "Antigravity CLI timed out before finishing. Try again, or switch to a faster model or lower the reasoning effort.";
const ANTIGRAVITY_CLI_FAILED_MESSAGE =
  "Antigravity CLI couldn't complete the request. Run `agy` to confirm Google sign-in and model access, then retry.";

export function buildAntigravityCliArgs({ model, reasoningEffort }: CliArgs, combinedPrompt: string): string[] {
  const args = [
    "--disable-slash-commands",
    "--output-format", "json",
    "--print-timeout", "4m0s"
  ];
  if (model && model !== "default") args.push("--model", model);
  if (cliReasoningEffortOptionsFor("antigravity-cli", model ?? "")?.length) {
    args.push("--effort", reasoningEffort || "low");
  }
  // Attach the prompt with `=` so a leading dash or flag-shaped token in the
  // prompt is never parsed as another CLI flag.
  args.push(`--print=${combinedPrompt}`);
  return args;
}

function isAntigravityEnvelope(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.status === "string" ||
    typeof record.response === "string" ||
    typeof record.error === "string" ||
    (typeof record.error === "object" && record.error !== null) ||
    (typeof record.usage === "object" && record.usage !== null)
  );
}

function parseAntigravityEnvelope(stdout: string): Record<string, unknown> | null {
  const trimmed = stdout.trim();
  if (!trimmed) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return isAntigravityEnvelope(parsed) ? parsed : null;
  } catch {
    // agy writes diagnostic lines before its JSON envelope on validation errors;
    // scan backward for the final JSON object line.
    const lines = trimmed.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      if (!lines[i].startsWith("{")) continue;
      try {
        const parsed: unknown = JSON.parse(lines[i]);
        if (isAntigravityEnvelope(parsed)) {
          return parsed;
        }
      } catch {
        // Keep scanning upward.
      }
    }
    return null;
  }
}

const ANTIGRAVITY_CLI_TOO_LARGE_MESSAGE =
  "Request is too large for Antigravity CLI's command-line limit. Shorten the input or switch providers.";
const ANTIGRAVITY_CLI_MULTILINE_SCRIPT_MESSAGE =
  "Antigravity CLI could not be started through a Windows command script with a multi-line prompt. Install the native `agy` binary or switch providers.";

export function classifyAntigravityFailure(stdout: string, sourceError?: Partial<CliError>): Error {
  if (sourceError?.timedOut || /timed out/i.test(sourceError?.message ?? "")) {
    return new UserSafeAiError(ANTIGRAVITY_CLI_TIMEOUT_MESSAGE, 504);
  }
  const envelope = parseAntigravityEnvelope(stdout);
  const rawError = envelope?.error;
  const message = typeof rawError === "string"
    ? rawError
    : rawError && typeof rawError === "object"
      ? JSON.stringify(rawError)
      : "";
  // Only inspect raw stdout when no JSON envelope parsed; otherwise a
  // non-error `response` payload could carry resume text like "401(k)" or
  // "rate limit" and hijack failure classification.
  const diagnostic = `${envelope ? message : stdout}\n${sourceError?.stderr ?? ""}`;
  if (/timed out|deadline exceeded|context deadline|deadline expired|print timeout/i.test(diagnostic)) {
    return new UserSafeAiError(ANTIGRAVITY_CLI_TIMEOUT_MESSAGE, 504);
  }
  if (/(?:not logged in|please sign in|unauthori[sz]ed|unauthenticated|authentication failed|failed to authenticate|invalid authentication|(?:token|session|auth(?:entication)?|credential)\s+(?:has\s+)?expired|\b401\b|\b403\b)/i.test(diagnostic)) {
    return new UserSafeAiError(ANTIGRAVITY_CLI_AUTH_MESSAGE, 401);
  }
  if (/usage limit|rate.?limit|resource.?exhausted|too many requests|quota|\b429\b/i.test(diagnostic)) {
    return new UserSafeAiError(ANTIGRAVITY_CLI_RATE_LIMIT_MESSAGE, 429);
  }
  if (/invalid model|model\b[^\n]{0,120}\b(?:not supported|not found|does not exist|not available|unavailable)|has no "[^"]+" effort|--effort is not supported/i.test(diagnostic)) {
    return new UserSafeAiError(ANTIGRAVITY_CLI_MODEL_MESSAGE, 400);
  }
  return new UserSafeAiError(ANTIGRAVITY_CLI_FAILED_MESSAGE, 500);
}

export function readAntigravityUsage(rawUsage: unknown) {
  if (!rawUsage || typeof rawUsage !== "object" || Array.isArray(rawUsage)) return null;
  const usage = rawUsage as Record<string, unknown>;
  // agy reports uncached `input_tokens` separately from `cache_read_tokens`
  // (like Anthropic's shape) and includes thinking tokens in `output_tokens`.
  // Omit `total_tokens` whenever input/output are present so readProviderUsage
  // validates every component non-negatively and derives totalTokens cleanly.
  const hasBreakdown = usage.input_tokens !== undefined || usage.output_tokens !== undefined || usage.cache_read_tokens !== undefined;
  return readProviderUsage({
    input_tokens: usage.input_tokens,
    output_tokens: usage.output_tokens,
    ...(usage.cache_read_tokens !== undefined ? { cache_read_input_tokens: usage.cache_read_tokens } : {}),
    ...(!hasBreakdown ? { total_tokens: usage.total_tokens } : {})
  });
}

export async function callAntigravityCli({ model, reasoningEffort, systemPrompt, userPrompt, signal }: CliArgs, sink?: UsageSink): Promise<string> {
  const combined = systemPrompt
    ? `${systemPrompt}\n\n---\n\n${userPrompt ?? ""}`
    : (userPrompt ?? "");

  const workdir = await mkdtemp(join(tmpdir(), "rolefit-antigravity-"));
  let stdout: string;
  let stderr: string;
  try {
    const args = buildAntigravityCliArgs({ model, reasoningEffort }, combined);
    try {
      ({ stdout, stderr } = await runCli("agy", args, undefined, { cwd: workdir, signal }));
    } catch (error) {
      const err = error as CliError;
      if (err?.name === "AbortError") throw error;
      if (/is not installed or not on PATH/.test(err?.message ?? "")) throw error;
      if (err?.launchRefused === "too-long") {
        throw new UserSafeAiError(ANTIGRAVITY_CLI_TOO_LARGE_MESSAGE, 413);
      }
      if (err?.launchRefused === "multi-line-script") {
        throw new UserSafeAiError(ANTIGRAVITY_CLI_MULTILINE_SCRIPT_MESSAGE, 400);
      }
      throw classifyAntigravityFailure(typeof err?.stdout === "string" ? err.stdout : "", err);
    }
  } finally {
    await rm(workdir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }

  const envelope = parseAntigravityEnvelope(stdout);
  if (!envelope) {
    throw new Error("Antigravity CLI returned output the app could not read. Try again or choose another provider.");
  }
  if (envelope.status !== "SUCCESS" || envelope.error) {
    throw classifyAntigravityFailure(stdout, { stderr });
  }
  recordProviderUsage(sink, readAntigravityUsage(envelope.usage));
  return String(envelope.response ?? "");
}
