import { createServer } from "node:net";
import { win32 } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import type {
  RoleFitHealthExpectation,
  RoleFitHealthLaunchKind
} from "../server/health-contract.js";
import { readBoundedResponseText } from "./bounded-response.cjs";

export type RoleFitServerOwnership = "owned" | "reused";

export type DesktopUtilityProcess = {
  readonly pid?: number;
  kill(): boolean;
  postMessage(message: unknown): void;
  on(event: "message", listener: (message: unknown) => void): unknown;
  once(event: "exit", listener: (code: number) => void): unknown;
  off(event: "message", listener: (message: unknown) => void): unknown;
  off(event: "exit", listener: (code: number) => void): unknown;
};

export type DesktopWorkspaceBackup = Readonly<{ body: string; fileName: string }>;
export type DesktopWorkspaceRestore = Readonly<{ restoredFiles: number; previousWorkspaceKept: boolean }>;

export type DesktopServerHandle = {
  origin: string;
  ownership: RoleFitServerOwnership;
  launchKind: RoleFitHealthLaunchKind;
  pid?: number;
  backupWorkspace(): Promise<DesktopWorkspaceBackup>;
  restoreWorkspace(body: string): Promise<DesktopWorkspaceRestore>;
  updateProviderSnapshot(snapshot: unknown): boolean;
  close(): Promise<void>;
  terminateNow(): void;
};

export type DesktopServerConflict =
  | Readonly<{
      status: "conflict";
      kind: "compatible-rolefit";
      launchKind: RoleFitHealthLaunchKind;
      origin: string;
      port: number;
    }>
  | Readonly<{
      status: "conflict";
      kind: "foreign-service";
      origin: string;
      port: number;
    }>;

export type DesktopServerStartOutcome =
  | Readonly<{ status: "ready"; server: DesktopServerHandle }>
  | DesktopServerConflict;

export type DesktopServerOptions = {
  appRoot: string;
  serverEntry: string;
  serverCwd: string;
  workspaceDir: string;
  sourceEnvironment?: NodeJS.ProcessEnv;
  mode: "development" | "production";
  host: "127.0.0.1";
  port: number;
  startupTimeoutMs?: number;
  shutdownTimeoutMs?: number;
  onUnexpectedExit?: (code: number) => void;
  forkServer(options: {
    modulePath: string;
    cwd: string;
    env: NodeJS.ProcessEnv;
  }): DesktopUtilityProcess;
};

export type DesktopServerIdentity = Pick<
  DesktopServerOptions,
  "host" | "mode" | "port" | "workspaceDir"
>;

type HealthState =
  | Readonly<{ status: "compatible"; launchKind: RoleFitHealthLaunchKind }>
  | Readonly<{ status: "incompatible" | "unreachable" }>;
type HealthMatcher = (value: unknown) => RoleFitHealthLaunchKind | null;

const INHERITED_SERVER_ENV_KEYS = [
  "PATH",
  "HOME",
  "USERPROFILE",
  "USER",
  "LOGNAME",
  "SHELL",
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
  "SSH_AUTH_SOCK",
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
  "CLAUDE_CONFIG_DIR",
  "AI_PROVIDER",
  "AI_MODEL",
  "OPENAI_MODEL",
  "ANTHROPIC_MODEL",
  "ANTIGRAVITY_CLI_MODEL",
  "CLAUDE_CLI_MODEL",
  "CODEX_CLI_MODEL",
  "EXTENSION_ALLOWED_ORIGINS"
] as const;

const BLOCKED_SERVER_ENV_KEYS = new Set([
  "ELECTRON_RUN_AS_NODE",
  "NODE_OPTIONS",
  "NODE_PATH",
  "OPENAI_API_KEY",
  "OPENAI_ACCESS_TOKEN",
  "CODEX_API_KEY",
  "CODEX_ACCESS_TOKEN",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "CLAUDE_CODE_OAUTH_TOKEN",
  "GOOGLE_API_KEY",
  "GEMINI_API_KEY",
  "GOOGLE_APPLICATION_CREDENTIALS"
]);

