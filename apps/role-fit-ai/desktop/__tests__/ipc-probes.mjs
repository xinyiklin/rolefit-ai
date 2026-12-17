import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import vm from "node:vm";
import {
  ROLEFIT_API_KEY_MAX_BYTES,
  ROLEFIT_DESKTOP_API_VERSION,
  ROLEFIT_DESKTOP_SETTINGS_SCHEMA_VERSION,
  ROLEFIT_EXTENSION_SETUP_COPY_TARGETS,
  ROLEFIT_EXTENSION_ORIGIN_MAX_COUNT,
  ROLEFIT_PROVIDER_GUIDANCE_MAX_LENGTH,
  ROLEFIT_WORKSPACE_BACKUP_MAX_JSON_BYTES,
  ROLEFIT_WORKSPACE_BASE_RESUME_RE,
  ROLEFIT_WORKSPACE_TEXT_BASE_RESUME_RE,
  ROLEFIT_WORKSPACE_MESSAGE_MAX_LENGTH,
  ROLEFIT_WORKSPACE_STAT_FILE_MAX_BYTES,
  createRoleFitDesktopRuntimeInfo,
  isRoleFitApiProviderId,
  isRoleFitCliProviderId,
  isRoleFitConnectionServerState,
  isRoleFitExtensionSetupCopyTarget,
  isRoleFitProviderId,
  isFetchBlockedPort,
  isRoleFitWorkspaceBackupFileName,
  normalizeRoleFitExtensionOrigin,
  normalizeRoleFitDesktopPlatform
} from "../../dist-electron/desktop/ipc-contract.cjs";
import {
  installCompanionIpc,
  isTrustedCompanionRequest
} from "../../dist-electron/desktop/ipc.cjs";
import {
  copyRoleFitExtensionSetupValue,
  resolveRoleFitExtensionSetupCopyValue
} from "../../dist-electron/desktop/extension-setup-copy.cjs";
import { ROLEFIT_DESKTOP_RUNTIME_CONTRACT } from "../runtime-versions.mjs";

const companionUrl = "file:///tmp/rolefit-companion/companion.html";
const trustedSenderId = 41;
const bridgeKey = "roleFitDesktop";
const channels = Object.freeze({
  runtime: "rolefit:companion:get-runtime-info",
  settings: "rolefit:companion:get-local-site-settings",
  applyPort: "rolefit:companion:apply-local-site-port",
  extensionSettings: "rolefit:companion:get-extension-pairing-settings",
  saveExtension: "rolefit:companion:save-extension-origin",
  removeExtension: "rolefit:companion:remove-extension-origin",
  providers: "rolefit:companion:get-provider-connections",
  saveApi: "rolefit:companion:save-api-provider",
  remove: "rolefit:companion:remove-provider",
  configureCli: "rolefit:companion:set-cli-provider-enabled",
  terminal: "rolefit:companion:open-cli-sign-in-terminal",
  installGuide: "rolefit:companion:open-provider-install-guide",
  extensionDirectory: "rolefit:companion:open-extension-directory",
  extensionCopy: "rolefit:companion:copy-extension-setup-value",
  open: "rolefit:companion:open-browser-app",
  workspaceOverview: "rolefit:companion:get-workspace-overview",
  workspaceBackup: "rolefit:companion:backup-workspace-to-file",
  workspaceRestore: "rolefit:companion:restore-workspace-from-file",
  workspaceFolder: "rolefit:companion:open-workspace-folder",
  connectionStatus: "rolefit:companion:get-connection-status"
});
const providerIds = Object.freeze([
  "antigravity-cli",
  "claude-cli",
  "codex-cli",
  "openai",
  "anthropic"
]);
const runtimeInfo = createRoleFitDesktopRuntimeInfo(
  "darwin",
  "0.1.0",
  ROLEFIT_DESKTOP_RUNTIME_CONTRACT.electronVersion
);
const siteSettings = Object.freeze({
  schemaVersion: 1,
  localSitePort: 5_181,
  source: "default",
  locked: false,
  warning: null
});
const firefoxOrigin = "moz-extension://b933a57d-2237-411b-b6db-5ea8fca14731";
const extensionPairingSettings = Object.freeze({
  schemaVersion: 1,
  origins: Object.freeze([firefoxOrigin]),
  pendingOrigins: Object.freeze([])
});
const longGuidance = "g".repeat(ROLEFIT_PROVIDER_GUIDANCE_MAX_LENGTH + 20);
const providerConnections = Object.freeze([
  Object.freeze({
    id: "antigravity-cli",
    kind: "cli",
    configured: false,
    ready: false,
    installed: false,
    authState: "unknown",
    setupFlow: "manual-login",
    guidance: longGuidance
  }),
  Object.freeze({
    id: "claude-cli",
    kind: "cli",
    configured: true,
    ready: false,
    installed: true,
    authState: "signed-out",
    setupFlow: "managed-login",
    guidance: longGuidance
  }),
  Object.freeze({
    id: "codex-cli",
    kind: "cli",
    configured: true,
    ready: true,
    installed: true,
    authState: "signed-in",
    setupFlow: "managed-login",
    guidance: "Ready to use."
  }),
  Object.freeze({
    id: "openai",
    kind: "api",
    configured: true,
    ready: true,
    installed: null,
    authState: "not-applicable",
    setupFlow: "api-key",
    guidance: "Stored securely on this device.",
    apiKey: "must-not-cross-ipc"
  }),
  Object.freeze({
    id: "anthropic",
    kind: "api",
    configured: false,
    ready: false,
    installed: null,
    authState: "not-applicable",
    setupFlow: "api-key",
    guidance: "Add an Anthropic API key."
  })
]);

assert.equal(ROLEFIT_DESKTOP_API_VERSION, 13);
assert.equal(ROLEFIT_DESKTOP_SETTINGS_SCHEMA_VERSION, 1);
assert.equal(ROLEFIT_EXTENSION_ORIGIN_MAX_COUNT, 4);
assert.equal(ROLEFIT_API_KEY_MAX_BYTES, 16_384);
assert.equal(ROLEFIT_WORKSPACE_MESSAGE_MAX_LENGTH, 240);
// The desktop project cannot import app src modules, so its byte-limit and
// managed-naming mirrors must stay in lockstep with the shared
// workspace-backup contract source.
const workspaceContractSource = await readFile(
  resolve(import.meta.dirname, "../../src/lib/workspaceBackupContract.ts"),
  "utf8"
);
const sharedJsonLimit = workspaceContractSource
  .match(/MAX_WORKSPACE_BACKUP_JSON_BYTES = ([\d_]+)/)?.[1];
assert.equal(Number(sharedJsonLimit?.replaceAll("_", "")), ROLEFIT_WORKSPACE_BACKUP_MAX_JSON_BYTES);
const sharedFileLimit = workspaceContractSource
  .match(/MAX_WORKSPACE_BACKUP_FILE_BYTES = ([\d_]+)/)?.[1];
