# RoleFit Provider Companion Guide

Applies to `apps/role-fit-ai/desktop/` and `tsconfig.desktop.json`.

## Ownership

- The ordinary browser is the only RoleFit product surface. `desktop/` owns a
  compact Electron companion for keeping the local server available, managing
  three subscription CLIs (Antigravity CLI, Claude Code, and Codex) plus the
  OpenAI and Claude API providers,
  hosting the workspace Backup/Restore/Open-folder actions, and opening RoleFit
  in the default browser. It does not own resume editing, application
  navigation, tracker/workspace persistence, or the shared React renderer.
- `main.cts` owns companion lifecycle, single-instance behavior, server
  composition, the compact local window, system-browser launch, and clean
  shutdown of processes it created. Its `BrowserWindow` loads only the static
  companion page, never the RoleFit app.
- `server-process.cts` starts the loopback RoleFit server or returns a typed
  compatible/foreign listener conflict for main to resolve. It never
  implements product APIs. Compatible health reports whether Electron or a
  standalone entry launched the listener, but only main's live private utility
  handle proves current ownership. Main may stop a verified standalone
  development server or restart a verified previous companion service with one
  graceful `SIGTERM` on macOS/Linux after resolving its exact listening PID,
  revalidating compatibility, and resolving the same PID again; it never
  force-kills that listener or signals an unidentified service. Windows offers
  reuse or another port because Node cannot deliver an equivalent graceful
  signal to an arbitrary process.
- `companion.html` owns the local-file CSP; `security.cts` owns permissions,
  navigation, external-window, and webview policy. `companion.css` mirrors the
  browser app's `src/styles/tokens.css` values (never imports app CSS) and
  follows the OS light/dark theme; DESIGN.md's Desktop companion section owns
  its visual contract.
- `ipc-contract.cts` owns the fixed serializable companion methods, including
  desktop API 13's `copyExtensionSetupValue` target IDs (`directory`, `chrome`,
  `edge`, `firefox`, and `port`); `ipc.cts` validates the exact companion main frame
  and `file:` URL and tears handlers down; `preload.cts` exposes only the
  frozen named API. Main maps those IDs to the materialized extension folder
  or the exact browser setup addresses and performs the clipboard write; the
  renderer receives neither the path nor a generic clipboard capability.