export function buildDesktopServerEnvironment(
  source: NodeJS.ProcessEnv,
  overrides: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform
): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  const caseInsensitiveSource = platform === "win32"
    ? new Map(
        Object.entries(source).map(([key, value]) => [key.toUpperCase(), value] as const)
      )
    : null;
  for (const key of INHERITED_SERVER_ENV_KEYS) {
    const value = source[key] ?? caseInsensitiveSource?.get(key.toUpperCase());
    if (value !== undefined) environment[key] = value;
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (!BLOCKED_SERVER_ENV_KEYS.has(key.toUpperCase()) && value !== undefined) {
      environment[key] = value;
    }
  }
  if (platform === "win32") {
    const configuredRoot = environment.SYSTEMROOT;
    const systemRoot = configuredRoot && win32.isAbsolute(configuredRoot) && !configuredRoot.includes("\0")
      ? configuredRoot
      : "C:\\Windows";
    environment.SYSTEMROOT = systemRoot;
    environment.COMSPEC = win32.join(systemRoot, "System32", "cmd.exe");
  }
  return environment;
}

function validatePort(port: number): void {
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("Desktop server port must be an integer from 1 through 65535.");
  }
}

async function probeHealth(origin: string, matches: HealthMatcher): Promise<HealthState> {
  try {
    const response = await fetch(`${origin}/api/health`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(750)
    });
    if (
      !response.ok ||
      response.redirected ||
      !response.headers.get("content-type")?.toLowerCase().includes("application/json")
    ) {
      return { status: "incompatible" };
    }
    const body = await readBoundedResponseText(response, 4_096);
    const launchKind = matches(JSON.parse(body));
    return launchKind
      ? { status: "compatible", launchKind }
      : { status: "incompatible" };
  } catch {
    return { status: "unreachable" };
  }
}

async function canBind(host: string, port: number): Promise<boolean> {
  return new Promise((resolveBind, rejectBind) => {
    const server = createServer();
    server.unref();
    server.once("error", (error: NodeJS.ErrnoException) => {
      // EACCES covers a reserved or exclusively held port (for example a WinNAT
      // excluded range); like a busy port, it offers another port instead of failing startup.
      if (error.code === "EADDRINUSE" || error.code === "EACCES") resolveBind(false);
      else rejectBind(error);
    });
    server.once("listening", () => {
      server.close((error) => {
        if (error) rejectBind(error);
        else resolveBind(true);
      });
    });
    server.listen(port, host);
  });
}

async function desktopHealthMatcher(
  options: DesktopServerIdentity
): Promise<HealthMatcher> {
  const {
    ROLEFIT_DESKTOP_COMPATIBILITY_VERSION,
    ROLEFIT_HEALTH_API_VERSION,
    computeWorkspaceFingerprint,
    isCompatibleRoleFitHealth
  } = await import("../server/health-contract.js");
  const expectedHealth: RoleFitHealthExpectation = {
    apiVersion: ROLEFIT_HEALTH_API_VERSION,
    desktopCompatibilityVersion: ROLEFIT_DESKTOP_COMPATIBILITY_VERSION,
    mode: options.mode,
    workspaceFingerprint: computeWorkspaceFingerprint(options.workspaceDir)
  };
  return (value) =>
    isCompatibleRoleFitHealth(value, expectedHealth) ? value.launchKind : null;
}

export async function probeCompatibleDesktopServer(
  options: DesktopServerIdentity
): Promise<boolean> {
  return (await probeDesktopServerLaunchKind(options)) !== null;
}

export async function probeDesktopServerLaunchKind(
  options: DesktopServerIdentity
): Promise<RoleFitHealthLaunchKind | null> {
  validatePort(options.port);
  const origin = `http://${options.host}:${options.port}`;
  const health = await probeHealth(origin, await desktopHealthMatcher(options));
  return health.status === "compatible" ? health.launchKind : null;
}

async function waitForOwnedServer(
  utility: DesktopUtilityProcess,
  origin: string,
  timeoutMs: number,
  matches: HealthMatcher
): Promise<void> {
  let exitCode: number | null = null;
  const onExit = (code: number) => {
    exitCode = code;
  };
  utility.once("exit", onExit);
  const deadline = Date.now() + timeoutMs;
  try {
    while (Date.now() < deadline) {
      if (exitCode !== null) {
        throw new Error(`RoleFit server stopped during startup (exit ${exitCode}).`);
      }
      const health = await probeHealth(origin, matches);
      if (health.status === "compatible" && health.launchKind === "companion") return;
      if (health.status === "incompatible" || health.status === "compatible") {
        throw new Error("The desktop server returned an incompatible health response.");
      }
      await delay(100);
    }
  } finally {
    utility.off("exit", onExit);
  }
  throw new Error("Timed out waiting for the RoleFit desktop server.");
}

