# RoleFit Agent Guide

Applies to `apps/role-fit-ai/`. Follow the repository root `AGENTS.md` first.
RoleFit is the local-first resume-tailoring host over shared
`@typeset/engine` and `@typeset/editor` packages. It adds a loopback Node
server, AI workflow, local workspace/tracker, and browser extension; it does not
own a second resume model, editor, layout engine, or PDF implementation.

## Guidance map

- `README.md` — product setup, providers, extension, workspace, and app layout.
- `PRODUCT.md` — RoleFit behavior, workflow, and trust contract; its
  `#fit-assessment-user-contract` section owns verdict and eligibility behavior.
- `DESIGN.md` — workspace visual system (light/dark tokens), assessment-layer separation, and
  host/shared styling boundary.
- `docs/engineering/ui-principles.md` — host UI and responsive behavior.
- `docs/engineering/ai-server.md` — broad AI/server request and trust boundaries.
- `server/ai/README.md` — canonical Fit Assessment prompt, grounding, request,
  response, provider, and provenance behavior.
- `docs/engineering/testing.md` — RoleFit-focused verification.
- `docs/engineering/desktop-architecture-plan.md` — companion trust boundary,
  local settings, provider registry, and lifecycle phases.
- `docs/engineering/distribution-cloud-plan.md` — native artifact matrix,
  signing/release contract, and deferred hosted work.
- root `docs/{architecture,development,git-workflow}.md` — monorepo ownership,
  commands, and repository workflow.
- `src/AGENTS.md` — client orchestration and shared-package integration.
- `src/hooks/AGENTS.md` — cohesive workflow/state hooks.
- `src/sections/AGENTS.md` — RoleFit UI composition and reusable host controls.
- `server/AGENTS.md` — local server, workspace, job preparation, applications, and
  extension route boundaries.
- `server/ai/AGENTS.md` — provider, prompt, sanitizer, review, and eval rules.
- `extension/AGENTS.md` — MV3 popup and local bridge contract.
- root/package guides — shared engine/editor behavior. Read those before
  changing a package or shared control.

## Content and evidence policy

