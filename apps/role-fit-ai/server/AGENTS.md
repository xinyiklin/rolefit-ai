# RoleFit Server Guide

Applies to `apps/role-fit-ai/server/` and `server.ts`. Read `server/ai/AGENTS.md`
for provider, prompt, sanitizer, and review work.

## Ownership

- `server.ts` is the executable web-host adapter. Keep it thin: resolve the
  current app/workspace paths, call `startRoleFitServer`, and own process-signal
  shutdown.
- `server/runtime.ts` owns reusable composition: explicit standalone-only
  environment loading,
  Vite/static serving, security guards, explicit route dispatch, and the
  start/close lifecycle used by the local web entry and isolated probes. It must
  not listen or create storage merely because it was imported. Reusability does
  not make the full server a desktop companion protocol. Preview route renames
  replace their old dispatch paths; do not retain compatibility aliases.
  Handlers answer their own expected failures; route dispatch only backstops an
  unexpected throw with a generic 500 and a name-only log, never a crash.
- `http.ts` owns body/JSON/fetch utilities and request limits.
- `network.ts` owns SSRF-safe public-page fetching and redirect validation.
- `jobImport.ts` owns recognized job-source targets, fetch sequencing, caches,
  and import outcomes; `jobImportContent.ts` owns the pure HTML→text converter
  and exact-posting parsers. Both stay near 500–600 lines by design: splitting
  per source would scatter one shared selection contract.
- `workspace.ts` owns resume variants/history plus the serialized atomic
  storage primitives shared with `coverLetterWorkspace.ts`. Keep strict
  cover-letter storage separate from strict `.resume` storage and starter
  fallbacks. Workspace open, save, selection, and history restore accept only
  `.resume`; legacy text artifacts may remain recoverable on disk/backups but
  never become editor documents. A save or restore stages the replacement
  beside its target before the live file is archived into `.trash`, and puts
  the archived file back if the install fails (`replaceWorkspaceFile`), so a
  disk failure never leaves the live version only in history.
  Each kind exposes a bounded `/candidates` batch read beside its `/select`
  route: ranking saved variants needs several documents at once, and `/select`
  answers with a whole workspace snapshot under the workspace lock, so per-file
  reads cost N serialized snapshots before the first AI result. A batch reads
  only the requested files under ONE lock, returns nothing else, applies the
  same name guards, and SKIPS an unreadable or invalid document rather than
  failing — the client ranker treats a short candidate list as "no
  recommendation", while a 500 would leave Prepare with no selection at all.
  The per-request cap (`MAX_VARIANT_CANDIDATES_PER_REQUEST` in
  `src/lib/variantCandidateRequests.ts`) is shared with the client, which reads
  a larger eligible pool in consecutive capped requests; one failed request
  fails the whole read.