async function stopOwnedProcess(
  utility: DesktopUtilityProcess,
  timeoutMs: number
): Promise<void> {
  const ownedPid = utility.pid;
  if (ownedPid === undefined) return;

  const waitUntilGone = async (waitMs: number): Promise<boolean> => {
    const deadline = Date.now() + waitMs;
    while (Date.now() < deadline) {
      if (utility.pid === undefined) return true;
      await delay(50);
    }
    return utility.pid === undefined;
  };

  utility.kill();
  if (await waitUntilGone(timeoutMs)) return;

  try {
    process.kill(ownedPid, "SIGKILL");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ESRCH") return;
    throw error;
  }
  if (!(await waitUntilGone(2_000))) {
    throw new Error("The owned RoleFit server did not stop within the shutdown bound.");
  }
}

function reusedServer(
  origin: string,
  launchKind: RoleFitHealthLaunchKind
): DesktopServerHandle {
  const unavailable = async (): Promise<never> => {
    throw new Error("Restart the companion so it can own the local server before transferring a workspace.");
  };
  return {
    origin,
    ownership: "reused",
    launchKind,
    backupWorkspace: unavailable,
    restoreWorkspace: unavailable,
    updateProviderSnapshot: () => false,
    close: async () => undefined,
    terminateNow: () => undefined
  };
}

function compatibleConflict(
  origin: string,
  port: number,
  launchKind: RoleFitHealthLaunchKind
): DesktopServerConflict {
  return Object.freeze({
    status: "conflict",
    kind: "compatible-rolefit",
    launchKind,
    origin,
    port
  });
}

function foreignConflict(origin: string, port: number): DesktopServerConflict {
  return Object.freeze({ status: "conflict", kind: "foreign-service", origin, port });
}

export function connectToCompatibleDesktopServer(
  value: DesktopServerConflict
): DesktopServerHandle {
  if (value.kind !== "compatible-rolefit") {
    throw new Error("Only a compatible RoleFit listener can be reused.");
  }
  return reusedServer(value.origin, value.launchKind);
}

