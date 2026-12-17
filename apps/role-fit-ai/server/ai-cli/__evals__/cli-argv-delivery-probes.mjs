// Prompt delivery through CLI argv. cmd.exe (which runs npm .cmd shims on
// Windows) ends a command line at its first newline and refuses one over 8,191
// characters, so prompt text must never reach Claude or Codex argv, and runCli
// refuses argv that cmd.exe would cut or reject. Fake CLIs only: no provider is
// called.
import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import {
  buildAntigravityCliArgs,
  buildClaudeCliArgs,
  buildCodexCliArgs,
  callAntigravityCli,
  callClaudeCli,
  runCli,
  windowsCliLaunchRefusal
} from "../index.ts";
import { UserSafeAiError } from "../../ai/errors.ts";

const isWindows = process.platform === "win32";
const MARKER = "rolefit-probe-private-marker";
// Multi-line, longer than cmd.exe's limit, with every cmd.exe metacharacter.
const SYSTEM_PROMPT = Array.from(
  { length: 60 },
  (_, line) => `Rule ${line}: ${MARKER} & | < > ^ %PATH% ! " ( ) , ; * ? [ ] \\tail ${"x".repeat(160)} é ☃`
).join("\n") + "\r\nlast line\n";
const USER_PROMPT = `Resume line one ${MARKER}\nJob line two & "quoted"\n`;
// Model ids, efforts, flags, and temp paths are short; a prompt-sized element is a leak.
const ARGV_ELEMENT_LIMIT = 512;

function assertArgvCarriesNoPrompt(args, label) {
  for (const arg of args) {
    assert.equal(/[\r\n]/.test(arg), false, `${label}: no argv element carries a newline`);
    assert(arg.length <= ARGV_ELEMENT_LIMIT, `${label}: argv element of ${arg.length} characters`);
    assert.equal(arg.includes(MARKER), false, `${label}: prompt text stays out of argv`);
  }
}

// ----- Argv builders (every platform) -----

const claudeArgs = buildClaudeCliArgs(
  { model: "claude-sonnet-5-5", reasoningEffort: "high", systemPrompt: SYSTEM_PROMPT, userPrompt: USER_PROMPT },
  join(tmpdir(), "rolefit-claude-probe", "system-prompt.txt")
);
assertArgvCarriesNoPrompt(claudeArgs, "Claude argv");
assert.equal(claudeArgs.includes("--append-system-prompt"), false, "Claude never takes the system prompt as an argv value");
assert.equal(claudeArgs[claudeArgs.indexOf("--append-system-prompt-file") + 1], join(tmpdir(), "rolefit-claude-probe", "system-prompt.txt"));
assert.equal(claudeArgs[claudeArgs.indexOf("--model") + 1], "claude-sonnet-5-5");
assert.equal(claudeArgs[claudeArgs.indexOf("--effort") + 1], "high");
assert.equal(
  buildClaudeCliArgs({ model: "claude-sonnet-5-5", reasoningEffort: "low" }).includes("--append-system-prompt-file"),
  false,
  "a request without a system prompt passes no prompt file"
);

const codexWorkdir = join(tmpdir(), "rolefit-codex-probe");
const codexArgs = buildCodexCliArgs(
  { model: "gpt-6.2-sol", reasoningEffort: "ultra", systemPrompt: SYSTEM_PROMPT, userPrompt: USER_PROMPT },
  codexWorkdir,
  join(codexWorkdir, "last-message.txt")
);
assertArgvCarriesNoPrompt(codexArgs, "Codex argv");

const agyArgs = buildAntigravityCliArgs(
  { model: "claude-sonnet-5-5", reasoningEffort: "high" },
  "--leading-dash-prompt"
);
assert.equal(agyArgs[agyArgs.indexOf("--model") + 1], "claude-sonnet-5-5");
assert.equal(agyArgs[agyArgs.indexOf("--effort") + 1], "high");
assert.equal(agyArgs.at(-1), "--print=--leading-dash-prompt", "Antigravity binds --print with = so leading dashes are never parsed as flags");

// ----- Windows cross-spawn 7.1.2+ line-break refusal (every platform) -----