- `applications/` owns tracker persistence and routes. `schema.ts` validates the
  current record shape, `storage.ts` owns the serialized write queue,
  `reconcile.ts` applies sparse revision-checked mutations, and
  `routeSupport.ts` holds shared revision/rollback path mechanics and the
  restore/newer-workspace route gate; `trackerVersion.ts` owns the file's
  version and its migrations.
  File writes return the changed row and a usable tracker revision only for
  a matching `baseRevision` and a confirmed write. A stale tracker gets a null
  revision so it refreshes. The row's `baseUpdatedAt` check remains mandatory.
  `documentService.ts` owns the strict document file + tracker metadata
  transaction; the focused document, attachment, and tracker route modules own
  only their HTTP workflows. `commitService.ts` owns the atomic agent commit
  (record + editable sources, folder removed if the tracker write fails; a
  Draft carries no dates or documents and an Applied commit needs its resume,
  or its cover letter with `resumeNotRequested`;
  the tracker's duplicate matcher refuses unacknowledged matches under the
  lock; a dry run stops before any write, D100, D101, D105) and
  `statusService.ts` the server-side stage change, which shares the row menu's
  `stageMenuMoveAllowed` and `withStatusChange` and saves a first submission's
  documents (validated by the commit's `commitDocuments` and
  `submittedDocumentsIssue`) and optional `resumeUsed` with the stage,
  restoring the files if the tracker write fails (D101, D103, D105). A
  same-stage request changes nothing (the safe retry after a lost reply) but
  still validates its date and refuses a document the record has not saved,
  and a stage move never invents
  `appliedAt`: only a first submission from Draft or a job-only Skip is dated
  when written; `updateService.ts` owns the agent's
  field-level record repair (job snapshot, notes, `resumeUsed`, and a
  document a submitted record lacks, never a replacement; exact-as-sent like
  the commit, and a resent saved update is a no-op, D103); `answerService.ts` owns
  answer stamping for both the commit and the later-answers append, and
  `eventService.ts` logs timeline entries through the Log buttons'
  `withEntrySaved` (D094). The
  commit validates through `strictApplicationIssues`, which reports the
  sanitizer's refusal reasons and every sent value it would store differently;
  keep new sanitizer refusals named through its `problems` list rather than
  adding a second validator. `documents.ts` owns per-file validation rules.
  Each document slot stores either strict editable source or an explicitly
  uploaded PDF. Additional uploads are validated by extension + magic bytes
  and capped per application. Only the same original name (ignoring case, at
  most the label's 120 characters) replaces an attachment; any other name that
  folds to a taken stored name gets the first free `-2`, `-3`, ... variant.
  Notes and interview preparation past `APPLICATION_NOTES_MAX_LENGTH`, and
  more than `APPLICATION_CONTACTS_MAX` non-blank contacts or a contact field
  past `APPLICATION_CONTACT_FIELD_MAX_LENGTH`, are refused, never clipped or
  dropped. Every byte served back is a download (narrow content
  type, `nosniff`, no inline render).
  Draft and skipped records cannot mutate document packets; either may retain
  application answers:
  every document and attachment mutation must pass the shared
  `routeSupport.ts` guard before any file I/O.
  Stage history (`shared/applicationStageHistoryContract.ts`) validates
  strictly and refuses the whole record on any bad entry; Drafts and job-only
  Skipped records carry none. `reconcile.ts` refuses a stage change on a record
  with `appliedAt` unless the upsert adds a new stage entry naming the new
  stage, and refuses an upsert that drops a submitted record's `appliedAt`
  (which would disarm that guard), so every write path keeps history honest.
  It also refuses moving an undated record that holds documents to Skipped
  (`skipDropsDocuments`), since a job-only Skipped record keeps none.
  Draft has no `appliedAt` and remains outside submitted metrics. Explicit answer
  saves create or update one revision-checked Draft; Apply/Skip promote that same
  ID. Enriched Q+A revisions use `shared/applicationAnswerStorage.ts` across
  browser, server and backup validation (shape only on load; reconcile verifies
  a new revision's count receipt); legacy pairs keep unknown provenance. A
  revision may carry `userFacts` (`provenance: "user-declared"`, 1-20 facts
  within the request's explicit-fact limits, checked by the shared
  `answerFactsWithinLimits`); it is immutable like the rest of the revision, and
  a build without the field rejects any tracker or backup that holds it.
- `extension/` owns extension-origin routes and inbox handoff.
- The provider-connections boundary owns the validated in-memory companion
  snapshot, managed API-credential resolution, and the shape-only same-origin
  provider registry. Secrets never enter an HTTP response or persistent server
  storage.
- `ai/` owns all provider calls and AI response contracts.

## Rules

- Bind loopback by default; preserve Host/CSRF checks for `localhost`,
  `127.0.0.1`, and `[::1]`. When an extension route carries `Origin`, accept
  only a syntactically valid exact extension Origin and reflect only that
  Origin; analyze/import additionally require an exact configured
  `EXTENSION_ALLOWED_ORIGINS` entry. Status is the content-free same-port service
  marker. Privileged extension-page GETs may omit `Origin`; only that absent-
  Origin GET may read the marker with `paired: false`, while an explicit invalid
  Origin and an origin-less preflight stay rejected. A valid extension Origin
  may read its paired boolean, and status must never enqueue pairing. The exact-
  Origin pairing POST remains authoritative before analyze/import. An extension
  scheme is not an identity; an unset/invalid allowlist rejects every
  analyze/import request. A syntactically valid extension origin may enqueue
  only a bounded, expiring pairing request; that route exposes no tracker/import
  data and requires explicit companion approval before the origin enters the
  allowlist. Never admit another installed extension, arbitrary web Origins, a
  malformed Origin, an absent Origin beyond the content-free status GET
  exception, or wildcard CORS.
- The ordinary Host/Origin guard covers every non-extension request, app files
  included; it is a browser CSRF/DNS-rebinding boundary, not authentication for
  native clients. In development Vite serves the app root, which holds the
  workspace, with CORS off and the workspace directory denied
  (`developmentViteConfig`). Do not add broad web CORS, bearer handling, or
  public Electron-management routes to this runtime. The provider companion may
  start or compatibly reuse this server, but the browser still reaches it only
  through the existing same-origin application. A read-only `/api/providers`
  route may expose closed provider ids and configured/readiness/auth-state
  enums only; it is not a vault API.
- The development watcher (`developmentViteConfig`) covers only `src/`,
  `shared/`, the client's root files, and the `packages/*` modules it loads,
  never the workspace, its restore backups, build output, or `public/`: every
  `fs.watch` blocks the event loop, and watching the whole root (about 4,400
  paths) froze the companion-owned server for seconds after startup, past the
  companion's 750 ms health probe. A new client folder or root file joins the
  allowlist; a file added to or removed from `public/` is served only after a
  restart. Vite also turns on its console forwarding when it detects an AI
  agent's environment, which the companion-owned server does not inherit, so in
  an agent-run desktop smoke the two development phases re-optimize
  dependencies under different cache keys.
- Accept managed provider credentials only through a versioned, bounded private
  parent/child message from the Electron process that created this server.
  Validate and atomically replace the complete snapshot, keep decrypted values
  in memory only, and clear them on replacement/shutdown. Never inject vault
  data into a reused listener or carry it through environment, argv, HTTP, or
  logs.
- The Electron utility entry must install an empty authoritative snapshot before
  listening and call the runtime with local `.env` loading disabled. A server
  launched independently may retain the documented `.env` fallback.
- Keep immutable application assets (`appRoot`) separate from mutable personal
  storage (`workspaceDir`). Hosts must pass both paths explicitly; server
  modules must not recover either path from a launcher's working directory.
- Keep `/api/health` content-free and stable enough for local compatibility
  probes. Its version/mode/workspace fingerprint and closed
  `companion|standalone` launch kind are not secret; they must never be treated
  as browser pairing/authorization or as authority for privileged Electron
  IPC. Only the live private utility-process handle proves ownership.
- Validate request boundaries, cap bodies, and return stable user-safe JSON.
  A file-system error's own text names absolute paths. Base-resume select,
  candidates, and removal (DELETE) and cover-letter save, select, and
  candidates answer it through `sendWorkspaceRouteError` (500, fixed text,
  code-only log) and keep their validation messages as 400s. Base-resume save
  and both history-restore routes answer with their own fixed-text 400.
- Keep file operations inside the configured RoleFit workspace. Defend against
  traversal, unsafe names, malformed JSON, and oversized data.
- Never log keys, prompts, raw resumes/jobs, provider bodies, or broad envs.
  Browser requests select a provider/model/effort but never carry a managed
  API key; `.env` keys remain an explicit standalone/headless fallback.
- Keep extension claim tokens as inbox-routing values only. They must never
  authorize companion IPC or CLI status/sign-in actions. Only bounded pending
  origin requests may surface in the companion; posting, tracker, claim-token,
  resume, and provider payloads must not cross that boundary.
- Do not import React-bearing editor modules from the Node server. Import only
  React-free engine/domain subpaths.
- Keep storage mutation serialized/atomic where concurrent tabs or routes can
  race. Application writes must reject duplicate ids, preserve the latest
  server copy of unmutated rows, and require each changed row's pre-edit
  `updatedAt`; return the current snapshot on a same-row `409` conflict rather
  than retrying or overwriting. Posting relationships update every affected
  `jobPostingGroupId` in one sparse mutation batch; a conflict must reject the
  whole relationship. Require canonical ISO creation/update revisions, reject
  lossy or retired tracker shapes, and advance an existing row's `updatedAt`
  monotonically. Preserve recoverable history/trash behavior.
- Treat corrupt application JSON and malformed strict `.resume` content as
  visible fail-closed errors. Never erase, reseed, or guess over corrupt user
  data. An unreadable saved default resume is an error on the workspace
  snapshot's `baseResume`, never a failed snapshot, so its variants, history,
  and cover letters stay reachable. The one lenient read is the tracker list
  route (D103): `readApplicationsSnapshot(dir, { allowInvalid: true })` serves
  the canonical records and names the invalid ones without their values; every
  other read and every write refuses while any record is invalid, so nothing
  can drop it. Tracker format changes go through `applications/trackerVersion.ts`
  (D095): a file without `schemaVersion` is version 0, each version step has one
  migration with a fixture, a migrated file is validated strictly and rewritten
  once at the current version, and a legacy shape inside a current-version file
  fails closed. A record carrying both skip-reason shapes is invalid. A tracker
  or preferences file above the supported version raises `WorkspaceNewerError`
  before its contents are read; routes answer `423 workspace-newer` (tracker
  routes through `workspaceGateHandled`) and never write it. Every
  tracker-dependent service reads the tracker under its lock before any file
  I/O, which is what makes that refusal happen before a document folder is
  touched; keep that order. The full contract is in
  `apps/role-fit-ai/docs/engineering/workspace-backup.md#schema-versions-and-newer-files`.
- Server changes require the server TypeScript gate and focused route/eval.
  Lifecycle/listener probes are explicit tests rather than auto-discovered
  offline evals because their loopback bind may require environment permission.
  Restart the running RoleFit process when server module loading would stay
  stale.
