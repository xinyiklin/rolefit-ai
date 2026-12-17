import type { JobAnalysisWarning } from "../../shared/jobAnalysisWarnings.ts";
import { useCallback, useEffect, useRef, useState } from "react";
import { inferApplicationTitle, inferCompanyFromUrl } from "../lib/jobTarget";
import { sourceFromUrl, type ExtractedJobTracking } from "../lib/jobExtract";
import { dedupeSourceUrls, findDuplicateApplications } from "../lib/jobIdentity";
import type { DuplicateTarget } from "../lib/jobIdentity";
import { copyAiUsage, type ApplicationAiUsage } from "../lib/aiUsage";
import {
  applicationMutationRecords,
  applyApplicationWriteResponse,
  type ApplicationMutation
} from "../lib/applicationMutation";
import type { ApplicationFileMutationResult } from "../lib/applicationDocumentRequests";
import type { ApplicationDocumentArtifacts } from "../../shared/applicationDocumentContract.ts";
import type { FitAssessmentSnapshot } from "../../shared/fitAssessmentContract.ts";
import {
  planPostingRecordLink,
  planPostingRecordUnlink
} from "../lib/applicationRelationships.ts";
import type { NotApplyingReason } from "../lib/notApplying.ts";
import type { StageHistoryEntry } from "../../shared/applicationStageHistoryContract.ts";
import {
  SKIP_DROPS_DOCUMENTS_MESSAGE,
  STAGE_HISTORY_FULL_MESSAGE,
  mergeStageHistories,
  skipDropsDocuments,
  stageHistoryFits,
  withStatusChange
} from "../lib/applicationStageHistory.ts";
import {
  APPLICATION_STATUSES,
  applicationStatusTransitionAllowed,
  type ApplicationStatus
} from "../lib/applicationStatusTransitions.ts";
import { ghostedTimelineFullMessage, planGhostedMarks, type GhostedMark } from "../lib/ghostedMarks.ts";
import { WORKSPACE_NEWER_CODE } from "../lib/workspaceBackupContract.ts";
import { retriedCreateOverEarlier } from "../lib/preparationApplication.ts";

export type { NotApplyingReason } from "../lib/notApplying.ts";

export type { ApplicationAiUsage, StageAiUsage } from "../lib/aiUsage";

export { APPLICATION_STATUSES };
export type { ApplicationStatus };

export type ApplicationSource = "" | "LinkedIn" | "Company site" | "Referral" | "Job board" | "Recruiter" | "Other";

export const APPLICATION_SOURCES: ApplicationSource[] = [
  "",
  "LinkedIn",
  "Company site",
  "Referral",
  "Job board",
  "Recruiter",
  "Other"
];

export type { ApplicationAnswer } from "../../shared/applicationAnswerStorage.ts";
import { parseSavedApplicationAnswers, type ApplicationAnswer } from "../../shared/applicationAnswerStorage.ts";
import type { ApplicationAnswerRevision } from "../../shared/applicationAnswersContract.ts";

// A recruiter / interviewer / referral contact recorded on an application.
export type ApplicationContact = {
  name?: string;
  title?: string;
  email?: string;
  phone?: string;
};

export type SalaryPeriod = "yr" | "mo" | "hr";

export const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Temporary"] as const;

// Metadata for one document that actually went out, snapshotted to gitignored
// files under <workspace>/applications/<id>/ when the role is applied or the
// document is later updated. The active representation is strict source or an
// explicitly uploaded PDF; this record only remembers what exists so the
// detail modal can offer preview/download actions.
export type DocumentArtifacts = ApplicationDocumentArtifacts;

// An extra file the user attached to this application (transcript, portfolio,
// writing sample). Stored under <workspace>/applications/<id>/attachments/;
// the server owns name validation and this record mirrors what it wrote.
export type ApplicationAttachment = {
  fileName: string;
  label: string;
  size: number;
  contentType: string;
  savedAt: string;
};

