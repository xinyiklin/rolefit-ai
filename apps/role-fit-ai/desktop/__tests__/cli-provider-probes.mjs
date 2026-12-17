import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  buildCliProcessEnvironment,
  createCliProviderManager,
  installedNvmNodeVersions,
  packagedCliSearchPaths,
  resolveCliProcessLaunch,
  resolveWindowsTreeKillLaunch,
  terminateCliProbeWithGrace
} from "../../dist-electron/desktop/cli-providers.cjs";

function completed(stdout = "", stderr = "", exitCode = 0) {
  return { kind: "completed", exitCode, stdout, stderr };
}

class FakeProbeProcess extends EventEmitter {
  kills = [];
  pid = 4321;

  kill(signal = "SIGTERM") {
    this.kills.push(signal);
    return true;
  }
}

assert.deepEqual(
  resolveCliProcessLaunch("darwin", "codex", ["login", "status"]),
  { executable: "codex", args: ["login", "status"] }
);
assert.deepEqual(
  resolveCliProcessLaunch(
    "win32",
    "codex",
    ["login", "status"],
    { SystemRoot: "C:\\Windows" }
  ),
  {
    executable: "C:\\Windows\\System32\\cmd.exe",
    args: ["/d", "/s", "/c", "codex login status"]
  },
  "Windows invokes fixed npm .cmd shims through the absolute system interpreter without renderer-authored text"
);
assert.throws(
  () => resolveCliProcessLaunch("win32", "codex", ["login&unexpected"]),
  /Unsupported CLI process command/
);
assert.deepEqual(
  resolveWindowsTreeKillLaunch(4321, { SystemRoot: "C:\\Windows" }),
  {
    executable: "C:\\Windows\\System32\\taskkill.exe",
    args: ["/pid", "4321", "/t", "/f"]
  },
  "Windows cleanup targets only the validated owned process tree"
);
assert.throws(() => resolveWindowsTreeKillLaunch(0, {}), /Invalid owned CLI process id/);

assert.deepEqual(
  buildCliProcessEnvironment({
    PATH: "/usr/bin",
    HOME: "/tmp/provider-home",
    CODEX_HOME: "/tmp/codex-home",
    CLAUDE_CONFIG_DIR: "/tmp/claude-home",
    TMPDIR: "/tmp/provider-temp",
    LANG: "en_US.UTF-8",
    HTTPS_PROXY: "http://proxy.invalid:8080",
    NODE_EXTRA_CA_CERTS: "/tmp/provider-ca.pem",
    ELECTRON_RUN_AS_NODE: "1",
    NODE_OPTIONS: "--require unexpected-module",
    NODE_PATH: "/tmp/injected-modules",
    OPENAI_API_KEY: "must-not-cross",
    openai_api_key: "must-not-cross-case-insensitively",
    OPENAI_ACCESS_TOKEN: "must-not-cross",
    ANTHROPIC_API_KEY: "must-not-cross",
    ANTHROPIC_AUTH_TOKEN: "must-not-cross",
    CODEX_ACCESS_TOKEN: "must-not-cross",
    CODEX_API_KEY: "must-not-cross",
    CLAUDE_CODE_OAUTH_TOKEN: "must-not-cross",
    GOOGLE_API_KEY: "must-not-cross",
    GEMINI_API_KEY: "must-not-cross",
    GOOGLE_APPLICATION_CREDENTIALS: "/tmp/must-not-cross.json",
    AWS_ACCESS_KEY_ID: "must-not-cross",
    AWS_SECRET_ACCESS_KEY: "must-not-cross",
    AZURE_CLIENT_SECRET: "must-not-cross",
    GITHUB_TOKEN: "must-not-cross",
    NPM_TOKEN: "must-not-cross",
    DATABASE_URL: "must-not-cross",
    ROLEFIT_PRIVATE_SECRET: "must-not-cross"
  }),
  {
    PATH: "/usr/bin",
    HOME: "/tmp/provider-home",
    CODEX_HOME: "/tmp/codex-home",
    CLAUDE_CONFIG_DIR: "/tmp/claude-home",
    TMPDIR: "/tmp/provider-temp",
    LANG: "en_US.UTF-8",
    HTTPS_PROXY: "http://proxy.invalid:8080",
    NODE_EXTRA_CA_CERTS: "/tmp/provider-ca.pem"
  },
  "only system, locale, temp, network trust, and provider session locations cross the CLI boundary"
);