assert.equal(Number(sharedFileLimit?.replaceAll("_", "")), ROLEFIT_WORKSPACE_STAT_FILE_MAX_BYTES);
assert.ok(workspaceContractSource.includes(ROLEFIT_WORKSPACE_BASE_RESUME_RE.source));
assert.ok(workspaceContractSource.includes(ROLEFIT_WORKSPACE_TEXT_BASE_RESUME_RE.source));
assert.equal(ROLEFIT_WORKSPACE_BASE_RESUME_RE.test("default.resume"), true);
assert.equal(ROLEFIT_WORKSPACE_BASE_RESUME_RE.test("fullstack.resume"), true);
assert.equal(ROLEFIT_WORKSPACE_BASE_RESUME_RE.test("base-resume.txt"), false);
assert.equal(ROLEFIT_WORKSPACE_TEXT_BASE_RESUME_RE.test("base-resume.txt"), true);
assert.equal(isRoleFitConnectionServerState("owned"), true);
assert.equal(isRoleFitConnectionServerState("reused-standalone"), true);
assert.equal(isRoleFitConnectionServerState("reused-companion"), true);
assert.equal(isRoleFitConnectionServerState("reused"), false);
assert.equal(isRoleFitConnectionServerState("starting"), true);
assert.equal(isRoleFitConnectionServerState("unreachable"), true);
assert.equal(isRoleFitConnectionServerState("stopped"), false);
assert.equal(isRoleFitWorkspaceBackupFileName("RoleFit-Workspace-2026-07-20.rolefit-backup"), true);
assert.equal(isRoleFitWorkspaceBackupFileName("my backup (2).rolefit-backup"), true);
assert.equal(isRoleFitWorkspaceBackupFileName("../escape.rolefit-backup"), false);
assert.equal(isRoleFitWorkspaceBackupFileName("nested/name.rolefit-backup"), false);
assert.equal(isRoleFitWorkspaceBackupFileName("windows\\name.rolefit-backup"), false);
assert.equal(isRoleFitWorkspaceBackupFileName("C:drive.rolefit-backup"), false);
assert.equal(isRoleFitWorkspaceBackupFileName(".hidden.rolefit-backup"), false);
assert.equal(isRoleFitWorkspaceBackupFileName("plain.json"), false);
assert.equal(isRoleFitWorkspaceBackupFileName(`${"n".repeat(300)}.rolefit-backup`), false);
// A user-chosen name may start with any character that is not a dot or a separator.
assert.equal(isRoleFitWorkspaceBackupFileName("Été 2026.rolefit-backup"), true);
assert.equal(isRoleFitWorkspaceBackupFileName("_old.rolefit-backup"), true);
assert.equal(isRoleFitWorkspaceBackupFileName("(1).rolefit-backup"), true);
assert.equal(isFetchBlockedPort(6_000), true);
assert.equal(isFetchBlockedPort(10_080), true);
assert.equal(isFetchBlockedPort(5_181), false);
assert.equal(isFetchBlockedPort(6_001), false);
// The extension keeps its own copy of the list (it shares no module with the
// companion); the two must refuse exactly the same ports.
{
  const extensionSettings = await readFile(new URL("../../extension/settings.js", import.meta.url), "utf8");
  const listed = extensionSettings.match(/FETCH_BLOCKED_PORTS = new Set\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
  const extensionPorts = new Set(listed.split(",").map((port) => Number(port.trim())).filter(Number.isInteger));
  const companionPorts = new Set(Array.from({ length: 65_535 }, (_, index) => index + 1).filter(isFetchBlockedPort));
  assert.deepEqual([...extensionPorts].sort((a, b) => a - b), [...companionPorts].sort((a, b) => a - b), "extension and companion refuse the same ports");
}
assert.equal(normalizeRoleFitDesktopPlatform("darwin"), "darwin");
assert.equal(normalizeRoleFitDesktopPlatform("freebsd"), "other");
assert.equal(isRoleFitCliProviderId("claude-cli"), true);
assert.equal(isRoleFitCliProviderId("openai"), false);
assert.equal(isRoleFitApiProviderId("openai"), true);
assert.equal(isRoleFitApiProviderId("claude-cli"), false);
assert.equal(isRoleFitProviderId("anthropic"), true);
assert.equal(isRoleFitProviderId("shell"), false);
assert.deepEqual([...ROLEFIT_EXTENSION_SETUP_COPY_TARGETS], [
  "directory",
  "chrome",
  "edge",
  "firefox",
  "port"
]);
for (const target of ROLEFIT_EXTENSION_SETUP_COPY_TARGETS) {
  assert.equal(isRoleFitExtensionSetupCopyTarget(target), true);
}
assert.equal(isRoleFitExtensionSetupCopyTarget("https://example.com"), false);
assert.equal(isRoleFitExtensionSetupCopyTarget("C:\\private\\extension"), false);
for (const target of [null, undefined, 42, {}, []]) {
  assert.equal(isRoleFitExtensionSetupCopyTarget(target), false);
}
const privateExtensionDirectory = "C:\\private\\rolefit-extension";
assert.equal(
  resolveRoleFitExtensionSetupCopyValue("directory", privateExtensionDirectory, 5_183),
  privateExtensionDirectory
);
assert.equal(resolveRoleFitExtensionSetupCopyValue("chrome", privateExtensionDirectory, 5_183), "chrome://extensions");
assert.equal(resolveRoleFitExtensionSetupCopyValue("edge", privateExtensionDirectory, 5_183), "edge://extensions");
assert.equal(
  resolveRoleFitExtensionSetupCopyValue("firefox", privateExtensionDirectory, 5_183),
  "about:debugging#/runtime/this-firefox"
);
assert.equal(resolveRoleFitExtensionSetupCopyValue("port", privateExtensionDirectory, 5_183), "5183");
assert.throws(
  () => resolveRoleFitExtensionSetupCopyValue("port", privateExtensionDirectory, 0),
  /integer from 1 through 65535/
);
const expectedExtensionSetupCopyValues = Object.freeze({
  directory: privateExtensionDirectory,
  chrome: "chrome://extensions",
  edge: "edge://extensions",
  firefox: "about:debugging#/runtime/this-firefox",
  port: "5183"
});
for (const target of ROLEFIT_EXTENSION_SETUP_COPY_TARGETS) {
  const writes = [];
  assert.equal(
    await copyRoleFitExtensionSetupValue(target, privateExtensionDirectory, 5_183, async (value) => {
      writes.push(value);
    }),
    undefined
  );
  assert.deepEqual(writes, [expectedExtensionSetupCopyValues[target]]);
}
await assert.rejects(
  copyRoleFitExtensionSetupValue("chrome", privateExtensionDirectory, 5_183, async () => {
    throw new Error("clipboard write failed");
  }),
  /clipboard write failed/
);
assert.equal(normalizeRoleFitExtensionOrigin(`${firefoxOrigin}/`), firefoxOrigin);
assert.equal(normalizeRoleFitExtensionOrigin("https://example.com"), "");
assert.deepEqual(runtimeInfo, {
  apiVersion: 13,
  runtime: "electron-companion",
  platform: "darwin",
  appVersion: "0.1.0",
  electronVersion: ROLEFIT_DESKTOP_RUNTIME_CONTRACT.electronVersion
});
assert.equal(Object.isFrozen(runtimeInfo), true);
assert.throws(
  () => createRoleFitDesktopRuntimeInfo(
    "linux",
    " ",
    ROLEFIT_DESKTOP_RUNTIME_CONTRACT.electronVersion
  ),
  /cannot be empty/
);

function requestEvent({
  senderId = trustedSenderId,
  url = companionUrl,
  mainFrameMatches = true
} = {}) {
  const frame = { url };
  return {
    sender: { id: senderId, mainFrame: mainFrameMatches ? frame : { url } },
    senderFrame: frame
  };
}

assert.equal(isTrustedCompanionRequest(requestEvent(), companionUrl, trustedSenderId), true);
assert.equal(
  isTrustedCompanionRequest(requestEvent({ senderId: 99 }), companionUrl, trustedSenderId),
  false
);
assert.equal(
  isTrustedCompanionRequest(requestEvent({ url: "http://127.0.0.1:5181/" }), companionUrl, trustedSenderId),
  false
);
assert.equal(
  isTrustedCompanionRequest(requestEvent({ url: "data:text/html,untrusted" }), companionUrl, trustedSenderId),
  false
);
assert.equal(
  isTrustedCompanionRequest(requestEvent({ mainFrameMatches: false }), companionUrl, trustedSenderId),
  false
);
assert.equal(
  isTrustedCompanionRequest(
    { sender: { id: trustedSenderId, mainFrame: {} }, senderFrame: null },
    companionUrl,
    trustedSenderId
  ),
  false
);

const installedHandlers = new Map();
const removedChannels = [];
const fakeIpc = {
  handle(channel, handler) {
    assert.equal(installedHandlers.has(channel), false);
    installedHandlers.set(channel, handler);
  },
  removeHandler(channel) {
    removedChannels.push(channel);
    installedHandlers.delete(channel);
  }
};
let connectionsResult = [...providerConnections].reverse();
let savedApiProvider = null;
let savedApiKey = null;
let removedProvider = null;
let configuredCli = null;
let openedTerminalProvider = null;
let openedInstallGuide = null;
let extensionDirectoryOpens = 0;
let extensionSetupCopyTargets = [];
let extensionSetupCopyFailure = null;
let browserOpenCount = 0;
let appliedLocalSitePort = null;
let savedExtensionOrigin = null;
let removedExtensionOrigin = null;
let extensionPairingFailure = null;
let siteSettingsFailure = null;
let saveShouldLeak = false;
let saveFailure = null;
let terminalShouldLeak = false;
let workspaceOverviewResult = {
  workspacePath: "/private/rolefit/workspaces/workspace",
  workspaceDisplayPath: "~/workspaces/workspace",
  activeBrowserTabs: 0,
  serverReady: true,
  workspaceTransferReady: true,
  hasBaseResume: true,
  applicationCount: 12,
  stagingDir: "/must-not-cross-ipc"
};
let connectionStatusResult = {
  port: 5_181,
  siteUrl: "http://localhost:5181",
  serverState: "owned",
  activeBrowserTabs: 2,
  serverPid: "must-not-cross-ipc"
};
let workspaceBackupResult = {
  status: "saved",
  filePath: "RoleFit-Workspace-2026-07-20.rolefit-backup",
  fileCount: 4,
  includesPreferences: true,
  absolutePath: "/must-not-cross-ipc"
};
let workspaceRestoreResult = {
  status: "restored",
  restoredFiles: 4,
  previousWorkspaceKept: true,
  previousDir: "/must-not-cross-ipc"
};
let workspaceFolderOpens = 0;
let workspaceFolderFailure = null;

function connectionFor(id, overrides = {}) {
  const connection = providerConnections.find((candidate) => candidate.id === id);
  assert.ok(connection);
  return { ...connection, ...overrides };
}

const options = {
  ipc: fakeIpc,
  companionUrl,
  getTrustedWebContentsId: () => trustedSenderId,
  getRuntimeInfo: () => runtimeInfo,
  getLocalSiteSettings: () => ({
    ...siteSettings,
    workspaceDir: "/must-not-cross-ipc",
    apiKey: "must-not-cross-ipc"
  }),
  applyLocalSitePort: async (port) => {
    appliedLocalSitePort = port;
    if (siteSettingsFailure) throw siteSettingsFailure;
    return { ...siteSettings, localSitePort: port, source: "saved" };
  },
  getExtensionPairingSettings: () => ({
    ...extensionPairingSettings,
    workspaceDir: "/must-not-cross-ipc"
  }),
  saveExtensionOrigin: async (origin) => {
    savedExtensionOrigin = origin;
    if (extensionPairingFailure) throw extensionPairingFailure;
    return extensionPairingSettings;
  },
  removeExtensionOrigin: async (origin) => {
    removedExtensionOrigin = origin;
    if (extensionPairingFailure) throw extensionPairingFailure;
    return { schemaVersion: 1, origins: [], pendingOrigins: [] };
  },
  getProviderConnections: async () => connectionsResult,
  saveApiProvider: async (provider, apiKey) => {
    savedApiProvider = provider;
    savedApiKey = apiKey;
    if (saveShouldLeak) throw new Error(`vault rejected ${apiKey}`);
    if (saveFailure) throw saveFailure;
    return connectionFor(provider, {
      configured: true,
      ready: true,
      apiKey
    });
  },
  removeProvider: async (provider) => {
    removedProvider = provider;
    return connectionFor(provider, { configured: false, ready: false, secret: "hidden" });
  },
  setCliProviderEnabled: async (provider, enabled) => {
    configuredCli = { provider, enabled };
    return connectionFor(provider, { configured: enabled });
  },
  openCliSignInTerminal: async (provider) => {
    openedTerminalProvider = provider;
    if (terminalShouldLeak) throw new Error("private terminal launcher diagnostic");
    return {
      status: "opened",
      guidance: longGuidance,
      command: "must-not-cross-ipc"
    };
  },
  openProviderInstallGuide: async (provider) => {
    openedInstallGuide = provider;
  },
  openExtensionDirectory: async () => {
    extensionDirectoryOpens += 1;
  },
  copyExtensionSetupValue: async (target) => {
    extensionSetupCopyTargets.push(target);
    if (extensionSetupCopyFailure) throw extensionSetupCopyFailure;
  },
  openBrowserApp: async () => {
    browserOpenCount += 1;
  },
  getWorkspaceOverview: async () => workspaceOverviewResult,
  backupWorkspaceToFile: async () => workspaceBackupResult,
  restoreWorkspaceFromFile: async () => workspaceRestoreResult,
  openWorkspaceFolder: async () => {
    workspaceFolderOpens += 1;
    if (workspaceFolderFailure) throw workspaceFolderFailure;
  },
  getConnectionStatus: async () => connectionStatusResult
};

const removeHandlers = installCompanionIpc(options);
assert.deepEqual([...installedHandlers.keys()].sort(), Object.values(channels).sort());
assert.throws(() => installCompanionIpc(options), /already installed/);

const handledRuntimeInfo = await installedHandlers.get(channels.runtime)(requestEvent());
assert.deepEqual(handledRuntimeInfo, runtimeInfo);
assert.notEqual(handledRuntimeInfo, runtimeInfo);
const handledSiteSettings = await installedHandlers.get(channels.settings)(requestEvent());
assert.deepEqual(handledSiteSettings, siteSettings);
assert.notEqual(handledSiteSettings, siteSettings);
assert.doesNotMatch(JSON.stringify(handledSiteSettings), /must-not-cross-ipc/);
const appliedSiteSettings = await installedHandlers.get(channels.applyPort)(requestEvent(), 5_191);
assert.equal(appliedLocalSitePort, 5_191);
assert.deepEqual(appliedSiteSettings, {
  ...siteSettings,
  localSitePort: 5_191,
  source: "saved"
});
const handledExtensionSettings = await installedHandlers.get(channels.extensionSettings)(requestEvent());
assert.deepEqual(handledExtensionSettings, extensionPairingSettings);
assert.notEqual(handledExtensionSettings, extensionPairingSettings);
assert.doesNotMatch(JSON.stringify(handledExtensionSettings), /workspace/);
assert.deepEqual(
  await installedHandlers.get(channels.saveExtension)(requestEvent(), `${firefoxOrigin}/`),
  extensionPairingSettings
);
assert.equal(savedExtensionOrigin, firefoxOrigin);
assert.deepEqual(
  await installedHandlers.get(channels.removeExtension)(requestEvent(), firefoxOrigin),
  { schemaVersion: 1, origins: [], pendingOrigins: [] }
);
assert.equal(removedExtensionOrigin, firefoxOrigin);
const handledConnections = await installedHandlers.get(channels.providers)(requestEvent());
assert.deepEqual(handledConnections.map(({ id }) => id), providerIds);
assert.equal(handledConnections.length, 5);
assert.equal(handledConnections[0].guidance.length, ROLEFIT_PROVIDER_GUIDANCE_MAX_LENGTH);
assert.deepEqual(
  Object.keys(handledConnections.find(({ id }) => id === "openai")).sort(),
  [
    "authState",
    "configured",
    "guidance",
    "id",
    "installed",
    "kind",
    "ready",
    "setupFlow"
  ]
);
assert.doesNotMatch(JSON.stringify(handledConnections), /must-not-cross-ipc/);

const savedConnection = await installedHandlers.get(channels.saveApi)(
  requestEvent(),
  "openai",
  "  sk-test-private  "
);
assert.equal(savedApiProvider, "openai");
assert.equal(savedApiKey, "sk-test-private");
assert.equal(savedConnection.id, "openai");
assert.equal(savedConnection.configured, true);
assert.equal("apiKey" in savedConnection, false);
assert.doesNotMatch(JSON.stringify(savedConnection), /sk-test-private/);

assert.equal(
  (await installedHandlers.get(channels.remove)(requestEvent(), "anthropic")).id,
  "anthropic"
);
assert.equal(removedProvider, "anthropic");
assert.equal(
  "secret" in await installedHandlers.get(channels.remove)(requestEvent(), "openai"),
  false
);
assert.equal(
  (await installedHandlers.get(channels.configureCli)(requestEvent(), "claude-cli", true)).id,
  "claude-cli"
);
assert.deepEqual(configuredCli, { provider: "claude-cli", enabled: true });
const terminalResult = await installedHandlers.get(channels.terminal)(
  requestEvent(),
  "antigravity-cli"
);
assert.equal(openedTerminalProvider, "antigravity-cli");
assert.deepEqual(Object.keys(terminalResult).sort(), ["guidance", "status"]);
assert.equal(terminalResult.status, "opened");
assert.equal(terminalResult.guidance.length, ROLEFIT_PROVIDER_GUIDANCE_MAX_LENGTH);
assert.doesNotMatch(JSON.stringify(terminalResult), /must-not-cross-ipc/);
await installedHandlers.get(channels.installGuide)(requestEvent(), "antigravity-cli");
assert.equal(openedInstallGuide, "antigravity-cli");
await installedHandlers.get(channels.installGuide)(requestEvent(), "codex-cli");
assert.equal(openedInstallGuide, "codex-cli");
await installedHandlers.get(channels.extensionDirectory)(requestEvent());
assert.equal(extensionDirectoryOpens, 1);
for (const target of ROLEFIT_EXTENSION_SETUP_COPY_TARGETS) {
  assert.equal(
    await installedHandlers.get(channels.extensionCopy)(requestEvent(), target),
    undefined
  );
}
assert.deepEqual(extensionSetupCopyTargets, [...ROLEFIT_EXTENSION_SETUP_COPY_TARGETS]);
await installedHandlers.get(channels.open)(requestEvent());
assert.equal(browserOpenCount, 1);

const handledWorkspaceOverview = await installedHandlers.get(channels.workspaceOverview)(requestEvent());
assert.deepEqual(handledWorkspaceOverview, {
  workspacePath: "/private/rolefit/workspaces/workspace",
  workspaceDisplayPath: "~/workspaces/workspace",
  activeBrowserTabs: 0,
  serverReady: true,
  workspaceTransferReady: true,
  hasBaseResume: true,
  applicationCount: 12
});
assert.notEqual(handledWorkspaceOverview, workspaceOverviewResult);
assert.doesNotMatch(JSON.stringify(handledWorkspaceOverview), /must-not-cross-ipc/);
workspaceOverviewResult = { ...workspaceOverviewResult, activeBrowserTabs: null, applicationCount: null };
const handledNullOverview = await installedHandlers.get(channels.workspaceOverview)(requestEvent());
assert.equal(handledNullOverview.activeBrowserTabs, null);
assert.equal(handledNullOverview.applicationCount, null);
workspaceOverviewResult = { ...workspaceOverviewResult, activeBrowserTabs: -1 };
await assert.rejects(
  installedHandlers.get(channels.workspaceOverview)(requestEvent()),
  /workspace overview is unavailable/
);
workspaceOverviewResult = { ...workspaceOverviewResult, activeBrowserTabs: 2, workspacePath: "" };
await assert.rejects(
  installedHandlers.get(channels.workspaceOverview)(requestEvent()),
  /workspace overview is unavailable/
);
workspaceOverviewResult = { ...workspaceOverviewResult, workspacePath: "/private/rolefit/workspaces/workspace", applicationCount: 1.5 };
await assert.rejects(
  installedHandlers.get(channels.workspaceOverview)(requestEvent()),
  /workspace overview is unavailable/
);
workspaceOverviewResult = { ...workspaceOverviewResult, applicationCount: 12, hasBaseResume: "yes" };
await assert.rejects(
  installedHandlers.get(channels.workspaceOverview)(requestEvent()),
  /workspace overview is unavailable/
);
workspaceOverviewResult = {
  workspacePath: "/private/rolefit/workspaces/workspace",
  workspaceDisplayPath: "~/workspaces/workspace",
  activeBrowserTabs: 2,
  serverReady: true,
  workspaceTransferReady: true,
  hasBaseResume: true,
  applicationCount: 12
};

const handledConnectionStatus = await installedHandlers.get(channels.connectionStatus)(requestEvent());
assert.deepEqual(handledConnectionStatus, {
  port: 5_181,
  siteUrl: "http://localhost:5181",
  serverState: "owned",
  activeBrowserTabs: 2
});
assert.notEqual(handledConnectionStatus, connectionStatusResult);
assert.doesNotMatch(JSON.stringify(handledConnectionStatus), /must-not-cross-ipc/);
connectionStatusResult = { ...connectionStatusResult, serverState: "unreachable", activeBrowserTabs: null };
const handledUnreachableStatus = await installedHandlers.get(channels.connectionStatus)(requestEvent());
assert.equal(handledUnreachableStatus.serverState, "unreachable");
assert.equal(handledUnreachableStatus.activeBrowserTabs, null);
connectionStatusResult = { ...connectionStatusResult, serverState: "reused-standalone" };
assert.equal(
  (await installedHandlers.get(channels.connectionStatus)(requestEvent())).serverState,
  "reused-standalone"
);
connectionStatusResult = { ...connectionStatusResult, serverState: "reused-companion" };
assert.equal(
  (await installedHandlers.get(channels.connectionStatus)(requestEvent())).serverState,
  "reused-companion"
);
connectionStatusResult = { ...connectionStatusResult, serverState: "stopped" };
await assert.rejects(
  installedHandlers.get(channels.connectionStatus)(requestEvent()),
  /connection status is unavailable/
);
connectionStatusResult = { ...connectionStatusResult, serverState: "owned", siteUrl: "https://example.com" };
await assert.rejects(
  installedHandlers.get(channels.connectionStatus)(requestEvent()),
  /connection status is unavailable/
);
connectionStatusResult = { ...connectionStatusResult, siteUrl: "http://localhost:5181", port: 0 };
await assert.rejects(
  installedHandlers.get(channels.connectionStatus)(requestEvent()),
  /connection status is unavailable/
);
connectionStatusResult = {
  port: 5_181,
  siteUrl: "http://localhost:5181",
  serverState: "owned",
  activeBrowserTabs: 2
};

const handledBackup = await installedHandlers.get(channels.workspaceBackup)(requestEvent());
assert.deepEqual(handledBackup, {
  status: "saved",
  filePath: "RoleFit-Workspace-2026-07-20.rolefit-backup",
  fileCount: 4,
  includesPreferences: true
});
assert.doesNotMatch(JSON.stringify(handledBackup), /must-not-cross-ipc/);
workspaceBackupResult = { status: "cancelled", ignored: "extra" };
assert.deepEqual(
  await installedHandlers.get(channels.workspaceBackup)(requestEvent()),
  { status: "cancelled" }
);
workspaceBackupResult = {
  status: "error",
  message: `  private\n${"m".repeat(ROLEFIT_WORKSPACE_MESSAGE_MAX_LENGTH + 40)}  `
};
const backupError = await installedHandlers.get(channels.workspaceBackup)(requestEvent());
assert.equal(backupError.status, "error");
assert.equal(backupError.message.length, ROLEFIT_WORKSPACE_MESSAGE_MAX_LENGTH);
assert.doesNotMatch(backupError.message, /\n/);
workspaceBackupResult = {
  status: "saved",
  filePath: "/Users/private/RoleFit-Workspace-2026-07-20.rolefit-backup",
  fileCount: 4,
  includesPreferences: false
};
await assert.rejects(
  installedHandlers.get(channels.workspaceBackup)(requestEvent()),
  /workspace backup did not complete/
);
try {
  await installedHandlers.get(channels.workspaceBackup)(requestEvent());
  assert.fail("An absolute backup path crossed IPC.");
} catch (error) {
  assert.doesNotMatch(error.message, /Users\/private/);
}
workspaceBackupResult = { status: "saved", filePath: "ok.rolefit-backup", fileCount: -1, includesPreferences: false };
await assert.rejects(
  installedHandlers.get(channels.workspaceBackup)(requestEvent()),
  /workspace backup did not complete/
);
workspaceBackupResult = {
  status: "saved",
  filePath: "RoleFit-Workspace-2026-07-20.rolefit-backup",
  fileCount: 4,
  includesPreferences: true
};

const handledRestore = await installedHandlers.get(channels.workspaceRestore)(requestEvent());
assert.deepEqual(handledRestore, {
  status: "restored",
  restoredFiles: 4,
  previousWorkspaceKept: true
});
assert.doesNotMatch(JSON.stringify(handledRestore), /must-not-cross-ipc/);
workspaceRestoreResult = { status: "cancelled" };
assert.deepEqual(
  await installedHandlers.get(channels.workspaceRestore)(requestEvent()),
  { status: "cancelled" }
);
workspaceRestoreResult = {
  status: "error",
  message: "Close the RoleFit browser tabs before restoring, then try again."
};
assert.deepEqual(
  await installedHandlers.get(channels.workspaceRestore)(requestEvent()),
  workspaceRestoreResult
);
workspaceRestoreResult = { status: "restored", restoredFiles: 1.5, previousWorkspaceKept: false };
await assert.rejects(
  installedHandlers.get(channels.workspaceRestore)(requestEvent()),
  /workspace restore did not complete/
);
workspaceRestoreResult = { status: "error", message: "   " };
await assert.rejects(
  installedHandlers.get(channels.workspaceRestore)(requestEvent()),
  /workspace restore did not complete/
);
workspaceRestoreResult = { status: "restored", restoredFiles: 4, previousWorkspaceKept: true };

await installedHandlers.get(channels.workspaceFolder)(requestEvent());
assert.equal(workspaceFolderOpens, 1);
workspaceFolderFailure = new Error("ENOENT: /private/workspace/path leaked");
try {
  await installedHandlers.get(channels.workspaceFolder)(requestEvent());
  assert.fail("A failing workspace-folder open did not reject.");
} catch (error) {
  assert.match(error.message, /workspace folder could not be opened/);
  assert.doesNotMatch(error.message, /private\/workspace\/path/);
}
workspaceFolderFailure = null;

assert.throws(
  () => installedHandlers.get(channels.runtime)(requestEvent({ senderId: 99 })),
  /Untrusted/
);
assert.throws(
  () => installedHandlers.get(channels.settings)(requestEvent({ senderId: 99 })),
  /Untrusted/
);
assert.throws(
  () => installedHandlers.get(channels.settings)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.applyPort)(requestEvent()),
  /requires one port/
);
await assert.rejects(
  installedHandlers.get(channels.applyPort)(requestEvent(), 0),
  /integer from 1 through 65535/
);
await assert.rejects(
  installedHandlers.get(channels.applyPort)(requestEvent(), 65_536),
  /integer from 1 through 65535/
);
await assert.rejects(
  installedHandlers.get(channels.applyPort)(requestEvent(), "5191"),
  /integer from 1 through 65535/
);
const appliedPortBeforeUntrusted = appliedLocalSitePort;
await assert.rejects(
  installedHandlers.get(channels.applyPort)(requestEvent({ senderId: 99 }), 5_192),
  /Untrusted/
);
assert.equal(appliedLocalSitePort, appliedPortBeforeUntrusted);
await assert.rejects(
  installedHandlers.get(channels.extensionSettings)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.saveExtension)(requestEvent(), "https://example.com"),
  /Invalid browser-extension origin/
);
await assert.rejects(
  installedHandlers.get(channels.removeExtension)(requestEvent(), "moz-extension://not-a-uuid"),
  /Invalid browser-extension origin/
);
const extensionOriginBeforeUntrusted = savedExtensionOrigin;
await assert.rejects(
  installedHandlers.get(channels.saveExtension)(requestEvent({ senderId: 99 }), firefoxOrigin),
  /Untrusted/
);
assert.equal(savedExtensionOrigin, extensionOriginBeforeUntrusted);
await assert.rejects(
  installedHandlers.get(channels.providers)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.saveApi)(requestEvent(), "claude-cli", "secret"),
  /Invalid API-provider/
);
await assert.rejects(
  installedHandlers.get(channels.saveApi)(requestEvent(), "openai", "   "),
  /Invalid API credential/
);
await assert.rejects(
  installedHandlers.get(channels.saveApi)(requestEvent(), "openai", "x".repeat(ROLEFIT_API_KEY_MAX_BYTES + 1)),
  /Invalid API credential/
);
await assert.rejects(
  installedHandlers.get(channels.saveApi)(requestEvent(), "openai", 42),
  /Invalid API credential/
);
await assert.rejects(
  installedHandlers.get(channels.remove)(requestEvent(), "shell"),
  /Invalid provider removal/
);
await assert.rejects(
  installedHandlers.get(channels.configureCli)(requestEvent(), "openai", true),
  /Invalid CLI-provider/
);
await assert.rejects(
  installedHandlers.get(channels.configureCli)(requestEvent(), "codex-cli", "yes"),
  /Invalid CLI-provider/
);
await assert.rejects(
  installedHandlers.get(channels.terminal)(requestEvent(), "openai"),
  /Invalid CLI provider/
);
await assert.rejects(
  installedHandlers.get(channels.terminal)(requestEvent(), "codex-cli", "codex login"),
  /Invalid CLI provider/
);
await assert.rejects(
  installedHandlers.get(channels.installGuide)(requestEvent(), "openai"),
  /Invalid CLI provider/
);
await assert.rejects(
  installedHandlers.get(channels.extensionDirectory)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.extensionCopy)(requestEvent()),
  /requires one target/
);
await assert.rejects(
  installedHandlers.get(channels.extensionCopy)(requestEvent(), "chrome", "extra"),
  /requires one target/
);
for (const target of [
  "https://example.com",
  "C:\\private\\extension",
  "arbitrary",
  null,
  undefined,
  42,
  {},
  []
]) {
  await assert.rejects(
    installedHandlers.get(channels.extensionCopy)(requestEvent(), target),
    /Invalid extension setup copy target/
  );
}
const extensionCopyCountBeforeUntrusted = extensionSetupCopyTargets.length;
await assert.rejects(
  installedHandlers.get(channels.extensionCopy)(requestEvent({ senderId: 99 }), "chrome"),
  /Untrusted/
);
await assert.rejects(
  installedHandlers.get(channels.extensionCopy)(requestEvent({ mainFrameMatches: false }), "chrome"),
  /Untrusted/
);
await assert.rejects(
  installedHandlers.get(channels.extensionCopy)(
    requestEvent({ url: "file:///tmp/untrusted/companion.html" }),
    "chrome"
  ),
  /Untrusted/
);
assert.equal(extensionSetupCopyTargets.length, extensionCopyCountBeforeUntrusted);
extensionSetupCopyFailure = new Error("private clipboard diagnostic");
try {
  await installedHandlers.get(channels.extensionCopy)(requestEvent(), "chrome");
  assert.fail("A failing extension setup copy did not reject.");
} catch (error) {
  assert.match(error.message, /extension setup value could not be copied/);
  assert.doesNotMatch(error.message, /private clipboard diagnostic/);
}
extensionSetupCopyFailure = null;
await assert.rejects(
  installedHandlers.get(channels.open)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.workspaceOverview)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.workspaceBackup)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.workspaceRestore)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.workspaceFolder)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.connectionStatus)(requestEvent(), "extra"),
  /does not accept arguments/
);
await assert.rejects(
  installedHandlers.get(channels.connectionStatus)(requestEvent({ senderId: 99 })),
  /Untrusted/
);
const workspaceFolderOpensBeforeUntrusted = workspaceFolderOpens;
await assert.rejects(
  installedHandlers.get(channels.workspaceBackup)(requestEvent({ senderId: 99 })),
  /Untrusted/
);
await assert.rejects(
  installedHandlers.get(channels.workspaceRestore)(requestEvent({ senderId: 99 })),
  /Untrusted/
);
await assert.rejects(
  installedHandlers.get(channels.workspaceFolder)(requestEvent({ senderId: 99 })),
  /Untrusted/
);
await assert.rejects(
  installedHandlers.get(channels.workspaceOverview)(requestEvent({ senderId: 99 })),
  /Untrusted/
);
assert.equal(workspaceFolderOpens, workspaceFolderOpensBeforeUntrusted);
const saveCallsBeforeUntrusted = savedApiKey;
await assert.rejects(
  installedHandlers.get(channels.saveApi)(
    requestEvent({ senderId: 99 }),
    "openai",
    "untrusted-secret"
  ),
  /Untrusted/
);
assert.equal(savedApiKey, saveCallsBeforeUntrusted);
const terminalCallsBeforeUntrusted = openedTerminalProvider;
await assert.rejects(
  installedHandlers.get(channels.terminal)(
    requestEvent({ senderId: 99 }),
    "claude-cli"
  ),
  /Untrusted/
);
assert.equal(openedTerminalProvider, terminalCallsBeforeUntrusted);