Follow [PRODUCT.md's warning policy](PRODUCT.md#content-and-evidence-warning-policy)
for RoleFit generation and assessment surfaces. Job analysis is the exception:
structured JD extraction uses basic response validation, without post-extraction
fact checks or evidence warnings. Preserve otherwise usable output,
show warnings before acceptance, and keep current actions enabled without added
evidence, dismissal, or confirmation. Acceptance is not verification. Retain
truthful prompts and technical protections; an unknown citation can be
unconfirmed feedback, but an invalid mutation target cannot authorize an edit.

## Product and safety invariants

- Resume/job data and provider credentials are sensitive. Never print or log
  raw resumes, job descriptions, prompts, provider bodies, API keys, or broad
  environments without explicit local-debug authorization.
- Managed API keys are write-only from the companion renderer, encrypted with
  Electron `safeStorage`, persisted only as encrypted bytes beneath Electron
  `userData`, and delivered only in memory to a companion-owned server. Never
  put them in browser storage, HTTP, argv, environment variables, status
  responses, or logs. `.env` remains an explicit standalone/headless fallback.
- The browser lists only providers explicitly added through the companion.
  Configured-but-unready providers remain visible with reconnect guidance; a
  missing provider must never trigger a silent fallback to a paid provider.
- Provider readiness must not overclaim authentication: managed-login CLIs
  (`claude-cli`, `codex-cli`) are request-eligible only when installed, added,
  and their own status probe reports them signed in. Antigravity CLI
  (`antigravity-cli`, `agy`, restored in D108) has no side-effect-free local
  auth-status command, so it uses `manual-login` (`Ready to verify`,
  `authState: "unknown"`) once installed and added, while `agy` itself enforces
  Google sign-in on request.
- Generation prompts must forbid invented employers, dates, metrics, education,
  tools, experience, and outcomes, and ask for finished text without drafting
  placeholders. Missing facts and questionable output become visible warnings
  under this policy, including in application answers; do not certify
  user-accepted text as grounded.
- Fit Assessment changes must preserve the user contract in `PRODUCT.md`, the
  technical contract in `server/ai/README.md`, and the executable
  `FIT_ASSESSMENT_RULES` in `server/ai/fitAssessment.ts`. Do not add numeric scoring,
  a visible or persisted requirement ledger, a server-derived fallback verdict, tracker
  application-priority fields, or a second assessment path.
- Normal Resume Polish is one generation request, never Tailor followed by Review.
  With the opt-in Settings > Guidance review on (default off), the same
  `/api/resume-polish` request adds exactly one keep/drop review dispatch on the
  Resume Polish provider, model, and effort over the sanitized changes. It can
  only hold edits back (shown collapsed with a reason and Restore), never
  rewrite, add, or retarget one, and any review failure other than Stop fails
  open to the full proposal with a note. It uses flat server-owned target IDs
  and returns Proposal, No changes, or Withheld. Mutation fields validate strictly; malformed optional feedback is
  dropped locally without invalidating safe edits. Identity, contact,
  education, standard-entry role/employer/subtitle/date fields, and omitted
  sections and Skills category labels stay locked; only bullets, actual
  Skills lists, two new-bullet slots per in-scope standard entry with
  linked Profile text, and the bullet order of in-scope standard entries are
  proposal targets. A standard-entry bullet may be removed (never an entry's
  last bullet) or rewritten, not both; an entry may be reordered or lose
  bullets, not both. The live resume changes only through explicit Accept
  all, a group's Accept, Accept, or edited acceptance, and Undo on a settled
  row restores exactly the text that row replaced, removes exactly the bullet
  an accepted addition inserted, restores a removed bullet in place, or
  restores a reordered entry's original order. Category substitutions and job-only skill insertions remain reviewable with
  warnings; invalid targets remain blocked. Supported job terminology loss is a
  separate advisory derived from actual acceptance and the current document.
  When all editable targets do
  not fit the prompt budget, material and job-relevant targets win without
  prefix-order bias; only sent targets may be changed, and the rail states the
  omitted count quietly.
- **Polish is one browser request per document proposal**, and one provider
  request except for the opt-in Resume Polish review above. Both documents use
  the shared Ready to Polish, Polishing and validating, Proposal ready, and
  Reviewing proposal vocabulary; the review adds no stage or vocabulary. Before returning its JSON proposal, the model
  silently audits evidence, claims, identifiers, and output shape. The selected
  reasoning effort controls provider reasoning and the breadth of that internal
  audit; no audit notes are exposed as a separate workflow.
- Prepare publishes its deterministic local brief before provider work. A Job
  analysis or Fit Assessment failure leaves that brief editable and manual Polish
  available; invalid Fit Assessment output never invalidates valid Job analysis.
  An AI response is a brief only when it carries duties, qualifications, or
  technologies; domain or seniority labels alone keep the local brief. Both
  analyzers render the brief through one assembler (`src/lib/jobExtract.ts`)
  with a 9,000-character cap that budgets whole items across the long lists
  (required first, round-robin) rather than slicing the text, so a long duties
  list never drops the qualifications or tech stack and no item is cut.
  The brief keeps every item at any count (a raw posting still yields at most
  12 benefits); the title, Role context, and the tech, seniority, and domain
  lists sit outside that budget, so a very long one of them can crowd out the
  long lists. Prepare counts every brief item the budget leaves
  out and says so under the brief instead of dropping it silently.
  Fit Assessment owns an independent provider/model/reasoning configuration;
  Prepare may combine it with Job analysis only when both resolved request
  configurations match exactly, otherwise it dispatches assessment-only after
  committing the brief. Fit's normalized input limits are checked before any
  dispatch; an oversized posting or resume reports the limit without a call
  while Job analysis still runs.
  Resume Polish failure or Withheld leaves the document unchanged.
- URL and paste preparation remain enabled without a ready Job analysis
  provider. They commit the deterministic brief and explain that connecting a
  provider can improve it; Fit Assessment remains unavailable when its own
  provider cannot run, and Polish retains its existing provider gate.
- Duplicate checks gate the pipeline before and after Job analysis. Exact saved
  applications or decisions offer a new linked preparation or opening the
  existing record; high/possible matches require an explicit Link or Keep
  separate choice. Cancel means no downstream request,
  and the choice is acknowledged for that job target. Normal Apply/Skip paths
  never call destructive merge or use a match as their write target.
- Posting groups are presentation and relationship metadata, never collapsed
  tracker identity. Every decision or attempt keeps its own row, status, dates,
  notes, and documents. Unlinking is an atomic non-destructive group mutation;
  merging remains separately confirmed and destructive. A job-only Skipped
  decision (no `appliedAt`) counts as reviewed history but never as a
  submitted-application metric or calendar submission event; an application
  later marked Skipped keeps its original submission in both. No Skipped record
  counts toward follow-up hygiene.
- Resume PDF import (`PRODUCT.md#resume-pdf-import`) reconstructs and never
  improves: every source character is placed, listed as Not placed, or consumed
  as structure, or the import is refused; no workspace file is written until
  the user saves; Polish is unavailable during review. Its optional AI
  interpretation runs only on the user's click and returns piece references,
  never text; see `server/ai/AGENTS.md`.
- Keep the server loopback-only by default. `HOST=0.0.0.0` exposes an
  unauthenticated local tool to the LAN and is never acceptable on an untrusted
  or public network.
- Keep personal artifacts inside the host-supplied runtime workspace. Source
  development uses ignored `workspace/`, with resume variants in `resumes/`
  and cover-letter variants in `cover-letters/`; never commit its contents
  except the instructional README. Packaged runs use
  `app.getPath("userData")/workspace/` outside the application bundle.

## App ownership

RoleFit owns:

- `server.ts` and `server/`: local HTTP/Vite composition, provider calls, safe
  job preparation, workspace/application persistence, and extension routes;
- `src/hooks/`: RoleFit workflow state and effects;
- `src/sections/`: the brand masthead and floating Apply action, read-only Sessions/Settings studio-rail
  utilities, first/default Prepare intake, studio navigation and tabs, tracker,
  materials, proposal rails, reusable AI workflow progress,
  dialogs, and host
  composition;
- `src/sections/editor/RoleFitEditorOverlay.tsx`: the section-scope and review
  overlay injected into the shared editor;
- `src/lib/` and `src/resume/`: RoleFit-only job, workflow, evidence, and
  deterministic mechanical analysis helpers;
- `extension/`: a vanilla MV3 client of the local extension API.
- `mcp/`: the local stdio MCP server, a client of the loopback routes that
  never reads or writes the workspace itself (D094, D101); its AI-stage tools
  send the browser's request for each stage and save nothing (D102), and
  `render_pdf` renders with the engine and writes only to the agent's named
  path, never inside the workspace (D103).
- `desktop/`: the compact five-provider manager, encrypted API-key vault,
  provider-owned CLI setup, private owned-server credential bridge, and local
  server lifecycle. It never owns the Drafting Desk or personal workspace.
- `landing/`: the isolated static product/download site. It may read public
  GitHub release metadata but never bundles the Drafting Desk, calls loopback,
  detects an installation, or receives local data.

RoleFit consumes, but does not fork:

- `@typeset/engine`: canonical resume model, constrained cover-letter adapter,
  strict `.resume`/`.cover` codecs, layout, fonts, DOM/print, and PDF;
- `@typeset/editor`: document/history/style hooks, direct editor, toolbars,
  popovers, and shared editor styles.

If behavior belongs to both apps, evaluate the package contract using root
`docs/architecture.md`. If it carries RoleFit provider, tracker, job, review,
or workspace state, keep it here and expose the smallest host seam instead.

## Maintainability and reuse

- Keep `App.tsx` as composition. New workflow state belongs in a focused hook;
  deterministic transforms belong in `src/lib/` or `src/resume/`; reusable
  presentation belongs in a focused section component.
- One hook owns one cohesive async/state lifecycle. Do not split ownership of
  the same progress, abort, retry, or persistence state between App and a hook.
- Prepare is the sole job-intake surface. Extension progress/delivery must
  select it before updating visible intake state; URL and pasted-text fallbacks
  remain there, never in masthead chrome or a second menu. Keep its complete
  brief editable: tracked job facts through one role context, responsibilities,
  required and preferred qualifications, technical keywords, seniority and
  domain signals, benefits, plus deterministic extraction gaps.
- Prepare is state-shaped: before preparation, one centered Source panel shows
  the link and posting fields together and no empty downstream scaffolds; afterward,
  the editable brief leads beside one Application rail containing both material
  choices, readiness, the saved-application summary, and the session-derived
  primary action.
- Resume and Cover Letter use one material-card contract on Prepare: Include
  toggle, variant selector, readiness, and document-specific actions. Resume
  defaults included and Cover Letter defaults excluded; starting Polish for a
  document, manually or through its enabled automatic proposal, turns on only
  that document's Include toggle. Do not label either card optional.
- The floating Apply action and Prepare primary controls share one handler, readiness model, and
  action descriptor. Fresh sessions say Apply; an explicitly restored submitted
  record says Update application, and a restored Skipped decision says Save job
  updates. Fresh Apply creates; restored work updates only the session's exact
  id while preserving its created/applied dates and stage.
  Fresh preparation's quiet secondary action is labeled Skip & save job so its
  persistence is explicit without implying that an application was saved.
  Job matching may warn or relate records but never selects the write target.
  Require the current prepared job and readiness only for included materials,
  while allowing either or both to be excluded. A later update must not delete or
  replace a previously saved artifact whose card is excluded.
- The Apply download prompt covers every included, exportable material, not the
  resume alone, except that Update application skips a document already matching
  the copy saved on that application; its primary action names the PDF or PDFs
  it downloads. Resume and cover letter stay two separate PDFs — ATS uploads are
  per-document and a merged file breaks resume parsing. Each document owns one
  row carrying its own checkbox and its own editable name; the letter's name is
  seeded from the resume's through `swapDocumentTitleKind`, so the pair matches
  by default and never stacks a second kind suffix, and stays independently
  editable. Downloads run sequentially. A failed export never undoes the applied
  state or the other download; because Apply has already navigated away from
  each editor's status surface, the export helpers report success back and the
  Apply status names which PDF failed. Apply is synchronously single-flight from
  duplicate resolution through a direct commit and again through every selected
  post-commit export; the pre-commit naming prompt remains interactive.
- Extension intake requests AI-backed Job analysis on Prepare. Its local brief
  remains usable when that request fails. Automatic Polish follows only the
  Settings switches and thresholds, exactly as for a linked or pasted posting;
  the extension has no automation control of its own.
- **Which resume a preparation speaks for has exactly ONE owner**
  (`usePreparedResume` over the pure rules in `lib/preparedResume.ts`). It runs
  once per preparation, after the deterministic local job analysis and before
  the combined provider request, and it is the sole source for Fit Assessment, the
  editor's loaded document, Prepare's recommendation note, and automatic
  proposals. Do not add a second selector: a pre-fit picker plus a post-Prepare
  ranking effect is what made Fit Assessment describe one resume while the editor
  held another. Its terminal states are: a real current document is
  authoritative; exactly one eligible saved variant is adopted; several eligible
  variants rank and a meaningful unique winner is adopted; otherwise no resume
  resolves. Ranking
  uses the LOCAL brief (the ranker weights section headings the raw posting does
  not have) while the provider still receives the raw posting. **"The workspace
  is still loading" is never "no resume"** — resolution awaits hydration rather
  than sampling a boolean an extension import can observe mid-flight.
  Candidate reads and the ordered option metadata form one snapshot; retry once
  if that snapshot changes, then retain the current document rather than mixing
  generations. A successful adoption returns the guarded loader's committed
  document receipt, while a blocked/failed adoption clears its recommendation.
  Adoption still goes through the guarded workspace loader only while the editor
  is clean (a restored recovery draft counts as unsaved) and not
  application-owned; an explicit manual variant choice
  synchronously preempts it; while an included variant is resolving or loading,
  preparation remains busy and Apply or another Polish action cannot start. A
  clean explicit upload is authoritative and never replaced automatically.
  Stop, source-input replacement, application restore, and component cleanup
  invalidate both the outer preparation and this resolver before adoption or
  Fit `running` can publish. Every terminal preparation path that entered Fit
  `running` must settle it to ready or unavailable. A
  tie or incomplete comparison returns no recommendation and keeps the current
  selection. Cover letters resolve independently after Prepare: wait for
  workspace startup, adopt the sole eligible letter or a meaningful
  unique winner, and keep Prepare's output title (which then follows the
  adopted letterhead name, D085). Body/style edits,
  application ownership, saves, and manual selection still block replacement.
  The only persisted input to either choice is the Settings > Automation
  eligibility pool (`excludedResumeVariants` / `excludedCoverLetterVariants`
  file-name exclusions in workspace preferences; absent means every saved
  variant is eligible and a newly saved name is eligible). Each resolver filters
  its options by that pool before any candidate read, counts only eligible
  variants for its terminal states, and includes the eligible set in its
  snapshot so a pool change cancels a pending adoption; a pool change never
  re-resolves a settled preparation. Do not add other persisted variant
  metadata, metadata inside `.resume`/`.cover`, or a second selector.
