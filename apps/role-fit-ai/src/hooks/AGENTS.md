# RoleFit Hooks Guide

Applies to `apps/role-fit-ai/src/hooks/`. Hooks own product workflows and
browser-side effects; components render them and App composes them.

## Ownership

- `useJobIntake` owns Prepare's link/paste/extension intake, immediate local
  preview, Job analysis progress/retry, and compact Fit Assessment lifecycle. Its extension progress callback
  and first delivered-posting callback select Prepare before visible intake
  state changes; claim tokens and fresh-tab ownership remain transport
  concerns. The imported snapshot carries the complete editable Prepare brief,
  including benefits and extraction gaps, alongside the exact model-facing
  tailoring text. Job analysis and Fit Assessment settle independently in both
  directions — a local job-analysis fallback keeps a valid screening — and a fit
  retry or resume change must not rerun Job analysis. Matching provider/model/
  effort settings may use one combined request; different settings must commit
  Job analysis and dispatch Fit Assessment through its own stage configuration.
  Intake does not choose the
  resume: it calls `usePreparedResume` once per preparation and records the fit's
  provenance as content fingerprints of exactly what it sent. Combined and
  assessment-only results must pass through one private Fit Assessment outcome helper so
  ready/unavailable state and provenance cannot drift by entry path. URL, paste,
  extension delivery, and imported-posting Retry keep acquisition and recovery
  copy local but share one private post-acquisition coordinator for duplicate
  checks, preview, prepared-resume resolution, analysis/fallback, snapshot
  commit, and fit settlement. While update mode owns an explicit record, source
  typing remains a non-writing draft: the coordinator compares the locally
  extracted candidate before duplicate review or provider analysis. Same-posting
  corrections retain the id; a materially different source pauses for Keep the
  current posting / Start a new preparation / Cancel, and only the explicit new
  choice detaches the record. The same guard asks before discarding unsaved
  Answers; declining an extension or Retry payload settles the card as failed,
  because that payload lives only here and the card shows Retry only for
  failed. A run whose request is still current but whose preparation owner
  changed (a first Answers Save links the record) settles the same way instead
  of returning silently, which would leave the card running and Answers locked.
  Opening a tracked application hydrates the same retained prepared-job
  receipt. Its compact saved assessment is historical — visible and
  reassessable, but never eligible to trigger automatic Polish — because tracker
  storage cannot reconstruct exact current-input provenance.
  Current-result provenance derives a structured job/resume/candidate-context/
  assessment-setup change list. An out-of-date state retains the timestamped
  snapshot for display as a previous assessment, while its non-ready status keeps
  it out of automation. Do not replace that receipt with a generic stale string.
- `useResumePolishPipeline` owns the one-request Resume Polish proposal, abort/retry,
  stale-request cancellation, and progress. It must not dispatch the Review
  provider or expose the retired Tailor/Review/Both selector. The opt-in edit
  review runs server-side inside that same request: the hook sends
  `reviewEdits: true` only when the setting is on, maps held-back edits once on
  arrival (ids included), and keeps the `resume-polish-review` usage receipt
  only for a run that reviewed. It stages flat-ID edits and outcome metadata
  without seeding or replacing the editor.
- `useResumeProposalDecisions` owns accept/edit/discard for the proposal's
  individual edits. It lives above the review list because the resulting resume
  only exists once every edit has a decision, and that is when the check runs;
  `outstanding` re-derives from the live document so an undo makes an edit
  pending again. Its proposal key includes run identity, outcome, target id, original text,
  replacement text, and reason, plus the review outcome and every held-back edit
  when a review ran. A changed key derives empty decisions during
  render and initializes keyed state only from the next user decision. Restore
  is decision state under that same key, never a change to the result, so it
  keeps earlier decisions, their Undo, and open edit drafts; Accept all never
  reaches an unrestored held-back edit. How an accepted edit lands
  (`applyTarget`, reorders first, each step reading the pre-batch document)
  and the dropped-term advisory after acceptance live in
  `src/lib/resumeProposalApply.ts`, shared with the MCP server's
  `apply_resume_edits`; the letter's equivalent is
  `src/lib/coverLetterTailoring.ts`, and the concern notices every stage sends
  are in `src/lib/sourceConcernNotices.ts`.
  For terminology preservation, a warned field may retain a term supported by
  both its original and current wording. An unrelated metric/quality warning
  must not erase that support; newly added uncertain terms do not count.