saveShouldLeak = true;
const leakingSecret = "sk-never-echo-this";
let sanitizedError = null;
try {
  await installedHandlers.get(channels.saveApi)(requestEvent(), "anthropic", leakingSecret);
} catch (error) {
  sanitizedError = error;
}
assert.ok(sanitizedError instanceof Error);
assert.match(sanitizedError.message, /Unable to save API provider/);
assert.doesNotMatch(sanitizedError.message, new RegExp(leakingSecret));
saveShouldLeak = false;
saveFailure = new Error(
  "Restart RoleFit and let this companion start the local service before changing providers."
);
await assert.rejects(
  installedHandlers.get(channels.saveApi)(requestEvent(), "anthropic", leakingSecret),
  (error) => error instanceof Error &&
    error.message ===
      "Restart RoleFit and let this companion start the local service before changing providers."
);
saveFailure = null;

terminalShouldLeak = true;
let sanitizedTerminalError = null;
try {
  await installedHandlers.get(channels.terminal)(requestEvent(), "codex-cli");
} catch (error) {
  sanitizedTerminalError = error;
}
assert.ok(sanitizedTerminalError instanceof Error);
assert.match(sanitizedTerminalError.message, /Unable to open CLI sign-in in a terminal/);
assert.doesNotMatch(sanitizedTerminalError.message, /private terminal launcher diagnostic/);
terminalShouldLeak = false;