- Proposal decisions are keyed by proposal run and outcome plus each target's id,
  kind, original text, proposed text, bullet orders, and reason. A mismatched key derives an empty decision map
  without setting state during render; the first decision initializes the new
  key. A complete proposal payload forms its identity, so reused target ids
  cannot carry decisions into a new response.
- The document's ORIGIN (saved / uploaded / application / starter / blank) is
  explicit state. The bundled starter is sample content that passes every length
  test, so it never satisfies resume readiness, Fit Assessment, or an automatic
  proposal, and Prepare names it ("Starter template") instead of claiming there
  is no document. Saving it as a base resume is what makes it the applicant's.
- Combined Prepare and reassessment must use the same retained posting and
  exact exported rules block, while Job analysis and Fit Assessment sanitize in
  both directions. Assessment data remains in the shared Fit Assessment contract;
  Resume/Cover automation labels, ordering, and thresholds remain client-only
  in `autoPolishPolicy.ts`. Reassessment remains preparation-owned, always
  dispatches when requested, and stays available even when no resume resolved.
- Reuse `AiWorkflowProgress` for retryable AI operations and existing
  dialog/menu primitives for repeated interactions. Do not build parallel
  progress cards, modal shells, provider selectors, or status vocabularies.
- Keep host components declarative: values/callbacks in, UI out. Network,
  storage, and cross-tab effects stay in hooks or server modules.