- `useDuplicateGuard` owns duplicate acknowledgments and pipeline/apply gates.
  A Prepare run's gates return their Link/Keep separate choice with the gate
  result, and `useJobIntake` passes it to the commit setter; only Polish and
  Apply/Skip gates, which judge the current prepared job, publish through
  `onRelationshipResolved`, including a choice remembered for that exact
  posting. So only a run's commit or one of those gates changes a fresh
  session's `pendingRelationship`: an unfinished run's choice reaches it only
  when such a gate reuses it for the same posting, a different posting starts
  from that run's own choice (none after a pre-analysis duplicate stop), and a
  same-posting re-prepare that resolved nothing keeps the current one. A fresh
  preparation's first Answers Save, which creates the record Apply otherwise
  would, reads that same remembered choice through `rememberedRelationship`
  (never prompting or publishing, and skipping its own Draft on a retry) and
  falls back to the committed relationship only when none is remembered.
- `useDuplicateScan` owns the Applications tab's tracker-wide duplicate
  clusters: it schedules the candidate-indexed scan after first paint (the
  `duplicateScan.ts` memo reuses unchanged pair verdicts), cancels a pending
  scan on unmount or a changed scan identity, and rehydrates the cached
  id-based result against the live applications array. It deliberately depends
  on the scan identity rather than the array, so per-keystroke notes edits
  cannot starve a pending scan. Clusters are never cached as records — the
  merge modal reads current status, dates, artifacts, and attachments.
- `useAiSettings` owns per-stage provider/model/effort preferences, the
  candidate-declared Profile, and Prepare's two variant eligibility pools,
  never API credentials. Startup, Reset and
  provider changes share `lib/stageSettings.ts` defaults; switching
  to a stage's recommended provider restores its recommended model and effort.
  Browser storage is a fail-open cache; `lib/workspacePreferencesSync.ts` makes the owner-only
  workspace preference file canonical across browsers/origins and reconciles
  live hook state after a startup/focus adoption or a visible stale-write rebase.
  Adoption keeps rendered edits still inside the 400 ms save debounce.
- `useAvailableProviders` owns the one same-origin provider-registry fetch and
  reconciliation lifecycle. It keeps the closed catalog metadata separate from
  configured/readiness state and must not silently select a paid replacement.
- `useWorkspaceResume`, `useApplyFlow`, `useApplications`, and
  `useApplicationFiles` own their local server/storage lifecycles.
  `useApplyFlow` consumes the shared readiness result used by both the floating
  Apply action and Prepare controls; it requires the prepared job and readiness only for
  included materials. It captures the Resume/Cover Letter Include selection
  before duplicate or download dialogs, permits either or both to be excluded,
  and leaves a previously saved excluded artifact untouched on a later update. Apply
  stores the complete editable prepared brief (including benefits) while
  Resume Polish receives the benefits-excluded model-facing projection. The captured
  posting remains immutable and separately persisted even when it initially
  matches that prepared projection.
  `useWorkspaceResume` may read actual saved resume documents to support
  Prepare's deterministic recommendation, but that decision stays session-only;
  its only persisted input is the Settings eligibility pool. It reads every variant through one
  batch request (`lib/baseResumeWorkspaceRepository.ts`), caches the result
  against a candidate revision (a failed read resolves no candidates and is
  never cached), and exposes a settled signal callers await
  instead of sampling `isWorkspaceBootstrapping` mid-flight. Metadata-only
  refreshes wait behind that one-shot settlement before claiming a load
  generation, so they cannot supersede startup document hydration. Authoritative
  workspace snapshots invalidate both the ranking key and the cached bytes,
  because a saved variant can change without changing its filename; automatic
  selection must also cancel before commit if the session becomes linked to an
  application of record.
