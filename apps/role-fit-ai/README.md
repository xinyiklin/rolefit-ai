# RoleFit

RoleFit is a local-first workspace for preparing job applications. Import a
posting from the browser extension, a URL, or pasted text; choose a resume and
cover-letter variant; create a grounded resume proposal; review document
proposals; export the final files; and save the application record.

The desktop companion starts the loopback Node server, manages the five
supported providers, pairs the browser extension, and backs up the saved
workspace. Editing happens in the browser, while documents, tracker records,
and provider settings stay on this computer. RoleFit has no hosted account or
application-data service.

[Product site and companion downloads](https://rolefit.xinyiklin.com/)

Current desktop source version: **0.26.0** (preview).

[Content and evidence checks](PRODUCT.md#content-and-evidence-warning-policy)
keep otherwise usable output available with warnings before use. Accept, edit,
copy, save, export, and Apply remain available without acknowledging warnings.
Acceptance is your choice of wording, not factual verification; technical safety
and document-ownership checks still apply.

The default workflow is Prepare → Assess fit → Polish → Apply. Reassess fit at
any time after preparation without repeating Job analysis.

**Prepare** keeps the editable job brief beside one application rail: both
material cards, the fit assessment, readiness, optional final review, and Apply.

Final application review is a manual advisory check of current included documents,
with source-linked findings and explicit incomplete/stale states. Configure its
provider under Settings; it initially copies Fit settings once. It never accepts
proposals, changes files, or gates Apply. Content-poor postings now show
**Insufficient job information** without a negative candidate-fit verdict.

![RoleFit prepare workspace](docs/prepare.png)

The **resume editor** is the export page itself, with the document workflow
rail beside it:

![RoleFit resume workspace](docs/screenshot.png)

Entry context menus add/remove title and subtitle rows. Enter at the end of
Title right adds or focuses the subtitle; Backspace from Subtitle left removes
it only when both sides are empty. Undo restores a removed row. These choices
persist in `.resume`; older builds reject files containing removed rows.

The **cover-letter editor** keeps the source letter, job evidence, named
variants, proposal review, and final export page together:

![RoleFit cover-letter workspace](docs/cover-letter.png)

The on-disk **application tracker** includes a sortable, paginated table,
right-click actions, and a calendar for submissions, interviews, and follow-ups.
Each submitted application keeps a dated timeline of stage changes, interviews,
employer responses, and follow-ups sent. Applications quiet past a chosen
number of days (21 by default) are flagged **No response** and can be marked
**Ghosted** one at a time, in bulk from Analytics, or automatically (opt-in).
**Analytics** opens with the period's applications by stage, each against the
previous period, then application activity (weekly or monthly columns stacked
by stage, click one to list it) beside how many applications may be ghosted and
how long open ones have been quiet; the stage distribution (select a stage to
open those applications); and a Needs your attention list (bulk or per-row Mark
as Ghosted) beside upcoming interviews and follow-ups. Periods are 8, 12, or 26
weeks, or all time by month. Search
uses company, role/title, and posting ID with relevance-first results while
excluding descriptions and notes. Applications and Analytics show structured
loading placeholders while opening, respect reduced motion, and keep existing
content visible during refresh:

<table>
<tr>
<td width="50%"><img src="docs/applications-table.png" alt="Applications table with inspector"></td>
<td width="50%"><img src="docs/applications-menu.png" alt="Right-click row actions, including change stage"></td>
</tr>
<tr>
<td width="50%"><img src="docs/applications-calendar.png" alt="Calendar view with submissions and upcoming follow-ups"></td>
<td width="50%"><img src="docs/application-modal.png" alt="Application detail modal"></td>
</tr>
</table>

_Screenshots use fictitious demo workspace data and reflect the current browser UI._

The engine-painted page is the editor and source of truth: type directly in the
export layout, use its margin controls to add, remove, reorder, or scope
sections, and send review cards back to the exact field. Each editor is its own
preview. Resume and cover-letter pages share the deterministic layout engine
with their PDF exports, while strict `.resume` and `.cover` files preserve the
editable documents.

Long names, contacts, section titles and entry headings wrap within the document
margins. Header baselines remain stable while typing different letter shapes;
font, size and wrapping changes still reflow the page normally. The font menu
offers 30 bundled families; each loads only when a document uses it.

## Highlights

- **Resume input** — open a strict `.resume` document, start with a blank
  document and type or paste resume content directly into the editor, or
  **Import PDF**: a text-based PDF resume is read on this computer into an
  editable draft, with the original beside it and every uncertain or unplaced
  piece of text listed for review before you save it as a variant. No text is
  lost, added, or reworded; anything the importer cannot place is listed rather
  than dropped. An optional **Interpret with ‹provider›** step (one explicit click per
  request, using Settings > Models > Resume import) can rebuild the structure,
  but only by arranging the PDF's own text. Scanned PDFs, DOCX, and other
  formats are not imported.
- **Cover-letter workflow** — open a strict `.cover` document, or start with a
  blank/starter letter and type or paste your own prose. Press **Polish** once. RoleFit
  resolves the date, your name, the role, the company, the greeting, and the
  sign-off itself, and the model picks which of your experiences and personal
  notes this posting actually warrants. Bracketed text is treated as an
  instruction to the writer, never as something you wrote about yourself.
  Grounding and placeholder checks attach warnings on the server, then the letter
  appears beside the unchanged editor as a whole-document proposal, opening on a
  **Changes** view that marks what accepting would rewrite (the full letter is one
  click away). **Accept
  proposal** applies it atomically and enables **Restore previous** until the
  next edit; **Discard proposal** performs no document mutation. Content concerns
  remain beside the proposal without disabling acceptance. Only technically
  unusable output gets one repair attempt. Accepted warnings remain after
  editing, labelled as concerns about earlier wording. An
  unfinished Guidance prompt is ignored until completed, and worded durations
  such as “three years” are grounded like `3 years`. If the workflow rail is
  collapsed, its icon shows the bounded issue count. You
  need a prepared company and role. Missing private details, such as a referral
  or candidate name, are optional and do not gate a usable draft. Unsaved edits are kept in a
  recoverable draft and the letter is named like the resume
  (`Name_Company_Cover_Letter`), so both editors behave the same way. Selecting
  a saved cover-letter variant changes its contents without replacing that
  application output name, and both editor headers use the same
  `Role at Company` sublabel.
  A new letter starts with a new resume's page defaults and text sizes (D081),
  8 pt before each paragraph and an additional 8 pt before its date; Blank and
  Starter reset a letter style you set earlier (D084). Until renamed, each
  document's title follows its own name and the job's company, so typing a
  name retitles it (D085). With no saved letter, a new session opens the
  Starter, as the resume does (D086). Its Paragraph menu sets header
  and body alignment, and any bundled family is a menu away.
- **One Prepare workspace** — Prepare is the first/default studio page and the
  only place a job enters the current session. It leads Prepare / Draft / Track
  navigation in a full-height, collapsible rail headed by the RoleFit brand;
  the global Apply action floats at the workspace's bottom-right. The workspace
  follows the system's light or dark theme unless Settings > App > Appearance
  pins one; that choice stays in the browser, never in the workspace.
  The bottom studio rail places read-only Sessions immediately above Settings,
  outside the output tablist; its label/count condenses to an icon plus compact
  count/working state when the rail collapses, and its popover opens rightward
  within the viewport. The paired extension is the primary path; URL fetch and
  pasted text remain available there as fallbacks. Before preparation, the
  focused Source panel shows a job link and a posting box together with one
  Prepare button (typed text wins, else the link is fetched). Afterward it
  collapses above the complete editable job brief—tracked job facts, company
  context, responsibilities, required and preferred qualifications, technical
  keywords, seniority and domain signals, benefits, and any extraction gaps—while
  the Application rail keeps Resume, Cover Letter, Fit Assessment, readiness, and
  Apply together. A quiet **Skip & save job** action beneath Apply saves the
  prepared posting as **Skipped** with optional reasons (choose any) and a note,
  pre-checking or marking reasons from evidence already on the device; it does
  not record an application, sent documents, or additional application uploads
  and does not depend on material,
  Fit, or provider readiness. Fit Assessment is a reusable compact advisory for the selected resume,
  with four categorical verdicts, bounded matches and gaps, and a separate
  eligibility state. Each match shows the returned resume or Profile excerpt
  beneath the posting excerpt, with unconfirmed references labelled. The rubric prioritizes decision-critical responsibilities
  and core qualifications, preserves explicit evidence-source boundaries, ignores
  logistics or application-form noise when judging fit, and self-checks every
  evidence excerpt before the server checks source location. Fit leaves technology
  coverage and responsibility judgments to the model; unlocated citations or
  evidence conflicts produce warnings without replacing usable conclusions.
  Its behavior and verdict meanings live in the
  [Fit Assessment user contract](PRODUCT.md#fit-assessment-user-contract); provider,
  grounding, reassessment, and provenance details live in the
  [technical contract](server/ai/README.md#fit-assessment-technical-contract).
  Each material has an **Include** toggle and its
  own named variant selector. Resume starts included and Cover Letter starts excluded;
  included material must be ready before Apply, while either or both can be
  excluded. The captured posting remains unchanged behind **View** and
  **Prepare again**; Apply stores the complete corrected brief, while resume
  polishing continues to use the benefits-excluded projection.
- **Evidence-based variant recommendation** — when multiple eligible saved
  variants exist, Prepare compares the actual strict `.resume` and `.cover` contents with
  weighted role, requirement, responsibility, and technology signals from the
  prepared job. A meaningful unique winner is selected automatically for either
  document while its editor is clean and not application-owned. A tie or
  incomplete comparison keeps the current choice and makes no recommendation;
  unsaved work and an explicitly uploaded resume are never replaced. Resume candidate bytes and option metadata
  are resolved from one snapshot, with one retry if the saved option set changes
  or any saved candidate is overwritten mid-read—even under the same filename;
  a failed load keeps the current resume without advertising an unloaded winner.
  Settings > Automation **Prepare picks from** chooses which saved resumes and
  cover letters are eligible; unchecked ones are never picked automatically but
  still open by hand, and newly saved variants start eligible. Apart from that
  list, neither document persists variant metadata.
- **Job-link preparation** — paste a posting URL on Prepare and fetch the
  description: Workday-aware through CXS JSON, Ashby-aware through
  its public posting API (including Handshake's branded wrapper and embedded
  boards), with Greenhouse-wrapper resolution; Oracle, iCIMS, Dayforce,
  Workable, UKG, Microsoft Careers, and Rippling postings; structured JobPosting data; and a generic
  HTML→text fallback for other boards ([Supported job sites](#supported-job-sites)
  lists each). Each recognized source must yield the exact linked job; a
  missing posting or sign-in page fails with a prompt to paste or use the
  extension rather than importing unrelated text. The generic fallback accepts
  any readable page (see the known limits under the table). The configured Job analysis
  provider extracts the posting into structured fields and concise summaries.
  The server validates response shape and bounds; extraction has no additional
  fact checks or evidence-review warnings.
  A deterministic parser publishes a usable local brief immediately, so URL and
  paste preparation remain available even before a provider is configured. Job analysis
  can improve it, but provider failure leaves the local fields editable and does
  not block manual Polish. Fit Assessment has its own provider/model/effort
  setting. When that configuration exactly matches Job analysis, the same
  provider dispatch returns it as an independent optional subsection; otherwise
  the prepared brief commits before a separate assessment-only request, while
  Prepare remains active until that first assessment and its one-use automation
  decision settle. An
  invalid fit cannot invalidate valid job fields. The compact
  job brief keeps role context, responsibilities,
  requirements, preferred qualifications, and technical/domain signals while
  dropping ATS/navigation/marketing/legal furniture. Prepare separately keeps
  extracted benefits visible and editable without widening
  the resume-tailoring prompt. The link itself is kept only for pipeline
  tracking and is **never sent to the model**.
- **Paired browser extension (Chrome/Firefox)** — the unpacked extension can
  check whether a posting is already tracked and open it on Prepare in a fresh
  RoleFit tab. On first use it sends a bounded local access request; approve
  that exact browser origin once in the companion. The extension does not
  estimate fit locally; Fit Assessment runs in Prepare against the selected resume. See
  [Browser extension](#browser-extension).
- **Explicit five-provider setup** — the companion can add **Antigravity · CLI** (`agy`, serving Claude Sonnet/Opus and Gemini 4), **Claude · CLI** (Claude Code), **Claude · API**, **OpenAI · CLI** (Codex), and **OpenAI · API**. CLI paths use their provider-owned account sessions and API paths use a locally encrypted key; a Plan or per-vendor transport switch (Antigravity / CLI / API for Claude; CLI / API for OpenAI) rewrites the stages in one step. Settings > Models shows only providers the user explicitly added, keeps configured-but-unready providers visible with reconnect guidance, and never silently switches a stage to a paid provider.
- **One-pass Resume Polish (optional review pass)** — one provider operation proposes grounded edits
  through flat target IDs. Skills category labels are locked; actual skill lists
  remain editable. Unknown targets and unsafe/unusable mutations are rejected;
  unchanged edits are no-ops. Unsupported wording stays reviewable with a warning,
  and one concern does not erase usable siblings. Only bullets and Skills lists are mutable;
  Polish may also remove or reorder an entry's bullets and add up to two bullets
  from a Profile Background heading that names the entry. The review groups rows
  as Rewrite, Add, Remove, and Reorder; role, employer, subtitle, date, identity,
  contact, and education fields remain read-only evidence. Large resumes prioritize material, job-relevant
  fields inside the prompt budget, validate replies only against fields actually
  sent, and show how many editable fields were outside that pass. Unsupported
  ownership or wrong-entry attribution receives a warning. A separate advisory
  identifies actual accepted edits that remove the last supported important job
  term, while true aliases elsewhere preserve coverage. This is terminology
  assistance, not an ATS score or interview-outcome prediction. The source
  resume stays unchanged until the user applies all or accepts an individual edit.
  After a Fit Assessment of the same posting, Polish also receives its matches
  and gaps, and the proposal states for each gap whether it was Addressed (and
  where), had No evidence, or was Not reported. The proposal also lists the
  posting's recognized terms grouped by whether your resume uses them. Cover
  Polish does not receive Fit findings.
  **Settings > Guidance** also offers a default-on **Bold keywords in bullets**
  preference; when disabled, every bullet Polish rewrites arrives without bold
  while italic, underline, and Skills-list formatting remain untouched. Its
  default-off **Review edits before showing them** adds an optional review in
  the same Polish run, on the same model: edits it judges low-impact or likely
  wrong are held back in a collapsed list with a reason and **Restore**, and a
  review failure shows every edit with a note. It roughly doubles Polish time
  and usage.
- **Optional Fit Assessment automation** — Fit Assessment runs after Prepare by
  default, while Resume and Cover Letter automatic Polish remain separate,
  default-off decisions. With the automatic run off, **Assess fit** still runs it
  on request, and manual Polish stays available for every outcome; see the
  [user contract](PRODUCT.md#fit-assessment-user-contract) for thresholds,
  eligibility, staleness, and Retry behavior.
- **One typeset editing surface** — direct text editing, inline emphasis, undo/redo, keyboard caret movement, structural add/remove/reorder controls, per-section Polish/Include/Off scope, and proposal-field highlighting all operate on the exported page layout.
- **One document workbench rail** — Resume and Cover Letter share the same
  always-present lifecycle hierarchy, readiness order, failure placement,
  collapsible desktop rail, and narrow accordion behavior while keeping their
  own workflow state. Both spell the run **Polish**; Resume creates one proposal
  from Resume or Prepare, while Cover Letter stages an explicit whole-document
  proposal. Polish sits beside
  the rail's disclosure control in both states, so collapsing moves the pair to
  the document's edge rather than relocating the action. Each
  document remembers its own expanded or collapsed preference, and hidden
  workflow state remains intact when reopened.
- **Word-processor editing behavior** — Resume Tab/Shift+Tab moves between
  complete header and section fields (including wrapped fields); the cover
  letter uses that navigation in its optional header, and its body paragraphs
  indent by a half inch on Tab — first the opening line, then the whole
  paragraph, or the whole paragraph at once when it is all selected — and
  Shift+Tab takes those indents back. Same-editor copy/paste keeps supported inline font and
  formatting runs, mixed families and sizes share a typographic baseline, and
  Ctrl/Cmd +/-/0 controls page zoom in both document layouts. Continuous
  typing and held Backspace/Delete bursts undo as groups; direction changes,
  caret or field moves, selections, formatting, structural edits, and pauses
  start a new group.
- **Truthful AI workflow** — Prepare shows its local brief while Job analysis and
  optional Fit Assessment settle through one preparation lifecycle. A later
  reassessment may run independently without erasing the latest completed Fit.
  Resume Polish reports Proposal,
  No changes, and Withheld as different outcomes, retains specific failure and
  Stop behavior, and never presents an all-discarded response as a ready proposal.
  Job analysis, Resume Polish, Cover letter, and Application answers each use an
  independently named progress card with direct Stop control while its request runs.
- **Internal Polish audit** — Resume and Cover Letter Polish silently re-check
  evidence, claims, identifiers, and output shape before returning a proposal.
  The configured reasoning effort controls the provider reasoning and audit
  breadth; no separate check result is persisted or shown.
- **WYSIWYG editor + PDF export** — the editor _is_ the preview: it and the exported PDF use the same shared Typeset layout engine, so visible line breaks and page flow match the export exactly. No external toolchain to install — typesetting and PDF generation run in the browser.
  Firefox on macOS can delay Apply/Update saves and PDF downloads after you
  switch to another browser tab. Keep RoleFit in the foreground until processing
  finishes to avoid this known background-scheduling limitation.
- **`.resume` save/load** — download strict schema-v1 structured resume data,
  including explicit hidden/visible/absent header state, as a `.resume` file
  (lossless JSON, formatting preserved) and reload it later.
- **`.cover` save/load** — download ordered cover-letter paragraphs plus their
  explicit optional header and print-style contract as a strict schema-v1 `.cover`
  file. `.resume` remains
  resume-only; `.rolefit-backup` is the separate allowlisted saved-workspace format.
- **Named variants for both documents** — resumes and cover letters both live in
  `workspace/resumes/<variant>.resume` and
  `workspace/cover-letters/<variant>.cover`, each with
  named variants (a Backend SDE letter beside a Growth one) and version history.
  Every save archives the version it replaces, so nothing is overwritten
  destructively. Both editors use the same Open and Save menus: Open lists the
  starter, a blank, a format-specific file picker, and everything already saved;
  the Resume picker accepts only `.resume` (Resume's Open menu adds Import PDF)
  and Cover Letter accepts only `.cover`.
  Save updates the active copy, adds a variant, or takes a
  `.resume`/`.cover`/`.txt`/PDF away. Saving the resume keeps the document and
  any open Polish proposal in place; edits made while it saves stay unsaved.
  Resume always keeps a real editable page mounted: when no saved source exists,
  it starts as a clean blank `.resume` document, while PDF, Polish, and Apply
  remain unavailable until the document has meaningful content.
  Each editor automatically reopens its last active saved variant on that
  browser origin, falling back to Default when no remembered variant remains.
  Recovery includes title-only and style-only cover-letter edits. A recovery
  entry lasts up to 24 hours and is offered only when that same tab reloads; a
  fresh tab never adopts it, and an extension import hides an earlier prompt
  without deleting the entry. Adopting a restored workspace clears this tab's
  stale draft and confirmed-dead entries, preserves drafts owned by live sibling
  tabs, and notifies those siblings that the saved workspace changed.
- **Portable workspace backup + restore** — the companion's Workspace section saves one versioned `.rolefit-backup` containing validated base resumes and saved cover letters with their history, tracker records, each application's saved `.resume`, `.cover`, or PDF document, PDF attachments, and canonical allowlisted workspace preferences. Restore validates every checksum and domain file in a staging workspace before replacing the active saved workspace, then keeps the previous workspace as a local safety copy. The JSON backup is not encrypted and never contains files kept from deleted applications, provider keys, CLI sessions, arbitrary workspace files, or unsaved recovery drafts.
- **On-disk pipeline tracker** — a sortable, paginated applications table (right-click any row for quick actions: open details, change stage, preview the saved resume as a PDF, or delete) alongside a calendar view of submissions, interviews, and upcoming follow-ups. Each submitted application keeps a dated timeline (stage changes after submission, interviews with their kind and round, employer responses, and follow-ups sent), opened from the Timeline button on Application Detail's status card, where each entry saves on its own. The selected-record inspector is now a read-only counterpart to Application Detail: status and governing date, key dates, the latest and next interview, the posting's own ID derived from saved posting evidence, Source provenance, categorical Fit verdict and rationale, always-present Job activity, and the job posting/resume/cover/additional-document packet. Edits open Application Detail or Prepare instead of repeating a second form in the rail. It does not retain numeric fit scores or full provider review payloads. Fit Assessment remains available for explicit sorting without controlling tracker state or workflow. A document is shown as saved only when its strict `.resume`/`.cover` source or explicit PDF exists; tracker text is never a reloadable document or an artifact claim.
  **Edit preparation** restores a stored record's validated posting and
  available strict documents,
  keeps the dirty-document replacement confirmation, and lands on Prepare with
  a persistent exact-record update banner. Application Detail owns stage, dates,
  decision metadata, contacts, notes, and documents. Overview keeps editable
  Application status and Key dates above compact read-only
  Role & company, Job details, Compensation, and Job snapshot cards. Job details
  retain Source as read-only provenance; correction belongs to
  Prepare. For a saved Skipped record, the compact Stage control opens reasons
  and note in a headerless anchored decision popover instead of showing a one-option
  select and a separate decision card; its closed receipt reads `Skipped · reasons`
  on one line, and Decision date stays in Key dates. Job snapshot remains expanded
  as a permanent section with no section count, while the immutable original
  posting is also the first artifact in Documents and opens in a focused viewer
  above Application Detail, matching saved-PDF previews, their zoom controls,
  and the centered document treatment. Documents remains separate from Overview
  and Prep so saved evidence does not compete with scanning or editable preparation.
  Its desktop
  widened rail keeps Fit Assessment first and always shows Job activity directly below it,
  including an explicit empty state when no other record is linked;
  Fit remains categorical and shows no score or gauge;
  the two panes scroll independently and become one stacked modal scroll on
  narrow screens. Prepared job facts remain read-only because structured
  posting correction belongs to Prepare. Application Detail's stage choices
  only move forward; moving a submitted record to Skipped happens from the
  tracker row menu and keeps its application date and materials. A materially
  different replacement source
  must explicitly start a new preparation before analysis continues; keeping the
  current posting restores its prepared snapshot. Apply saves only the
  materials included for that action; excluding a document on a later update
  leaves any previously saved artifact intact rather than deleting or
  replacing it. Applying with both material cards excluded still records the
  prepared job. An empty Applications page links back to Prepare (the rail
  always does); its detail modal edits committed records instead of duplicating job
  intake. A Skipped record reopens in job-update-only mode; Save job updates
  preserves its decision metadata, while reconsidering the role creates a
  separate linked attempt. Generated application answers stay session-local
  until an explicit Save, which creates a Draft or updates the record the
  preparation already targets; job matching supplies only warnings and
  relationships. Linked
  posting histories remain separate table rows with a quiet group count and a
  date-ordered related-record list. Application Detail can open a related row,
  atomically mark it unrelated without deletion, or explicitly merge an
  accidental duplicate after destructive confirmation. Skipped uses its
  decision date in tracker chronology and filters. A job-only Skipped decision
  is excluded from submitted counts, application-sent history, and submission
  calendar events, while an application later marked Skipped keeps its original
  submission there; no Skipped record counts toward follow-up hygiene.
- **Local-first personal workflow** — the browser app, server, paired extension bridge, and workspace files run on your own device. Source development uses the gitignored `workspace/`; an installed companion uses `app.getPath("userData")/workspace/`. Origin-scoped browser storage may contain recovery resume/job drafts and a fail-open cache of allowlisted preferences, but canonical stage, candidate, and selected-resume preferences live in the owner-only workspace; neither location stores API keys. The Electron companion encrypts supported API keys with the operating system through `safeStorage` and stores only encrypted bytes locally beneath its own `userData`; keys never enter browser storage, browser requests, status payloads, or logs. A companion-owned server receives decrypted keys only in memory through a private parent/child channel. AI-backed job preparation, resume tailoring, cover-letter, application-answer, and on-request Resume import interpretation features still send the relevant job/resume text directly from the local server to the provider you choose; resume/job payloads do not cross Electron IPC.

## Stack

React 19 · TypeScript · Vite · Node.js (reusable `server/runtime.ts`) ·
Electron 44 desktop companion · shared `@typeset/engine` / `@typeset/editor`
workspaces · custom CSS · `lucide-react` icons

No hosted RoleFit backend, database, or account system. Supported provider integrations: Antigravity · CLI (`agy`) · Claude · CLI (Claude Code) · Claude · API · OpenAI · CLI (Codex) · OpenAI · API.

## Run

For the supported installed product flow, run the RoleFit companion and choose
**Open RoleFit**. It starts the loopback server and opens the Drafting Desk in
the default browser.

For source development from the repository root:

```bash
npm install
npm run dev:rolefit
```

Visit `http://localhost:5181`.

The standalone source command is a contributor path and cannot use the
companion-managed provider vault. The server binds to loopback by default.
`HOST=0.0.0.0` is an explicit, unauthenticated LAN-exposure override; never use
it on a public or untrusted network. Reach it by IP address or this machine's
host name on the same port; other names and other sites' pages are refused.

To run the supported companion development target:

```bash
npm run dev:rolefit:desktop
```

The browser remains the only RoleFit product UI. Electron starts or compatibly
reuses the same numeric-loopback server, renders only a compact local `file:`
setup window, and opens the selected local site in the system browser. The
default is `http://localhost:5181`; **Local site port** accepts an available
integer from 1 through 65535, except the ports browsers refuse to connect to
(the Fetch standard's bad ports, such as 6000 or 10080), and applies it
through a clean companion restart.
`ROLEFIT_DESKTOP_PORT` is a locked per-launch override. Its typed
preload exposes fixed write-only API-key setup, provider removal/status,
external-terminal sign-in, install/sign-in-guide, and browser-open methods for
the closed five-provider catalog. The companion never renders the Drafting Desk,
duplicates product APIs, or receives resume/job payloads over Electron IPC. Its
local server owns workspace and tracker files. Changing the port also changes
the browser origin, so browser-local draft and preference storage is separate
on the new port. Packaged workspace files and provider configuration stay in
the same operating-system `userData` directory.
After resolving the active server, the companion writes that port into the
materialized extension's `runtime-config.js` as a validated first-install seed.
The extension's saved browser setting remains authoritative. The companion's
Settings page shows and copies the active numeric port (**Extension port**);
after an app port change, save that value in the popup's **Settings** view. The popup
reconnects immediately without an extension reload.

If a compatible RoleFit server already uses the selected port, its versioned
health response identifies it as a standalone development server or a service
launched by another companion session. The dialog names that state and offers
to use it, **Stop development server** or **Restart RoleFit service** with one
graceful `SIGTERM` on macOS/Linux, or **Use another port**. Alternate-port
selection scans nearby ports and persists the first available choice. A service
that does not stop within five seconds is never force-killed. Windows offers
the non-termination choices because it cannot provide the same graceful
signal. If the listener does not identify itself as compatible RoleFit, the
companion offers only another port or Quit and never signals that process.

Distribution scaffolding can build native macOS arm64 (macOS 13+) DMG and ZIP
artifacts and a Windows x64 Squirrel installer. Stable public releases fail closed unless
the native signing credentials are available. A separate
`rolefit-preview-vX.Y.Z-beta.N` workflow may publish checksum-covered unsigned
GitHub prereleases while those identities are unavailable: macOS receives only
an ad-hoc integrity signature and is not notarized, while the Windows installer
is not Authenticode-signed. Both platforms therefore show security warnings.
The current Windows PFX inputs are a compatibility seam, not a recommended way
to procure a new public-trust certificate; a new signing identity should use a
reviewed hardware-backed managed signer before the first Windows tag.
Auto-update, a custom protocol, database, RoleFit account, and sync are not
implemented. See the
[distribution and cloud architecture plan](docs/engineering/distribution-cloud-plan.md).

Use Node 24 on a matching native host for packaging:

```bash
npm run build:rolefit:desktop:package
npm run package:rolefit:desktop
npm run make:rolefit:desktop
npm run test:rolefit:desktop:packaged
```

## AI setup

RoleFit supports five providers across two vendor groups — **Claude**
(**Antigravity**, **CLI**, or **API**) and **OpenAI** (**CLI** or **API**):
*Antigravity · CLI* (`agy`, serving Claude Sonnet/Opus and Gemini 4),
*Claude · CLI* (Claude Code), *Claude · API*, *OpenAI · CLI* (Codex), and
*OpenAI · API*. Add providers in the Electron companion, then choose among them
in **Settings > Models**, opened from the foot of the studio tab rail.

Two controls sit above the stage rows. Each rewrites the rows once, and each
row stays editable afterward:

- **Plan** sets every stage's vendor, model, and effort: **Hybrid
  (recommended)**, **Claude only**, or **OpenAI only**, once each vendor it
  uses is added. It reads *Custom* once the rows match none of them.
- **Claude** (**Antigravity** / **CLI** / **API**) and **OpenAI** (**CLI** /
  **API**) each switch that vendor's stages between transports, keeping each
  stage's model and effort where supported. A transport is available once that
  provider is added in the companion; mixed stages show *Mixed*.

Every stage row stays visible together:

- **Job analysis** — structures the captured posting into the editable job brief.
- **Fit Assessment** — assesses the selected resume and your Profile against
  the captured posting.
- **Resume Polish** — one evidence-grounded proposal request over selected fields.
- **Cover letter** — creates one grounded whole-letter proposal for you to
  accept or discard.
- **Final application review** — checks the included documents and job context
  without changing them.
- **Resume import** — interprets the structure of an imported PDF when you ask;
  it references the PDF's own text and never rewrites it.

The Answers composer sets the Application questions model; it has no row here,
but the Plan and transport controls include it.

| Stage | Hybrid (recommended) | Claude only | OpenAI only |
| --- | --- | --- | --- |
| Job analysis + Fit Assessment | Claude Sonnet 5.5 · Low | Claude Sonnet 5.5 · Low | OpenAI GPT-6.2 Sol · Low |
| Resume Polish | OpenAI GPT-6.2 Sol · Medium | Claude Opus 5.5 · High | OpenAI GPT-6.2 Sol · Medium |
| Cover letter | OpenAI GPT-6.2 Sol · Medium | Claude Opus 5.5 · High | OpenAI GPT-6.2 Sol · Medium |
| Application questions | Claude Opus 5.5 · High | Claude Opus 5.5 · High | OpenAI GPT-6.2 Sol · Medium |
| Final application review | Claude Sonnet 5.5 · Low | Claude Sonnet 5.5 · Low | OpenAI GPT-6.2 Sol · Low |
| Resume import | Claude Sonnet 5.5 · Low | Claude Sonnet 5.5 · Low | OpenAI GPT-6.2 Sol · Low |

Hybrid takes each stage's benchmark winner. The single-vendor plans take the
best tested setting from that vendor where a benchmark exists; Final review has
no comparative benchmark on any plan.

Fresh settings and **Reset all settings** use Hybrid. Choosing a vendor for a
row seeds that vendor's plan setting for the stage on either transport; other
models take the vendor's default effort. An existing workspace without Final
review settings initially copies Fit once. The
[benchmark record](docs/engineering/benchmarks.md) lists each plan's evidence and limits.

Each stage has its own provider/model/effort settings. Resume Polish, Cover
letter, and Application questions take an optional instruction override in
**Settings > Guidance**; Job analysis and Fit Assessment keep fixed analysis
contracts and do not.
Use **Copy settings** to sync one stage from another. The browser never renders or submits an
API-key field. The companion accepts OpenAI and Claude keys as write-only
values, encrypts them through Electron `safeStorage`, and never reveals a saved
key. Removing an API provider deletes its encrypted RoleFit credential;
removing a CLI only removes it from RoleFit and does not log the provider CLI
out globally.

A server started through the companion receives managed API credentials only
through its private in-memory process channel; it neither inherits those keys
nor loads the app-local `.env`. A standalone development server cannot receive
the vault; while one is being reused, stop it and reopen RoleFit through the
companion before adding, removing, or enabling providers. `.env` remains an
explicit server-side fallback for standalone headless/development use:

```bash
# pick one (or set multiple and switch in-app)
OPENAI_API_KEY=...
ANTHROPIC_API_KEY=...
```

To avoid configuring a separate metered API key, add an account-backed CLI
provider in the companion. A signed-out CLI row offers one consistent **Sign
in** action, which launches the provider's own login command in an external
terminal. A missing CLI offers its official **Install guide**. RoleFit runs no
in-app login form and never
asks for a vendor username, password, MFA value, OAuth code, or recovery token;
signing in happens entirely through the provider's own CLI. Claude Code and
Codex expose a machine-readable auth status, so the companion can show
**Sign-in required**, **Signed in**, or **Ready** for them.

Antigravity (`agy` 1.1.11, D108) is supported alongside Claude Code and Codex
and serves as the default Claude CLI transport (Claude Opus 5.5 and Sonnet 5.5
at Low–High, plus Gemini 4 Neon/Hydrogen at Low–Extra high and Gemini 4 Carbon
at Low–High). Because `agy` 1.1.x has no local auth-status subcommand, the
companion shows **Ready to verify** once installed and added, and offers a
**Sign in** action that opens `agy` in a terminal.

**Models.** A vendor's CLI and API offer the same current models: Claude Fable
5.2, Opus 5.5, Sonnet 5.5, and Haiku 5.5; OpenAI GPT-6.2 Astra, GPT-6.2 Sol,
GPT-6.1 Terra, and GPT-6 Luna. A saved choice of a removed model (Claude Fable
5.1 and 5, Opus 5 and 4.x, Sonnet 5 and 4.6, Haiku 4.5; OpenAI GPT-6 Astra,
GPT-6.1 Sol, GPT-6 Sol, and GPT-5.x) moves to its same-tier successor, keeping
its effort where supported; GPT-5.6 Terra moves to GPT-6.2 Sol, not GPT-6.1 Terra.

**Effort.** Both transports take the same effort, Low through Max, with no
off setting: the CLI's `--effort` or Codex reasoning level, and on the APIs
Claude's adaptive thinking at `output_config.effort` or OpenAI's
`reasoning.effort`. Codex's **Ultra** is a CLI orchestration mode with no API
equivalent; switching such a stage to the API steps it down to Max. API
thinking shares a 32,000-token output budget with the reply, and API requests
time out after 240 seconds like the CLIs. Higher effort costs more API tokens.

Use a current provider CLI. **Claude Fable 5.2 requires Claude Code 2.1.321 or
newer**, Opus 5.5 2.1.280+, Sonnet 5.5 2.1.284+; Claude Code 2.1.285 runs
Haiku 5.5 but labels it unrecognized. GPT-6.2 Astra and Sol
were not listed by Codex 0.159.2 and were by 0.170.0; GPT-6.1 Terra's minimum
Codex version is unverified. Run
`claude update` to upgrade Claude Code. For Codex, follow the
[official installation/update guidance](https://learn.chatgpt.com/docs/cli).
RoleFit does not upgrade CLIs automatically or guarantee account model access.

The CLIs sign in with their own commands, the same ones the companion's **Sign
in** action runs:

```bash
# requires a current Antigravity CLI installation (Google sign-in in the TUI)
agy

# requires a current Claude Code installation and an account with CLI access
claude auth login --claudeai

# requires a current Codex CLI installation and an account with CLI access
codex login
```

When a supported CLI executable is missing, the companion shows **Not
installed**, links to that provider's official installation instructions, and
offers **Check again**; it never silently runs a package manager or elevated
installer. The browser can report that its local provider registry is
unavailable, but a normal web page cannot reliably distinguish a closed
companion from one that is not installed. The public product/download page does
not attempt that detection: the companion is required, and the page shows the
two supported platform choices (macOS Apple silicon, Windows x64) with a safe
GitHub Releases fallback. It
prefers a complete signed release and may offer a complete unsigned prerelease
only with an explicit warning beside the download controls.

The local server shells out to configured, ready CLIs for AI-backed job
preparation, resume tailoring, cover-letter, and application-answer requests —
no API key required.
The CLI auth/session remains provider-owned and tied to the device. Prompts
reach Claude Code and Codex on stdin (Claude Code's system prompt through a
private temp file), never in the process argument list; Antigravity CLI accepts
print prompts via `--print=<prompt>` in an isolated temp directory with launch
guards.

> **Provider support:** RoleFit exposes the three subscription CLIs (Antigravity, Claude Code, Codex) plus the native OpenAI Responses and Claude Messages APIs. CLI entitlements and API model access still depend on the signed-in account.

URL, pasted-text, and extension intake request AI-backed Job analysis when its
provider is available. RoleFit publishes the deterministic brief first; without
a ready provider, or if Job analysis or Fit Assessment fails,
that local brief remains editable and manual Polish stays available. Resume
Polish, Cover Letter,
and application-answer generation fail plainly; no local draft, score, or
verdict silently stands in.

### Application Answers

Open **Answers** after preparing a job. Paste an employer question, refine the
answer conversationally or edit it directly, and copy only the answer text.
Context and Saved answers are available from the header; the composer model
menu is the only place the Answers model and effort are set.

**Save answer** keeps the original question and chosen answer revision. First
Save creates a Draft application; Apply or Skip keeps that same record. Drafts
have no submission date and are excluded from submission analytics. Explicit
employer limits are counted locally; an unresolved answer can be kept with
**Save draft**. Evidence warnings remain advisory. Saved revisions survive
restart and workspace backup, together with the facts you added with **Add a
detail**; reopening a saved answer lists them under **Your facts** and uses them
again when you refine it. Unsaved conversation is session-only.

The opt-in synthetic writing benchmark uses nine settings: Opus 5.5,
Sonnet 5.5 and GPT-6.2 Sol (GPT-6.1 Sol before 2026-11-18), each at low, medium
and high effort.

```bash
npm run eval:live:application-answers --workspace apps/role-fit-ai -- --dry-run
npm run eval:live:application-answers --workspace apps/role-fit-ai -- --dry-run --expanded
npm run eval:live:application-answers --workspace apps/role-fit-ai -- --run --expanded
npm run eval:live:application-answers --workspace apps/role-fit-ai -- --run
npm run eval:live:application-answers --workspace apps/role-fit-ai -- --run --holdout
```

The expanded round uses 57 scenarios: 19 existing regression cases and 38 new
cases across 13 additional invented candidate contexts. The default screen
uses 12 cases; `--holdout` selects the earlier seven-case corpus, now regression
data. Each answer allows at most one format repair. Astra High and Opus High
agreed a senior-recruiter rubric before independently grading blinded answers.
The rubric distinguishes reasonable professional interpretations, details needing
confirmation and actual contradictions; a resume/Profile is not a complete life
history. It retains tone, specificity, clarity, coverage and economy as separate
scores. Live evaluation consumes configured local CLI
provider usage; no private applications are read. Receipts stay ignored under
`workspace/application-answer-eval/`. Scores are model judgments, not human
certification or a precise estimate of production quality. The benchmark never
changes your selected model.

The [benchmark record and cost estimates](docs/engineering/benchmarks.md)
collects Answers, Prepare, Resume and Cover findings, with measured per-task
averages, benchmark-run subtotals and explicit gaps in historical usage.

## Agent access (MCP)

An AI agent can record applications in the tracker through a local MCP
server. It speaks MCP over stdio, calls the running RoleFit server on
loopback, and never edits workspace files itself. It runs from a source
checkout with Node 24.22+ (installers do not include it). Start RoleFit
first, then register the server with your agent, for example in Claude Code:

```bash
claude mcp add rolefit -- node /path/to/rolefit-ai/apps/role-fit-ai/mcp/server.ts
```

Any MCP client that launches stdio servers works the same way; in Codex:

```bash
codex mcp add rolefit -- node /path/to/rolefit-ai/apps/role-fit-ai/mcp/server.ts
```

Codex asks you to approve each RoleFit tool call. To pre-approve RoleFit's
tools only, add `default_tools_approval_mode = "approve"` under
`[mcp_servers.rolefit]` in `~/.codex/config.toml` (checked with Codex 0.162.1).

Set `ROLEFIT_URL` (default `http://127.0.0.1:5181`) when the companion uses
another port; only loopback origins are accepted. Tools:

- `search_applications` — duplicate check with the tracker's own matcher,
  plus company, text, requisition-id, and stage filters. The company and text
  filters match text only (no aliases), so a duplicate sweep uses the matcher
  or a requisition id. Records RoleFit cannot read safely
  are listed in `invalidRecords`; while any exists, RoleFit refuses every
  tracker write until `applications.json` is repaired or a backup restored.
- `get_application` — one record in full: notes, answers, Fit snapshot,
  timeline, and saved documents.
- `commit_application` — one Applied record with its `.resume` and optional
  `.cover` sources (or, with `resumeNotRequested: true` when the employer did
  not ask for a resume, its `.cover` alone), a Skipped record, or a Draft
  without documents, saved atomically. A value the
  tracker would drop, clip, or normalize refuses the whole commit with
  field-level `issues`. A posting that matches a saved record is refused with
  the matches until the agent lists their ids in `acknowledgedDuplicates`.
  `dryRun: true` returns the same answer without saving.
- `add_application_answers` — answers given after the commit, appended as
  new entries; saved answers never change.
- `log_application_event` — an interview, employer response, or follow-up on
  a submitted application's timeline, exactly as the Log buttons add it.
- `update_application_status` — a stage change, applied by the server with the
  same history entry the tracker row's stage menu adds. A first submission (a
  Draft or a job-only Skip moving to a submitted stage) must send the `.resume`
  that was sent, plus any `.cover` and `resumeUsed`, or the `.cover` alone with
  `resumeNotRequested: true`; the stage and documents save together.
- `update_application` — repair a saved record: set its job brief, posting,
  Fit snapshot, notes, or `resumeUsed`, and attach a `.resume` or `.cover` a
  submitted record never received. Values are stored exactly as sent or
  refused with field-level `issues`; fields cannot be cleared, a saved
  document is never replaced, and resending an update that is already saved
  changes nothing.
- `list_resumes` and `get_resume`, `list_cover_letters` and `get_cover_letter`
  — the saved base resumes and cover letters, each as its `.resume`/`.cover`
  source and the plain text RoleFit reads.
- `get_submission_package` — one application's saved resume and cover letter
  (text and source), newest answers, Fit snapshot, job brief, notes, and pay
  range, with a `missing` list.
- `get_answers` — the newest saved answer to each question across every
  application, searchable by words and company, with the application it came
  from, when it was saved, and its `origin` (an answer saved with RoleFit's
  drafting record names the provider and model; editing in the app drops it).
- `get_candidate_profile` — the Profile Background and the candidate facts the
  user declared in Settings.

RoleFit's AI stages are tools too. Each sends the request the app sends for
that stage, on the provider, model, and effort saved for it in Settings, and
saves nothing. Each call is a billed API call or a CLI run that can take
minutes. Cancelling the tool call stops the run (what the provider already
processed may still be billed), and each agent connection can have at most
three running. If your agent app limits how long a tool call may take, raise
that limit for RoleFit: a call it abandons without cancelling keeps running
for up to 15 minutes and holds one of the three. Each result's `providerRun`
names the provider, model, and effort that ran. Pass the
`resumeConcerns` that `apply_resume_edits` returns, and an accepted letter's
`concerns`, to later stages as `resumeConcerns` and `coverConcerns`, so they
know that wording is unverified, as the app does. A resume sent as source is
read as the candidate's own evidence, so it should be a saved resume or
`apply_resume_edits` output. `assess_fit`, `polish_resume`,
`polish_cover_letter`, and `draft_answer` take a record `id`: the record's
posting or brief, company, role, saved documents, and (for `polish_resume`
with the record's brief) Fit snapshot fill whatever the call leaves out. A Draft has no saved
documents, so its resume and letter are still passed:

- `analyze_job` — the job brief from a posting, with the local extractor as
  fallback.
- `assess_fit` — Fit Assessment, returned as the snapshot `commit_application`
  takes.
- `polish_resume` and `apply_resume_edits` — a Resume Polish proposal, then
  the `.resume` with only the accepted edits, applied as the editor applies
  them. Proposals live in the MCP process, so pass `apply` ("all" or ids) to
  `polish_resume` to accept in the same call.
- `polish_cover_letter` — a whole-letter proposal and the `.cover` with it
  applied, or the details RoleFit needs first.
- `draft_answer` — an answer revision for a saved record, to save with
  `add_application_answers`; pass `jobDescription` when the record has no
  brief. It carries the call's `explicitFacts` and `clarification` as its
  saved facts, as the app's Save does, so each call for a question passes
  every fact the user has given for it.
- `review_application` — the Final application review of a record's saved
  documents.

`render_pdf` writes a `.resume` or `.cover` (source text, a saved one, or a
record's saved document) as the PDF RoleFit itself would export, to an
absolute `.pdf` path the agent names, and returns its page count. It renders
the text as written, never replaces an existing file unless asked, and refuses
a symbolic link or any path inside the RoleFit workspace; it reads the font
files from the running RoleFit.

The agent receives the tracker, document, and profile data it reads and every
AI-stage result (briefs, proposals, answers, review findings), so its own model
provider sees that personal data. Separately, the AI-stage tools send their
inputs, including saved documents and your Profile, to the provider set in
RoleFit for that stage, as the app does. A PDF from `render_pdf` holds the
document's personal data wherever the agent writes it, outside the RoleFit
workspace and its backups.

The MCP server runs from your source checkout, not from the installed app, so
keep the checkout at the same version as the RoleFit it talks to; after
upgrading one, update the other and restart the agent's MCP connection.

## Browser extension

The unpacked Chrome/Firefox extension uses an explicit first-use approval in
the local companion. On a job page, open the popup; if the browser is not yet
approved, it sends a bounded local request. Open the companion and select
**Approve & restart** in the **Access** card under **Browser extension**, then
reopen the popup. That exact origin remains paired until removed (**Remove**,
then **Confirm removal**). Once approved, the popup brings RoleFit
preparation and duplicate checking to the job board. On any posting, click the
**RoleFit** toolbar icon to see:

- whether you've **already tracked or applied** to that posting. A shared ATS or
  requisition id is definitive; a normalized URL is exact unless explicit ids
  conflict. Different explicit ids default to separate postings; only an
  exceptionally strong company/title/location/content match raises a review-only
  warning in case an id was entered incorrectly. When neither side has an id,
  RoleFit requires substantial company/title/location-aligned description and
  phrase overlap. Tracker review can merge a group or mark it **Not duplicates**
  so that pair stays out of future duplicate review, and
- a one-click **Prepare in RoleFit** that opens a fresh independent RoleFit
  tab on Prepare, lets the server resolve the raw page text, and always runs
  AI-backed job analysis with that tab's selected provider. The extension
  handoff lands on Prepare; automatic Polish then runs only when its Settings
  switch is on and the Fit threshold is met, as for any preparation. If the
  analysis fails, the deterministic brief remains usable and Fit Assessment shows
  a separate retryable state. The popup has no workflow automation toggle.

A keyboard shortcut (`Ctrl+Shift+U` / `⌘⇧U` by default) imports the current page
without opening the popup at all, through the same approval handshake and the same
Prepare handoff. `Ctrl+Shift+Y` / `⌘⇧Y` opens the popup. Both are
editable in the browser's own extension-shortcut settings, and the popup's
**Settings** view lists the assigned keys beside the localhost port and links
there. A keyboard import that cannot finish badges the toolbar icon and explains
itself once, the next time the popup opens.

It is Manifest V3 and sends requests **only** to the validated
`http://localhost:<port>` stored in one versioned `chrome.storage.local` record:
`{schemaVersion: 1, localSitePort}`. Saved storage always wins;
`runtime-config.js` supplies only the validated first-install seed. The manifest
grants `http://localhost/*` because Chrome and Firefox host match patterns
cannot safely pin one localhost port. The popup never scans ports, uses a
locator, opens a second listener, or accepts an arbitrary API origin. Before it
sends posting text, it calls same-port `GET /api/extension/status` and requires
the exact RoleFit marker. Privileged extension-page GETs may omit `Origin`, so
that content-free response reports `paired: false`; the popup then confirms or
requests approval through the existing origin-bearing pairing POST before it
analyzes or imports a posting. When status carries a valid extension Origin it
may report that Origin's paired state directly. The extension routes reflect
only the exact installed popup Origin approved in the companion. The inbox the
app reads is same-origin and
CSRF-guarded. The server-side import step prepares captured posting text (for
example, resolving a fuller board description when possible); the receiving
tab then always runs the app's Job analysis stage with its selected provider.
Imports carry a short local claim token so the newly-opened tab receives its own
posting and opens/progresses on Prepare, while other open tabs continue their
current jobs; the app also shows read-only ambient Sessions in the bottom studio
rail immediately above Settings, outside output-tab navigation, so concurrent
tabs remain visible without becoming a control. The
extension never reads the base resume or produces a fit judgment. Its inline
Settings view validates and saves the port, checks connection/pairing state,
resets to `5181`, shows the current action shortcut, and links to the browser's
shortcut manager. **Open RoleFit** remains available from recovery and job
states. There is no options page. The manifest's `_execute_action` command gives
the popup a suggested Cmd/Ctrl+Shift+Y shortcut; browser shortcut settings stay
authoritative.

The installed desktop companion includes an app-owned unpacked extension
folder. In the companion, open **Browser extension**, pick your browser under
**Install the extension**, and choose **Open folder**; use that folder when your
browser asks where to load the extension. The same section includes **Copy
path** and click-to-copy controls for the exact
Chrome (`chrome://extensions`), Edge (`edge://extensions`), and Firefox
(`about:debugging#/runtime/this-firefox`) setup addresses; **Copy port** for the
active validated numeric port is in the companion's Settings (**Extension
port**). These bounded actions are part of desktop
API 13: the Electron main process owns every mapped value and clipboard write,
while the renderer sends only a fixed target id; no renderer path, arbitrary
clipboard text, or clipboard permission is exposed.
Visible feedback stays on the hovered or focused copy control, while a visually
hidden polite announcement reports the same result to assistive technology.
Keep the folder in place after loading it. Source contributors can instead use
`apps/role-fit-ai/extension/`:

- **Chrome / Edge** — open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the `extension/` folder.
- **Firefox** — open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and select `extension/manifest.json`.

Start the companion, open the extension on a job page, approve the pending
request in the companion, and reopen the popup. After changing the app port,
copy the active port from the companion and save it in the popup's **Settings**
view; no extension reload is needed. See
[`extension/README.md`](extension/README.md) for the complete flow.

## Supported job sites

RoleFit reads a posting in two ways. **Paste a link** on Prepare and the local
server fetches the description. **Capture the page** with the browser extension
and it sends what your browser shows. For a site the server recognizes, the
server then fetches the full description and keeps your capture if that fails.
The **Posting ID** column lists the sites whose posting id RoleFit reads from
the URL, so the same posting is recognized as a duplicate under different URLs.

| Site | Paste a link | Extension capture | Posting ID |
| --- | --- | --- | --- |
| Ashby (`jobs.ashbyhq.com`, company pages with `?ashby_jid=`) | Full description from Ashby's public posting API, including embedded boards | Page text, then Ashby's API | `jobs.ashbyhq.com` links only |
| Greenhouse (`boards.greenhouse.io`, `job-boards.greenhouse.io`, company pages with `?gh_jid=`) | Full description from the embedded board | Description selector, then Greenhouse | Yes |
| Workday (`*.myworkdayjobs.com`) | Full description from Workday's job API | Description selector, then Workday's API | Yes |
| Handshake job board (`<school>.joinhandshake.com/jobs/<id>`, search view) | No: it needs your sign-in | Expands the description and keeps only that posting, without Similar Jobs or alumni | No: the canonical `/jobs/<id>` URL is matched instead |
| LinkedIn (`linkedin.com/jobs/view/…`) | Description or structured data when LinkedIn shows it; otherwise asks you to paste or use the extension | Description selector | Yes |
| Indeed | No: Indeed refuses the server's request (HTTP 401 in testing) | Description selector | Yes |
| Lever (`jobs.lever.co`) | Page text or structured data | Description selector | Yes |
| Workable (`apply.workable.com/<account>/j/<code>`) | Full description from Workable's job API | Page text, then Workable's API | No |
| Oracle Recruiting Cloud (`*.oraclecloud.com` candidate experience) | Full requisition from Oracle's API | Page text, then Oracle's API | No |
| iCIMS (`<tenant>.icims.com/jobs/<id>`) | Job page, including its framed job body | Page text, then the job page | No |
| Dayforce (`jobs.dayforcehcm.com`) | Job page data | Page text, then the job page | No |
| UKG / UltiPro (`recruiting*.ultipro.com` opportunity pages) | Job page data | Page text, then the job page | No |
| SmartRecruiters | Page text or structured data | Page text | Yes |
| Glassdoor | No: Glassdoor refuses the server's request (HTTP 403 in testing) | Page text | Yes |
| Microsoft Careers (`apply.careers.microsoft.com/careers/job/<id>`) | Full description from Microsoft's public position details | Page text, then Microsoft's position details | No |
| Rippling (`ats.rippling.com/<board>/jobs/<id>`) | Full description from Rippling's public job board API; a closed posting asks you to paste instead of importing the careers page | Page text, then Rippling's API | No |
| Meta Careers, ZipRecruiter | No: the site refuses the server's request (HTTP 400 / 403 in testing) | Page text | No |
| Any other site | Structured `JobPosting` data or readable page text; a page without readable text asks you to paste instead | Page text | No |

Handshake's own careers page (`joinhandshake.com`, an Ashby board) is the Ashby
row; the student job board is the Handshake row. In an October 2026 check of
live postings, link import also returned the full description through the
generic path for Amazon Jobs, Google Careers, Apple Jobs, Built In, Dice,
Y Combinator, Wellfound, Teamtailor, and SAP SuccessFactors and Radancy career
sites.

Known limits:

- The extension reads a frame's text only when the frame comes from the page's
  own origin, and only when no description selector matched. For a frame from
  another origin, it sends the frame's address. The
  server uses it when the page itself is not a recognized source and exactly
  one frame is a public posting on a board listed above. Lever and Jobvite
  postings count too. Any other frame is left out of the capture.
- Outside Rippling, a posting link that redirects to a general careers page
  imports that page's text; check the brief before preparing.

## Install and local data

The macOS DMG lets the user place `RoleFit.app` where they choose, normally
`/Applications`. The Windows Squirrel installer is per-user and normally installs beneath
`%LOCALAPPDATA%\RoleFitLocalCompanion\app-<version>\`. Installation files and
personal data are separate. The public application name is **RoleFit**;
Windows upgrade and cross-version data directories retain their original
internal identity so an update does not create a second installation or lose
saved settings.

The installed companion uses Electron's platform `userData` directory:

- macOS: `~/Library/Application Support/RoleFit Local Companion/`
- Windows: `%APPDATA%\RoleFit Local Companion\`

Under that directory, `workspace/` contains document variants, tracker data, and saved
application artifacts; `provider-vault/providers.json` contains only provider
configuration plus operating-system-encrypted API-key bytes; and
`desktop-settings/settings.json` contains the local-site port. If Providers
says saved provider settings could not be read, RoleFit still opens with no
provider and leaves that file untouched; quit, move `providers.json` aside, and
add providers again. There is no custom workspace-location picker. `ROLEFIT_WORKSPACE_DIR` is an
explicit source-development/test override, not a supported installed-app
setting.

Browser recovery is separate from the on-disk workspace. The active localhost
origin may cache a serialized recovery resume, optional raw job text, AI usage,
and allowlisted settings so the app can fail open when the companion is
temporarily unavailable. The canonical per-stage settings, guidance, selected
base resume, your Settings > Profile—declared citizenship, work
authorization, sponsorship, education and optional GPA, earliest-start
availability—and the Settings > Background text live in the owner-only workspace
`workspace-preferences.json`. Every RoleFit client attached to that workspace
adopts the same preferences at startup and on window focus, regardless of
browser, origin, port, or incognito mode. The boundary is the current OS user
and workspace, not every account on the machine. Preferences and browser caches
never store API keys; unsaved recovery drafts remain origin-scoped and do not
move.

For a portable editable-document copy, download a `.resume` or `.cover` file.
For the saved RoleFit workspace, open the companion's **Workspace** section and
choose **Back up workspace**. The resulting `.rolefit-backup` is unencrypted
JSON containing app-managed base resumes and saved cover letters with their
history, tracker data, saved application `.resume`, `.cover`, and PDF
documents, PDF application attachments, and the allowlisted workspace
preferences. It excludes files kept from deleted applications, arbitrary
files in the workspace, unsaved recovery drafts, provider
configuration/API keys, CLI sessions, and companion port settings. Close RoleFit browser tabs
before choosing **Restore backup** — the server refuses to restore while live
tabs are detected. RoleFit validates the complete backup in a staging
directory (history that no longer opens is left out), moves the current saved workspace to a timestamped sibling safety
directory, and installs the restored workspace; the browser adopts the
restored preferences and clears only this tab's superseded draft plus
confirmed-dead orphans the next time it loads. A live sibling's recovery draft
is retained and that tab receives a workspace-changed event. Add providers
again on a new device. Before uninstalling, make the
backup you want. To erase RoleFit's retained local data, remove the
separate `userData` directory and clear site data in your browser for every
RoleFit loopback origin you used, including each configured port under
`http://127.0.0.1:<port>` or `http://localhost:<port>`.

### Workspace contents

The local server creates one private workspace. Its default path depends on how
RoleFit starts:

- Installed companion: the platform `userData` path above plus `workspace/`
- Source development: `apps/role-fit-ai/workspace/`

The workspace contains:

- `resumes/<variant>.resume` — named resume variants; `default.resume` is first
- `cover-letters/<variant>.cover` — named cover-letter variants
- `resumes/.trash/` and `cover-letters/.trash/` — per-document version history
- `applications.json` — the pipeline tracker's on-disk store (up to 2,000
  applications; workspace backups are sized to carry a tracker at that limit)
- `applications/<id>/` — per-application files: each Resume/Cover letter slot
  contains either editable `resume.resume` / `cover.cover` source saved from
  RoleFit or an explicitly uploaded `resume.pdf` / `cover.pdf`; additional PDF
  uploads live under `attachments/`
- `workspace-preferences.json` — canonical allowlisted RoleFit preferences for
  every browser attached to this OS-user workspace
- Anything else you drop in there (left out of portable backups)

The tracker and preferences files carry a schema version. A newer RoleFit
upgrades older files once; an older RoleFit shows a notice and leaves a file
saved by a newer version unchanged until you update
([details](docs/engineering/workspace-backup.md#schema-versions-and-newer-files)).

The source-development folder is gitignored except its README. Personal
resumes, `.resume`/PDF files, and root-level resume artifacts are also
gitignored as a privacy guard.

## Project layout

```
__evals__/                      # contracts for artifacts that cannot host their own tests
                                #   (the extension folder is loaded by the browser as-is)
server.ts                       # thin local web-server launcher
server/
  runtime.ts                    # reusable HTTP/Vite lifecycle + route composition
  ai/                            # /api/resume-polish + /api/job-analysis: routes, providers,
                                 #   clients, prompts, sanitize, grounding,
                                 #   json, errors, coverLetter + applicationAnswers
  ai-cli/index.ts               # Antigravity / Claude Code / Codex CLI shell-out
  applications/                  # pipeline tracker storage (index) + HTTP routes
  base64.ts                     # base64 <-> Buffer helpers (base-resume / PDF artifact I/O)
  extension/                     # browser-extension API routes, duplicate status, inbox handoff
  http.ts                       # JSON/body/fetch utilities
  jobImport.ts                  # /api/import-job: recognized job sources, fetch sequencing, outcomes
  jobImportContent.ts           # HTML→text + exact-posting parsers (ATS data, JobPosting JSON-LD)
  network.ts                    # job-link fetch + SSRF guards
  textSearch.ts                 # linear multi-needle substring search (page-shows-posting check)
  starter.resume                # bundled starter resume seeded when the workspace has no base resume
  workspace.ts                  # resume variants, migration, and shared workspace snapshot
  coverLetterWorkspace.ts       # cover-letter variants + isolated version history
src/
  App.tsx                        # state + handlers + composition
  config/aiOptions.ts            # provider/model/reasoning options
  hooks/                          # applications, workspace resume, apply flow, polish pipeline,
                                  #   job intake, per-tab autosave/presence, resume export/analysis, AI settings
  lib/                           # downloads, job extraction/analysis, AI text adapters + review-target mapping
  sections/                      # masthead, studio navigation, tabs, workflow progress, saved-PDF preview, review rail
  sections/editor/               # RoleFit-only AI-scope + review-target overlay
  sections/tabs/                 # Prepare / Resume / Cover letter / Answers / Applications / Analytics
  resume/                        # RoleFit analysis/types/keywords/rewrite/diff (no fit scoring)
  resumeEngine.ts                # compatibility barrel over focused RoleFit resume helpers
  typeset/__evals__/             # RoleFit integration + migration parity checks for the shared engine
  styles/                        # per-surface CSS + shared tokens
../../packages/engine/           # document adapters/codecs (`.resume`, `.cover`), layout, DOM/print, PDF, fonts
../../packages/editor/           # shared direct editor, history/style hooks, formatting toolbar, editor CSS
extension/                       # Chrome/Firefox MV3 popup (preparation + duplicate/applied status)
mcp/                             # local stdio MCP server for agents (tracker, documents, answers, profile, AI stages)
desktop/                         # required product launcher, provider manager, vault + trust boundary
landing/                         # isolated public product/download page
dist-electron/                   # generated companion CommonJS output; gitignored
docs/engineering/                # RoleFit contributor notes (server/AI, UI, testing)
workspace/                       # source-development data; gitignored except README
```

## Monorepo and scripts

RoleFit consumes private workspace packages `@typeset/engine` and
`@typeset/editor`; the standalone Typeset app consumes the same packages.
Shared document behavior belongs in those packages, while job/AI/tracker
behavior stays in RoleFit. See the root
[architecture guide](../../docs/architecture.md).

Run from the repository root:

```bash
npm run dev:rolefit
npm run dev:rolefit:desktop      # supported companion flow
npm run build:rolefit:landing    # isolated Pages artifact
npm run build:rolefit
npm run build:rolefit:desktop
npm run test:rolefit:desktop     # explicit companion integration smoke
npm run check --workspace apps/role-fit-ai
npm run preview --workspace apps/role-fit-ai
```

## License

[MIT](../../LICENSE) © Xinyi Lin