- The provider vault owns async `safeStorage` encryption and one atomic,
  versioned document beneath Electron `userData`. Encrypted API ciphertext and
  the distinct non-secret enabled-provider field share that document; saved
  keys are write-only from the renderer, with no read, reveal, export, HTTP,
  argv, or environment path. A malformed vault never blocks startup or gets
  rewritten: the owned server keeps its empty boot snapshot, mutations fail, and
  Providers names the problem (the smoke's corrupt-vault run). Other read errors
  (permissions, I/O) still stop startup.
- Desktop settings own a separate atomic, versioned, non-secret document under
  Electron `userData`. It contains the local site port plus the bounded exact
  origins the user approved for browser-extension access. Port changes validate
  availability; port and pairing changes restart through the normal Electron
  quit lifecycle. `ROLEFIT_DESKTOP_PORT` is an explicit locked per-launch
  override; settings never contain secrets or workspace paths.
- The companion window is a fixed 760x480 sidebar shell with a hidden native
  title bar: main owns the theme-matched `titleBarOverlay` controls, and the
  sidebar and the sticky page heads drag the window (Overview / Providers /
  Workspace / Browser extension / Settings). The selected section survives a
  renderer refresh for the current window session. The app version appears
  only in Settings, never in the sidebar shell or Overview, so the landing
  screenshot of the shell survives version bumps; the sidebar service line
  keeps the port. The Workspace section is the product home of portable
  workspace backup and
  restore (`docs/engineering/workspace-backup.md` owns the wire contract). Main
  owns the whole flow: it sends backup/restore only over the owned server's
  private utility-process channel, fetches only shape-only activity over the
  loopback origin, and drives the native save/open/confirm
  dialogs, writes the envelope verbatim, and never logs envelope contents. The
  transfer controls stay disabled for a compatible reused listener because it
  has no private parent/child channel. Backup
  saves use an owner-only sibling temporary file plus final rename so a failed
  write cannot truncate an existing backup. The renderer receives only
  shape-only results, the home-relative display path,
  and the chosen backup file name — never another absolute path — and its
  ~5-second activity poll runs only while the Workspace section is active and
  visible. Restore always passes through a native confirmation that defaults
  to Cancel, and the server's live-browser-tab 409 message is surfaced
  verbatim. The Workspace section also shows name-derived state (base-resume
  presence and the application count) computed in main from directory entries
  and one bounded shape-only `applications.json` read; file contents never
  cross IPC. Settings surfaces live loopback truth — port, canonical
  site URL, owned/reused/starting/unreachable from a fresh health probe (never
  stale startup ownership), and the beaconed browser-tab count, which is the
  companion's single visible session indicator; the Workspace overview still
  carries the tab count so Restore stays gated while browser tabs are live. The byte-limit
  and managed-naming mirrors in `ipc-contract.cts` must stay in lockstep with
  `src/lib/workspaceBackupContract.ts`; `ipc-probes.mjs` cross-checks them
  against that source. Companion copy is state-first: statuses report state in
  one short line, caveats live in `title` tooltips or native dialogs, and no
  panel carries an explainer paragraph. The exceptions are one-line caveats
  that block or complete a step: Firefox's temporary-add-on line and the
  Restore-blocked note. Page heads are an empty title band (the page `h1` is
  visually hidden); the Providers and
  Workspace status lines sit at the top of their content, and the extension
  port copy field lives once, in Settings.
- The Browser extension section leads with an inline **Access** card:
  - Pending requests come first, each with **Approve & restart**; paired
    origins follow, with a two-step **Remove** → **Confirm removal** that
    Escape or blur cancels. A confirm within 500 ms of arming, from a
    double-click, or from an auto-repeated Enter is ignored. Rows are labelled Firefox or "Chrome or Edge" by
    scheme.
  - A failed approve or remove keeps its error until the pairing data changes
    or the user acts again, and returns focus to that row's button.
  - Polls rebuild rows only when their data changes, so focus and an armed
    removal survive.
  - The per-browser install guide collapses once an extension is paired, until
    the user toggles it. Its single folder-action group moves into the selected
    browser's steps, so each of the five copy targets exists exactly once.
  - Pending approvals badge the sidebar item and tone the Overview card.
  - Copy controls are copy fields: the value plus a clipboard segment that
    shows a check on success. Their accessible name is "Copy" plus the visible
    value. Step-control feedback sits beside the control so it never covers
    the instruction text.
- The sidebar service line (and its tooltip sentence) derives from the last
  connection-status probe (startup, window re-show, and the Settings and
  Browser extension polls), never a fixed "ready". The extension tab polls
  because Approve/Remove are gated on server ownership; only a second
  consecutive failed probe clears the last known ownership. Each page's hidden
  `h1` is the page's sidebar label.
- `runtime-paths.cts` owns the source-versus-package application, server, and
  writable-workspace resolution. `build-package.mjs` owns the minimal staged
  runtime; `forge.config.cjs` owns ASAR, native makers, signing/notarization,
  fuses, identity, and immutable package layout. Generated staging and outputs
  stay under ignored `.forge/`.
- The installed product, window title, release title, and public artifacts use
  **RoleFit** (renamed from RoleFit AI, D097; a Mac upgraded from an earlier
  build keeps the old `RoleFit AI.app` beside `RoleFit.app` until the user
  removes it). Preserve the legacy `rolefit-local-companion`, Windows
  executable/Squirrel identity `RoleFitLocalCompanion`, AppUserModelID, bundle
  ID, and Electron runtime name as internal compatibility identities so
  upgrades and user data stay in place.
- Provider connection composition owns the complete five-provider state and
  sends bounded, versioned credential snapshots only to a server process the
  companion owns. A reused standalone listener never receives vault data and
  provider save/remove/enable mutations must fail until the user stops that
  listener and reopens RoleFit through the companion. While a reused service
  (standalone, or another companion session's) is open, the Providers summary
  says it does not use these providers instead of counting them "ready".
- Main keeps the owned server's shape-only provider snapshot current while the
  companion window is hidden or closed. Snapshot refreshes and mutations are
  serialized so an older probe cannot overwrite a newer vault change; renderer
  polling must not be the sole owner of browser-visible readiness.
- CLI provider adapters own fixed installation/status commands, official
  install/sign-in-guide links, the fixed external-terminal sign-in, a sanitized
  child environment, bounded process output/lifetime, and shape-only status
  parsing. The local server
  still owns AI execution; Electron must not fork prompts, model options,
  sanitizers, cancellation rules, or provider response handling.

## Rules

- Keep `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`,
  `webSecurity: true`, and `webviewTag: false`. Deny every renderer permission;
  the compact companion needs no renderer clipboard, filesystem, device,
  notification, camera, microphone, or geolocation access. Desktop API 13's
  copy action is a fixed main-owned operation, not a renderer permission or
  generic clipboard bridge.
- Keep the RoleFit server bind numeric-loopback-only. Port `5181` is the saved
  default; the companion may use a validated user-selected port or a locked
  `ROLEFIT_DESKTOP_PORT` override. A compatible listener must produce an
  explicit, provenance-specific startup choice: connect to or gracefully stop a
  standalone development server; use or gracefully restart a previous
  companion service; or scan for and persist another available port. An
  unidentified listener may only offer another port or Quit. Reuse an existing
  listener only after its versioned mode/workspace health contract matches, and
  never grant reused HTTP content privileged Electron IPC.
- An owned utility server starts with an empty authoritative companion snapshot
  before listening, skips app-local `.env` loading, and inherits no managed API
  credentials. Standalone/headless `.env` behavior belongs only to a server
  launched outside Electron.
- Open the active `http://localhost:<port>` origin in the system browser. Do not
  load that origin in the companion window or add hosted-page CORS/pairing.
  A port change creates a different origin and therefore separate browser
  `localStorage`; it does not migrate browser state. Materialize the app-owned
  extension only after resolving the active server, write its validated
  localhost port into the fixed runtime config as a first-install seed, and
  let the extension's saved `chrome.storage.local` port remain authoritative.
  The companion shows/copies the active numeric port for popup Settings
  recovery; a port change needs no extension reload. Do not scan ports or accept
  renderer/page-selected origins. Deny every renderer `window.open`; only typed
  IPC may reach main-owned external targets: the selected browser origin, the
  exact official CLI installation URLs, and the fixed app-owned unpacked
  browser-extension directory.
- Materialization is a full refresh of a fixed allowlist, not an overlay: after
  copying, prune every file in that directory that is no longer on the list. A
  browser loads the directory itself, so a retired module left behind keeps
  being served. When the allowlist grows, a companion still running the previous
  compiled bundle writes an incomplete folder whose popup cannot load — restart
  the companion after changing the file set.
- Validate every IPC call against the exact companion `webContents`, main frame,
  and local `file:` URL. Expose fixed methods only; never expose `ipcRenderer`,
  generic channel names, generic send/invoke/listener methods, or renderer-
  supplied executable/argv values.
- Keep provider status shape-only: configured/ready plus bounded auth state,
  never API keys, executable paths, versions, account identifiers, raw auth
  output, broad environment data, workspace fingerprints, or provider tokens.
- Keep background provider refresh bounded, main-owned, and cleanly stopped on
  shutdown. Reuse the visible companion's typed-IPC polling instead of doubling
  CLI probes, and never refresh or inject provider state into a reused
  standalone server.
- Keep CLI status distinctions truthful: installed/signed-in/signed-out/unknown.
  Managed-login CLIs (`claude-cli`, `codex-cli`) are request-eligible only when
  installed, added, and signed in by their own status probe; never infer sign-in
  from installation alone. Antigravity CLI (`antigravity-cli`, `agy`, D108) uses
  `manual-login` (`Ready to verify`, `authState: "unknown"`) once installed and
  added, because `agy` 1.1.x has no local auth-status subcommand. Any unknown
  provider id in the vault is corruption.
  The packaged smoke enables a fake signed-in `claude` and pins only the
  snapshot's shape, because a real install on a packaged search path answers
  first. CLI credentials stay
  in provider-owned stores; RoleFit must not ask for usernames, passwords, MFA,
  authorization codes, or recovery tokens.
- Persist API keys only when the operating-system encryption backend is secure.
  Fail closed on unavailable encryption or Linux `basic_text`; never silently
  downgrade to plaintext.
- Expose no generic command, shell, filesystem, workspace, tracker, environment,
  clipboard, raw stdout/stderr, or raw IPC capability. Accept only known
  provider IDs, the closed desktop API 13 copy targets, and fixed main-owned
  save/remove/status/external-terminal-sign-in/install-and-sign-in-guide
  actions. `copyExtensionSetupValue` accepts only `directory`, `chrome`,
  `edge`, `firefox`, or `port`, returns no path or clipboard contents, and maps
  each value in main. Official install/sign-in-guide URLs are allowlisted and
  main-owned; never accept an external URL from the renderer, run package
  managers or elevated commands, or accept renderer-supplied shell text.
- Keep external-terminal sign-in equally closed: the renderer supplies only a
  known CLI provider id, Electron main maps it to one fixed command/argv pair,
  and platform launchers receive no renderer-authored executable, command,
  arguments, shell text, working directory, or environment values.
- Keep saved secrets out of every IPC return. API-key save accepts only a
  closed API-provider id and one bounded non-empty value, then returns
  shape-only state.
- Keep CLI process output shape-only: never return
  executable paths, account identifiers, raw auth output, broad environment
  data, workspace fingerprints, or provider tokens.
- Bound status-probe and external-terminal sign-in startup, runtime, and output;
  discard process output after parsing; redact failures; and terminate only
  owned children. Strip native API/token/service-account credentials plus
  Electron/Node injection variables from every CLI child environment while
  retaining only required executable/config discovery state. Live sign-in tests
  are explicit and opt-in.
- Keep browser and extension behavior separate from companion IPC. Extension
  claim tokens remain browser inbox-routing values. A valid unapproved
  extension origin may enqueue only a bounded short-lived access request; the
  exact origin becomes active only after explicit approval in the trusted
  companion. The saved companion port does not rewrite the extension's current
  browser-storage record or import payloads; it is shown/copied for Settings
  recovery.
- Treat companion process tests as explicit integration tests. They use isolated
  ports/state and fake CLI binaries and prove exact-sender rejection, bounded
  status-probe and external-terminal sign-in behavior, and clean shutdown with
  no orphan listener or child.
- Keep package resources read-only and all mutable workspace, vault, and
  settings data under operating-system `userData`. Never package `.env`, a
  personal workspace/vault, tests, source maps, unrelated workspace apps, or a
  `.resume` other than the bundled starter.
- Run Forge through `run-forge.mjs` on Node 24 and a matching native host; the
  wrapper rejects every other host Node major. Supported public targets are
  macOS arm64 DMG + ZIP and Windows x64 Squirrel; Intel macOS (D096),
  cross-compilation, and Linux packages are rejected.
- Treat the Windows installer as executable product output, not only a signed
  container. On a clean native Windows runner, silently install the normalized
  Squirrel setup, run the common packaged smoke against the absolute installed
  executable, then uninstall through the installed `Update.exe` in `finally`
  and verify Squirrel's intentional `.dead` uninstall tombstone exists. Because
  Squirrel deliberately tolerates deferred payload deletion, remove the exact
  isolated test root after `Update.exe` exits and verify no process locks it.
- Public release builds must fail closed without platform signing material.
  macOS and Windows signing jobs target
  `rolefit-macos-signing`/`rolefit-windows-signing`; only `rolefit-release` may
  publish after all native artifacts pass. Maintainers must configure all three
  environments as protected before releasing.
  Protect `rolefit-v*` tags and keep the remote-tag commit recheck immediately
  before publication.
- The isolated hosted product/download page is implemented in D4 and may read
  only public GitHub Release metadata. R2 mirroring, custom protocols, site
  pairing, auto-update, tray/startup behavior, SQLite, RoleFit authentication,
  and synchronization remain outside D0-D4. CLI-owned provider sign-in is not
  a RoleFit account system.

## Verification

Run from the repository root:

```bash
npm run build:rolefit:desktop
npm run test:desktop:vault --workspace apps/role-fit-ai
npm run test:desktop:security --workspace apps/role-fit-ai
npm run test:desktop:contracts --workspace apps/role-fit-ai
npm run test:desktop:cli --workspace apps/role-fit-ai
npm run test:desktop:settings --workspace apps/role-fit-ai
npm run test:desktop:ipc --workspace apps/role-fit-ai
npm run test:rolefit:desktop
npm run build:rolefit:desktop:package
npm run test:desktop:package-layout --workspace apps/role-fit-ai
npm run package:rolefit:desktop
npm run test:rolefit:desktop:packaged
npm run make:rolefit:desktop
npm run test:desktop:windows-installer --workspace apps/role-fit-ai -- --installer=.forge/release/RoleFit-X.Y.Z-windows-x64.exe
npm run test:rolefit:release
```

The Electron process smoke is not part of RoleFit's auto-discovered offline
evals. It must exercise the browser/companion boundary; loading the RoleFit React
app in a `BrowserWindow` is not an acceptable substitute. The smoke must render
the compact local companion and prove that `Open RoleFit` uses the system
browser. Package/make/smoke must run on the matching native target; do not claim
Windows runtime verification from a macOS-only run or vice versa.