siteSettingsFailure = Object.assign(new Error("private port-probe detail"), {
  code: "ROLEFIT_DESKTOP_PORT_UNAVAILABLE"
});
await assert.rejects(
  installedHandlers.get(channels.applyPort)(requestEvent(), 5_193),
  /already in use/
);
// A refused port names its reason: the blocked-port message is RoleFit's own
// text, never a probe diagnostic.
siteSettingsFailure = Object.assign(new Error("Port 6000 is one browsers refuse to connect to. Choose another port."), {
  code: "ROLEFIT_DESKTOP_PORT_BLOCKED"
});
await assert.rejects(
  installedHandlers.get(channels.applyPort)(requestEvent(), 6_000),
  /Port 6000 is one browsers refuse/
);
siteSettingsFailure = Object.assign(new Error("private environment detail"), {
  code: "ROLEFIT_DESKTOP_SETTINGS_LOCKED"
});
await assert.rejects(
  installedHandlers.get(channels.applyPort)(requestEvent(), 5_194),
  /ROLEFIT_DESKTOP_PORT controls this setting/
);
siteSettingsFailure = new Error("private settings path must not cross IPC");
let sanitizedSettingsError = null;
try {
  await installedHandlers.get(channels.applyPort)(requestEvent(), 5_195);
} catch (error) {
  sanitizedSettingsError = error;
}
assert.ok(sanitizedSettingsError instanceof Error);
assert.match(sanitizedSettingsError.message, /could not be saved/);
assert.doesNotMatch(sanitizedSettingsError.message, /private settings path/);
siteSettingsFailure = null;