assert.deepEqual(
  buildCliProcessEnvironment({
    Path: "C:\\RoleFit\\bin;C:\\Windows\\System32",
    UserProfile: "C:\\Users\\provider",
    AppData: "C:\\Users\\provider\\AppData\\Roaming",
    Github_Token: "must-not-cross"
  }, [], "win32"),
  {
    PATH: "C:\\RoleFit\\bin;C:\\Windows\\System32",
    USERPROFILE: "C:\\Users\\provider",
    APPDATA: "C:\\Users\\provider\\AppData\\Roaming"
  },
  "the Windows allowlist matches required names case-insensitively without admitting unrelated tokens"
);

const stubbornProbe = new FakeProbeProcess();
terminateCliProbeWithGrace(stubbornProbe, "darwin", {}, 5);
assert.deepEqual(stubbornProbe.kills, ["SIGTERM"]);
for (let attempt = 0; attempt < 100 && stubbornProbe.kills.length < 2; attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 5));
}
assert.deepEqual(
  stubbornProbe.kills,
  ["SIGTERM", "SIGKILL"],
  "a status probe that ignores SIGTERM is force-killed after the bounded grace"
);

const exitingProbe = new FakeProbeProcess();
terminateCliProbeWithGrace(exitingProbe, "darwin", {}, 5);
exitingProbe.emit("close", 0, null);
await new Promise((resolve) => setTimeout(resolve, 10));
assert.deepEqual(
  exitingProbe.kills,
  ["SIGTERM"],
  "a status probe that exits during the grace is not killed again"
);

assert.deepEqual(
  packagedCliSearchPaths("darwin", "/Users/provider", {}),
  [
    "/opt/homebrew/bin",
    "/usr/local/bin",
    "/Users/provider/.local/bin",
    "/Users/provider/.npm-global/bin",
    "/Users/provider/.volta/bin",
    "/Users/provider/.asdf/shims",
    "/Users/provider/.bun/bin",
    "/Users/provider/.local/share/fnm/aliases/default/bin",
    "/Users/provider/Library/Application Support/fnm/aliases/default/bin",
    "/usr/bin",
    "/bin"
  ]
);
assert.deepEqual(
  packagedCliSearchPaths("darwin", "/Users/provider", {}, ["v20.11.1", "v24.18.0", "system", "v24.9.0", "../escape"])
    .filter((entry) => entry.includes("/.nvm/")),
  [
    "/Users/provider/.nvm/versions/node/v24.18.0/bin",
    "/Users/provider/.nvm/versions/node/v24.9.0/bin",
    "/Users/provider/.nvm/versions/node/v20.11.1/bin"
  ],
  "packaged macOS finds nvm installs newest first and ignores anything that is not a version"
);
const nvmHome = await mkdtemp(join(tmpdir(), "rolefit-nvm-"));
try {
  assert.deepEqual(await installedNvmNodeVersions(nvmHome), [], "no nvm directory means no nvm installs");
  await mkdir(join(nvmHome, ".nvm", "versions", "node", "v22.1.0"), { recursive: true });
  await mkdir(join(nvmHome, ".nvm", "versions", "node", "not-a-version"), { recursive: true });
  await writeFile(join(nvmHome, ".nvm", "versions", "node", "v23.0.0"), "a file, not an install");
  assert.deepEqual(await installedNvmNodeVersions(nvmHome), ["v22.1.0"]);
} finally {
  await rm(nvmHome, { recursive: true, force: true });
}
assert.deepEqual(
  packagedCliSearchPaths("win32", "C:\\Users\\provider", {
    APPDATA: "C:\\Users\\provider\\AppData\\Roaming",
    LOCALAPPDATA: "C:\\Users\\provider\\AppData\\Local"
  }),
  [
    "C:\\Users\\provider\\.local\\bin",
    "C:\\Users\\provider\\AppData\\Roaming\\npm",
    "C:\\Users\\provider\\AppData\\Local\\agy\\bin",
    "C:\\Users\\provider\\AppData\\Local\\Microsoft\\WinGet\\Links"
  ],
  "packaged Windows discovery covers fixed native, npm, Antigravity, and WinGet locations"
);
assert.deepEqual(
  buildCliProcessEnvironment(
    { PATH: "/usr/bin", HOME: "/Users/provider" },
    ["/opt/homebrew/bin", "/usr/bin", "relative/bin"],
    "darwin"
  ),
  {
    PATH: "/opt/homebrew/bin:/usr/bin",
    HOME: "/Users/provider"
  },
  "packaged CLI discovery prepends only fixed absolute search paths"
);