export type Application = {
  jobWarnings?: JobAnalysisWarning[];
  id: string;
  title: string;
  company?: string;
  role?: string;
  roleDescription?: string;
  source?: ApplicationSource;
  jobUrl: string;
  jobDescription?: string;
  // Additional discovered URLs for this same posting beyond the primary jobUrl
  // (e.g. the same role seen on LinkedIn and later on the company's ATS). Capped
  // at 10; deduped by normalized URL. Lets duplicate detection match a record no
  // matter which board the user is currently looking at.
  sourceUrls?: { url: string; source?: string; addedAt: string }[];
  // Immutable captured posting text. Keep it even when it initially matches
  // jobDescription so later prepared-brief edits cannot rewrite View source or
  // change what "Prepare again" analyzes.
  rawJobDescription?: string;
  // Per-stage AI usage snapshot, captured at Apply
  // time. Whole-map-replace on tracker write — an incoming snapshot always wins, no
  // deep per-stage merge.
  aiUsage?: ApplicationAiUsage;
  status: ApplicationStatus;
  createdAt: string;
  appliedAt?: string;
  notApplyingAt?: string;
  notApplyingReasons?: NotApplyingReason[];
  notApplyingNote?: string;
  updatedAt: string;
  stageHistory?: StageHistoryEntry[];
  followupAt?: string;
  // Application deadline (ISO date) — distinct from followupAt (next personal step).
  deadline?: string;
  notes?: string;
  // Basic job metadata captured in the detail modal.
  location?: string;
  jobType?: string;
  workAuth?: string;
  // Compensation, as advertised or negotiated. Stored as plain integers in the
  // chosen currency; min/max may be set independently.
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string;
  salaryPeriod?: SalaryPeriod;
  // Free-text interview prep the user keeps for this role.
  interviewTips?: string;
  contacts?: ApplicationContact[];
  // Compact, bounded Fit Assessment snapshot. Full provider responses and
  // historical numeric scores never enter tracker storage.
  // Current strict on-disk field name. Preview upgrades rewrite stored data
  // explicitly rather than retaining runtime aliases.
  fitAssessment?: FitAssessmentSnapshot;
  templateId?: string;
  // Which resume actually went out — the AI-tailored draft or the original/base
  // (the AI may judge the base already a strong fit). Captured at Apply time.
  resumeUsed?: "tailored" | "base";
  // Metadata for the snapshots saved to the workspace at Apply time and by a
  // later explicit document update. Both kinds carry the same shape.
  resumeArtifacts?: DocumentArtifacts;
  coverLetterArtifacts?: DocumentArtifacts;
  attachments?: ApplicationAttachment[];
  // Application-question answers the user saved from the Application Questions tab.
  applicationAnswers?: ApplicationAnswer[];
  // Stable tracker ids the user reviewed and explicitly kept separate from this
  // application. Either side of a pair may carry the decision.
  duplicateDismissedIds?: string[];
  // Separate decisions or attempts for the same posting share this relationship
  // id while retaining independent application ids, dates, documents, and status.
  jobPostingGroupId?: string;
};

// Normalize historical stage keys as records enter the client so every later
// mutation writes only canonical names.
function canonicalizeApplicationAiUsage(application: Application): Application {
  if (!application.aiUsage) return application;
  return { ...application, aiUsage: copyAiUsage(application.aiUsage) };
}

// Preparing and generating answers are session-local; explicit Save may create
// a Draft from this common tracker skeleton.
// crypto.randomUUID exists only in secure contexts (https / localhost). Served
// over a LAN IP or plain http it is undefined and would throw, so fall back to a
// unique-enough id for these client-side pipeline keys.
export function newApplicationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function nextApplicationRevision(previous?: string): string {
  const now = Date.now();
  const previousTime = previous ? Date.parse(previous) : Number.NaN;
  return new Date(
    Number.isFinite(previousTime) ? Math.max(now, previousTime + 1) : now
  ).toISOString();
}