- `usePreparedResume` owns the ONE prepared-resume resolution for a
  preparation. The ordering rules live in `lib/preparedResume.ts` — pure, so the
  hydration wait, the terminal states, and the adoption guards are executable in
  tests rather than only inspectable as source. Do not reintroduce a second
  selector or a post-preparation re-ranking effect for the resume. Options are
  filtered by the resume pool before any candidate read. Candidate bytes,
  ordered option metadata, the eligible set, and the numeric candidate revision
  must share one snapshot, and a pool change before the loader commits cancels
  the adoption. Read the live revision at resolution time so a same-filename
  overwrite invalidates an in-flight read; retry one changed snapshot, then
  retain current. The guarded loader returns the exact committed
  document receipt, failed adoption clears the recommendation, and cancellation
  clears both the recommendation and visible resolving flag.
- `usePreparedCoverLetter` owns Prepare's ONE saved-letter resolution after the
  prepared brief is current. It waits for workspace startup to finish, then
  adopts the sole eligible letter or ranks one option/candidate snapshot of the
  letters the cover-letter pool leaves eligible. The pool is a snapshot input,
  not a re-resolution trigger: changing it cancels a pending adoption but never
  re-resolves a settled preparation. Adoption
  keeps Prepare's output title (then following the adopted letterhead name per
  D085) and uses the editor's guarded loader; edits,
  application ownership, saves, manual intent, ties, and incomplete reads keep
  the current document. Its pending signal gates Cover Letter Polish and Apply.
- `useApplications` sends only mutation-named records, keeps optimistic updates
  serial, and reconciles successful own-write snapshots by id/revision so
  unchanged objects retain identity. Ordinary saves match by application id
  only. Same-posting records keep independent ids and use one atomic multi-row
  `jobPostingGroupId` mutation; manual destructive merge remains a separate
  operation. Concurrent refresh callers share one transaction and result; it
  drains the stable same-tab write tail and retries if a write starts during
  its read. Conflict snapshots remain fresh authoritative objects.
  `markGhosted` is one atomic multi-row write over `planGhostedMarks`
  (`lib/ghostedMarks.ts`): still-Applied/Interviewing records only, and a full
  timeline refuses the whole batch.
- `useAutoGhosting` owns opt-in automatic Ghosted marks (D092). A pass waits
  for a loaded tracker, no pending write, no visible tracker error, and 1.5 s of
  settled inputs, then takes the `rolefit:auto-ghosting` Web Lock, refreshes,
  re-derives each candidate, and sends one `markGhosted` dated each
  threshold's day. Under the lock it also rechecks the shared settings cache
  (a stale tab cannot write after another turned automation off), skips the
  record open in Application Detail, and re-runs at local midnight. An id sent
  once is never resent that session, so a failure or 409 cannot loop. Without
  `navigator.locks` it relies on the refresh alone; separate origins are not
  coordinated. `markGhosted` resolves to the count marked, or null on failure.
- `useApplyFlow` persists the latest completed Fit Assessment as an application
  receipt independently of material inclusion. A stale snapshot is still the
  latest completed assessment and must be saved; when the session has none,
  a later update preserves the existing application snapshot instead of clearing it.
  Its `isApplying` lifetime spans duplicate resolution, tracker confirmation,
  every included strict source save, and post-commit PDF exports. The narrower
  `applicationSavePending` lifetime ends after strict sources settle; App must
  use that narrower phase for unload protection so clean editors stay guarded
  during persistence but a saved application does not warn during recoverable
  PDF exports. Explicit per-document application uploads join that same guard
  until their request settles.