const probeRequests = [];
const probeResponses = new Map([
  ["agy --version", completed("1.1.11\n")],
  ["claude --version", completed("2.1.212 (Claude Code)\n")],
  ["claude auth status --json", completed('{"loggedIn":false,"email":"must-not-escape"}', "", 1)],
  ["codex --version", completed("codex-cli 0.144.5\n")],
  ["codex login status", completed("", "warning\nLogged in using ChatGPT\n")]
]);
const terminalLaunches = [];
const manager = createCliProviderManager({
  runProbe: async (request) => {
    probeRequests.push(request);
    return probeResponses.get(`${request.command} ${request.args.join(" ")}`) ??
      { kind: "failed", exitCode: null, stdout: "", stderr: "" };
  },
  launchTerminal: async (request) => {
    terminalLaunches.push(request);
  },
  processEnvironment: {
    PATH: "/usr/local/bin:/usr/bin",
    HOME: "/tmp/provider-home",
    CODEX_HOME: "/tmp/codex-home",
    CLAUDE_CONFIG_DIR: "/tmp/claude-home",
    ELECTRON_RUN_AS_NODE: "1",
    NODE_OPTIONS: "--require unexpected-module",
    OPENAI_API_KEY: "must-not-cross",
    OPENAI_ACCESS_TOKEN: "must-not-cross",
    ANTHROPIC_API_KEY: "must-not-cross",
    ANTHROPIC_AUTH_TOKEN: "must-not-cross",
    CODEX_ACCESS_TOKEN: "must-not-cross",
    CODEX_API_KEY: "must-not-cross",
    CLAUDE_CODE_OAUTH_TOKEN: "must-not-cross",
    GOOGLE_API_KEY: "must-not-cross",
    GEMINI_API_KEY: "must-not-cross",
    GOOGLE_APPLICATION_CREDENTIALS: "/tmp/must-not-cross.json",
    AWS_SECRET_ACCESS_KEY: "must-not-cross",
    GITHUB_TOKEN: "must-not-cross",
    DATABASE_URL: "must-not-cross"
  }
});

const initial = await manager.getStatuses();
assert.deepEqual(initial, [
  {
    id: "antigravity-cli",
    label: "Antigravity CLI",
    installed: true,
    authState: "unknown",
    signInFlow: "manual",
    guidance: "Antigravity CLI is installed. Run `agy` in a terminal to sign in with Google if you have not already."
  },
  {
    id: "claude-cli",
    label: "Claude Code",
    installed: true,
    authState: "signed-out",
    signInFlow: "managed",
    guidance: "Sign in to Claude Code to use this provider."
  },
  {
    id: "codex-cli",
    label: "Codex CLI",
    installed: true,
    authState: "signed-in",
    signInFlow: "managed",
    guidance: "Codex CLI is connected through its local CLI session."
  }
]);
assert(Object.isFrozen(initial));
assert(initial.every(Object.isFrozen));
assert(initial.every((status) => !Object.hasOwn(status, "version")));
assert(initial.every((status) => !Object.hasOwn(status, "stdout")));
assert.deepEqual(
  probeRequests.map(({ command, args, timeoutMs, outputLimitBytes }) => ({
    command,
    args: [...args],
    timeoutMs,
    outputLimitBytes
  })),
  [
    { command: "agy", args: ["--version"], timeoutMs: 5_000, outputLimitBytes: 16_384 },
    { command: "claude", args: ["--version"], timeoutMs: 5_000, outputLimitBytes: 16_384 },
    { command: "codex", args: ["--version"], timeoutMs: 5_000, outputLimitBytes: 16_384 },
    { command: "claude", args: ["auth", "status", "--json"], timeoutMs: 5_000, outputLimitBytes: 16_384 },
    { command: "codex", args: ["login", "status"], timeoutMs: 5_000, outputLimitBytes: 16_384 }
  ],
  "status checks use only the fixed, bounded provider commands"
);
for (const request of probeRequests) {
  assert.deepEqual(request.environment, {
    PATH: "/usr/local/bin:/usr/bin",
    HOME: "/tmp/provider-home",
    CODEX_HOME: "/tmp/codex-home",
    CLAUDE_CONFIG_DIR: "/tmp/claude-home"
  });
  assert.equal(Object.isFrozen(request.environment), true);
  assert.doesNotMatch(JSON.stringify(request.environment), /must-not-cross|unexpected-module/);
}