export async function startOrReuseDesktopServer(
  options: DesktopServerOptions
): Promise<DesktopServerStartOutcome> {
  validatePort(options.port);
  const origin = `http://${options.host}:${options.port}`;
  const matchesHealth = await desktopHealthMatcher(options);

  const initialHealth = await probeHealth(origin, matchesHealth);
  if (initialHealth.status === "compatible") {
    return compatibleConflict(origin, options.port, initialHealth.launchKind);
  }
  if (initialHealth.status === "incompatible" || !(await canBind(options.host, options.port))) {
    return foreignConflict(origin, options.port);
  }

  const serverProcess = options.forkServer({
    modulePath: options.serverEntry,
    cwd: options.serverCwd,
    env: buildDesktopServerEnvironment(options.sourceEnvironment ?? process.env, {
      NODE_ENV: options.mode === "production" ? "production" : "development",
      HOST: options.host,
      PORT: String(options.port),
      ROLEFIT_APP_ROOT: options.appRoot,
      ROLEFIT_WORKSPACE_DIR: options.workspaceDir
    })
  });

  let closing = false;
  let startupComplete = false;
  let lifecycleExitCode: number | null = null;
  const onLifecycleExit = (code: number) => {
    lifecycleExitCode = code;
    if (startupComplete && !closing) options.onUnexpectedExit?.(code);
  };
  serverProcess.once("exit", onLifecycleExit);

  try {
    await waitForOwnedServer(
      serverProcess,
      origin,
      options.startupTimeoutMs ?? 20_000,
      matchesHealth
    );
    startupComplete = true;
    if (lifecycleExitCode !== null) {
      throw new Error(`RoleFit server stopped during startup (exit ${lifecycleExitCode}).`);
    }
  } catch (error) {
    closing = true;
    await stopOwnedProcess(serverProcess, options.shutdownTimeoutMs ?? 5_000);
    const healthAfterStartupFailure = await probeHealth(origin, matchesHealth);
    if (healthAfterStartupFailure.status === "compatible") {
      return compatibleConflict(
        origin,
        options.port,
        healthAfterStartupFailure.launchKind
      );
    }
    if (
      healthAfterStartupFailure.status === "incompatible" ||
      !(await canBind(options.host, options.port))
    ) {
      return foreignConflict(origin, options.port);
    }
    throw error;
  }

  let closePromise: Promise<void> | null = null;
  let workspaceRequestSequence = 0;
  const pendingWorkspaceRequests = new Map<string, {
    resolve(value: unknown): void;
    reject(error: Error): void;
    timer: NodeJS.Timeout;
  }>();
  const onWorkspaceResponse = (message: unknown): void => {
    if (!message || typeof message !== "object" || Array.isArray(message)) return;
    const response = message as Record<string, unknown>;
    if (response.type !== "rolefit-workspace-response" || response.schemaVersion !== 1 ||
        typeof response.requestId !== "string") return;
    const pending = pendingWorkspaceRequests.get(response.requestId);
    if (!pending) return;
    pendingWorkspaceRequests.delete(response.requestId);
    clearTimeout(pending.timer);
    if (response.ok === true) pending.resolve(response.result);
    else pending.reject(new Error(
      typeof response.error === "string" && response.error.length <= 240
        ? response.error
        : "The workspace operation failed safely."
    ));
  };
  serverProcess.on("message", onWorkspaceResponse);

  const requestWorkspace = (operation: "backup" | "restore", body?: string): Promise<unknown> => {
    if (closing || lifecycleExitCode !== null) {
      return Promise.reject(new Error("The local RoleFit server is not running."));
    }
    const requestId = `workspace-${process.pid}-${++workspaceRequestSequence}`;
    return new Promise((resolveRequest, rejectRequest) => {
      const timer = setTimeout(() => {
        pendingWorkspaceRequests.delete(requestId);
        rejectRequest(new Error("The workspace operation timed out safely."));
      }, 120_000);
      pendingWorkspaceRequests.set(requestId, { resolve: resolveRequest, reject: rejectRequest, timer });
      serverProcess.postMessage({
        type: "rolefit-workspace-request",
        schemaVersion: 1,
        requestId,
        operation,
        ...(body === undefined ? {} : { body })
      });
    });
  };

  const rejectPendingWorkspaceRequests = (): void => {
    serverProcess.off("message", onWorkspaceResponse);
    for (const pending of pendingWorkspaceRequests.values()) {
      clearTimeout(pending.timer);
      pending.reject(new Error("The local RoleFit server stopped during the workspace operation."));
    }
    pendingWorkspaceRequests.clear();
  };
  return {
    status: "ready",
    server: {
      origin,
      ownership: "owned",
      launchKind: "companion",
      pid: serverProcess.pid,
      backupWorkspace: async () => {
        const result = await requestWorkspace("backup");
        if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("The local server returned an unexpected backup format.");
        const record = result as Record<string, unknown>;
        if (typeof record.body !== "string" || typeof record.fileName !== "string") throw new Error("The local server returned an unexpected backup format.");
        return { body: record.body, fileName: record.fileName };
      },
      restoreWorkspace: async (body) => {
        const result = await requestWorkspace("restore", body);
        if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("The local server returned an unexpected restore response.");
        const record = result as Record<string, unknown>;
        if (!Number.isSafeInteger(record.restoredFiles) || (record.restoredFiles as number) < 0 ||
            typeof record.previousWorkspaceKept !== "boolean") throw new Error("The local server returned an unexpected restore response.");
        return {
          restoredFiles: record.restoredFiles as number,
          previousWorkspaceKept: record.previousWorkspaceKept
        };
      },
      updateProviderSnapshot: (snapshot) => {
        if (closing || lifecycleExitCode !== null) return false;
        serverProcess.postMessage(snapshot);
        return true;
      },
      close: () => {
        closing = true;
        rejectPendingWorkspaceRequests();
        closePromise ??= stopOwnedProcess(serverProcess, options.shutdownTimeoutMs ?? 5_000);
        return closePromise;
      },
      terminateNow: () => {
        closing = true;
        rejectPendingWorkspaceRequests();
        if (serverProcess.pid !== undefined) serverProcess.kill();
      }
    }
  };
}