// Mirrors cross-spawn 7.1.2's assertNoLineBreaks throw whenever cmd.exe is used.
function fakeWindowsParse({ windowsVerbatimArguments, file }) {
  return (command, args) => {
    if (windowsVerbatimArguments && args.some((arg) => /[\r\n]/.test(arg))) {
      throw new TypeError("The command and its arguments cannot contain line breaks when executed through cmd.exe");
    }
    return {
      command: windowsVerbatimArguments ? "cmd.exe" : command,
      args: windowsVerbatimArguments ? ["/d", "/s", "/c", `${command} ${args.join(" ")}`] : args,
      file,
      options: { windowsVerbatimArguments }
    };
  };
}
assert.equal(
  windowsCliLaunchRefusal("agy", ["--print=line1\nline2"], { env: {} }, fakeWindowsParse({ windowsVerbatimArguments: false, file: "C:\\bin\\agy.exe" })),
  null,
  "native Windows .exe passes multi-line argv directly"
);
assert.equal(
  windowsCliLaunchRefusal("agy", ["--print=line1\nline2"], { env: {} }, fakeWindowsParse({ windowsVerbatimArguments: true, file: "C:\\bin\\agy.cmd" })),
  "multi-line-script",
  "resolved .cmd shim classifies multi-line argv before cross-spawn throws TypeError"
);
assert.equal(
  windowsCliLaunchRefusal("agy", ["--print=" + "y".repeat(9_000)], { env: {} }, fakeWindowsParse({ windowsVerbatimArguments: true, file: "C:\\bin\\agy.cmd" })),
  "too-long",
  "resolved .cmd shim refuses single-line argv over cmd.exe limit"
);
assert.equal(
  windowsCliLaunchRefusal("agy", ["--print=line1\nline2"], { env: {} }, fakeWindowsParse({ windowsVerbatimArguments: true, file: undefined })),
  "not-installed",
  "unresolved Windows command with multi-line argv reports not-installed instead of TypeError"
);
assert.equal(
  windowsCliLaunchRefusal("agy", ["--print=single"], { env: {} }, fakeWindowsParse({ windowsVerbatimArguments: true, file: undefined })),
  null,
  "unresolved Windows command with single-line argv continues to normal spawn/ENOENT"
);

// ----- Over-long direct launches (every platform) -----

// Past Windows' 32,767-character command line, Linux's per-argument limit, and
// macOS's total argument space: Node refuses before the command runs.
const directRefusal = await runCli(process.execPath, ["-e", "", "x".repeat(4_200_000)], undefined, { timeoutMs: 5_000 }).then(
  () => null,
  (error) => error
);
assert(directRefusal, "an over-long direct launch is refused");
assert.equal(directRefusal.launchRefused, "too-long");
assert.equal(directRefusal.message.includes("xxxx"), false, "the refusal carries no argument text");

// ----- Fake CLIs on PATH -----

const root = await mkdtemp(join(tmpdir(), "rolefit argv-delivery "));
const launchLog = join(root, "launches.log");
const originalPath = process.env.PATH;

async function launches() {
  return (await readFile(launchLog, "utf8").catch(() => "")).split("\n").filter(Boolean);
}

async function lastLaunch() {
  const line = (await launches()).at(-1);
  if (!line) return null;
  const [name, mode, file] = line.split("\t");
  return { name, mode, file };
}

async function installFakeCli(name) {
  if (isWindows) {
    await writeFile(
      join(root, `${name}.cmd`),
      `@echo off\r\n"${process.execPath}" "%~dp0fake-cli.mjs" ${name} %*\r\n`,
      "utf8"
    );
  } else {
    const launcher = join(root, name);
    await writeFile(launcher, `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/fake-cli.mjs" ${name} "$@"\n`, "utf8");
    await chmod(launcher, 0o755);
  }
}