assert.deepEqual(await manager.openSignInInTerminal("antigravity-cli"), {
  status: "opened",
  guidance: "Antigravity CLI sign-in opened in a terminal. Finish it there, then check again."
});
assert.deepEqual(await manager.openSignInInTerminal("claude-cli"), {
  status: "opened",
  guidance: "Claude Code sign-in opened in a terminal. Finish it there, then check again."
});
assert.deepEqual(await manager.openSignInInTerminal("codex-cli"), {
  status: "opened",
  guidance: "Codex CLI sign-in opened in a terminal. Finish it there, then check again."
});
assert.deepEqual(
  terminalLaunches.map(({ providerId, command, args }) => ({
    providerId,
    command,
    args: [...args]
  })),
  [
    { providerId: "antigravity-cli", command: "agy", args: [] },
    {
      providerId: "claude-cli",
      command: "claude",
      args: ["auth", "login", "--claudeai"]
    },
    { providerId: "codex-cli", command: "codex", args: ["login"] }
  ],
  "terminal launch accepts only the manager-owned provider command mapping"
);
for (const request of terminalLaunches) {
  assert.deepEqual(request.environment, {
    PATH: "/usr/local/bin:/usr/bin",
    HOME: "/tmp/provider-home",
    CODEX_HOME: "/tmp/codex-home",
    CLAUDE_CONFIG_DIR: "/tmp/claude-home"
  });
  assert.equal(Object.isFrozen(request.environment), true);
  assert.doesNotMatch(JSON.stringify(request.environment), /must-not-cross|unexpected-module/);
}
await assert.rejects(
  () => manager.openSignInInTerminal("shell"),
  /Unsupported CLI provider/
);

const failedTerminalManager = createCliProviderManager({
  runProbe: async () => completed("synthetic"),
  launchTerminal: async () => {
    throw new Error("private launcher diagnostic");
  }
});
let terminalError = null;
try {
  await failedTerminalManager.openSignInInTerminal("codex-cli");
} catch (error) {
  terminalError = error;
}
assert.ok(terminalError instanceof Error);
assert.equal(terminalError.message, "Could not open Codex CLI sign-in in a terminal.");
assert.doesNotMatch(terminalError.message, /private launcher diagnostic/);
await failedTerminalManager.shutdown();

const oversizedManager = createCliProviderManager({
  runProbe: async ({ command, args }) => {
    if (args[0] === "--version") return completed(`${command} 1.0.0`);
    return completed(`{"loggedIn":true,"private":"${"x".repeat(20_000)}"}`);
  }
});
const oversizedStatuses = await oversizedManager.getStatuses();
assert.equal(oversizedStatuses[1].authState, "unknown", "oversized status output fails closed");
assert.equal(oversizedStatuses[2].authState, "unknown", "unrecognized bounded output fails closed");
await oversizedManager.shutdown();

const missingManager = createCliProviderManager({
  runProbe: async () => ({ kind: "not-found", exitCode: null, stdout: "", stderr: "" })
});
const missingStatuses = await missingManager.getStatuses();
assert(missingStatuses.every((status) => status.installed === false));
assert(missingStatuses.every((status) => status.authState === "unknown"));
await missingManager.shutdown();

// Windows runs probes through cmd.exe, which exits 1 for a missing command
// rather than failing to spawn; a non-zero version probe never proves installation.
const failedVersionRequests = [];
const failedVersionManager = createCliProviderManager({
  runProbe: async (request) => {
    failedVersionRequests.push(request.args.join(" "));
    return completed("", "'claude' is not recognized as an internal or external command", 1);
  }
});
const failedVersionStatuses = await failedVersionManager.getStatuses();
assert(failedVersionStatuses.every((status) => status.installed === false));
assert(failedVersionStatuses.every((status) => status.authState === "unknown"));
assert.equal(failedVersionStatuses[0].guidance, "Install Antigravity CLI to connect this provider.");
assert.equal(failedVersionStatuses[1].guidance, "Install Claude Code to connect this provider.");
assert.deepEqual(failedVersionRequests, ["--version", "--version", "--version"], "no status probe runs for a missing CLI");
await failedVersionManager.shutdown();

// The real spawn path: an empty PATH on Windows reaches cmd.exe's not-recognized
// exit; on POSIX a broken shim exits non-zero. Neither may read as installed.
const missingCliDirectory = await mkdtemp(join(tmpdir(), "rolefit-missing-cli-"));
try {
  if (process.platform !== "win32") {
    for (const command of ["agy", "claude", "codex"]) {
      const shim = join(missingCliDirectory, command);
      await writeFile(shim, "#!/bin/sh\nexit 127\n");
      await chmod(shim, 0o755);
    }
  }
  const realSpawnManager = createCliProviderManager({
    processEnvironment: {
      PATH: missingCliDirectory,
      ...(process.platform === "win32" ? { SYSTEMROOT: process.env.SYSTEMROOT ?? "C:\\Windows" } : {})
    },
    additionalSearchPaths: []
  });
  const realSpawnStatuses = await realSpawnManager.getStatuses();
  assert(
    realSpawnStatuses.every((status) => status.installed === false),
    "a CLI missing from PATH or failing its version probe reads as not installed"
  );
  await realSpawnManager.shutdown();
} finally {
  await rm(missingCliDirectory, { recursive: true, force: true });
}

await manager.shutdown();
await manager.shutdown();
await assert.rejects(() => manager.getStatuses(), /shut down/);

console.log("desktop CLI provider manager probes: passed");