extensionPairingFailure = new Error("private settings path must not cross IPC");
let sanitizedPairingError = null;
try {
  await installedHandlers.get(channels.saveExtension)(requestEvent(), firefoxOrigin);
} catch (error) {
  sanitizedPairingError = error;
}
assert.ok(sanitizedPairingError instanceof Error);
assert.match(sanitizedPairingError.message, /could not be saved/);
assert.doesNotMatch(sanitizedPairingError.message, /private settings path/);
extensionPairingFailure = new Error(
  "Restart RoleFit and let this companion start the local service before changing extension access."
);
await assert.rejects(
  installedHandlers.get(channels.saveExtension)(requestEvent(), firefoxOrigin),
  /let this companion start the local service/
);
extensionPairingFailure = null;

connectionsResult = providerConnections.slice(0, -1);
await assert.rejects(
  installedHandlers.get(channels.providers)(requestEvent()),
  /Invalid provider connection list/
);
connectionsResult = [
  providerConnections[0],
  providerConnections[0],
  ...providerConnections.slice(2)
];
await assert.rejects(
  installedHandlers.get(channels.providers)(requestEvent()),
  /Invalid provider connection list/
);
connectionsResult = [...providerConnections].reverse();

removeHandlers();
removeHandlers();
assert.equal(installedHandlers.size, 0);
assert.deepEqual([...new Set(removedChannels)].sort(), Object.values(channels).sort());

const removeReinstalledHandlers = installCompanionIpc(options);
removeReinstalledHandlers();

const appRoot = resolve(import.meta.dirname, "../..");
const preload = await readFile(resolve(appRoot, "dist-electron/desktop/preload.cjs"), "utf8");
const preloadSource = await readFile(resolve(appRoot, "desktop/preload.cts"), "utf8");
const mainSource = await readFile(resolve(appRoot, "desktop/main.cts"), "utf8");
const companionRendererSource = await readFile(
  resolve(appRoot, "desktop/companion-renderer.js"),
  "utf8"
);
const companionHtmlSource = await readFile(resolve(appRoot, "desktop/companion.html"), "utf8");
const companionCssSource = await readFile(resolve(appRoot, "desktop/companion.css"), "utf8");
const requiredModules = [...preload.matchAll(/require\(["']([^"']+)["']\)/g)]
  .map((match) => match[1]);