- `useApplicationDocumentSync` owns the two explicit per-document saves that
  follow an application-of-record id established by the preparation session.
  App owns the shared persistence receipt because Apply and these explicit saves
  both advance it; a new commit invalidates earlier evidence before writing.
  Saving is always user initiated; no effect may write a document into an
  application. Fresh work has no document target, while restored update work
  uses only its explicit id. A restored Skipped record without an application
  date remains job-only history and cannot accept resume, cover-letter, or
  additional application-document artifacts. A later-skipped application keeps
  its historical material but cannot change it until reactivated. Job URL or text matching
  must never infer that target. `useApplicationAnswers` owns per-preparation
  conversation state, question/revision binding, generation, cancellation and
  edits. Send and both Retry buttons (the tab's and the progress dock's) reach
  the provider only through `generate()`, which uses the Answers tab's resume
  and prepared-job gates and blocker order, with App's `resumeReady` (never the
  unowned bundled Starter) and its `jobPrepared` as `jobReady`: a source edit
  keeps the conversation but unprepares the job. Its `hasUnsavedAnswers` (and the live `hasUnsavedAnswersNow()`) count
  composer text, any unsaved revision, an in-flight request, and a failed or
  stopped latest turn that carries typed refinement or detail text (a bare
  failed question is not counted). App asks before the two paths that
  change the conversation key: a committed Prepare (once, at run start, in
  `confirmPreparedSourceReplacement`; that approval also covers a follow-on
  duplicate Open for the run) and opening a saved application. While Prepare is
  active `editBlocker` makes typing, answer edits, Refine, and Retry no-ops, so
  nothing new appears after the ask; Save and Stop stay.
  Only explicit Save calls the injected persistence callback;
  `useApplications.saveApplicationAnswer` owns serialized, revision-checked
  saves. First Save uses a stable per-preparation Draft ID; the captured target
  survives navigation and completion never relinks a different preparation.
  Each message's `facts` is the one in-memory owner of its question's user
  facts (Add a detail text only): Save attaches them as `userFacts`, Reopen
  restores exactly that revision's facts, and a generation response carrying
  `userFacts` is rejected, so answer text, model follow-ups and refinement
  instructions never become facts. A revision with a follow-up (`clarification`)
  defaults the composer to Add a detail even beside draft text, because the
  reply is the missing evidence; `refine()` with an instruction (a chip) or an
  explicit `"refinement"` mode (Refine this answer) is always a refinement.
  `useApplicationFiles` refreshes before each queued mutation and sends both
  the row and tracker revisions. `useApplications` adopts the returned row
  only against that exact confirmed snapshot with no optimistic edit or GET
  in flight. A conflict, missing revision, or race requires a fresh read. Saved-state comparison
  includes the complete source fingerprint, so style-only edits remain
  retryable and updating one document never rewrites the other. Its pending
  state covers the complete file operation so modal close and browser unload
  cannot interrupt a document commit silently.
- `useResumeEditor` is a RoleFit adapter over the shared editor hook; keep
  reusable history/reducer behavior in `@typeset/editor`. Its `seedData(data,
  { unsaved: true })` seeds a document that exists only in memory (an import),
  which counts as dirty until it is saved, marked clean, or replaced; every
  seed bumps `seedRevision`, and so does `markSaved(clean)`: base-resume Save
  keeps the document in place (no reseed), ends what was tied to its seed (an
  import review), and marks it clean only if it is unchanged since it was sent.
- `useResumeImport` owns one PDF import: local reading (lazily loaded pdf.js and
  `resume/pdfImport/`), the guarded commit through `useWorkspaceResume`, the
  review session, the explicit AI interpretation (abort, stale-result and
  edited-document guards, client re-validation), and Discard. The session lives
  only while the editor still holds the seed the import made, so saving,
  opening anything else, restoring a draft, or Discard end it without per-path
  wiring; a refusal shown inside a review ends with it. It never writes a
  workspace file or preference (the replaced variant's identity is detached in
  memory only), and resume text reaches a provider only from `interpret`.
  `__evals__/resume-import-lifecycle.mjs` drives the hook and pins App's Polish
  gates (the dock hides Retry during a review) and the workspace commit/restore
  seams.