- Keep client and server request types/conventions aligned. Validate unknown
  data at boundaries and preserve user-safe classified errors.
- Prefer small explicit interfaces over mode-heavy components. Extract only a
  stable responsibility, real duplication, a useful test seam, or volatile
  platform/provider behavior.
- Prompt wording is executable behavior. Prompt, grounding, sanitizer, or
  review-contract changes require adversarial probes and must not be treated as
  docs-only edits.

## Working method

Before editing:

1. Read root and app continuity plus the nearest scoped guide.
2. Read the affected product/design or engineering contract.
3. Trace callers, state owner, request/response shape, persistence, and shared
   package consumers.
4. Define fail/stop/retry behavior for any async workflow change.
5. Inspect the dirty tree and preserve unrelated work.

Pause before changing provider defaults, editable schema, API-key handling,
public exposure, destructive storage behavior, deploy shape, paid dependencies,
or remote writes.

## Commands and verification

Run from the repository root:

```bash
npm run dev:rolefit
npm run build:rolefit:landing
npm run build:rolefit
npm run build:rolefit:desktop
npm run make:rolefit:desktop
npm run test:rolefit:desktop:packaged
npm run check --workspace apps/role-fit-ai
npm test --workspace apps/role-fit-ai
npx tsc -p apps/role-fit-ai/tsconfig.server.json --noEmit
```