try {
  await writeFile(
    join(root, "fake-cli.mjs"),
    [
      'import { appendFileSync, readFileSync, statSync } from "node:fs";',
      'import { dirname, join } from "node:path";',
      'import { fileURLToPath } from "node:url";',
      'const name = process.argv[2];',
      'const args = process.argv.slice(3);',
      'if (args[0] === "--rolefit-probe-sentinel") {',
      '  process.stdout.write(`rolefit-fake-cli ${name}`);',
      '  process.exit(0);',
      '}',
      'if (name === "agy") {',
      '  const printArg = args.find((arg) => arg.startsWith("--print=")) ?? "";',
      '  const prompt = printArg.slice("--print=".length);',
      '  const mode = prompt.includes("ROLEFIT_PROBE_FAIL") ? "fail" : "ok";',
      '  appendFileSync(join(dirname(fileURLToPath(import.meta.url)), "launches.log"), `${name}\\t${mode}\\t${process.cwd()}\\n`);',
      '  if (mode === "fail") {',
      '    process.exitCode = 1;',
      '    process.stdout.write(JSON.stringify({ status: "ERROR", error: "synthetic failure" }));',
      '  } else {',
      '    const report = { args, cwd: process.cwd(), prompt };',
      '    process.stdout.write(JSON.stringify({ status: "SUCCESS", response: JSON.stringify(report), usage: { input_tokens: 1, output_tokens: 1 } }));',
      '  }',
      '  process.exit();',
      '}',
      'let stdin = "";',
      'for await (const chunk of process.stdin) stdin += chunk;',
      'const fileIndex = args.indexOf("--append-system-prompt-file");',
      'const systemPromptFile = fileIndex >= 0 ? args[fileIndex + 1] : null;',
      'const mode = stdin.includes("ROLEFIT_PROBE_HANG") ? "hang" : stdin.includes("ROLEFIT_PROBE_FAIL") ? "fail" : "ok";',
      'appendFileSync(join(dirname(fileURLToPath(import.meta.url)), "launches.log"), `${name}\\t${mode}\\t${systemPromptFile ?? ""}\\n`);',
      'if (mode === "hang") {',
      '  setInterval(() => {}, 1_000);',
      '} else if (mode === "fail") {',
      '  process.exitCode = 1;',
      '  process.stdout.write(JSON.stringify({ type: "result", is_error: true, result: "synthetic failure" }));',
      '} else {',
      '  const report = {',
      '    args,',
      '    stdin,',
      '    systemPromptFile,',
      '    systemPrompt: systemPromptFile ? readFileSync(systemPromptFile, "utf8") : null,',
      '    systemPromptMode: systemPromptFile ? statSync(systemPromptFile).mode & 0o777 : null',
      '  };',
      '  process.stdout.write(JSON.stringify({ type: "result", is_error: false, result: JSON.stringify(report), usage: { input_tokens: 1, output_tokens: 1 } }));',
      '}'
    ].join("\n"),
    "utf8"
  );
  await installFakeCli("claude");
  await installFakeCli("agy");
  process.env.PATH = `${root}${delimiter}${originalPath ?? ""}`;
  // A real CLI resolved here would make this a live provider call. Real Claude
  // Code rejects the sentinel flag before any request, so stop unless the fake answers.
  const sentinel = await runCli("claude", ["--rolefit-probe-sentinel"], undefined, { timeoutMs: 10_000 })
    .catch(() => ({ stdout: "" }));
  assert.equal(sentinel.stdout, "rolefit-fake-cli claude", "the fake claude must resolve first on PATH");
  const agySentinel = await runCli("agy", ["--rolefit-probe-sentinel"], undefined, { timeoutMs: 10_000 })
    .catch(() => ({ stdout: "" }));
  assert.equal(agySentinel.stdout, "rolefit-fake-cli agy", "the fake agy must resolve first on PATH");

  // Claude Code receives the whole system prompt, every flag after it, and the
  // user prompt on stdin; through a .cmd shim on Windows this is the path that
  // used to keep only the first line and drop --model and --effort.
  const report = JSON.parse(await callClaudeCli({
    model: "claude-sonnet-5-5",
    reasoningEffort: "high",
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: USER_PROMPT
  }));
  assert.equal(report.systemPrompt, SYSTEM_PROMPT, "the system prompt file holds the exact system prompt");
  assert.equal(report.stdin, USER_PROMPT, "the user prompt stays on stdin");
  assertArgvCarriesNoPrompt(report.args, "Claude received argv");
  assert.equal(report.args[report.args.indexOf("--model") + 1], "claude-sonnet-5-5", "the requested model arrives");
  assert.equal(report.args[report.args.indexOf("--effort") + 1], "high", "the requested effort arrives");
  assert.equal(report.args[report.args.indexOf("--tools") + 1], "", "an empty tools list arrives empty");
  assert.equal(report.args[report.args.indexOf("--mcp-config") + 1], '{"mcpServers":{}}');
  if (!isWindows) assert.equal(report.systemPromptMode, 0o600, "the system prompt file is private to the user");
  assert.equal(existsSync(report.systemPromptFile), false, "the system prompt file is removed after the call");

  // The file is also removed when the CLI fails and when the request is stopped.
  await assert.rejects(
    () => callClaudeCli({ model: "claude-sonnet-5-5", systemPrompt: SYSTEM_PROMPT, userPrompt: "ROLEFIT_PROBE_FAIL" }),
    UserSafeAiError
  );
  const failed = await lastLaunch();
  assert.equal(failed?.mode, "fail");
  assert(failed.file, "the failing call received a system prompt file");
  assert.equal(existsSync(failed.file), false, "the system prompt file is removed after a CLI failure");
  const controller = new AbortController();
  const stopped = callClaudeCli({
    model: "claude-sonnet-5-5",
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: "ROLEFIT_PROBE_HANG",
    signal: controller.signal
  });
  let hanging = null;
  for (let attempt = 0; attempt < 250 && hanging?.mode !== "hang"; attempt += 1) {
    await delay(20);
    hanging = await lastLaunch();
  }
  // Stop before asserting, so a failed check never leaves the fake running.
  controller.abort();
  await assert.rejects(stopped, { name: "AbortError" });
  assert.equal(hanging?.mode, "hang", "the fake Claude started before Stop");
  assert(hanging.file, "the stopped call received a system prompt file");
  assert.equal(existsSync(hanging.file), false, "the system prompt file is removed after Stop");

  // Antigravity CLI receives --print=<prompt> in a dedicated temp workdir that
  // is removed on both success and failure, and maps argv launch refusals into
  // user-safe 413/400 errors.
  const agyReport = JSON.parse(await callAntigravityCli({
    model: "claude-sonnet-5-5",
    reasoningEffort: "low",
    systemPrompt: isWindows ? undefined : "Line 1\nLine 2",
    userPrompt: isWindows ? "Single line user prompt" : "--leading-dash"
  }));
  assert.notEqual(agyReport.cwd, process.cwd(), "Antigravity runs in an isolated temp directory");
  assert.equal(existsSync(agyReport.cwd), false, "the Antigravity temp directory is removed after success");
  assert.equal(agyReport.args[agyReport.args.indexOf("--model") + 1], "claude-sonnet-5-5");
  assert.equal(agyReport.args[agyReport.args.indexOf("--effort") + 1], "low");

  await assert.rejects(
    () => callAntigravityCli({ model: "claude-sonnet-5-5", userPrompt: "ROLEFIT_PROBE_FAIL" }),
    UserSafeAiError
  );
  const failedAgy = await lastLaunch();
  assert.equal(failedAgy?.name, "agy");
  assert.equal(failedAgy?.mode, "fail");
  assert(failedAgy.file, "the failing Antigravity call ran in a temp workdir");
  assert.equal(existsSync(failedAgy.file), false, "the Antigravity temp directory is removed after failure");

  const agyTooLong = await callAntigravityCli({
    model: "claude-sonnet-5-5",
    userPrompt: "x".repeat(4_200_000)
  }).then(() => null, (error) => error);
  assert(agyTooLong instanceof UserSafeAiError && agyTooLong.status === 413, "over-long Antigravity argv maps to HTTP 413");
  assert.equal(agyTooLong.message.includes("xxxx"), false, "the 413 message never leaks prompt text");

  if (isWindows) {
    // A multi-line argument through a command script is refused before cmd.exe
    // could truncate it, and the script never runs.
    const before = (await launches()).length;
    const multiLine = await runCli("claude", ["-p", "first line\nsecond line"], undefined, { timeoutMs: 5_000 }).then(
      () => null,
      (error) => error
    );
    assert.equal(multiLine?.launchRefused, "multi-line-script", "multi-line argv never crosses cmd.exe");

    const agyMultiLine = await callAntigravityCli({
      model: "claude-sonnet-5-5",
      systemPrompt: "first line",
      userPrompt: "second line"
    }).then(() => null, (error) => error);
    assert(
      agyMultiLine instanceof UserSafeAiError && agyMultiLine.status === 400,
      "multi-line Antigravity prompt through a Windows .cmd shim maps to HTTP 400"
    );

    // A single line too long for cmd.exe is refused before launch too.
    const tooLong = await runCli("claude", ["-p", "y".repeat(9_000)], undefined, { timeoutMs: 5_000 }).then(
      () => null,
      (error) => error
    );
    assert.equal(tooLong?.launchRefused, "too-long", "a line over cmd.exe's limit never reaches the script");
    assert.equal((await launches()).length, before, "the refused scripts never ran");

    // An uninstalled command with a multi-line arg still reports not installed.
    const missingMultiLine = await runCli("rolefit-missing-cli-probe", ["--print=line1\nline2"], undefined, { timeoutMs: 5_000 }).then(
      () => null,
      (error) => error
    );
    assert.equal(missingMultiLine?.message, "rolefit-missing-cli-probe is not installed or not on PATH.");
  }
} finally {
  if (originalPath === undefined) delete process.env.PATH;
  else process.env.PATH = originalPath;
  await rm(root, { recursive: true, force: true });
}

console.log(`CLI argv delivery probes: passed${isWindows ? " (Windows .cmd shims)" : " (Windows .cmd shim checks skipped)"}`);