- `useCoverLetterEditor` composes RoleFit's separate letter lifecycle while
  delegating file transport to `coverLetterWorkspaceRepository`, export and
  application-artifact construction to `coverLetterExport`, title/baseline
  state to `useCoverLetterDocumentIdentity`, and the exact one-snapshot
  lifecycle to `useCoverLetterPreTailorSnapshot`. Letter style keeps no undo
  history (`groupHistory` is a pass-through), so undoing a letter alignment
  gesture restores paragraph overrides but keeps the new default, a known gap.
  Saved opens and history
  restores claim one shared replacement generation after confirmation and may
  adopt only while the exact serialized document + title is unchanged. A
  workspace save captures its payload, title, baseline revision, source revision,
  active variant, intended target, and operation id. Workspace saves are
  invocation-order queued; all workspace mutations expose one pending boundary
  to conflicting save/open actions and evaluate ownership before publishing
  options/history/candidate revision. Only the exact live identity may become
  clean, clear recovery, or rebind the active variant; an older same-document
  completion may advance the baseline only if no newer persistence route has
  already advanced it. History, editing, layout,
  and PDF primitives remain in the shared packages. `useCoverLetter` owns deterministic
  preflight inputs, the single tailoring request, stale-response invalidation,
  one typed blocked-failure state, and one fingerprinted whole-document proposal
  — it never holds the live document. Validate blocked payloads at the loopback
  boundary; a semantic input change clears stale failure state, and only
  `acceptProposal` crosses into the editor and creates the exact
  pre-tailor snapshot; discarding a proposal performs no editor mutation, and a
  changed source letter, job, non-resume evidence, or polishing instruction marks
  it stale without conflating provider selection with document content. A later
  resume edit leaves the existing proposal reviewable with a warning
  that it was checked against the earlier resume; accepting a sibling Resume
  proposal must not dead-end the Cover Letter decision. Keep that
  request/proposal boundary in one coordinator:
  splitting its abort refs, fingerprints, and transitions across hooks would
  weaken the atomic transition; extract pure contracts into `lib/`. Restore
  follows the editor's exact snapshot lifetime. Accepted warning receipts survive
  later edits with an earlier-wording label and clear on source replacement;
  preserving concerns must not advertise an expired undo. Known Resume source
  warnings accompany Cover and answer requests and results.
- `useResumeExport` memoizes the strict editable source for recovery, workspace
  saves, downloads and application documents. A codec refusal keeps the editor
  usable, preserves the last recovery draft and blocks only writes that need
  the invalid source. Never replace it with an older snapshot.
- Both editors recover unsaved work the same way: `useAutosaveDraft` and
  `useCoverLetterAutosaveDraft` each own one document's debounced draft, over
  the shared rules in `lib/autosaveDraftStorage.ts` (same-tab recovery, live
  sibling isolation, 24-hour expiry). A fresh tab never adopts a closed tab's
  draft, and an extension import suppresses the receiving tab's old recovery
  prompt without deleting its entry. Otherwise a draft is cleared only where
  its own document becomes durable, and a restore seeds CLEAN so a crash right
  after it still has something to recover. Accepting a cover-letter proposal
  also keeps
  one exact in-memory pre-tailor `.cover` snapshot because the AI reseed clears editor
  history; its Restore expires on the next edit, open, or Polish and does not
  replace crash recovery or workspace variants/history.
- `useRestoredScroll` preserves each document tab's reading position across its
  unmount. It receives both the desktop editor scroller and the narrow stacked
  workbench scroller, then resolves the active owner from computed overflow at
  restore and cleanup; do not assume one element owns scrolling at every width.