Standalone source development defaults to canonical port 5181. The installed
product is launched through the companion, which may persist another
numeric-loopback port. The materialized extension runtime config is only the
validated first-install seed; the extension's versioned `chrome.storage.local`
record owns the current port and saved storage wins. The companion shows and
copies the active numeric port so the user can save it in the popup's Settings
view after an app port change, with no extension reload. Reuse a compatible
bound listener rather than starting a second server.

- Client/type changes: RoleFit build, plus focused evals.
- Server/AI changes: server TypeScript gate, affected route/eval, and full app
  check when the contract is shared.
- Fit Assessment prompt, grounding, sanitizer, request, or lifecycle changes:
  `fit-assessment-probes.mjs`, `fit-assessment-consistency-contracts.mjs`,
  `ai-job-analysis-request-eval.mjs`, `fit-assessment-lifecycle.mjs`,
  `job-intake-entry-points.mjs`, and the full offline suite. Run the live
  synthetic consistency matrix only when provider behavior is in scope and the
  user authorizes provider calls.
- Shared engine/editor changes: follow root impact matrix and verify both apps.
- Material UI changes: follow RoleFit's flag-first visual-QA policy and report
  whether browser QA ran.
- Docs-only changes: verify local links, paths, commands, and stale references;
  runtime builds are not required unless the audit uncovers a code mismatch.

Record cross-workspace decisions in root `docs/decisions.md`, handoff state in
root `CONTINUITY.md`, and only RoleFit-specific operational detail in the app
ledger. Do not duplicate the same receipt.

## Git

Follow root `docs/git-workflow.md`. Work locally unless the user asks for git
actions. Never stage `.env`, generated outputs/fonts, resumes/PDFs, or private
workspace data. Stage exact paths in this frequently dirty worktree.

- Fit v7 leaves semantic judgment and the advisory verdict to the model. Return
  at most three matches and three gaps; do not add hidden requirement records,
  completeness gates, or deterministic verdict scoring. Check exact excerpts
  and focused explicit conflicts, displaying evidence concerns as unconfirmed
  findings under the warning policy. Insufficient job information has no verdict.
- Final application review is an explicit, independently configured read-only
  stage. It remains session-only and never gates Apply or includes application answers.