assert.deepEqual([...new Set(requiredModules)], ["electron"]);
assert.doesNotMatch(preload, /require\(["']\.\.?\//);
assert.doesNotMatch(preload, /ipcRenderer\.(?:send|sendSync|on|once|postMessage)/);
assert.match(preload, /Object\.freeze/);
for (const channel of Object.values(channels)) assert.match(preload, new RegExp(channel));
assert.match(preload, new RegExp(bridgeKey));
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.GetRuntimeInfo/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.GetLocalSiteSettings/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.ApplyLocalSitePort/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.GetExtensionPairingSettings/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.SaveExtensionOrigin/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.RemoveExtensionOrigin/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.GetProviderConnections/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.SaveApiProvider/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.RemoveProvider/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.SetCliProviderEnabled/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.OpenCliSignInTerminal/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.OpenProviderInstallGuide/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.OpenExtensionDirectory/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.CopyExtensionSetupValue/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.OpenBrowserApp/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.GetWorkspaceOverview/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.BackupWorkspaceToFile/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.RestoreWorkspaceFromFile/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.OpenWorkspaceFolder/);
assert.match(preloadSource, /RoleFitDesktopIpcChannel\.GetConnectionStatus/);
for (const channel of Object.values(channels)) assert.doesNotMatch(preloadSource, new RegExp(channel));
assert.match(
  mainSource,
  /function getActiveDesktopServerPort\(server: DesktopServerHandle\)[\s\S]*127\\\.0\\\.0\\\.1[\s\S]*active local service reported an invalid port/
);
assert.match(
  mainSource,
  /const activePort = getActiveDesktopServerPort\(desktopServer\)[\s\S]*localSitePort: activePort/
);
assert.match(companionRendererSource, /PROVIDER_VISIBLE_POLL_INTERVAL_MS = 5_000/);
assert.match(
  companionRendererSource,
  /function schedulePoll\(\)[\s\S]*document\.visibilityState === "hidden"[\s\S]*PROVIDER_VISIBLE_POLL_INTERVAL_MS/,
  "the visible companion owns one bounded provider refresh timer at the normal cadence"
);
assert.match(
  companionRendererSource,
  /async function refreshProviders[\s\S]*window\.clearTimeout\(pollTimer\)[\s\S]*finally[\s\S]*schedulePoll\(\)/,
  "each provider refresh clears its predecessor and schedules one successor only after settling"
);
const renderProvidersSource = companionRendererSource.slice(
  companionRendererSource.indexOf("function renderProviders()"),
  companionRendererSource.indexOf("function renderCheckingProviders()")
);
assert.doesNotMatch(
  renderProvidersSource,
  /schedulePoll\(/,
  "ordinary renders cannot start a provider poll while an owning refresh is still running"
);
assert.match(
  companionRendererSource,
  /document\.addEventListener\("visibilitychange",[\s\S]*window\.clearTimeout\(pollTimer\)[\s\S]*refreshProviders/,
  "hidden windows stop renderer polling and refresh immediately when visible again"
);
assert.doesNotMatch(
  companionRendererSource,
  /if \(!needed \|\| !hasUsableBridge\(\)\) return/,
  "terminal and external auth changes are not stranded behind managed-sign-in-only polling"
);
assert.match(companionRendererSource, /WORKSPACE_POLL_INTERVAL_MS = 5_000/);
assert.match(companionRendererSource, /CONNECTION_POLL_INTERVAL_MS = 5_000/);
assert.match(
  companionRendererSource,
  /function scheduleWorkspacePoll\(\)[\s\S]*activeTabId !== "workspace"[\s\S]*document\.visibilityState === "hidden"/,
  "the workspace activity poll runs only while the Workspace section is active and visible"
);
assert.match(
  companionRendererSource,
  /function scheduleConnectionPoll\(\)[\s\S]*?!pollsConnectionStatus\(activeTabId\)[\s\S]*?document\.visibilityState === "hidden"/,
  "the connection status poll runs only while Settings or Browser extension is active and visible"
);
assert.match(
  companionRendererSource,
  /function pollsConnectionStatus\(tab\) \{\s*return tab === "settings" \|\| tab === "extension";\s*\}/,
  "the extension tab keeps the ownership status behind Approve/Remove live, so a transient probe failure recovers"
);
assert.match(
  companionRendererSource,
  /function activateTab\([\s\S]*?if \(pollsConnectionStatus\(tab\)\) \{\s*if \(hasUsableBridge\(\)\) void refreshConnectionStatus\(\);/,
  "opening the extension tab refreshes the connection status that gates pairing"
);
assert.match(
  companionRendererSource,
  /async function refreshConnectionStatus\(\)[\s\S]*window\.clearTimeout\(connectionPollTimer\)[\s\S]*finally[\s\S]*scheduleConnectionPoll\(\)/,
  "each connection refresh clears its predecessor and schedules one successor only after settling"
);
assert.match(
  companionRendererSource,
  /async function refreshConnectionStatus\(\)[\s\S]*?connectionStatusFailures = 0;[\s\S]*?catch \{[\s\S]*?connectionStatusFailures \+= 1;\s*if \(connectionStatusFailures >= 2\) liveConnectionStatus = null;/,
  "one failed connection probe keeps the last ownership; only a second consecutive failure clears it"
);
assert.match(
  companionRendererSource,
  /reused-standalone[\s\S]*standalone RoleFit development server[\s\S]*reused-companion[\s\S]*service this companion did not start/,
  "Settings distinguishes current ownership from standalone and previous-companion reuse"
);
assert.match(
  companionRendererSource,
  /function extensionOriginRow\(origin, kind, canManageExtension\)[\s\S]*action\.disabled = extensionPairingPending \|\| !canManageExtension/,
  "extension access mutations stay disabled unless this companion owns the server"
);
assert.match(
  companionRendererSource,
  /canManageExtension = liveConnectionStatus\?\.serverState === "owned"[\s\S]*extensionOriginRow\(origin, "pending", canManageExtension\)[\s\S]*extensionOriginRow\(origin, "paired", canManageExtension\)/,
  "approve and remove rows both receive the server-ownership gate"
);
assert.match(
  companionRendererSource,
  /const renderKey = JSON\.stringify\(\[[^\]]*canManageExtension, extensionPairingPending\]\)/,
  "pairing rows rebuild when server ownership or an in-flight mutation changes their enabled state"
);
assert.match(
  companionRendererSource,
  /Update the browser extension port to \$\{port\} after restart/,
  "port-change confirmation names the extension-owned setting without requiring a reload"
);
assert.match(
  companionRendererSource,
  /async function refreshWorkspaceOverview\(\)[\s\S]*window\.clearTimeout\(workspacePollTimer\)[\s\S]*finally[\s\S]*scheduleWorkspacePoll\(\)/,
  "each workspace refresh clears its predecessor and schedules one successor only after settling"
);
assert.match(
  companionRendererSource,
  /document\.addEventListener\("visibilitychange",[\s\S]*workspacePollTimer = 0[\s\S]*connectionPollTimer = 0/,
  "hidden windows stop workspace and connection polling"
);
assert.match(
  companionRendererSource,
  /ACTIVE_TAB_STORAGE_KEY[\s\S]*sessionStorage\.getItem[\s\S]*sessionStorage\.setItem[\s\S]*activateTab\(storedTab\(\), \{ persist: false, refresh: false \}\)/,
  "a renderer refresh restores the selected companion section without making it permanent app data"
);
assert.match(
  companionRendererSource,
  /"Sign in",\s*"terminal-sign-in"/,
  "every unavailable CLI uses the same terminal-owned Sign in action"
);
assert.match(
  companionRendererSource,
  /record\.authState === "signed-in"[\s\S]*label: "Signed in"/,
  "an already authenticated CLI is shown as signed in even when a reused server is not companion-managed"
);
assert.match(
  companionRendererSource,
  /record\.setupFlow === "manual-login" && record\.authState === "unknown"[\s\S]*label: "Ready to verify"[\s\S]*record\.setupFlow === "manual-login" && record\.installed && record\.authState === "unknown"[\s\S]*label: "Installed"/,
  "manual-login CLIs with unknown auth state show Ready to verify when ready and Installed on a reused server"
);
assert.match(
  companionRendererSource,
  /if \(record\.setupFlow === "manual-login" && record\.authState === "unknown"\)[\s\S]*"Sign in",\s*"terminal-sign-in",\s*provider\.id,\s*"provider-card__text-action"/,
  "manual-login CLIs keep Sign in as a secondary terminal action rather than escalating to a primary sign-in CTA"
);
assert.doesNotMatch(
  companionRendererSource,
  /beginCliSignIn|cancelCliSignIn|Sign in in terminal/,
  "the renderer never exposes an in-app credential flow or inconsistent terminal label"
);
const copyExtensionSetupValueSource = companionRendererSource.slice(
  companionRendererSource.indexOf("function announceStatus"),
  companionRendererSource.indexOf("function parseLocalSitePortInput")
);
assert.match(copyExtensionSetupValueSource, /extensionCopyPending[\s\S]*bridge\.copyExtensionSetupValue\(target\)/);
const extensionCopyCalls = [];
let settlePendingExtensionCopy = null;
let extensionCopyOutcome = "pending";
let extensionFeedbackTimerId = 0;
const extensionFeedbackTimers = new Map();
const extensionSetupStatus = { textContent: "" };
const rendererCopyRenderCalls = [];
const rendererCopyRenderSpies = Object.fromEntries(
  [...new Set(
    [...companionRendererSource.matchAll(/function (render[A-Za-z0-9_]*)/g)]
      .map((match) => match[1])
  )].map((name) => [name, () => rendererCopyRenderCalls.push(name)])
);
const rendererCopyHarness = vm.runInNewContext(
  `
    let extensionCopyPending = false;
    const extensionCopyFeedbackTimers = new WeakMap();
    ${copyExtensionSetupValueSource}
    ({ copyExtensionSetupValue, resetExtensionSetupCopyFeedback });
  `,
  {
    EXTENSION_COPY_FEEDBACK_HOLD_MS: 1_100,
    EXTENSION_COPY_FEEDBACK_FADE_MS: 120,
    EXTENSION_COPY_ACTIONS: {
      directory: { prompt: "Copy path", success: "Copied extension folder path.", error: "Could not copy the extension folder path. Try again." },
      chrome: { prompt: "Copy address", success: "Copied Chrome extensions address.", error: "Could not copy the Chrome extensions address. Try again." },
      edge: { prompt: "Copy address", success: "Copied Edge extensions address.", error: "Could not copy the Edge extensions address. Try again." },
      firefox: { prompt: "Copy address", success: "Copied Firefox debugging address.", error: "Could not copy the Firefox debugging address. Try again." },
      port: { prompt: "Copy port", success: "Copied active RoleFit port.", error: "Could not copy the active RoleFit port. Try again." }
    },
    bridge: {
      copyExtensionSetupValue(target) {
        extensionCopyCalls.push(target);
        if (extensionCopyOutcome === "resolve") return Promise.resolve();
        if (extensionCopyOutcome === "reject") return Promise.reject(new Error("private clipboard failure"));
        return new Promise((resolvePromise) => {
          settlePendingExtensionCopy = resolvePromise;
        });
      }
    },
    elements: { extensionSetupStatus },
    liveConnectionStatus: { port: 5_183 },
    siteSettings: { localSitePort: 5_183 },
    hasUsableBridge: () => true,
    render: () => rendererCopyRenderCalls.push("render"),
    ...rendererCopyRenderSpies,
    window: {
      requestAnimationFrame(callback) {
        callback();
        return 1;
      },
      setTimeout(callback, delay) {
        extensionFeedbackTimerId += 1;
        extensionFeedbackTimers.set(extensionFeedbackTimerId, { callback, delay });
        return extensionFeedbackTimerId;
      },
      clearTimeout(timerId) {
        extensionFeedbackTimers.delete(timerId);
      }
    }
  }
);
function copyButton(target, prompt) {
  const attributes = new Map();
  return {
    attributes,
    interactionActive: false,
    dataset: { extensionCopyTarget: target, copyFeedback: prompt },
    matches(selector) {
      assert.equal(selector, ":hover, :focus-visible");
      return this.interactionActive;
    },
    setAttribute(name, value) {
      attributes.set(name, value);
    },
    removeAttribute(name) {
      attributes.delete(name);
    }
  };
}
function runExtensionFeedbackTimer(timerId) {
  const timer = extensionFeedbackTimers.get(timerId);
  assert.equal(typeof timer?.callback, "function");
  extensionFeedbackTimers.delete(timerId);
  timer.callback();
}
const chromeCopyButton = copyButton("chrome", "Copy address");
const edgeCopyButton = copyButton("edge", "Copy address");
const directoryCopyButton = copyButton("directory", "Copy path");
const portCopyButton = copyButton("port", "Copy port");
const untouchedDirectoryState = JSON.stringify({
  dataset: directoryCopyButton.dataset,
  attributes: [...directoryCopyButton.attributes]
});
const pendingChromeCopy = rendererCopyHarness.copyExtensionSetupValue(chromeCopyButton);
assert.deepEqual(extensionCopyCalls, ["chrome"]);
assert.equal(chromeCopyButton.dataset.copyFeedback, "Copying...");
assert.equal(chromeCopyButton.dataset.copyState, "pending");
assert.equal(chromeCopyButton.attributes.get("aria-busy"), "true");
assert.equal(edgeCopyButton.dataset.copyFeedback, "Copy address");
assert.equal(JSON.stringify({
  dataset: directoryCopyButton.dataset,
  attributes: [...directoryCopyButton.attributes]
}), untouchedDirectoryState);
await rendererCopyHarness.copyExtensionSetupValue(edgeCopyButton);
assert.deepEqual(extensionCopyCalls, ["chrome"]);
assert.equal(edgeCopyButton.dataset.copyFeedback, "Wait");
assert.equal(edgeCopyButton.dataset.copyState, "pending");
assert.equal(extensionSetupStatus.textContent, "Another copy is already in progress.");
settlePendingExtensionCopy();
await pendingChromeCopy;
assert.equal(chromeCopyButton.dataset.copyFeedback, "Copied");
assert.equal(chromeCopyButton.dataset.copyState, "success");
assert.equal(chromeCopyButton.attributes.has("aria-busy"), false);
assert.equal(extensionSetupStatus.textContent, "Copied Chrome extensions address.");
chromeCopyButton.interactionActive = true;
const chromeFeedbackTimerId = Math.max(...extensionFeedbackTimers.keys());
assert.equal(extensionFeedbackTimers.get(chromeFeedbackTimerId).delay, 1_100);
runExtensionFeedbackTimer(chromeFeedbackTimerId);
assert.equal(chromeCopyButton.dataset.copyFeedback, "Copied");
assert.equal(chromeCopyButton.dataset.copyState, "dismissing");
const chromeFadeTimerId = Math.max(...extensionFeedbackTimers.keys());
assert.equal(extensionFeedbackTimers.get(chromeFadeTimerId).delay, 120);
runExtensionFeedbackTimer(chromeFadeTimerId);
assert.equal(chromeCopyButton.dataset.copyFeedback, "Copy address");
assert.equal(chromeCopyButton.dataset.copyState, "settled");
chromeCopyButton.interactionActive = false;
rendererCopyHarness.resetExtensionSetupCopyFeedback(chromeCopyButton);
assert.equal("copyState" in chromeCopyButton.dataset, false);
for (const timerId of [...extensionFeedbackTimers.keys()]) runExtensionFeedbackTimer(timerId);
for (const timerId of [...extensionFeedbackTimers.keys()]) runExtensionFeedbackTimer(timerId);
assert.equal(edgeCopyButton.dataset.copyFeedback, "Copy address");
extensionCopyOutcome = "resolve";
await rendererCopyHarness.copyExtensionSetupValue(chromeCopyButton);
const staleFeedbackTimerId = Math.max(...extensionFeedbackTimers.keys());
await rendererCopyHarness.copyExtensionSetupValue(chromeCopyButton);
assert.equal(extensionFeedbackTimers.has(staleFeedbackTimerId), false);
assert.equal(extensionFeedbackTimers.size, 1);
runExtensionFeedbackTimer(Math.max(...extensionFeedbackTimers.keys()));
runExtensionFeedbackTimer(Math.max(...extensionFeedbackTimers.keys()));
assert.equal(chromeCopyButton.dataset.copyFeedback, "Copy address");
extensionCopyOutcome = "reject";
await rendererCopyHarness.copyExtensionSetupValue(edgeCopyButton);
assert.equal(edgeCopyButton.dataset.copyFeedback, "Try again");
assert.equal(edgeCopyButton.dataset.copyState, "error");
assert.equal(edgeCopyButton.attributes.has("aria-busy"), false);
assert.equal(extensionSetupStatus.textContent, "Could not copy the Edge extensions address. Try again.");
const errorFeedbackTimerId = Math.max(...extensionFeedbackTimers.keys());
runExtensionFeedbackTimer(errorFeedbackTimerId);
runExtensionFeedbackTimer(Math.max(...extensionFeedbackTimers.keys()));
assert.equal(extensionFeedbackTimers.has(errorFeedbackTimerId), false);
assert.equal(edgeCopyButton.dataset.copyFeedback, "Copy address");
assert.equal("copyState" in edgeCopyButton.dataset, false);
extensionCopyOutcome = "resolve";
await rendererCopyHarness.copyExtensionSetupValue(chromeCopyButton);
assert.deepEqual(extensionCopyCalls, ["chrome", "chrome", "chrome", "edge", "chrome"]);
await rendererCopyHarness.copyExtensionSetupValue(directoryCopyButton);
assert.equal(extensionSetupStatus.textContent, "Copied extension folder for localhost:5183.");
assert.equal(directoryCopyButton.dataset.copyFeedback, "Copied");
assert.equal(directoryCopyButton.dataset.copyState, "success");
assert.equal(directoryCopyButton.attributes.has("aria-busy"), false);
for (const timerId of [...extensionFeedbackTimers.keys()]) runExtensionFeedbackTimer(timerId);
for (const timerId of [...extensionFeedbackTimers.keys()]) runExtensionFeedbackTimer(timerId);
assert.equal(JSON.stringify({
  dataset: directoryCopyButton.dataset,
  attributes: [...directoryCopyButton.attributes]
}), untouchedDirectoryState);
assert.deepEqual(extensionCopyCalls, ["chrome", "chrome", "chrome", "edge", "chrome", "directory"]);
await rendererCopyHarness.copyExtensionSetupValue(portCopyButton);
assert.equal(extensionSetupStatus.textContent, "Copied active RoleFit port.");
assert.equal(portCopyButton.dataset.copyFeedback, "Copied");
assert.deepEqual(extensionCopyCalls, ["chrome", "chrome", "chrome", "edge", "chrome", "directory", "port"]);
assert.deepEqual(rendererCopyRenderCalls, []);
assert.match(companionRendererSource, /Copied Chrome extensions address\./);
assert.doesNotMatch(companionRendererSource, /navigator\.clipboard|clipboard\.writeText/);

function rendererSlice(start, end) {
  const from = companionRendererSource.indexOf(start);
  const to = companionRendererSource.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `renderer slice ${start} .. ${end}`);
  return companionRendererSource.slice(from, to);
}
assert.match(
  companionRendererSource,
  /function announceStatus\(message\) \{\s*elements\.extensionSetupStatus\.textContent = ""/,
  "the shared status announcer targets the live region outside every panel"
);
const openRoleFitSource = rendererSlice(
  "async function openRoleFitInBrowser",
  "for (const button of [elements.openRoleFit"
);
assert.doesNotMatch(openRoleFitSource, /\bannounce\(/, "Open RoleFit never announces into the hidden Providers panel");
assert.match(openRoleFitSource, /catch \{\s*announceStatus\("RoleFit could not be opened/);
const openFolderSource = rendererSlice(
  "function setOpenExtensionDirectoryLabel",
  "for (const button of elements.extensionCopyButtons)"
);
assert.doesNotMatch(openFolderSource, /\bannounce\(/, "Open folder never announces into the hidden Providers panel");
assert.match(
  openFolderSource,
  /setOpenExtensionDirectoryLabel\("Open folder"\);[\s\S]*catch \{[\s\S]*setOpenExtensionDirectoryLabel\("Couldn't open, try again", message\);\s*announceStatus\(message\);/,
  "a failed Open folder shows on the control until the next try and is announced from any tab"
);

const pairingLoadSettings = { schemaVersion: 1, origins: ["chrome-extension://abcdefghijklmnopabcdefghijklmnop"], pendingOrigins: [] };
let pairingLoadOutcome = "reject";
const pairingLoadRenders = [];
const pairingLoadHarness = vm.runInNewContext(
  `
    let extensionPairingSettings = null;
    let extensionPairingLoadState = "loading";
    let extensionPairingStartupRetriesLeft = 0;
    let extensionPairingRetryTimer = 0;
    ${rendererSlice("async function loadExtensionPairingSettings()", "function extensionPairingErrorMessage")}
    ({
      loadExtensionPairingSettings,
      settings: () => extensionPairingSettings,
      loadState: () => extensionPairingLoadState
    });
  `,
  {
    bridge: {
      async getExtensionPairingSettings() {
        if (pairingLoadOutcome === "reject") throw new Error("transient pairing probe failure");
        return pairingLoadSettings;
      }
    },
    document: { visibilityState: "visible" },
    window: {
      setTimeout() {
        throw new Error("startup retries are exhausted in this harness");
      },
      clearTimeout() {}
    },
    EXTENSION_PAIRING_STARTUP_RETRY_MS: 1_500,
    updateExtensionPairingControls: () => pairingLoadRenders.push("controls"),
    syncInstallDisclosure: () => pairingLoadRenders.push("disclosure")
  }
);
await pairingLoadHarness.loadExtensionPairingSettings();
assert.equal(pairingLoadHarness.loadState(), "error", "a failure before any successful load is still terminal");
assert.equal(pairingLoadRenders.length, 2);
pairingLoadOutcome = "resolve";
await pairingLoadHarness.loadExtensionPairingSettings();
assert.equal(pairingLoadHarness.loadState(), "ok");
assert.equal(pairingLoadHarness.settings(), pairingLoadSettings);
pairingLoadRenders.length = 0;
pairingLoadOutcome = "reject";
await pairingLoadHarness.loadExtensionPairingSettings();
assert.equal(pairingLoadHarness.loadState(), "ok", "one failed poll after a load never shows the terminal error");
assert.equal(pairingLoadHarness.settings(), pairingLoadSettings, "a failed poll keeps the last pairing rows");
assert.deepEqual(pairingLoadRenders, [], "a failed poll after a load does not re-render the rows");

const ownedConnectionStatus = { serverState: "owned", port: 5_181, siteUrl: "http://127.0.0.1:5181/" };
let connectionProbeOutcome = "resolve";
const connectionPollHarness = vm.runInNewContext(
  `
    let liveConnectionStatus = null;
    let connectionStatusLoaded = false;
    let connectionStatusGeneration = 0;
    let connectionStatusFailures = 0;
    let connectionPollTimer = 0;
    ${rendererSlice("async function refreshConnectionStatus()", "async function runWorkspaceTransfer")}
    ({ refreshConnectionStatus, status: () => liveConnectionStatus });
  `,
  {
    bridge: {
      async getConnectionStatus() {
        if (connectionProbeOutcome === "reject") throw new Error("transient connection probe failure");
        return connectionProbeOutcome === "reused"
          ? { serverState: "reused-standalone", port: 5_181 }
          : ownedConnectionStatus;
      }
    },
    window: { clearTimeout() {} },
    hasUsableBridge: () => true,
    renderConnectionStatus() {},
    updateExtensionPairingControls() {},
    scheduleConnectionPoll() {}
  }
);
await connectionPollHarness.refreshConnectionStatus();
assert.equal(connectionPollHarness.status(), ownedConnectionStatus);
connectionProbeOutcome = "reject";
await connectionPollHarness.refreshConnectionStatus();
assert.equal(
  connectionPollHarness.status(),
  ownedConnectionStatus,
  "one failed connection probe keeps the ownership behind Approve/Remove"
);
await connectionPollHarness.refreshConnectionStatus();
assert.equal(connectionPollHarness.status(), null, "a second consecutive failure clears the ownership");
connectionProbeOutcome = "resolve";
await connectionPollHarness.refreshConnectionStatus();
connectionProbeOutcome = "reject";
await connectionPollHarness.refreshConnectionStatus();
assert.equal(connectionPollHarness.status(), ownedConnectionStatus, "a success resets the failure count");
connectionProbeOutcome = "reused";
await connectionPollHarness.refreshConnectionStatus();
assert.equal(connectionPollHarness.status().serverState, "reused-standalone", "a confirmed non-owned state applies at once");

const providerMutationErrorMessage = vm.runInNewContext(
  `${rendererSlice("function providerMutationErrorMessage", "function connectionStatus(")}
  providerMutationErrorMessage;`
);
const reusedListenerSentence =
  "Restart RoleFit and let this companion start the local service before changing providers.";
assert.equal(
  providerMutationErrorMessage(
    new Error(`Error invoking remote method 'rolefit:companion:remove-provider': Error: ${reusedListenerSentence}`),
    "The provider could not be removed."
  ),
  reusedListenerSentence,
  "a reused listener's instruction reaches the user without Electron's remote-method prefix"
);
assert.equal(
  providerMutationErrorMessage(new Error("private vault failure"), "The provider could not be removed."),
  "The provider could not be removed."
);
assert.match(
  companionRendererSource,
  /async function runProviderAction[\s\S]*?catch \(error\) \{\s*announce\(providerMutationErrorMessage\(error, failureMessage\)\);/,
  "provider add/remove failures pass the caught error to the message extractor"
);
assert.match(
  companionRendererSource,
  /async function saveApiProvider[\s\S]*?catch \(error\) \{\s*announce\(providerMutationErrorMessage\(\s*error,/,
  "API key save failures pass the caught error to the message extractor"
);
for (const target of ROLEFIT_EXTENSION_SETUP_COPY_TARGETS) {
  assert.match(
    companionHtmlSource,
    new RegExp(`data-extension-copy-target=["']${target}["']`)
  );
}
assert.match(
  companionHtmlSource,
  /<\/main>\s*<p class="visually-hidden"[^>]*id="extension-setup-status"[^>]*role="status"[^>]*aria-live="polite"/
);
assert.doesNotMatch(companionHtmlSource, /extension-install__status/);
assert.match(companionCssSource, /\.extension-install__copy::after[\s\S]*content:\s*attr\(data-copy-feedback\)/);
assert.match(
  companionCssSource,
  /\.extension-install__copy::after[^}]*content:\s*attr\(data-copy-feedback\) \/ ""/,
  "copy feedback tooltips stay out of the control's accessible name; the live region announces results"
);
assert.match(
  companionCssSource,
  /\.extension-install__copy:hover:not\(:disabled\):not\(\[data-copy-state\]\)::after[\s\S]*\.extension-install__copy:focus-visible:not\(\[data-copy-state\]\)::after/
);
assert.match(companionRendererSource, /pointerleave[\s\S]*resetExtensionSetupCopyFeedback[\s\S]*blur[\s\S]*resetExtensionSetupCopyFeedback/);
assert.match(
  companionRendererSource,
  /extensionPairingList\.addEventListener\("keydown"[\s\S]{0,120}event\.repeat && \(event\.key === "Enter"[\s\S]{0,40}event\.preventDefault\(\)/,
  "held Enter cannot auto-repeat into Confirm removal"
);
assert.match(
  companionCssSource,
  /@media \(prefers-reduced-motion: reduce\)[\s\S]*transition-duration:\s*\.01ms\s*!important/
);
assert.match(
  companionCssSource,
  /@media \(forced-colors: active\)[\s\S]*\.extension-install__copy::after[\s\S]*CanvasText/
);

let exposedKey = null;
let exposedApi = null;
const invocations = [];
vm.runInNewContext(preload, {
  exports: {},
  require(moduleName) {
    assert.equal(moduleName, "electron");
    return {
      contextBridge: {
        exposeInMainWorld(key, api) {
          exposedKey = key;
          exposedApi = api;
        }
      },
      ipcRenderer: {
        invoke(channel, ...args) {
          invocations.push({ channel, args });
          if (channel === channels.runtime) return Promise.resolve(runtimeInfo);
          if (channel === channels.settings || channel === channels.applyPort) {
            return Promise.resolve(siteSettings);
          }
          if (channel === channels.extensionSettings ||
              channel === channels.saveExtension ||
              channel === channels.removeExtension) {
            return Promise.resolve(extensionPairingSettings);
          }
          if (channel === channels.providers) return Promise.resolve(providerConnections);
          if (channel === channels.saveApi ||
              channel === channels.remove ||
              channel === channels.configureCli) {
            return Promise.resolve(providerConnections[0]);
          }
          if (channel === channels.workspaceOverview) {
            return Promise.resolve({
              workspacePath: "/private/rolefit/workspaces/workspace",
              workspaceDisplayPath: "~/workspaces/workspace",
              activeBrowserTabs: 0,
              serverReady: true,
              workspaceTransferReady: true,
              hasBaseResume: true,
              applicationCount: 0
            });
          }
          if (channel === channels.workspaceBackup || channel === channels.workspaceRestore) {
            return Promise.resolve({ status: "cancelled" });
          }
          if (channel === channels.connectionStatus) {
            return Promise.resolve({
              port: 5_181,
              siteUrl: "http://localhost:5181",
              serverState: "owned",
              activeBrowserTabs: 0
            });
          }
          return Promise.resolve(undefined);
        }
      }
    };
  }
});
assert.equal(exposedKey, bridgeKey);
assert.deepEqual(
  Object.keys(exposedApi).sort(),
  [
    "applyLocalSitePort",
    "backupWorkspaceToFile",
    "copyExtensionSetupValue",
    "getConnectionStatus",
    "getExtensionPairingSettings",
    "getLocalSiteSettings",
    "getProviderConnections",
    "getRuntimeInfo",
    "getWorkspaceOverview",
    "openBrowserApp",
    "openCliSignInTerminal",
    "openExtensionDirectory",
    "openProviderInstallGuide",
    "openWorkspaceFolder",
    "removeExtensionOrigin",
    "removeProvider",
    "restoreWorkspaceFromFile",
    "saveApiProvider",
    "saveExtensionOrigin",
    "setCliProviderEnabled"
  ]
);
assert.equal(Object.isFrozen(exposedApi), true);
assert.equal("invoke" in exposedApi, false);
assert.equal("send" in exposedApi, false);
assert.equal("on" in exposedApi, false);
await exposedApi.getRuntimeInfo();
await exposedApi.getLocalSiteSettings();
await exposedApi.applyLocalSitePort(5_191);
await exposedApi.getExtensionPairingSettings();
await exposedApi.saveExtensionOrigin(firefoxOrigin);
await exposedApi.removeExtensionOrigin(firefoxOrigin);
await exposedApi.getProviderConnections();
await exposedApi.saveApiProvider("openai", "sk-private");
await exposedApi.removeProvider("anthropic");
await exposedApi.setCliProviderEnabled("codex-cli", true);
await exposedApi.openCliSignInTerminal("codex-cli");
await exposedApi.openProviderInstallGuide("claude-cli");
await exposedApi.openExtensionDirectory();
await exposedApi.copyExtensionSetupValue("firefox");
await exposedApi.openBrowserApp();
await exposedApi.getWorkspaceOverview();
await exposedApi.backupWorkspaceToFile();
await exposedApi.restoreWorkspaceFromFile();
await exposedApi.openWorkspaceFolder();
await exposedApi.getConnectionStatus();
assert.deepEqual(invocations, [
  { channel: channels.runtime, args: [] },
  { channel: channels.settings, args: [] },
  { channel: channels.applyPort, args: [5_191] },
  { channel: channels.extensionSettings, args: [] },
  { channel: channels.saveExtension, args: [firefoxOrigin] },
  { channel: channels.removeExtension, args: [firefoxOrigin] },
  { channel: channels.providers, args: [] },
  { channel: channels.saveApi, args: ["openai", "sk-private"] },
  { channel: channels.remove, args: ["anthropic"] },
  { channel: channels.configureCli, args: ["codex-cli", true] },
  { channel: channels.terminal, args: ["codex-cli"] },
  { channel: channels.installGuide, args: ["claude-cli"] },
  { channel: channels.extensionDirectory, args: [] },
  { channel: channels.extensionCopy, args: ["firefox"] },
  { channel: channels.open, args: [] },
  { channel: channels.workspaceOverview, args: [] },
  { channel: channels.workspaceBackup, args: [] },
  { channel: channels.workspaceRestore, args: [] },
  { channel: channels.workspaceFolder, args: [] },
  { channel: channels.connectionStatus, args: [] }
]);

// The provider summary tells the truth about the open service: a standalone
// development server never receives the providers added in this companion.
{
  const summarySource = companionRendererSource.slice(
    companionRendererSource.indexOf("function renderProviderSummary"),
    companionRendererSource.indexOf("function renderCheckingProviders")
  );
  const text = () => ({ textContent: "" });
  const elements = {
    providerSummary: text(),
    overviewProviderSummary: text(),
    navProvidersAttention: { hidden: true },
    overviewProvidersCard: {}
  };
  const providers = [{ id: "claude-cli" }, { id: "openai-api" }];
  const context = {
    elements,
    SUPPORTED_PROVIDERS: providers,
    providerRecords: new Map([["claude-cli", { configured: true, ready: true }], ["openai-api", { configured: false, ready: false }]]),
    liveConnectionStatus: { serverState: "owned" },
    setCardTone: () => {}
  };
  const summary = vm.runInNewContext(`${summarySource}; ({ renderProviderSummary });`, context);
  summary.renderProviderSummary();
  assert.equal(elements.providerSummary.textContent, "1 added · 1 ready for RoleFit.", "an owned service uses the companion's providers");
  context.liveConnectionStatus = { serverState: "reused-standalone" };
  summary.renderProviderSummary();
  assert.match(elements.providerSummary.textContent, /development server, which does not use the providers added here/, "a dev server is never described as using them");
  assert.equal(elements.overviewProviderSummary.textContent, "Not used by the dev server");
  assert.equal(elements.navProvidersAttention.hidden, false, "and the Providers section asks for attention");
  context.liveConnectionStatus = { serverState: "reused-companion" };
  summary.renderProviderSummary();
  assert.match(elements.providerSummary.textContent, /another companion session started, which does not use the providers added here. Stop that service/, "another session's service is not described as using them either");
  assert.equal(elements.overviewProviderSummary.textContent, "Not used by this service");
  context.providerRecords.set("claude-cli", { configured: false, ready: false });
  summary.renderProviderSummary();
  assert.equal(elements.providerSummary.textContent, "No providers added yet. Add a CLI or API provider to begin.", "with nothing added there is nothing to call unused");
  assert.match(
    companionRendererSource,
    /function renderConnectionStatus\(\) \{[\s\S]{0,400}?if \(elements\.companionRoot\.dataset\.status !== "error"\) renderProviderSummary\(\);/,
    "a change of service ownership re-renders the summary without hiding a provider-status error"
  );
}

console.log("desktop provider-management and workspace IPC contract and preload probes: passed");