function cleanApplicationString(value: unknown, max = 200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanApplicationSource(value: unknown): ApplicationSource {
  if (typeof value !== "string" || !value.trim()) return "";
  return APPLICATION_SOURCES.includes(value as ApplicationSource)
    ? (value as ApplicationSource)
    : "Other";
}

export function makeApplicationRecord(
  jobUrl: string,
  jobDescription: string,
  status: "draft" | "applied" | "not_applying",
  metadata: ExtractedJobTracking = {}
): Application {
  const now = new Date().toISOString();
  const role = cleanApplicationString(metadata.role || metadata.title);
  const company = cleanApplicationString(metadata.company);
  const source = cleanApplicationSource(metadata.source);
  const application: Application = {
    id: newApplicationId(),
    title: [role, company].filter(Boolean).join(" at ") || inferApplicationTitle(jobUrl, jobDescription),
    company: company || inferCompanyFromUrl(jobUrl),
    role,
    source,
    jobUrl: jobUrl.trim(),
    jobDescription: jobDescription.trim(),
    status,
    createdAt: now,
    updatedAt: now
  };

  const roleDescription = cleanApplicationString(metadata.roleDescription, 2_000);
  const location = cleanApplicationString(metadata.location);
  const jobType = cleanApplicationString(metadata.jobType, 60);
  const workAuth = cleanApplicationString(metadata.workAuth, 80);
  if (roleDescription) application.roleDescription = roleDescription;
  if (location) application.location = location;
  if (jobType) application.jobType = jobType;
  if (workAuth) application.workAuth = workAuth;
  if (typeof metadata.salaryMin === "number") application.salaryMin = metadata.salaryMin;
  if (typeof metadata.salaryMax === "number") application.salaryMax = metadata.salaryMax;
  if (metadata.salaryCurrency) application.salaryCurrency = cleanApplicationString(metadata.salaryCurrency, 8);
  if (metadata.salaryPeriod) application.salaryPeriod = metadata.salaryPeriod;
  return application;
}

export type SaveApplicationAnswerTarget =
  | { applicationId: string }
  | {
      draftId: string;
      jobUrl: string;
      jobDescription: string;
      rawJobDescription?: string;
      metadata?: ExtractedJobTracking;
      jobWarnings?: JobAnalysisWarning[];
      fitAssessment?: FitAssessmentSnapshot;
      aiUsage?: ApplicationAiUsage;
      jobPostingGroupId?: string;
    };

export type SaveApplicationAnswerInput = {
  answer: ApplicationAnswerRevision;
  target: SaveApplicationAnswerTarget;
  preserveDraft?: boolean;
};

export class ApplicationAnswerSaveError extends Error {
  constructor(message: string, readonly code: "conflict" | "deleted" | "invalid" | "save-failed") {
    super(message);
    this.name = "ApplicationAnswerSaveError";
  }
}

function sameSavedAnswer(left: ApplicationAnswer, right: ApplicationAnswer): boolean {
  const { savedAt: _leftSavedAt, ...leftRevision } = left;
  const { savedAt: _rightSavedAt, ...rightRevision } = right;
  return JSON.stringify(leftRevision) === JSON.stringify(rightRevision);
}

const MAX_SOURCE_URLS = 10;

// A tracker read the server refused; `newer` marks a tracker saved by a newer RoleFit (D095).
class TrackerReadError extends Error {
  readonly newer: boolean;

  constructor(message: string, code: unknown) {
    super(message);
    this.name = "TrackerReadError";
    this.newer = code === WORKSPACE_NEWER_CODE;
  }
}

class ApplicationConflictError extends Error {
  applications: Application[];

  constructor(message: string, applications: Application[]) {
    super(message);
    this.name = "ApplicationConflictError";
    this.applications = applications.map(canonicalizeApplicationAiUsage);
  }
}

// `notice` is the server's message when it left unreadable records out (saving is paused).
type TrackerRead =
  | { notModified: true }
  | { notModified: false; applications: Application[]; revision: string | null; path: string; notice: string };

// GET the tracker. With a known revision the server answers 304 when this tab
// already holds it, so an unchanged tracker is never downloaded again.
async function readTracker(knownRevision: string | null): Promise<TrackerRead> {
  const res = await fetch(
    "/api/applications",
    knownRevision ? { headers: { "If-None-Match": `"${knownRevision}"` } } : undefined
  );
  if (res.status === 304) return { notModified: true };
  const data = await res.json();
  if (!res.ok) throw new TrackerReadError(data.error ?? "Failed to load applications.", data.code);
  return {
    notModified: false,
    applications: Array.isArray(data.applications)
      ? data.applications.map(canonicalizeApplicationAiUsage)
      : [],
    revision: typeof data.revision === "string" ? data.revision : null,
    path: typeof data.path === "string" ? data.path : "",
    notice: Array.isArray(data.invalidRecords) && data.invalidRecords.length
      ? typeof data.invalidRecordsMessage === "string" ? data.invalidRecordsMessage : "Some tracker records could not be read."
      : ""
  };
}

export function useApplications() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  // True only after this hook has received an authoritative applications
  // snapshot from the server. Extension inbox polling uses this boundary so a
  // one-shot import cannot run its duplicate gate against the mount-time [].
  const [hasLoadedApplications, setHasLoadedApplications] = useState(false);
  const [error, setError] = useState("");
  const [workspaceNewer, setWorkspaceNewer] = useState(false);
  // Read synchronously by a caller awaiting refresh(), before React re-renders.
  const workspaceNewerRef = useRef(false);
  const markWorkspaceNewer = useCallback((newer: boolean) => {
    workspaceNewerRef.current = newer;
    setWorkspaceNewer(newer);
  }, []);
  const isTrackerNewer = useCallback(() => workspaceNewerRef.current, []);
  const [storagePath, setStoragePath] = useState("");
  const [pendingWrites, setPendingWrites] = useState(0);
  // Synchronous source for optimistic mutations. Keeping mutation side effects
  // out of React state-updater callbacks avoids duplicate writes under Strict
  // Mode and lets callers await the exact write they initiated.
  const applicationsRef = useRef<Application[]>([]);
  const persistVersion = useRef(0);
  const readVersion = useRef(0);
  const refreshInFlight = useRef<Promise<boolean> | null>(null);
  const persistQueue = useRef<Promise<void>>(Promise.resolve());
  // Last server-confirmed snapshot, updated after every successful queued
  // write (even when a newer optimistic write is already pending). Rolling a
  // failed latest write back to its immediate `previous` state can resurrect
  // an earlier optimistic edit whose own request also failed. This ref always
  // represents the durable state we can safely return to.
  const confirmedApplications = useRef<Application[]>([]);
  // The server revision `confirmedApplications` reflects, or null when unknown.
  // Both refs change together — in the mount read before any write, inside the
  // write queue, or in a drained refresh — so a queued write always sends the
  // revision of the state it will be applied to.
  const confirmedRevision = useRef<string | null>(null);
  const conflictMessage = useRef("");
  // A non-conflict failure of a write that was already superseded by a newer
  // pending write cannot setError directly (the newer request owns the error
  // line) — carry the message so the newer request's settle still surfaces it
  // instead of silently absorbing the dropped edit.
  const supersededFailure = useRef("");
  const answerSaveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const establishedDraftIds = useRef(new Set<string>());
  const lastPersistError = useRef("");
  // The last full read's notice; a 304 refresh keeps it.
  const trackerNotice = useRef("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const readId = readVersion.current + 1;
      readVersion.current = readId;
      const loadVersion = persistVersion.current;
      try {
        const read = await readTracker(null);
        if (cancelled) return;
        // A mutation started while the initial GET was in flight. Its queued
        // write/rollback is now authoritative; never replace it with this older
        // read snapshot.
        if (readId !== readVersion.current || loadVersion !== persistVersion.current) return;
        if (read.notModified) return;
        const loaded = read.applications;
        confirmedApplications.current = loaded;
        confirmedRevision.current = read.revision;
        applicationsRef.current = loaded;
        setApplications(loaded);
        setHasLoadedApplications(true);
        setStoragePath(read.path);
        trackerNotice.current = read.notice;
        conflictMessage.current = "";
        setError(read.notice);
        markWorkspaceNewer(false);
      } catch (err) {
        if (!cancelled && readId === readVersion.current) {
          setError(err instanceof Error ? err.message : "Failed to load applications.");
          if (err instanceof TrackerReadError && err.newer) markWorkspaceNewer(true);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Every changed record carries the revision this tab started from. The server
  // preserves unmutated disk rows and rejects a stale same-record edit with 409,
  // preventing one tab from silently overwriting a newer edit in another.
  const persist = useCallback(async (next: Application[], mutations: ApplicationMutation[]) => {
    setPendingWrites((count) => count + 1);
    // A mutation started after a surfaced conflict is an explicit user retry.
    // Clear the prior notice then; already-queued writes do not pass this branch
    // after the conflict arrives, so they cannot silently erase the warning.
    if (conflictMessage.current) {
      conflictMessage.current = "";
      setError("");
    }
    const requestId = persistVersion.current + 1;
    persistVersion.current = requestId;
    const write = persistQueue.current.catch(() => undefined).then(async (): Promise<Application[]> => {
      const res = await fetch("/api/applications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applications: applicationMutationRecords(next, mutations),
          mutations,
          baseRevision: confirmedRevision.current
        })
      });
      const data = await res.json();
      if (!res.ok) {
        const message = typeof data.error === "string" ? data.error : "Save failed.";
        if (data.code === WORKSPACE_NEWER_CODE) markWorkspaceNewer(true);
        if (res.status === 409 && Array.isArray(data.applications)) {
          const conflict = new ApplicationConflictError(message, data.applications);
          confirmedApplications.current = conflict.applications;
          confirmedRevision.current = typeof data.revision === "string" ? data.revision : null;
          throw conflict;
        }
        throw new Error(message);
      }
      if (!Array.isArray(data.applications)) throw new Error("Save returned an invalid applications list.");
      const incoming = data.applications.map(canonicalizeApplicationAiUsage);
      let confirmed: Application[];
      try {
        confirmed = applyApplicationWriteResponse(confirmedApplications.current, {
          applications: incoming,
          order: Array.isArray(data.order) ? data.order : undefined
        });
        confirmedRevision.current = typeof data.revision === "string" ? data.revision : null;
      } catch {
        // The write succeeded but its sparse response could not be placed.
        // Adopt the whole tracker instead of guessing (no write can race this:
        // it runs inside the write queue).
        const read = await readTracker(null);
        if (read.notModified) throw new Error("Save returned an invalid applications list.");
        confirmed = read.applications;
        confirmedRevision.current = read.revision;
      }
      confirmedApplications.current = confirmed;
      return confirmed;
    });
    persistQueue.current = write.then(
      () => undefined,
      () => undefined
    );

    try {
      const confirmed = await write;
      setHasLoadedApplications(true);
      // Trust changed/new server rows while retaining unchanged references.
      if (requestId === persistVersion.current) {
        applicationsRef.current = confirmed;
        setApplications(confirmed);
        setError(conflictMessage.current || supersededFailure.current);
        supersededFailure.current = "";
      }
      return true;
    } catch (err) {
      lastPersistError.current = err instanceof Error ? err.message : "Save failed.";
      if (err instanceof ApplicationConflictError) {
        setHasLoadedApplications(true);
        conflictMessage.current = err.message;
        setError(err.message);
      } else if (requestId !== persistVersion.current) {
        supersededFailure.current = err instanceof Error ? err.message : "Save failed.";
      }
      if (requestId === persistVersion.current) {
        applicationsRef.current = confirmedApplications.current;
        setApplications(confirmedApplications.current);
        setError(conflictMessage.current || (err instanceof Error ? err.message : "Save failed."));
        supersededFailure.current = "";
      }
      return false;
    } finally {
      setPendingWrites((count) => Math.max(0, count - 1));
    }
  }, []);

  const createApplication = useCallback(
    (incoming: Application) => {
      const current = applicationsRef.current;
      if (current.some((application) => application.id === incoming.id)) {
        setError("A tracker record with this application id already exists. Nothing was saved.");
        return Promise.resolve(false);
      }
      const now = new Date().toISOString();
      const created: Application = {
        ...incoming,
        createdAt: incoming.createdAt || now,
        updatedAt: now
      };
      const next = [created, ...current];
      applicationsRef.current = next;
      setApplications(next);
      return persist(next, [{
        id: created.id,
        operation: "upsert",
        baseUpdatedAt: null
      }]);
    },
    [persist]
  );

  const updateApplicationById = useCallback(
    (incoming: Application) => {
      const current = applicationsRef.current;
      const idx = current.findIndex((application) => application.id === incoming.id);
      if (idx < 0) {
        setError("The application selected for this preparation no longer exists. Nothing was saved.");
        return Promise.resolve(false);
      }
      const existing = current[idx];
      if (!applicationStatusTransitionAllowed(existing.status, incoming.status)) {
        setError(
          `The saved ${existing.status.replace("_", " ")} record cannot move to ${incoming.status.replace("_", " ")}. Nothing was saved.`
        );
        return Promise.resolve(false);
      }
      const updated: Application = {
        ...incoming,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: nextApplicationRevision(existing.updatedAt)
      };
      const next = current.map((application, index) => index === idx ? updated : application);
      applicationsRef.current = next;
      setApplications(next);
      return persist(next, [{
        id: existing.id,
        operation: "upsert",
        baseUpdatedAt: existing.updatedAt
      }]);
    },
    [persist]
  );

  // Serialize answer saves before taking their base revision. A stable draft id
  // makes retries after a lost response resolve to the same tracker record.
  const saveApplicationAnswer = useCallback((input: SaveApplicationAnswerInput): Promise<Application> => {
    const captured = structuredClone(input);
    const save = answerSaveQueue.current.catch(() => undefined).then(async () => {
      let tail: Promise<void>;
      do {
        tail = persistQueue.current;
        await tail;
      } while (tail !== persistQueue.current);
      const { answer, target, preserveDraft } = captured;
      const id = "applicationId" in target ? target.applicationId : target.draftId;
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
        throw new ApplicationAnswerSaveError("The selected application identity is invalid. Nothing was saved.", "invalid");
      }
      if (!preserveDraft && (answer.status !== "ready" || !answer.compliant)) {
        throw new ApplicationAnswerSaveError("Resolve the answer's formatting rules or explicitly save it as a draft.", "invalid");
      }
      const savedAnswer: ApplicationAnswer = {
        ...answer,
        ...(answer.applicationId !== id ? { originId: answer.originId ?? answer.applicationId } : {}),
        applicationId: id,
        savedAt: new Date().toISOString()
      };
      if (!parseSavedApplicationAnswers([savedAnswer], id)) {
        throw new ApplicationAnswerSaveError("The answer or its revision receipt is invalid or too large. Nothing was saved.", "invalid");
      }
      const current = applicationsRef.current;
      const existing = current.find((application) => application.id === id);
      if (!existing && ("applicationId" in target || establishedDraftIds.current.has(id))) {
        throw new ApplicationAnswerSaveError("This application was deleted. Your answer is still available here.", "deleted");
      }
      const duplicate = existing?.applicationAnswers?.find((entry) => entry.id === answer.id);
      if (duplicate) {
        if (!sameSavedAnswer(duplicate, savedAnswer)) {
          throw new ApplicationAnswerSaveError("That answer revision already has different saved text. Save your edit as a new revision.", "conflict");
        }
      }
      const draft = "draftId" in target ? {
        ...makeApplicationRecord(target.jobUrl, target.jobDescription, "draft", target.metadata),
        id,
        rawJobDescription: target.rawJobDescription,
        jobWarnings: target.jobWarnings,
        fitAssessment: target.fitAssessment,
        aiUsage: target.aiUsage,
        jobPostingGroupId: target.jobPostingGroupId
      } : null;
      const base = existing ?? draft!;
      const applicationAnswers = duplicate ? base.applicationAnswers! : [...(base.applicationAnswers ?? []), savedAnswer];
      if (!parseSavedApplicationAnswers(applicationAnswers, id)) {
        throw new ApplicationAnswerSaveError("This application's saved answers exceed the storage limit. No answer was shortened or removed.", "invalid");
      }
      const application = { ...base, applicationAnswers };
      const saved = existing
        ? await updateApplicationById(application)
        : await createApplication(application);
      const confirmed = confirmedApplications.current.find((entry) => entry.id === id);
      const confirmedAnswer = confirmed?.applicationAnswers?.find((entry) => entry.id === answer.id);
      // A retry may receive 409 because its previous request committed before
      // the connection failed. Only that exact saved revision proves success.
      if (confirmed && confirmedAnswer && sameSavedAnswer(confirmedAnswer, savedAnswer)) {
        if (!saved) {
          conflictMessage.current = "";
          setError("");
        }
        establishedDraftIds.current.add(id);
        return confirmed;
      }
      if (!saved) {
        throw new ApplicationAnswerSaveError(lastPersistError.current || "The answer could not be saved. Your draft is still available.", conflictMessage.current ? "conflict" : "save-failed");
      }
      throw new ApplicationAnswerSaveError("The saved answer could not be confirmed. Your draft is still available.", "save-failed");
    });
    answerSaveQueue.current = save;
    return save;
  }, [createApplication, updateApplicationById]);

  // Full overwrite of one application by id (the detail modal's save path).
  // Incoming wins for every editable field; only id and createdAt are pinned.
  const saveApplication = useCallback(
    (incoming: Application) => {
      return applicationsRef.current.some((application) => application.id === incoming.id)
        ? updateApplicationById(incoming)
        : createApplication(incoming);
    },
    [createApplication, updateApplicationById]
  );

  const updateStatus = useCallback(
    (id: string, status: ApplicationStatus) => {
      const current = applicationsRef.current;
      const existing = current.find((a) => a.id === id);
      if (!existing) return;
      if (!applicationStatusTransitionAllowed(existing.status, status)) {
        setError("That stage change would rewrite application history. Nothing was saved.");
        return;
      }
      if (!stageHistoryFits(existing, status)) {
        setError(STAGE_HISTORY_FULL_MESSAGE);
        return;
      }
      if (skipDropsDocuments(existing, status)) {
        setError(SKIP_DROPS_DOCUMENTS_MESSAGE);
        return;
      }
      const now = nextApplicationRevision(existing.updatedAt);
      const next = current.map((a) => a.id === id ? withStatusChange(a, status, now) : a);
      applicationsRef.current = next;
      setApplications(next);
      void persist(next, [{ id, operation: "upsert", baseUpdatedAt: existing.updatedAt }]);
    },
    [persist]
  );

  // Bulk Ghosted marks are one atomic revision-checked write: every record
  // moves with its stage entry or none does. Records no longer Applied or
  // Interviewing are skipped. Resolves to how many were marked (0 when nothing
  // was left to mark), or null when the write was refused or failed.
  const markGhosted = useCallback(
    (marks: GhostedMark[]) => {
      const plan = planGhostedMarks(applicationsRef.current, marks, nextApplicationRevision);
      if (plan.kind === "history-full") {
        setError(ghostedTimelineFullMessage(plan.application));
        return Promise.resolve(null);
      }
      if (!plan.mutations.length) return Promise.resolve(0);
      applicationsRef.current = plan.next;
      setApplications(plan.next);
      return persist(plan.next, plan.mutations).then((saved) => (saved ? plan.mutations.length : null));
    },
    [persist]
  );

  const remove = useCallback(
    (id: string) => {
      const current = applicationsRef.current;
      const existing = current.find((a) => a.id === id);
      if (!existing) return;
      const next = current.filter((a) => a.id !== id);
      applicationsRef.current = next;
      setApplications(next);
      // A delete needs no record body. Its revision still prevents a queued
      // delete from silently removing a newer server record.
      void persist(next, [{ id, operation: "delete", baseUpdatedAt: existing.updatedAt }]);
    },
    [persist]
  );

  const getApplication = useCallback(
    (id: string) => applicationsRef.current.find((application) => application.id === id),
    []
  );

  // A create refused because its id exists is an earlier Apply/Skip attempt
  // whose reply was lost: clear the refusal's banner and write over that row.
  const confirmCreated = useCallback((retried: Application) => {
    const earlier = applicationsRef.current.find((application) => application.id === retried.id);
    if (!earlier) return Promise.resolve(false);
    conflictMessage.current = "";
    setError("");
    return updateApplicationById(retriedCreateOverEarlier(earlier, retried));
  }, [updateApplicationById]);

  // Layered duplicate scan (same-posting/repost/same-company-role, tiered
  // confidence) against every stored application — see src/lib/jobIdentity.ts.
  // This never selects a write target; callers decide how to handle
  // exact/high/possible matches through the preparation relationship dialog.
  const findDuplicatesForTarget = useCallback(
    (target: DuplicateTarget) => findDuplicateApplications(target, applicationsRef.current),
    []
  );

  // Assign one posting relationship to every requested record and every member
  // of their pre-existing groups. The sparse multi-record mutation is one
  // server-side lock/revision transaction, so a conflict cannot leave one side
  // linked while another remains unchanged.
  const linkPostingRecords = useCallback(
    async (applicationIds: string[], groupId?: string) => {
      const current = applicationsRef.current;
      const plan = planPostingRecordLink(current, applicationIds, groupId);
      if (!plan) return null;
      const affectedIds = new Set(plan.applicationIds);
      const affected = current.filter((application) => affectedIds.has(application.id));
      const changed = affected.filter(
        (application) => application.jobPostingGroupId !== plan.groupId
      );
      if (!changed.length) return plan.groupId;

      const revisions = new Map(
        changed.map((application) => [
          application.id,
          nextApplicationRevision(application.updatedAt)
        ])
      );
      const next = current.map((application) => {
        const revision = revisions.get(application.id);
        return revision
          ? {
              ...application,
              jobPostingGroupId: plan.groupId,
              updatedAt: revision
            }
          : application;
      });
      applicationsRef.current = next;
      setApplications(next);
      const saved = await persist(
        next,
        changed.map((application): ApplicationMutation => ({
          id: application.id,
          operation: "upsert",
          baseUpdatedAt: application.updatedAt
        }))
      );
      return saved ? plan.groupId : null;
    },
    [persist]
  );

  // Merge a duplicate group into one canonical record: keep the canonical's
  // fields, absorb every other member's discovered URLs as sourceUrls, adopt the
  // earliest createdAt, backfill rawJobDescription/aiUsage only when the canonical
  // lacks them, then delete the other members. Destructive (removes rows) — the
  // caller confirms first. No-ops on an unknown canonicalId or a <2 member set,
  // so a stale group (already merged in another tab) can't drop data.
  const mergeApplications = useCallback(
    async (memberIds: string[], canonicalId: string) => {
      const current = applicationsRef.current;
      const ids = new Set(memberIds);
      const members = current.filter((a) => ids.has(a.id));
      const canonical = members.find((a) => a.id === canonicalId);
      if (!canonical || members.length < 2) return false;
      const now = new Date().toISOString();
      const others = members.filter((a) => a.id !== canonicalId);
      // Like the rest of a merge, history follows the canonical record: only a
      // submitted one can hold the members' entries.
      const stageHistory = canonical.appliedAt
        ? mergeStageHistories(canonical.stageHistory, others.map((member) => member.stageHistory))
        : canonical.stageHistory;
      if (stageHistory === null) {
        setError("These records together hold more stage history than one application can keep. Nothing was merged.");
        return false;
      }

      // Union sourceUrls: every member's sourceUrls + every non-canonical
      // member's primary jobUrl. Dedup/primary-exclusion/cap/earliest-addedAt
      // rules live in the shared dedupeSourceUrls (one implementation with
      // the upsert merge and the server sanitizer).
      const candidates: { url?: string; source?: string; addedAt?: string }[] = [
        ...members.flatMap((member) => member.sourceUrls ?? []),
        ...others
          .map((member) => (member.jobUrl ?? "").trim())
          .filter(Boolean)
          .map((url) => ({ url, source: sourceFromUrl(url) || undefined, addedAt: now }))
      ];
      const deduped = dedupeSourceUrls(candidates, canonical.jobUrl, now, MAX_SOURCE_URLS);
      const sourceUrls = deduped.length ? deduped : undefined;

      // ISO timestamps sort lexically, so min() is a plain string comparison.
      const earliestCreatedAt = members
        .map((m) => m.createdAt)
        .filter(Boolean)
        .sort()[0] || canonical.createdAt;

      const inheritedDismissals = Array.from(
        new Set(members.flatMap((member) => member.duplicateDismissedIds ?? []))
      ).filter((id) => !ids.has(id));
      const postingPlan = planPostingRecordLink(
        current,
        members.map((member) => member.id),
        canonical.jobPostingGroupId
      );
      const survivingPostingMemberIds = new Set(
        (postingPlan?.applicationIds ?? []).filter(
          (id) => id === canonical.id || !ids.has(id)
        )
      );
      const retainedPostingGroupId = survivingPostingMemberIds.size > 1
        ? postingPlan?.groupId
        : undefined;
      const relationshipChanges = retainedPostingGroupId
        ? current.filter(
            (application) =>
              application.id !== canonical.id
              && survivingPostingMemberIds.has(application.id)
              && application.jobPostingGroupId !== retainedPostingGroupId
          )
        : [];
      const relationshipRevisions = new Map(
        relationshipChanges.map((application) => [
          application.id,
          nextApplicationRevision(application.updatedAt)
        ])
      );
      const merged: Application = {
        ...canonical,
        sourceUrls,
        rawJobDescription: canonical.rawJobDescription || others.find((m) => m.rawJobDescription)?.rawJobDescription,
        aiUsage: canonical.aiUsage ?? others.find((m) => m.aiUsage)?.aiUsage,
        stageHistory,
        duplicateDismissedIds: inheritedDismissals.length ? inheritedDismissals : undefined,
        jobPostingGroupId: retainedPostingGroupId,
        createdAt: earliestCreatedAt,
        updatedAt: nextApplicationRevision(canonical.updatedAt)
      };

      const next = current
        .filter((a) => !ids.has(a.id) || a.id === canonicalId)
        .map((a) => {
          if (a.id === canonicalId) return merged;
          const revision = relationshipRevisions.get(a.id);
          return revision
            ? { ...a, jobPostingGroupId: retainedPostingGroupId, updatedAt: revision }
            : a;
        });
      applicationsRef.current = next;
      setApplications(next);
      return persist(next, [
        { id: canonical.id, operation: "upsert", baseUpdatedAt: canonical.updatedAt },
        ...relationshipChanges.map((application): ApplicationMutation => ({
          id: application.id,
          operation: "upsert",
          baseUpdatedAt: application.updatedAt
        })),
        ...others.map((application): ApplicationMutation => ({
          id: application.id,
          operation: "delete",
          baseUpdatedAt: application.updatedAt
        }))
      ]);
    },
    [persist]
  );

  // Detach one record from an existing posting relationship without deleting
  // or merging history. Every group member is revision-checked in one batch,
  // and cross-boundary duplicate dismissals keep the reviewed separation from
  // immediately resurfacing as a duplicate suggestion.
  const unlinkPostingRecord = useCallback(
    async (applicationId: string) => {
      const current = applicationsRef.current;
      const plan = planPostingRecordUnlink(current, applicationId);
      if (!plan) return false;
      const affectedIds = new Set(plan.applicationIds);
      const clearGroupIds = new Set(plan.clearGroupApplicationIds);
      const remainingIds = new Set(plan.remainingApplicationIds);
      const affected = current.filter((application) => affectedIds.has(application.id));
      const next = current.map((application) => {
        if (!affectedIds.has(application.id)) return application;
        const dismissed = new Set(application.duplicateDismissedIds ?? []);
        if (application.id === plan.detachedApplicationId) {
          for (const id of remainingIds) dismissed.add(id);
        } else {
          dismissed.add(plan.detachedApplicationId);
        }
        const updated: Application = {
          ...application,
          duplicateDismissedIds: [...dismissed],
          updatedAt: nextApplicationRevision(application.updatedAt)
        };
        if (clearGroupIds.has(application.id)) delete updated.jobPostingGroupId;
        return updated;
      });

      applicationsRef.current = next;
      setApplications(next);
      return persist(
        next,
        affected.map((application): ApplicationMutation => ({
          id: application.id,
          operation: "upsert",
          baseUpdatedAt: application.updatedAt
        }))
      );
    },
    [persist]
  );

  // Persist the user's unrelated decision symmetrically in one revision-checked
  // mutation. Requested members bring their existing posting groups with them,
  // so a later match against a peer cannot resurrect the same warning.
  const markPostingRecordsUnrelated = useCallback(
    async (memberIds: string[]) => {
      const current = applicationsRef.current;
      const requestedIds = new Set(memberIds);
      const requested = current.filter((application) => requestedIds.has(application.id));
      if (requested.length !== requestedIds.size || requested.length < 2) return false;
      const requestedGroupIds = new Set(
        requested.flatMap((application) =>
          application.jobPostingGroupId ? [application.jobPostingGroupId] : []
        )
      );
      const members = current.filter((application) =>
        requestedIds.has(application.id)
        || Boolean(
          application.jobPostingGroupId
          && requestedGroupIds.has(application.jobPostingGroupId)
        )
      );

      const memberIdSet = new Set(members.map((application) => application.id));
      const mutations: ApplicationMutation[] = [];
      const next = current.map((application) => {
        if (!memberIdSet.has(application.id)) return application;
        const dismissed = new Set(application.duplicateDismissedIds ?? []);
        for (const otherId of memberIdSet) {
          if (otherId !== application.id) dismissed.add(otherId);
        }
        mutations.push({
          id: application.id,
          operation: "upsert",
          baseUpdatedAt: application.updatedAt
        });
        return {
          ...application,
          duplicateDismissedIds: [...dismissed],
          updatedAt: nextApplicationRevision(application.updatedAt)
        };
      });

      applicationsRef.current = next;
      setApplications(next);
      return persist(next, mutations);
    },
    [persist]
  );

  // Tracker cleanup keeps its fire-and-report UI contract; preparation flows
  // call the awaited operation directly so their receipt can report conflicts.
  const dismissDuplicateGroup = useCallback(
    (memberIds: string[]) => {
      void markPostingRecordsUnrelated(memberIds);
    },
    [markPostingRecordsUnrelated]
  );

  const refresh = useCallback(() => {
    if (refreshInFlight.current) return refreshInFlight.current;

    const request = (async () => {
      const readId = readVersion.current + 1;
      readVersion.current = readId;
      try {
        // A GET racing an older queued PUT can finish last with the pre-write
        // snapshot and make a successful local edit appear to vanish. Drain
        // writes added while an earlier tail settles, then retry if a write
        // begins during GET.
        while (readId === readVersion.current) {
          let queue: Promise<void>;
          do {
            queue = persistQueue.current;
            await queue.catch(() => undefined);
          } while (queue !== persistQueue.current);
          const refreshVersion = persistVersion.current;
          const read = await readTracker(confirmedRevision.current);
          if (refreshVersion !== persistVersion.current) continue;
          // 304: the drained confirmed snapshot is exactly the server's tracker.
          const loaded = read.notModified ? confirmedApplications.current : read.applications;
          if (!read.notModified) {
            confirmedApplications.current = loaded;
            confirmedRevision.current = read.revision;
            setStoragePath(read.path);
            trackerNotice.current = read.notice;
          }
          applicationsRef.current = loaded;
          setApplications(loaded);
          setHasLoadedApplications(true);
          conflictMessage.current = "";
          setError(trackerNotice.current);
          markWorkspaceNewer(false);
          return true;
        }
        return false;
      } catch (err) {
        if (readId === readVersion.current) {
          setError(err instanceof Error ? err.message : "Failed to load applications.");
          // Only a successful read clears it; any other failure says nothing new.
          if (err instanceof TrackerReadError && err.newer) markWorkspaceNewer(true);
        }
        return false;
      }
    })();

    refreshInFlight.current = request;
    void request.finally(() => {
      if (refreshInFlight.current === request) refreshInFlight.current = null;
    });
    return request;
  }, []);

  const getTrackerRevision = useCallback(() => confirmedRevision.current, []);
  const syncFileWrite = useCallback(async (
    baseRevision: string | null,
    result: ApplicationFileMutationResult
  ) => {
    const previous = confirmedApplications.current;
    // Never overwrite optimistic work or race a GET started before this commit.
    if (result.ok && result.revision && baseRevision && confirmedRevision.current === baseRevision
      && !refreshInFlight.current && applicationsRef.current === previous
      && previous.some((row) => row.id === result.application.id)) {
      const next = applyApplicationWriteResponse(previous, {
        applications: [canonicalizeApplicationAiUsage(result.application)],
        order: previous.map((row) => row.id)
      });
      confirmedRevision.current = result.revision;
      confirmedApplications.current = next;
      applicationsRef.current = next;
      setApplications(next);
      return;
    }
    if (refreshInFlight.current) await refreshInFlight.current;
    await refresh();
  }, [refresh]);

  return {
    getTrackerRevision,
    syncFileWrite,
    applications,
    isLoading,
    hasLoadedApplications,
    error,
    workspaceNewer,
    isTrackerNewer,
    storagePath,
    pendingWrites,
    createApplication,
    updateApplicationById,
    saveApplication,
    saveApplicationAnswer,
    updateStatus,
    markGhosted,
    remove,
    getApplication,
    confirmCreated,
    findDuplicatesForTarget,
    linkPostingRecords,
    unlinkPostingRecord,
    markPostingRecordsUnrelated,
    mergeApplications,
    dismissDuplicateGroup,
    refresh
  };
}