- Every user-initiated load in that hook goes through its own `openDocument`
  rather than the shared `seedData`, so no open path can forget to fire
  `onOpenDocument` (the host's "put the caret in the new letter"). Applying a
  TAILORED result deliberately calls `seedData` directly: it is not an open.
  The resume side gets the same guarantee by wrapping `seed`/`seedData` in App
  before they reach `useWorkspaceResume`.

## Rules

- One state owner per workflow. Return state and intent-level actions; do not
  expose setters when a named action can preserve invariants.
- Keep document mutations fail-closed. Only accepted Resume Polish edits may
  enter the editor; Withheld is not a completed proposal. Prepare's deterministic brief is independently usable when
  Job analysis or compact Fit Assessment is unavailable. Preserve abort
  controllers, retry provenance, and stale-input guards inside the owner.
  The outer preparation request token is part of prepared-resume resolution;
  Stop, input replacement, restore, and cleanup invalidate both owners before
  adoption. Too-short and thrown-error exits after Fit starts must terminalize
  its visible state instead of leaving `running` without an active request.
- Store hot transient values in refs when they must survive async callbacks
  without driving presentation. Keep visible state serializable and explicit.
- Effects depend on stable primitive/derived signals, not freshly created
  objects. Use functional updates when based on prior state.
- Hooks do not render UI, read component internals, or own shared package
  layout. They may call deterministic helpers and local APIs.
- Surface classified user-safe errors. Never expose raw provider bodies, secret
  values, or private inputs in status text.
- Provider availability effects fetch shape-only state; they never request,
  cache, or infer API keys, account identity, executable paths, or raw CLI
  output.
- Automatic extension intake must await both the shared initial provider fetch
  and an authoritative applications snapshot; transient `loading` is not a
  terminal provider failure, and duplicate gates must never inspect the
  mount-time empty applications array. Provider readiness is a preflight
  signal, not semantic request input, so background readiness polls must not
  invalidate an already-running AI request.
- Automatic variant selection remains on Prepare. It may not replace unsaved
  document changes without an explicit user action. When multiple saved resume
  or cover-letter variants exist, compare their actual strict document contents
  with weighted prepared-job sections and auto-select a meaningful unique
  winner while the editor is clean and not application-owned. A tie or
  incomplete comparison keeps the current selection without inventing a
  recommendation. A sole eligible variant is adopted without ranking; variants
  the user unchecked in Settings are never read, ranked, or adopted. Cover-letter
  output-title changes remain recoverable but do not block saved-body adoption.
  An explicitly uploaded resume is authoritative even while clean and is never
  an automatic-adoption target. A successful automatic proposal run must not force the Resume tab;
  user-initiated Resume Polish retains its normal reveal behavior.
- Job analysis stale-input guards cover the job source, Fit Assessment setting,
  and both stages' AI settings. The selected resume is captured immediately
  before dispatch; later resume changes use the assessment-only request instead of
  cancelling or repeating Job analysis.
- Fit Assessment retains one normalized captured posting for combined Prepare,
  reassessment, provenance, and staleness. The editable displayed brief may
  keep changing, but it never silently replaces that screening source.
- Fit Assessment automation has independent Resume and Cover Letter switches plus
  categorical minimum verdict thresholds. Both switches default off; Resume
  defaults to Reasonable or better and Cover Letter to Strong only. `CHECK`
  remains eligible, only `BLOCKED` stops automatic Polish, and manual Polish
  remains available for every verdict and fit failure. Only the first assessment
  launched by Prepare carries automation eligibility; reassessment, retry,
  resume-change assessment, and restored history default to advisory-only even
  when their verdict clears a threshold. Reuse an unchanged ready fit instead of
  dispatching another provider request.
- Add a focused eval for durable sequencing, identity, or state-transition
  rules that can be tested without React/browser orchestration.

- `useApplicationReview` owns session-only receipts, exact request equality, generation/cancellation, and dependency freshness. Its input contains current included material text, never pending proposals or application answers. It has no Apply or persistence callbacks.
