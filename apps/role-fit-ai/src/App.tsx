import { buildResumePolishScope } from "./lib/resumePolishScope.ts";
import { currentResumeConcerns } from "./resume/proposalWarnings.ts";
import { flattenResumeTargets } from "../shared/resumePolishContract.ts";
import { profileBackgroundLimitError } from "../shared/candidateProfileContract.ts";
import { useApplicationReview } from "./hooks/useApplicationReview";
import { buildApplicationReviewInput } from "./lib/applicationReview";
import { ApplicationReview } from "./sections/tabs/prepare/ApplicationReview";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject
} from "react";
import {
  Download,
  FileDown,
  FilePlus2,
  FileText,
  FolderOpen,
  LayoutTemplate,
  Save,
  Settings,
  Upload
} from "lucide-react";

import { analyzeResumeText, type PolishedResume } from "./resumeEngine";
import { ApplicationsLoadingSkeleton, AnalyticsLoadingSkeleton } from "./sections/PageLoadingSkeleton";

import { useDebouncedValue } from "./hooks/useDebouncedValue";
import { useDocStyle } from "@typeset/editor/hooks/useDocStyle.ts";
import { createHistoryClock } from "@typeset/editor/hooks/historyClock.ts";
import { commitDetachedHistory } from "./lib/detachedHistory";
import { FormattingToolbar } from "@typeset/editor/components/toolbar/FormattingToolbar.tsx";
import { DocumentStructureControls } from "@typeset/editor/components/toolbar/DocumentStructureControls.tsx";
import {
  type InlineFormatState,
  type TypesetCaret,
  type TypesetEditorHandle
} from "@typeset/editor/sections/editor/TypesetEditor.tsx";
import { DOC_PAGE_WIDTH_PX, DOC_STYLE_BOUNDS, toDocumentStyle } from "@typeset/engine/lib/documentStyle.ts";
import {
  STYLE_FIELD_MARK_DEFAULTS,
  globalAlignmentState,
  styleFieldDefaultSizePt,
  styleFieldFontStates,
  styleFieldMarkStates,
  styleFieldSizeStates
} from "@typeset/engine/lib/styleFieldFormatting.ts";
import { useAiSettings } from "./hooks/useAiSettings";
import { useAvailableProviders } from "./hooks/useAvailableProviders";
import { useApplicationAnswers } from "./hooks/useApplicationAnswers";
import { useApplications, type Application, type SaveApplicationAnswerTarget } from "./hooks/useApplications";
import { useAutoGhosting } from "./hooks/useAutoGhosting";
import { todayIso } from "./lib/dateInput";
import { useResumeEditor, type SeedOptions } from "./hooks/useResumeEditor";
import { useResumeImport } from "./hooks/useResumeImport";
import { useResumeExport } from "./hooks/useResumeExport";
import { useCoverLetter } from "./hooks/useCoverLetter";
import { useCoverLetterEditor } from "./hooks/useCoverLetterEditor";
import { usePreparedCoverLetter } from "./hooks/usePreparedCoverLetter";
import { useDialog } from "./hooks/useDialog";
import {
  useAutosaveDraft,
  useBeforeUnloadGuard,
  recoverAutosaveDraft,
  clearAutosaveDraft,
  type AutosavedDraft
} from "./hooks/useAutosaveDraft";
import {
  useCoverLetterAutosaveDraft,
  recoverCoverLetterAutosaveDraft,
  clearCoverLetterAutosaveDraft,
  type CoverLetterAutosavedDraft
} from "./hooks/useCoverLetterAutosaveDraft";
import { useTabPresence } from "./hooks/useTabPresence";
import { subscribeWorkspaceRestoreAdoption, type PresencePhase } from "./lib/tabPresence";
import {
  buildDocumentTitle,
  COVER_LETTER_TITLE_PLACEHOLDERS,
  type DocumentTitleIdentity,
  type DocumentTitleKind,
  followDocumentIdentityTitle,
  resolveResumeApplicantName,
  sanitizeFileBase
} from "./lib/downloads";
import { buildStageRequestFields, type AiRequestFields, type StageId } from "./lib/aiRequest";
import { useDraggableDock } from "./hooks/useDraggableDock";
import { useModalFocus } from "@typeset/editor/hooks/useModalFocus.ts";
import { buildCandidateFactsContext, buildCandidateContext } from "./lib/candidateFacts";
import { PROFILE_BACKGROUND_STORAGE_LIMIT } from "./lib/settings";
import { extractJobPosting, type ExtractedJobTracking } from "./lib/jobExtract";
import { serializeResumeData } from "./lib/resumeText";
import type { ResumeData } from "@typeset/engine/lib/resumeData.ts";
import { parseResumeFile } from "@typeset/engine/lib/resumeFile.ts";
import { stripInlineMarks } from "@typeset/engine/lib/inlineMarksText.ts";
import {
  defaultResumePolishScopeModes,
  editablePolishSectionCount,
  type ResumePolishScopeMode
} from "./lib/resumePolishScope";
import { resumeDocumentVersion as resumeDocumentVersionFor } from "./lib/resumeDocumentVersion";
import { copyAiUsage, type StageAiUsage } from "./lib/aiUsage";
import { useDuplicateGuard } from "./hooks/useDuplicateGuard";
import {
  useJobIntake,
  type ImportedJobSnapshot,
  type PreparedSourceReplacementResolution
} from "./hooks/useJobIntake";
import { useResumePolishPipeline, type PolishRunOptions } from "./hooks/useResumePolishPipeline";
import { useResumeProposalDecisions } from "./hooks/useResumeProposalDecisions";
import { useWorkspaceResume } from "./hooks/useWorkspaceResume";
import { useApplyFlow } from "./hooks/useApplyFlow";
import { useSkipFlow } from "./hooks/useSkipFlow";
import { useApplicationDocumentSync } from "./hooks/useApplicationDocumentSync";
import { useApplicationFiles } from "./hooks/useApplicationFiles";
import { AI_STAGE_COPY } from "./lib/aiWorkflow";
import { getPreparationReadiness } from "./lib/preparationReadiness";
import {
  assemblePreparedJobApplicationText,
  assemblePreparedJobTailoringText,
  buildPreparedJobBrief,
  buildSavedPreparedJobBrief,
  preparedJobBriefFieldFromText,
  preparedJobName,
  reconcilePreparedJobManualReviewFields,
  removePreparedJobRoleSummary,
  type PreparedJobBriefField
} from "./lib/preparedJobBrief";
import { currentResumeSelection, resumeOriginAfterEdit } from "./lib/preparedResume";
import { usePreparedResume, type PreparedResumeResolverState } from "./hooks/usePreparedResume";
import type { ResumeDocumentSnapshot, ResumeOrigin } from "./hooks/useWorkspaceResume";
import { useAppearance } from "./hooks/useAppearance";
import {
  automaticPolishActionDecision,
  fitAssessmentMeetsThreshold
} from "./lib/autoPolishPolicy";
import {
  fitAssessmentCurrentResult,
  fitAssessmentPersistenceDecision,
  fitAssessmentMayTriggerAutoPolish,
  fitFindingsForPolish
} from "./lib/fitAssessmentLifecycle";
import { applicationDocumentUrl, type ApplicationDocumentKind } from "./lib/applicationDocumentRequests";
import { applicationDocumentPdfBlob } from "./lib/applicationDocumentPdf";
import { extensionImportClaimTokenFromHref } from "./lib/extensionImportClaim";
import {
  applicationDocumentNeedsUnloadGuard,
  applicationPersistenceReceiptAfterDocumentSave,
  applicationUnloadGuardActive,
  type ApplicationPersistenceReceipt
} from "./lib/applicationUnloadGuard";
import {
  preparedSourceAppearsDifferent,
  type PreparedSourceCandidate
} from "./lib/preparedSourceReplacement";
import {
  newPreparationSession,
  preparationPrimaryAction,
  preparationSessionForApplication,
  type JobPostingRelationship,
  type PreparationSession
} from "./lib/preparationSession";
import type { ApplicationActionStatus } from "./lib/applicationActionStatus.ts";

import { Masthead } from "./sections/Masthead";
import { ApplyAction } from "./sections/ApplyAction";
import { useStudioRail } from "./hooks/useStudioRail";
import { ActionStatus } from "./sections/ActionStatus";
import { WorkspaceNewerNotice } from "./sections/WorkspaceNewerNotice";
import { TaskProgress } from "./sections/AiWorkflowProgress";
import { SessionsMenu } from "./sections/SessionsRail";
import { DocumentOpenMenu } from "./sections/document/DocumentOpenMenu";
import { DocumentSaveMenu } from "./sections/document/DocumentSaveMenu";
import { StudioPane } from "./sections/StudioPane";
import type { SettingsSection } from "./sections/SettingsDialog";
import type { ProfileNoteFocus } from "./sections/settings/ProfileNotes.tsx";
import { appendProfileBlock, profileNotesScope } from "./lib/profileNotes.ts";
import { RESUME_SOURCE_WARNING } from "./lib/sourceConcernNotices.ts";
import { ExportMenu } from "./sections/ExportRail";
import { ApplyDownloadDialog } from "./sections/ApplyDownloadDialog";
import { SkipJobDialog } from "./sections/SkipJobDialog";
import { PreparationDuplicateDialog } from "./sections/PreparationDuplicateDialog";
import {
  PreparedSourceReplacementDialog,
  type PreparedSourceReplacementChoice
} from "./sections/PreparedSourceReplacementDialog";
import { ResumePrintLayer } from "@typeset/editor/sections/ResumePrintLayer.tsx";
import { PrepareTab } from "./sections/tabs/PrepareTab";
import type { ApplicationAnswerRevision } from "../shared/applicationAnswersContract.ts";
import type { TrackerView } from "./sections/tabs/TrackerTab";
import type { OutputTab, OutputTabDescriptor } from "./sections/shared";
import { describeProviderModel, providerLabel } from "./config/aiOptions";
import { formatHistoryDate } from "./lib/historyDate";
import { applicationActivityDate, type ApplicationActivityFilter } from "./lib/applicationDisplay";

const PreviewOverlay = lazy(() => import("./sections/PreviewOverlay"));

const DEFAULT_MATERIAL_SELECTION = {
  resume: true,
  coverLetter: false
} as const;

const ApplicationModal = lazy(() =>
  import("./sections/ApplicationModal").then((module) => ({
    default: module.ApplicationModal
  }))
);

// Named importers so the rail can warm a split chunk before the tab is
// selected. The specifier stays a literal in each function — the bundler
// resolves these statically, and calling one twice reuses the same promise.
const importResumeTab = () => import("./sections/tabs/ResumeTab");
const importCoverLetterTab = () => import("./sections/tabs/CoverLetterTab");
const importAnswersTab = () => import("./sections/tabs/AnswersTab");
const importSettingsDialog = () => import("./sections/SettingsDialog");
const importTrackerTab = () => import("./sections/tabs/TrackerTab");
const importAnalyticsTab = () => import("./sections/tabs/AnalyticsTab");

const ResumeTab = lazy(() => importResumeTab().then((module) => ({ default: module.ResumeTab })));
const CoverLetterTab = lazy(() => importCoverLetterTab().then((module) => ({ default: module.CoverLetterTab })));
const AnswersTab = lazy(() => importAnswersTab().then((module) => ({ default: module.AnswersTab })));
const SettingsDialog = lazy(() => importSettingsDialog().then((module) => ({ default: module.SettingsDialog })));
const TrackerTab = lazy(() => importTrackerTab().then((module) => ({ default: module.TrackerTab })));
const AnalyticsTab = lazy(() => importAnalyticsTab().then((module) => ({ default: module.AnalyticsTab })));

const TAB_PREFETCH: Partial<Record<OutputTab, () => Promise<unknown>>> = {
  resume: importResumeTab,
  cover: importCoverLetterTab,
  materials: importAnswersTab,
  applications: importTrackerTab,
  analytics: importAnalyticsTab
};

function prefetchOutputTab(tab: OutputTab): void {
  // A rejected prefetch is not actionable: React.lazy re-imports on render and
  // surfaces the real failure through the error boundary there.
  void TAB_PREFETCH[tab]?.().catch(() => undefined);
}

function prefetchSettings(): void {
  void importSettingsDialog().catch(() => undefined);
}

function ModalLoading({
  label,
  onClose,
  returnFocusRef
}: {
  label: string;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const handleKeyDown = useModalFocus({
    active: true,
    containerRef: panelRef,
    initialFocusRef: closeRef,
    returnFocusRef,
    onClose
  });

  return (
    <div className="application-modal">
      <div className="application-modal__scrim" aria-hidden="true" onMouseDown={onClose} />
      <section
        ref={panelRef}
        className="application-modal__panel"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        aria-busy="true"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <p className="pipeline-note" role="status" aria-live="polite">
          Loading {label}…
        </p>
        <button ref={closeRef} type="button" className="secondary-button is-compact" onClick={onClose}>
          Cancel
        </button>
      </section>
    </div>
  );
}

// Slug a typed variant label into the base-resume file name it will be saved as.
function resumeVariantFileName(label: string): string {
  const slug = label
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug ? slug + ".resume" : "";
}

const EMPTY_INLINE_FORMAT: InlineFormatState = {
  canFormat: false,
  bold: false,
  italic: false,
  underline: false,
  fontFamily: null,
  fontSizePt: null,
  alignment: null,
  alignmentScope: null,
  canFormatParagraph: false,
  paragraphLineHeight: null,
  paragraphSpaceBeforePt: null,
  paragraphSpaceAfterPt: null,
  entryField: null,
  linkHref: null,
  linkText: "",
  linkAutomatic: false,
  linkTextEditable: true,
  canLink: false,
  canClearFormatting: false
};

const DEFAULT_DOCUMENT_TITLE = "Resume";
const DOCUMENT_TITLE_STORAGE_KEY = "rolefit:documentTitle";
const OUTPUT_TABS: OutputTabDescriptor[] = [
  { id: "prepare", label: "Prepare", group: "PREPARE" },
  { id: "resume", label: "Resume" },
  { id: "cover", label: "Cover letter" },
  { id: "materials", label: "Answers" },
  { id: "applications", label: "Applications" },
  { id: "analytics", label: "Analytics" }
];

// ============ Types ============

function definedTracking(tracking: ExtractedJobTracking) {
  return Object.fromEntries(
    Object.entries(tracking).filter(([, value]) => value !== undefined && value !== "" && value !== null)
  ) as ExtractedJobTracking;
}

function documentTitleForJob(kind: DocumentTitleKind, tracking: ExtractedJobTracking, applicantName: string): string {
  return buildDocumentTitle(kind, applicantName, (tracking.company || "").trim());
}

// Each document is named for the name in its own header (D085).
function documentTitleForHeader(kind: DocumentTitleKind, data: ResumeData, company: string): string {
  return buildDocumentTitle(kind, resolveResumeApplicantName(data.header?.name, ""), company);
}

function browserTabTitle(tracking: ExtractedJobTracking): string {
  const company = (tracking.company || "").trim();
  const role = (tracking.role || "").trim();
  return [...(company ? [company] : []), ...(role ? [role] : []), "RoleFit"].join(" - ");
}

// ============ App ============

function App() {
  // ----- Dialog system -----
  const { alert, confirm } = useDialog();

  // Shared status dock can be dragged clear of the workspace below it.
  const dock = useDraggableDock();
  const primaryActionRef = useRef<HTMLButtonElement>(null);

  // Shared helper for the 6 identical "replace editor" confirms.
  const confirmReplaceEditor = () =>
    confirm({
      title: "Replace resume?",
      message: "Replace the resume in the editor? Unsaved edits will be lost.",
      confirmLabel: "Replace"
    });
  // Same wording the cover-letter toolbar uses for its own replace prompts.
  const confirmReplaceCoverLetter = () =>
    confirm({
      title: "Replace cover letter?",
      message: "Replace the current cover letter? Unsaved edits will be lost.",
      confirmLabel: "Replace"
    });
  const confirmReplacePreparedMaterials = (answers = false) =>
    confirm({
      title: "Replace prepared materials?",
      message: answers
        ? "Replace the current resume, cover letter, and Answers? Unsaved work will be lost."
        : "Replace the current resume and cover letter? Unsaved edits will be lost.",
      confirmLabel: "Replace"
    });

  // ----- State -----
  const [jobDescription, setJobDescription] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [importedJob, setImportedJob] = useState<ImportedJobSnapshot | null>(null);
  const [materialSelection, setMaterialSelection] = useState<{
    resume: boolean;
    coverLetter: boolean;
  }>(DEFAULT_MATERIAL_SELECTION);
  const [isSelectingCoverVariant, setIsSelectingCoverVariant] = useState(false);
  const [isManuallySelectingResumeVariant, setIsManuallySelectingResumeVariant] = useState(false);
  const resumeManualVariantSelectionInFlightRef = useRef(false);
  const coverManualVariantSelectionInFlightRef = useRef(false);
  // Tab-local document identity: independent RoleFit sessions can name their
  // drafts independently, and the same title becomes the default PDF/.resume
  // file name. Successful imports/analyses replace it with the new job target.
  const [documentTitle, setDocumentTitle] = useState(() => {
    try {
      const stored = sessionStorage.getItem(DOCUMENT_TITLE_STORAGE_KEY)?.trim();
      return stored || DEFAULT_DOCUMENT_TITLE;
    } catch {
      return DEFAULT_DOCUMENT_TITLE;
    }
  });
  // Per-stage AI usage snapshot (job-analysis/resume-polish/cover/answers), captured across
  // the pipeline and snapshotted onto the Application at Apply time. Keys are
  // deleted (not set to "none") when a fresh polish run starts, so a stale
  // provider attribution can never linger from a prior run into the new one.
  const [pipelineAiUsage, setPipelineAiUsage] = useState<Record<string, StageAiUsage>>({});
  // Immutable captured posting text. It remains separate even when it initially
  // matches jobDescription so prepared-brief edits and "Prepare again" never
  // rewrite or accidentally reanalyze the compact model-facing brief.
  const [jobRawText, setJobRawText] = useState("");
  // Starts empty; the mount effect (loadWorkspace) auto-loads a workspace
  // base-resume when one exists, otherwise the editor stays blank.
  const [resumeText, setResumeText] = useState("");
  const [fileName, setFileName] = useState("");
  // What the loaded document actually is. The bundled starter is sample
  // content: it is long enough to pass every length test while speaking for
  // nobody, so readiness, Fit Assessment, and automatic proposals must not treat
  // it as the applicant's resume until it is saved as a real base.
  const [resumeOrigin, setResumeOrigin] = useState<ResumeOrigin>("blank");

  const [result, setResult] = useState<PolishedResume | null>(null);
  const [fileError, setFileError] = useState("");
  const [fileStatus, setFileStatus] = useState("");
  const [linkStatus, setLinkStatus] = useState("");
  // Surfaces polish-flow feedback in the workflow rail.
  const [polishStatus, setPolishStatus] = useState("");
  // Resume seeding is composed before the workspace resolver but may clear a
  // recommendation later, so this callback alone crosses that declaration order.
  const clearPreparedResumeRecommendationRef = useRef<() => void>(() => undefined);
  // Tracks the two independent actions for the one assessment that Prepare is
  // allowed to use for automation. Later assessments are advisory-only upstream.
  const autoProposalFitRef = useRef({
    key: "",
    resumeClaimed: false,
    resumeSettled: false,
    coverStarted: false
  });
  const [autoProposalSettlementRevision, setAutoProposalSettlementRevision] = useState(0);
  // Export stays local; application actions share the task-dock receipt.
  const [exportStatus, setExportStatus] = useState("");
  const exportStatusIsError = /failed|could not|couldn't|unavailable|load a resume/i.test(exportStatus);
  const [applicationActionStatus, setApplicationActionStatus] = useState<ApplicationActionStatus | null>(null);
  // Stable, or the receipt's expiry timer restarts every render.
  const dismissApplicationActionStatus = useCallback(() => setApplicationActionStatus(null), []);
  const dismissApplicationActionStatusFromButton = useCallback(() => {
    setApplicationActionStatus(null);
    primaryActionRef.current?.focus();
  }, []);
  const dismissTaskProgressFromButton = useCallback((dismiss: () => void) => {
    dismiss();
    primaryActionRef.current?.focus();
  }, []);
  // Per-stage provider settings and automation preferences, plus the debounced
  // localStorage write, live in useAiSettings. Credentials are owned by the
  // local companion and have no browser state.
  const providerAvailability = useAvailableProviders();
  const ai = useAiSettings();
  const resumeHistoryClock = useMemo(createHistoryClock, []);
  const {
    stages,
    updateStage,
    changeStageProvider,
    copyStage,
    applyPlan,
    switchTransport,
    profileBackground,
    setProfileBackground,
    boldBulletKeywords,
    setBoldBulletKeywords,
    resumePolishReview,
    setResumePolishReview,
    fitAssessmentAuto,
    setFitAssessmentAuto,
    resumePolishAuto,
    setResumePolishAuto,
    resumePolishAutoThreshold,
    setResumePolishAutoThreshold,
    coverPolishAuto,
    setCoverPolishAuto,
    coverPolishAutoThreshold,
    setCoverPolishAutoThreshold,
    excludedResumeVariants,
    excludedCoverLetterVariants,
    setVariantEligibility,
    ghostedAfterDays,
    setGhostedAfterDays,
    autoMarkGhosted,
    setAutoMarkGhosted,
    citizenshipStatus,
    setCitizenshipStatus,
    legallyAuthorizedToWork,
    setLegallyAuthorizedToWork,
    requiresSponsorship,
    setRequiresSponsorship,
    educationLevel,
    setEducationLevel,
    major,
    setMajor,
    gpa,
    setGpa,
    availabilityNotice,
    setAvailabilityNotice,
    availabilityDate,
    setAvailabilityDate,
    workspacePreferencesStatus,
    customInstructions,
    setCustomInstructions,
    stageCustomInstructions,
    setStageCustomInstruction,
    customInstructionsFor,
    resetSettings
  } = ai;
  const availableProviderById = useMemo(
    () => new Map(providerAvailability.providers.map((provider) => [provider.id, provider])),
    [providerAvailability.providers]
  );
  const providerReady = useCallback(
    (provider: (typeof stages)[StageId]["provider"]) => availableProviderById.get(provider)?.ready === true,
    [availableProviderById]
  );
  const providerRecoveryMessage = useCallback(
    (provider: (typeof stages)[StageId]["provider"]) => {
      if (providerAvailability.status === "loading") {
        return "Checking providers in RoleFit Companion…";
      }
      if (!providerAvailability.companionManaged) return providerAvailability.message;
      const connection = availableProviderById.get(provider);
      if (!connection) return `Add ${providerLabel(provider)} in RoleFit Companion.`;
      return connection.ready ? "" : connection.guidance;
    },
    [
      availableProviderById,
      providerAvailability.companionManaged,
      providerAvailability.message,
      providerAvailability.status
    ]
  );
  const jobAnalysisStage = stages["job-analysis"];
  const fitAssessmentStage = stages["fit-assessment"];
  const resumePolishStage = stages["resume-polish"];
  const jobAnalysisProviderReady = providerReady(jobAnalysisStage.provider);
  const resumePolishProviderReady = providerReady(resumePolishStage.provider);
  const coverProviderReady = providerReady(stages["cover-polish"].provider);
  const answersProviderReady = providerReady(stages["application-answers"].provider);
  // Prepare awaits the in-flight provider check itself, so the transient check
  // is not a Prepare note; only a settled, unready provider is.
  const jobAnalysisProviderMessage = providerAvailability.status === "loading"
    ? ""
    : providerRecoveryMessage(jobAnalysisStage.provider);
  const resumePolishProviderMessage = resumePolishProviderReady ? "" : providerRecoveryMessage(resumePolishStage.provider);
  const coverProviderMessage = providerRecoveryMessage(stages["cover-polish"].provider);
  const answersProviderMessage = providerRecoveryMessage(stages["application-answers"].provider);
  const ensureJobAnalysisProvider = useCallback(
    (request: AiRequestFields) => providerAvailability.ensureProvider(request.provider),
    [providerAvailability.ensureProvider]
  );
  const ensureFitAssessmentProvider = useCallback(
    (request: AiRequestFields) => providerAvailability.ensureProvider(request.provider),
    [providerAvailability.ensureProvider]
  );
  const ensureResumePolishProvider = useCallback(
    () => providerAvailability.ensureProvider(resumePolishStage.provider),
    [providerAvailability.ensureProvider, resumePolishStage.provider]
  );
  const selectedPolishProvidersReady = resumePolishProviderReady;
  const candidateFactsContext = buildCandidateFactsContext({
    citizenshipStatus,
    legallyAuthorizedToWork,
    requiresSponsorship,
    educationLevel,
    major,
    gpa,
    availabilityNotice,
    availabilityDate
  });
  const candidateContext = buildCandidateContext(profileBackground, candidateFactsContext);
  // Every AI stage that sends candidate context declines on this instead of
  // sending a cut-down Profile.
  const profileLimitMessage = profileBackgroundLimitError(profileBackground);
  // Job analysis runs on its own concrete provider config (synced to other stages via
  // the copy buttons, not a live link). Shared by every job analysis entry point
  // (link, paste, extension import, and their retries).
  const jobAnalysisRequestFields = () => buildStageRequestFields(jobAnalysisStage);
  const fitAssessmentRequestFields = () => buildStageRequestFields(fitAssessmentStage);
  const [activeOutputTab, setActiveOutputTab] = useState<OutputTab>("prepare");
  const [statusFilter, setStatusFilter] = useState<ApplicationActivityFilter>("all");
  const [trackerView, setTrackerView] = useState<TrackerView>("table");
  const [expandedApplicationId, setExpandedApplicationId] = useState<string | null>(null);
  const [documentPreview, setDocumentPreview] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const applicationPreviewRequestRef = useRef(0);
  const [isApplicationModalOpen, setIsApplicationModalOpen] = useState(false);
  const [applicationDocumentActionBusy, setApplicationDocumentActionBusy] = useState(false);
  // The id stays available while an open record is removed elsewhere.
  const [modalApplicationId, setModalApplicationId] = useState<string | null>(null);
  const modalApplicationSnapshotRef = useRef<Application | null>(null);
  const applicationOpenInFlightRef = useRef(false);
  // One explicit session state owns whether writes create, continue a draft,
  // or update an exact saved record. Matching job text never supplies this id.
  const [preparationSession, setPreparationSession] = useState(newPreparationSession);
  const preparationSessionRef = useRef(preparationSession);
  const preparationGenerationRef = useRef(0);
  const publishPreparationSession = useCallback((next: PreparationSession, replacesPreparation = false) => {
    if (replacesPreparation) preparationGenerationRef.current += 1;
    preparationSessionRef.current = next;
    setPreparationSession(next);
  }, []);
  const getPreparationOwner = useCallback(() => {
    const current = preparationSessionRef.current;
    return [
      preparationGenerationRef.current,
      current.mode,
      current.applicationId ?? ""
    ].join("\u0000");
  }, []);
  const [sourceReplacementPromptOpen, setSourceReplacementPromptOpen] = useState(false);
  const sourceReplacementResolverRef = useRef<((
    result: PreparedSourceReplacementResolution
  ) => void) | null>(null);
  const sourceReplacementOwnerRef = useRef("");
  // Set once the Answers controller exists; replacement guards read it live.
  const answersUnsavedRef = useRef<() => boolean>(() => false);
  // The user already agreed to discard unsaved Answers in this Prepare run; a follow-on open must not ask again.
  const answersDiscardApprovedRef = useRef(false);
  const applicationOfRecordId = preparationSession.applicationId;

  useEffect(() => () => {
    sourceReplacementResolverRef.current?.({ choice: "cancel", isCurrent: () => false });
    sourceReplacementResolverRef.current = null;
    sourceReplacementOwnerRef.current = "";
  }, []);

  useEffect(() => {
    const url = documentPreview?.url;
    return () => {
      if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    };
  }, [documentPreview?.url]);

  // Warm the code-split tab and Settings chunks once the boot work has quieted
  // down, so a first visit (including touch, arrow-key nav, or Prepare jumps)
  // does not start with a cold fetch. Idle only: never in competition with
  // initial render or workspace load.
  useEffect(() => {
    const warm = () => {
      for (const tab of ["resume", "cover", "materials", "applications", "analytics"] as const) {
        prefetchOutputTab(tab);
      }
      prefetchSettings();
    };
    if (typeof window.requestIdleCallback !== "function") {
      const timer = window.setTimeout(warm, 2_000);
      return () => window.clearTimeout(timer);
    }
    const handle = window.requestIdleCallback(warm, { timeout: 5_000 });
    return () => window.cancelIdleCallback(handle);
  }, []);
  // Open state and page are kept apart so the gear reopens the last page used in
  // this tab; targeted entry points (provider setup, add evidence) pick theirs.
  const [settingsEntry, setSettingsEntry] = useState<"settings" | "evidence" | null>(null);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("background");
  const [appearance, setAppearance] = useAppearance();
  const sidebar = useStudioRail();
  const [profileNoteFocus, setProfileNoteFocus] = useState<ProfileNoteFocus | null>(null);
  // The dialog focuses this field on mount, including after a cold chunk load.
  const profileBackgroundTextareaRef = useRef<HTMLTextAreaElement>(null);
  // Hidden file inputs the resume Open menu's "Choose a file" and "Import PDF"
  // rows click.
  const resumeFileInputRef = useRef<HTMLInputElement>(null);
  const resumePdfInputRef = useRef<HTMLInputElement>(null);
  // The PDF rename prompt is opened from the Save menu's PDF row; ExportMenu
  // still owns the dialog itself.
  const [pdfPromptOpen, setPdfPromptOpen] = useState(false);

  // Autosave draft recovery: on mount, check whether a draft was saved that
  // the user may want to restore. Null = no draft; non-null = prompt visible.
  const [pendingAutosaveDraft, setPendingAutosaveDraft] = useState<AutosavedDraft | null>(null);
  // The cover letter's own recovery draft — the two editors recover the same way.
  const [pendingCoverDraft, setPendingCoverDraft] = useState<CoverLetterAutosavedDraft | null>(null);
  // A proposal is bound to the prepared job. Individual resume fields validate
  // themselves against their original text, so only a changed job stales the
  // whole proposal.
  const [proposalStale, setProposalStale] = useState(false);

  // ----- Structured resume editor -----
  // editedResume is the canonical editable model; it seeds at discrete events
  // (a fresh polish, a loaded base resume, a restored snapshot). `currentResumeText`
  // is its serialization (falling back to the raw polish output) — the bridge every
  // text consumer (scoring, diff, exports, print, application snapshots) reads.
  const {
    editedResume,
    dirty: resumeEdited,
    canUndo: canUndoResume,
    canRedo: canRedoResume,
    undoSequence: resumeUndoSequence,
    redoSequence: resumeRedoSequence,
    serializedResume,
    seed: seedResumeEditorDocument,
    seedData: seedResumeDataDocument,
    seedRevision: resumeSeedRevision,
    getSeedRevision: getResumeSeedRevision,
    markClean: markResumeClean,
    markSaved: markResumeSaved,
    actions: resumeEditorActions
  } = useResumeEditor(resumeHistoryClock);
  const typesetEditorRef = useRef<TypesetEditorHandle>(null);
  const commitUnmountedResumeHistory = (direction: "undo" | "redo") => commitDetachedHistory(
    direction,
    { undoSequence: resumeUndoSequence, redoSequence: resumeRedoSequence, undo: resumeEditorActions.undo, redo: resumeEditorActions.redo },
    docStyle
  );
  const resumeFitViewportRef = useRef<HTMLDivElement>(null);
  const [inlineFormat, setInlineFormat] = useState<InlineFormatState>(EMPTY_INLINE_FORMAT);
  // The caret each editor was left at, held across the tab switch that unmounts
  // it. Refs, not state: nothing renders from them, and they are read once by
  // the editor that mounts next.
  const resumeCaretRef = useRef<TypesetCaret | null>(null);
  const coverLetterCaretRef = useRef<TypesetCaret | null>(null);
  // Same idea for the page the user was looking at. Opening a document resets
  // both: a new document has no earlier position.
  const resumeScrollTopRef = useRef(0);
  const coverLetterScrollTopRef = useRef(0);

  // Opening a document — from the workspace, a file, a starter, or the pipeline
  // — puts the user in it at the first line. Wrapping the two seed paths is why
  // no open site has to remember to do this: `seedData`/`seed` are the editor
  // hook's only load paths.
  const seedResumeData = useCallback(
    (data: ResumeData, options?: SeedOptions) => {
      seedResumeDataDocument(data, options);
      resumeCaretRef.current = null;
      resumeScrollTopRef.current = 0;
      typesetEditorRef.current?.focusDocumentStart();
    },
    [seedResumeDataDocument]
  );
  const seedResumeEditor = useCallback(
    (text: string, sourceText?: string) => {
      seedResumeEditorDocument(text, sourceText);
      resumeCaretRef.current = null;
      resumeScrollTopRef.current = 0;
      typesetEditorRef.current?.focusDocumentStart();
    },
    [seedResumeEditorDocument]
  );
  // Titles name the PREPARED company, set only where a job is prepared, edited
  // in Prepare, or restored: a draft edit to the job source clears the snapshot
  // but must not retitle documents while the user types.
  const titleCompanyRef = useRef("");
  const freshResumeTitle = useCallback(
    (data: ResumeData) => documentTitleForHeader("resume", data, titleCompanyRef.current),
    []
  );
  const freshCoverLetterTitle = useCallback(
    (data: ResumeData) => documentTitleForHeader("coverLetter", data, titleCompanyRef.current),
    []
  );
  const coverLetterEditorRef = useRef<TypesetEditorHandle>(null);
  const coverLetterEditor = useCoverLetterEditor({
    onOpenDocument: useCallback(() => {
      coverLetterCaretRef.current = null;
      coverLetterScrollTopRef.current = 0;
      coverLetterEditorRef.current?.focusDocumentStart();
    }, []),
    freshDocumentTitle: freshCoverLetterTitle
  });
  const setCoverLetterTitle = coverLetterEditor.setOutputDocumentTitle;
  const followCoverLetterTitle = coverLetterEditor.followDocumentTitle;
  const [coverLetterInlineFormat, setCoverLetterInlineFormat] = useState<InlineFormatState>(EMPTY_INLINE_FORMAT);
  const [linkEditorOpen, setLinkEditorOpen] = useState(false);
  const currentResumeText = serializedResume || result?.proposalBaselineText || "";
  const coverReplacementStateRef = useRef({
    dirty: false,
    version: ""
  });
  coverReplacementStateRef.current = {
    dirty: coverLetterEditor.recoveryDirty,
    version: coverLetterEditor.documentVersion
  };

  useEffect(() => {
    try {
      sessionStorage.setItem(DOCUMENT_TITLE_STORAGE_KEY, documentTitle.trim() || DEFAULT_DOCUMENT_TITLE);
    } catch {
      // Session storage can be blocked; the in-memory title still works.
    }
  }, [documentTitle]);

  // Job analysis commits from an async run, so read the names it titles with live.
  const documentNamesRef = useRef({ resume: "", coverLetter: "" });
  documentNamesRef.current = {
    resume: resolveResumeApplicantName(editedResume?.header?.name, currentResumeText || resumeText),
    coverLetter: resolveResumeApplicantName(coverLetterEditor.data.header?.name, "")
  };
  // A queued extension run commits through the setter from its delivery render; compare with the live job.
  const importedJobRef = useRef(importedJob);
  importedJobRef.current = importedJob;
  const setImportedJobAndDocumentTitle = useCallback(
    (snapshot: ImportedJobSnapshot | null, relationship?: JobPostingRelationship | null) => {
      const previous = importedJobRef.current;
      const continuesPreparedSource = Boolean(
        snapshot &&
          previous &&
          snapshot.url === previous.url &&
          snapshot.sourceText === previous.sourceText
      );
      setImportedJob(snapshot);
      // A source draft is not a write-target decision. Keep an explicit saved
      // record attached until the replacement is prepared and classified.
      if (!snapshot) return;
      // This setter is owned by committed intake paths. A guarded, same-posting
      // update retains its exact id; choosing Start a new preparation clears it
      // before this setter receives the replacement snapshot.
      const current = preparationSessionRef.current;
      if (!continuesPreparedSource) {
        publishPreparationSession(
          current.mode === "update" ? current : newPreparationSession(relationship ?? null),
          true
        );
        setMaterialSelection(DEFAULT_MATERIAL_SELECTION);
        clearPreparedResumeRecommendationRef.current();
      } else if (current.mode === "new" && relationship !== undefined) {
        // A same-posting re-prepare keeps the current relationship unless its own run chose one.
        publishPreparationSession(newPreparationSession(relationship));
      }
      titleCompanyRef.current = (snapshot.tracking.company || "").trim();
      setDocumentTitle(documentTitleForJob("resume", snapshot.tracking, documentNamesRef.current.resume));
      // Retitle the letter for the new role too. Leaving it behind would keep the
      // previous company in the letter's name and in every file exported from it.
      setCoverLetterTitle(documentTitleForJob("coverLetter", snapshot.tracking, documentNamesRef.current.coverLetter));
    },
    [publishPreparationSession, setCoverLetterTitle]
  );
  const handlePreparedJobTrackingChange = useCallback(
    (field: keyof ExtractedJobTracking, value: string | number | null) => {
      if (!importedJob) return;
      const roleValue = typeof value === "string" ? value : "";
      const rolePatch: Partial<ExtractedJobTracking> =
        field === "role"
          ? { role: roleValue, title: roleValue }
          : ({ [field]: value } as Partial<ExtractedJobTracking>);
      const nextTracking = definedTracking({
        ...importedJob.tracking,
        ...rolePatch
      });
      // Prepare exposes one Role context field. Once the user edits it, keep
      // that value authoritative instead of retaining a hidden, stale context.
      const nextBrief =
        field === "roleDescription" ? { ...importedJob.brief, companyContext: "" } : importedJob.brief;
      const nextTailoringText = assemblePreparedJobTailoringText(nextTracking, nextBrief);
      setImportedJob({
        ...importedJob,
        brief: nextBrief,
        tailoringText: nextTailoringText,
        tracking: nextTracking,
        manualReviewFields: reconcilePreparedJobManualReviewFields(
          nextTracking,
          nextBrief,
          importedJob.manualReviewFields
        )
      });
      setJobDescription(nextTailoringText);
      if (nextTailoringText !== importedJob.tailoringText) setResult(null);
      if (field === "role" || field === "title" || field === "company") {
        titleCompanyRef.current = (nextTracking.company || "").trim();
        setDocumentTitle(documentTitleForJob("resume", nextTracking, documentNamesRef.current.resume));
        setCoverLetterTitle(documentTitleForJob("coverLetter", nextTracking, documentNamesRef.current.coverLetter));
      }
    },
    [importedJob, setCoverLetterTitle]
  );
  const handlePreparedJobBriefChange = useCallback(
    (field: PreparedJobBriefField, value: string) => {
      if (!importedJob) return;
      const nextBrief = {
        ...importedJob.brief,
        [field]: preparedJobBriefFieldFromText(field, value)
      };
      const nextManualReviewFields = reconcilePreparedJobManualReviewFields(
        importedJob.tracking,
        nextBrief,
        importedJob.manualReviewFields
      );
      const nextTailoringText = assemblePreparedJobTailoringText(importedJob.tracking, nextBrief);
      setImportedJob({
        ...importedJob,
        brief: nextBrief,
        tailoringText: nextTailoringText,
        manualReviewFields: nextManualReviewFields
      });
      setJobDescription(nextTailoringText);
      if (field !== "benefits" && nextTailoringText !== importedJob.tailoringText) {
        setResult(null);
      }
    },
    [importedJob]
  );
  // Per-section Polish choice. Off is the implicit default (absent key).
  const [polishScopeModes, setPolishScopeModes] = useState<Record<string, ResumePolishScopeMode>>({});
  // Stable identity keeps the typeset editor's section controls from
  // re-rendering solely because App rendered.
  const setPolishScopeMode = useCallback((sectionId: string, mode: ResumePolishScopeMode) => {
    setPolishScopeModes((current) => {
      const next = { ...current };
      if (mode === "off") delete next[sectionId];
      else next[sectionId] = mode;
      return next;
    });
  }, []);
  // Shared Typeset formatting state. Print-affecting values travel with the
  // strict .resume file; zoom and spellcheck remain local view preferences.
  const docStyle = useDocStyle(resumeHistoryClock);
  const resumeDocumentDirty = resumeEdited || docStyle.dirty;
  const resumeDocumentVersion = useMemo(
    () => resumeDocumentVersionFor(editedResume, docStyle.style),
    [docStyle.style, editedResume]
  );
  // The seed of a recovery draft restored into the editor: it opens clean but
  // still owns the stored draft until it is saved or replaced.
  const restoredDraftSeedRef = useRef<number | null>(null);
  const resumeReplacementStateRef = useRef({
    dirty: resumeDocumentDirty,
    version: resumeDocumentVersion
  });
  resumeReplacementStateRef.current = {
    dirty: resumeDocumentDirty,
    version: resumeDocumentVersion
  };
  const resumeReplacementGuard = useMemo(
    () => ({
      isDirtyNow: () => resumeReplacementStateRef.current.dirty,
      ownsRecoveryNow: () =>
        resumeReplacementStateRef.current.dirty || restoredDraftSeedRef.current === getResumeSeedRevision(),
      currentVersion: () => resumeReplacementStateRef.current.version,
      confirmReplacement: () =>
        confirm({
          title: "Replace resume?",
          message: "Replace the resume in the editor? Unsaved edits will be lost.",
          confirmLabel: "Replace"
        }),
      onReplacementCommitted: () => {
        restoredDraftSeedRef.current = null;
        clearAutosaveDraft();
        setPendingAutosaveDraft(null);
      }
    }),
    [confirm, getResumeSeedRevision]
  );
  const markResumeDocumentClean = useCallback(() => {
    markResumeClean();
    docStyle.markClean();
  }, [docStyle.markClean, markResumeClean]);
  const markResumeDocumentSaved = useCallback((clean: boolean) => {
    markResumeSaved(clean);
    if (clean) docStyle.markClean();
  }, [docStyle.markClean, markResumeSaved]);
  const markResumeApplicationSaved = useCallback(() => {
    clearAutosaveDraft();
    markResumeDocumentClean();
  }, [markResumeDocumentClean]);
  const globalAlignments = useMemo(
    () => (editedResume ? globalAlignmentState(editedResume, docStyle.style) : null),
    [docStyle.style, editedResume]
  );
  const styleMarkStates = useMemo(
    () => (editedResume ? styleFieldMarkStates(editedResume) : undefined),
    [editedResume]
  );
  const styleFontStates = useMemo(
    () => (editedResume ? styleFieldFontStates(editedResume, docStyle.style.fontFamily) : undefined),
    [docStyle.style.fontFamily, editedResume]
  );
  const styleSizeStates = useMemo(
    () => (editedResume ? styleFieldSizeStates(editedResume) : undefined),
    [editedResume]
  );
  const fitResumePage = useCallback(() => {
    const pane = resumeFitViewportRef.current;
    if (!pane) return;
    const styles = window.getComputedStyle(pane);
    const contentWidth = pane.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
    // Clamp to the engine's actual zoom bounds (not a stale hardcoded 0.4)
    // so Fit can never persist a value the ZoomControl's own min/max can't
    // re-enter. Both bounds sit on a 2-decimal boundary, so flooring to the
    // nearest 1% below can't push the result back out of range.
    const fit = Math.max(
      DOC_STYLE_BOUNDS.zoom.min,
      Math.min(DOC_STYLE_BOUNDS.zoom.max, contentWidth / DOC_PAGE_WIDTH_PX)
    );
    docStyle.set("zoom", Math.floor(fit * 100) / 100);
  }, [docStyle]);

  // Analyze the job once per (description, url, import) instead of on every
  // render. The full extractJobPosting parser is ~1500 LOC; running it in the
  // component body (the cover letter, materialsJobTarget, presence label, and the
  // apply/export callers below) re-parsed the JD on every keystroke-driven
  // re-render. Memoizing matches the debounce discipline the scoring path already
  // uses, with no behavior change.
  const jobTracking = useMemo((): ExtractedJobTracking => {
    const imported =
      importedJob && importedJob.url === jobUrl.trim() && importedJob.tailoringText === jobDescription.trim()
        ? importedJob.tracking
        : null;
    // The import (AI or deterministic) is the authoritative job analysis output. Don't
    // re-parse the compact scaffold and merge — that would let a stray number or
    // label in a bullet resurrect a field the job analyzer deliberately left empty
    // (e.g. a $5M budget figure becoming the salary). Only re-parse when there is
    // no matching import (user typed a raw JD straight into the box).
    return imported
      ? definedTracking(imported)
      : definedTracking(extractJobPosting(jobDescription, { url: jobUrl }).tracking);
  }, [jobDescription, jobUrl, importedJob]);

  // Keep browser tabs distinguishable when several applications are open.
  // The shared analyzed metadata is authoritative, so imported and manually
  // entered jobs use the same Company - Role - RoleFit format.
  useEffect(() => {
    document.title = browserTabTitle(jobTracking);
    return () => {
      document.title = "RoleFit";
    };
  }, [jobTracking.company, jobTracking.role]);

  // Each title follows its document's identity until the user names it: typing
  // a name or opening another document retitles an automatic title, never one
  // the user typed. Letter titles earlier builds named for the resume's
  // applicant also count as automatic.
  const resumeApplicantName = resolveResumeApplicantName(editedResume?.header?.name, resumeText);
  const coverLetterApplicantName = resolveResumeApplicantName(coverLetterEditor.data.header?.name, "");
  const titleCompany = titleCompanyRef.current;
  const resumeTitleIdentityRef = useRef<DocumentTitleIdentity>({ name: "", company: "" });
  useEffect(() => {
    const identity = { name: resumeApplicantName, company: titleCompany };
    const previous = resumeTitleIdentityRef.current;
    resumeTitleIdentityRef.current = identity;
    setDocumentTitle((current) =>
      followDocumentIdentityTitle("resume", current, identity, [previous], [DEFAULT_DOCUMENT_TITLE])
    );
  }, [resumeApplicantName, titleCompany]);
  const coverTitleIdentityRef = useRef<DocumentTitleIdentity>({ name: "", company: "" });
  useEffect(() => {
    const identity = { name: coverLetterApplicantName, company: titleCompany };
    const previous = coverTitleIdentityRef.current;
    coverTitleIdentityRef.current = identity;
    followCoverLetterTitle((current) =>
      followDocumentIdentityTitle(
        "coverLetter",
        current,
        identity,
        [previous, { name: resumeApplicantName, company: titleCompany }],
        COVER_LETTER_TITLE_PLACEHOLDERS
      )
    );
  }, [coverLetterApplicantName, followCoverLetterTitle, resumeApplicantName, titleCompany]);

  // Derive a short job-label for the autosave + cross-tab presence context (role
  // + company only — never the full JD body). Uses the shared `jobTracking` so
  // the label matches the AI-analyzed role/company shown elsewhere in the app,
  // rather than a weaker deterministic re-parse of the raw text.
  const _autosaveJobLabel = useMemo(() => {
    if (!jobDescription.trim()) return "";
    const parts = [jobTracking.role, jobTracking.company].filter(Boolean);
    return parts.join(" · ");
  }, [jobDescription, jobTracking]);

  const coverDraftAutosaveState = useCoverLetterAutosaveDraft({
    payload: coverLetterEditor.draftPayload,
    documentTitle: coverLetterEditor.documentTitle,
    recoveryDirty: coverLetterEditor.recoveryDirty,
    jobLabel: _autosaveJobLabel
  });

  const {
    applications,
    isLoading: isApplicationsLoading,
    hasLoadedApplications,
    error: applicationsError,
    workspaceNewer: trackerNewer,
    isTrackerNewer,
    pendingWrites: pendingApplicationWrites,
    createApplication,
    updateApplicationById,
    saveApplication,
    saveApplicationAnswer,
    updateStatus: updateApplicationStatus,
    markGhosted,
    remove: removeApplication,
    getApplication,
    confirmCreated,
    storagePath: applicationsPath,
    findDuplicatesForTarget,
    linkPostingRecords,
    unlinkPostingRecord,
    markPostingRecordsUnrelated,
    mergeApplications,
    dismissDuplicateGroup,
    getTrackerRevision,
    syncFileWrite,
    refresh: refreshApplications
  } = useApplications();
  const autoGhosting = useAutoGhosting({
    enabled: autoMarkGhosted,
    afterDays: ghostedAfterDays,
    applications,
    hasLoadedApplications,
    pendingWrites: pendingApplicationWrites,
    trackerError: applicationsError,
    openApplicationId: isApplicationModalOpen ? modalApplicationId : null,
    refresh: refreshApplications,
    getApplication,
    markGhosted
  });
  const preparationApplication = preparationSession.applicationId
    ? applications.find((application) => application.id === preparationSession.applicationId) ?? null
    : null;
  const modalApplication = modalApplicationId
    ? applications.find((application) => application.id === modalApplicationId) ?? null
    : null;
  if (isApplicationModalOpen && modalApplication) {
    modalApplicationSnapshotRef.current = modalApplication;
  }
  const modalRelatedApplications = modalApplication?.jobPostingGroupId
    ? applications.filter((application) =>
        application.id !== modalApplication.id
        && application.jobPostingGroupId === modalApplication.jobPostingGroupId
      ).sort((a, b) => applicationActivityDate(b).localeCompare(applicationActivityDate(a)))
    : [];
  const primaryPreparationAction = preparationPrimaryAction(
    preparationSession,
    preparationApplication?.status
  );

  const applicationFiles = useApplicationFiles({
    getTrackerRevision,
    syncFileWrite,
    getApplication,
    refreshApplications
  });

  // Duplicate-warning ladder for the current job target (advisory note, the
  // pre-polish blocking gate, and non-destructive relationship resolution) —
  // acknowledgment and dialog state live in the hook. `tracking` is lazy:
  // currentJobTracking is declared later in this component.
  const duplicateGuard = useDuplicateGuard({
    jobUrl,
    jobDescription,
    jobRawText,
    tracking: () => currentJobTracking(),
    refreshApplications,
    isTrackerNewer,
    findDuplicatesForTarget,
    onOpenExisting: async (applicationId, isCurrent) => {
      const application = getApplication(applicationId);
      return application ? handleLoadApplication(application, isCurrent) : false;
    },
    onRelationshipResolved: (relationship) => {
      const current = preparationSessionRef.current;
      if (current.mode === "new") {
        publishPreparationSession(newPreparationSession(relationship));
      }
    }
  });
  const preparedSnapshotMatchesInputs = Boolean(
    importedJob &&
      importedJob.url === jobUrl.trim() &&
      importedJob.tailoringText === jobDescription.trim()
  );
  const preparedApplicationJobDescription = preparedSnapshotMatchesInputs && importedJob
    ? assemblePreparedJobApplicationText(importedJob.tracking, importedJob.brief)
    : jobDescription.trim();

  const resultCarriesConcerns = Boolean(result?.sourceConcerns?.length
    || result?.suggestedChanges?.some((suggestion) => suggestion.warnings?.length)
    || result?.heldBack?.some((item) => item.suggestion.warnings?.length));
  const resumeSourceWarnings = resultCarriesConcerns && currentResumeConcerns(result,
    flattenResumeTargets(buildResumePolishScope(editedResume, editedResume.sections.map((section) => section.id), [])),
    resumeEditorActions.getDocumentGeneration()).length
      ? [RESUME_SOURCE_WARNING] : undefined;

  // Cover Polish stages a whole-document proposal. The dedicated editor
  // remains the single owner for accepted text, direct edits, file lifecycle,
  // the pre-acceptance Restore snapshot, and application save.
  const {
    coverLetterText,
    resetCoverWorkflow,
    coverStatus,
    isGeneratingCover,
    handleTailorCoverLetter,
    coverProgress,
    dismissCoverProgress,
    stopCoverPolish,
    preflight: coverLetterPreflight,
    updateDetail: updateCoverLetterDetail,
    slotAnswers: coverLetterSlotAnswers,
    updateSlotAnswer: updateCoverLetterSlotAnswer,
    proposal: coverLetterProposal,
    acceptProposal: acceptCoverLetterProposal,
    discardProposal: discardCoverLetterProposal,
    lastAppliedResult: appliedCoverLetterResult,
    failure: coverLetterFailure
  } = useCoverLetter({
    currentCoverLetterText: coverLetterEditor.text,
    currentResumeText,
    resumeData: editedResume,
    jobText: jobDescription,
    candidateContext,
    profileLimitMessage,
    sourceWarnings: resumeSourceWarnings,
    customInstructions: customInstructionsFor("cover-polish"),
    aiRequest: stages["cover-polish"],
    providerReady: coverProviderReady,
    providerMessage: coverProviderMessage,
    resumeText,
    sourceRevision: coverLetterEditor.sourceRevision,
    tailorApplied: coverLetterEditor.canRestorePreTailor,
    candidateName: resolveResumeApplicantName(
      stripInlineMarks(coverLetterEditor.data.header?.name ?? "").trim()
        ? coverLetterEditor.data.header?.name
        : editedResume?.header?.name,
      currentResumeText || resumeText
    ),
    jobTarget: {
      role: jobTracking.role || jobTracking.title,
      company: jobTracking.company
    },
    onApplyTailored: coverLetterEditor.applyTailoredText,
    onUsage: (usage) => setPipelineAiUsage((prev) => ({ ...prev, "cover-polish": usage }))
  });

  // ----- Effects -----
  useEffect(() => {
    void loadWorkspace(true);
    const suppressRecoveryPrompt = Boolean(
      extensionImportClaimTokenFromHref(window.location.href)
    );
    // Extension imports start fresh without deleting this tab's recovery data.
    const draft = recoverAutosaveDraft();
    if (draft && !suppressRecoveryPrompt) setPendingAutosaveDraft(draft);
    const coverDraft = recoverCoverLetterAutosaveDraft();
    if (coverDraft && !suppressRecoveryPrompt) setPendingCoverDraft(coverDraft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Once the user starts editing, the on-mount restore bar is offering a draft
  // the autosave has since overwritten — dismiss it so it can't advertise (and,
  // on click, reseed) stale text over the fresher edits.
  useEffect(() => {
    if (resumeDocumentDirty) setPendingAutosaveDraft(null);
  }, [resumeDocumentDirty]);

  useEffect(() => {
    if (coverLetterEditor.recoveryDirty) setPendingCoverDraft(null);
  }, [coverLetterEditor.recoveryDirty]);

  const resumeSectionIdsKey = editedResume?.sections.map((section) => section.id).join("|") ?? "";
  useEffect(() => {
    if (!editedResume) {
      setPolishScopeModes({});
      return;
    }
    const validIds = new Set(editedResume.sections.map((section) => section.id));
    setPolishScopeModes((current) => {
      const preserved: Record<string, ResumePolishScopeMode> = {};
      for (const [id, mode] of Object.entries(current)) {
        if (validIds.has(id)) preserved[id] = mode;
      }
      return Object.keys(preserved).length ? preserved : defaultResumePolishScopeModes(editedResume);
    });
    // Only reset when sections are added/removed/reparsed. Heading/text edits
    // should not wipe the user's explicit scope choices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeSectionIdsKey]);

  useEffect(() => {
    if (!applications.length) {
      setExpandedApplicationId(null);
      return;
    }
    if (!expandedApplicationId || !applications.some((app) => app.id === expandedApplicationId)) {
      setExpandedApplicationId(applications[0].id);
    }
  }, [applications, expandedApplicationId]);

  // A Polish proposal is bound to the job it was generated for. Track that
  // input even when a valid run returns zero suggestions.
  const lastPolishedJobRef = useRef<string>("");
  useEffect(() => {
    if (!result) return;
    // result changed (new polish) — record the current JD as "last polished JD".
    lastPolishedJobRef.current = jobDescription;
    setProposalStale(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
  useEffect(() => {
    // Any AI result is bound to its job input, even when Polish correctly found
    // zero suggestions.
    if (!result) return;
    if (result.source !== "ai") return;
    setProposalStale(jobDescription !== lastPolishedJobRef.current);
  }, [jobDescription, result]);

  // ----- Derived (memos) -----
  // The job link has its own field now: the description textarea holds the text
  // Resume Polish uses, while `jobUrl` is optional metadata saved with the
  // application for pipeline tracking only — it is never sent to the model.
  const resumeHasContent = Boolean((currentResumeText || resumeText).trim().length > 0);
  const resumeIsStarterSample = resumeOrigin === "starter";
  const resumeReady = Boolean(
    resumeHasContent && !resumeIsStarterSample
  );
  useEffect(() => {
    const nextOrigin = resumeOriginAfterEdit(
      resumeOrigin,
      resumeDocumentDirty,
      currentResumeText || resumeText
    );
    if (nextOrigin !== resumeOrigin) setResumeOrigin(nextOrigin);
  }, [currentResumeText, resumeDocumentDirty, resumeOrigin, resumeText]);
  const coverLetterReady =
    coverLetterPreflight.authoredWordCount >= 40 && coverLetterPreflight.template.slots.length === 0;
  // A usable application starts with a completed intake snapshot. Nonempty
  // source text alone is not enough: editing either source field invalidates
  // the snapshot until Prepare runs again.
  const jobPrepared = Boolean(
    preparedSnapshotMatchesInputs &&
    importedJob &&
    importedJob.tailoringText.length > 40
  );
  // Everything except provider readiness. Resume Polish needs at least one
  // editable section; provider readiness is gated separately.
  const editablePolishSections = editedResume ? editablePolishSectionCount(editedResume, polishScopeModes) : 0;
  const polishInputsReady = useMemo(() => {
    return Boolean(
      jobPrepared &&
      editedResume &&
      resumeReady &&
      editablePolishSections > 0 &&
      jobDescription.trim().length > 40
    );
  }, [editedResume, jobDescription, jobPrepared, resumeReady, editablePolishSections]);

  const debouncedPreparedJobDescription = useDebouncedValue(jobDescription);

  // ----- Derived (non-memo) -----
  const jobReady = jobPrepared;
  // Application identity shown above the Answers conversation.
  // Only derived when a job description is present; never invents content.
  const materialsJobTarget =
    jobReady && (jobTracking.role || jobTracking.company)
      ? { role: jobTracking.role, company: jobTracking.company }
      : undefined;
  // Exports work from the structured editor model (the same faithful path as the
  // compile preview), so they unlock as soon as a resume is loaded — not only
  // after an AI polish.
  const canExportResume = resumeHasContent;
  // Same rule for the letter: exportable as soon as it has content. Apply's own
  // readiness gate (coverLetterReady) still governs whether it can be included.
  const canExportCoverLetter = Boolean(coverLetterEditor.text.trim());
  // ----- Resume export (engine PDF / .resume save) -----
  const {
    isRenderingPdf,
    resetStatuses: resetExportStatuses,
    handleDownloadPdf,
    handleDownloadResume,
    resumeDownloadName,
    getResumeArtifacts,
    resumeSaveProblem,
    applicationSourceText: currentResumeSource
  } = useResumeExport({
    editedResume,
    currentResumeText,
    documentTitle,
    jobUrl,
    // Name downloads after the same company the application is saved with
    // (analyzed from the posting), not just a URL guess. Thunk: currentJobTracking
    // is a hoisted declaration, evaluated lazily at save time.
    resolveJobCompany: () => currentJobTracking().company ?? "",
    coverLetterText,
    resumeText,
    docStyle: docStyle.style,
    setExportStatus
  });

  const draftAutosaveState = useAutosaveDraft({
    resumeSource: currentResumeSource,
    saveBlocked: Boolean(resumeSaveProblem),
    dirty: resumeDocumentDirty,
    resumeOrigin,
    jobLabel: _autosaveJobLabel,
    pipelineAiUsage,
    jobRawText,
    getJobKeyHash: () => duplicateGuard.currentJobKeyHash()
  });

  // Workspace state must be available before Job intake reads the current
  // prepared-resume selection. The same authoritative snapshot drives initial
  // preparation, Retry, stale-fit visibility, and manual variant adoption.
  const {
    baseResumeName,
    baseResumeOptions,
    baseResumeHistory,
    workspaceStatus,
    isSavingBaseResume,
    isWorkspaceBootstrapping,
    whenWorkspaceBootstrapped,
    loadWorkspace,
    loadStarterTemplate,
    startBlankResume,
    restoreBaseResume,
    saveCurrentAsBaseResume,
    loadBaseResumeVersion,
    readBaseResumeCandidates,
    readBaseResumeCandidatesRevision,
    detachBaseResumeIdentity,
    handleFileUpload,
    commitImportedResume,
    replaceImportedContent,
    restoreResumeSnapshot
  } = useWorkspaceResume({
    confirm,
    replacementGuard: resumeReplacementGuard,
    fileName,
    setResumeText,
    setFileName,
    setDocumentTitle,
    freshDocumentTitle: freshResumeTitle,
    setResult,
    resetCoverWorkflow,
    setFileError,
    setFileStatus,
    setPolishStatus,
    resetExportStatuses,
    setExportStatus,
    seedResumeData,
    markResumeDocumentSaved,
    getSeedRevision: getResumeSeedRevision,
    setResumeOrigin,
    resumeSource: currentResumeSource,
    docStyle
  });

  // What Discard import restores, read live at the import's commit boundary.
  const liveResumeSnapshotRef = useRef<() => ResumeDocumentSnapshot>(null!);
  liveResumeSnapshotRef.current = () => ({
    data: editedResume,
    style: toDocumentStyle(docStyle.style),
    unsaved: resumeDocumentDirty,
    fileName,
    baseResumeName,
    documentTitle,
    origin: resumeOrigin,
    resumeText
  });
  const readResumeSnapshot = useCallback(() => liveResumeSnapshotRef.current(), []);
  const readResumeVersion = useCallback(() => resumeReplacementStateRef.current.version, []);
  const resumeImportStage = stages["resume-import"];
  const resumeImportRequestFields = useCallback(() => buildStageRequestFields(resumeImportStage), [resumeImportStage]);
  const resumeImport = useResumeImport({
    seedRevision: resumeSeedRevision,
    getSeedRevision: getResumeSeedRevision,
    commit: commitImportedResume,
    replaceContent: replaceImportedContent,
    restore: restoreResumeSnapshot,
    readSnapshot: readResumeSnapshot,
    currentVersion: readResumeVersion,
    confirm,
    interpretRequestFields: resumeImportRequestFields
  });
  // Import reconstructs; Polish improves. A resume under import review cannot
  // be polished, or ground a cover letter, until the review is saved or discarded.
  const resumeImportBlocker = resumeImport.reviewOpen ? "Finish the import review first: save or discard it." : "";
  const canPolish = polishInputsReady && selectedPolishProvidersReady && !resumeImport.reviewOpen;
  // Prepare names a current blocker before any earlier Polish status.
  const resumePolishBlocker = resumeImportBlocker
    || resumePolishProviderMessage
    || (editablePolishSections ? "" : "Set at least one editable resume section to Polish.");
  // Retry reaches the pipeline directly, past handleResumePolish's gates.
  const retryResumePolish = () => {
    if (!resumeImport.reviewOpen) void retryStage();
  };
  const retryCoverPolish = () => {
    if (!resumeImport.reviewOpen) void handleTailorCoverLetter();
  };

  // Every live value the resolver's decision depends on, read at dispatch time
  // rather than captured: preparation begins from an event, and a stale closure
  // is exactly how "workspace still hydrating" became "no resume".
  const preparedResumeStateRef = useRef<PreparedResumeResolverState>(null!);
  preparedResumeStateRef.current = {
    baseResumeName,
    options: baseResumeOptions,
    excludedVariants: excludedResumeVariants,
    resumeOrigin,
    applicationOwned: applicationOfRecordId !== null,
    currentText: currentResumeText || resumeText,
    documentTitle,
    // A restored recovery draft opens clean but is unsaved work all the same.
    documentDirty: resumeReplacementGuard.ownsRecoveryNow(),
    manualSelectionInFlight: resumeManualVariantSelectionInFlightRef.current,
    savingBaseResume: isSavingBaseResume,
    candidateRevision: readBaseResumeCandidatesRevision()
  };
  const readPreparedResumeState = useCallback(
    () => ({
      ...preparedResumeStateRef.current,
      // Read the ref at resolution time: an authoritative snapshot can arrive
      // while candidate I/O is in flight, before React republishes App state.
      candidateRevision: readBaseResumeCandidatesRevision()
    }),
    [readBaseResumeCandidatesRevision]
  );
  const {
    resolvePreparedResume,
    cancelPreparedResumeResolution,
    clearPreparedResumeRecommendation,
    resumeVariantRecommendation,
    isResolvingPreparedResume
  } = usePreparedResume({
    readState: readPreparedResumeState,
    whenWorkspaceBootstrapped,
    readBaseResumeCandidates,
    loadBaseResumeVersion
  });
  clearPreparedResumeRecommendationRef.current = clearPreparedResumeRecommendation;

  const lastPreparedSourceRef = useRef<{
    snapshot: ImportedJobSnapshot;
    jobUrl: string;
    jobDescription: string;
    jobRawText: string;
    aiUsage: Record<string, StageAiUsage>;
  } | null>(null);
  useEffect(() => {
    if (!importedJob || preparationSession.mode !== "update") return;
    lastPreparedSourceRef.current = {
      snapshot: importedJob,
      jobUrl,
      jobDescription,
      jobRawText,
      aiUsage: copyAiUsage(pipelineAiUsage)
    };
  }, [importedJob, jobDescription, jobRawText, jobUrl, pipelineAiUsage, preparationSession.mode]);

  const confirmPreparedSourceReplacement = useCallback(
    async (candidate: PreparedSourceCandidate): Promise<PreparedSourceReplacementResolution> => {
      // A new preparation starts a new Answers conversation; unsaved work needs the same consent as a dirty document.
      const answersAtRisk = answersUnsavedRef.current();
      const approved = !answersAtRisk || await confirm({
        title: "Replace Answers?",
        message: "Replace the current Answers? Unsaved work will be lost.",
        confirmLabel: "Replace"
      });
      // Read after the dialog: the owner can change while it is open (a first Save links the record).
      const owner = getPreparationOwner();
      if (!approved) return { choice: "cancel", isCurrent: () => getPreparationOwner() === owner };
      if (answersAtRisk) answersDiscardApprovedRef.current = true;
      const currentSession = preparationSessionRef.current;
      const currentApplication = currentSession.applicationId
        ? getApplication(currentSession.applicationId) ?? null
        : null;
      if (
        currentSession.mode !== "update"
        || !currentApplication
        || !preparedSourceAppearsDifferent(currentApplication, candidate)
      ) {
        return Promise.resolve({
          choice: "continue",
          isCurrent: () => getPreparationOwner() === owner
        });
      }
      return new Promise((resolve) => {
        if (sourceReplacementResolverRef.current) {
          resolve({ choice: "cancel", isCurrent: () => false });
          return;
        }
        sourceReplacementOwnerRef.current = owner;
        sourceReplacementResolverRef.current = resolve;
        setSourceReplacementPromptOpen(true);
      });
    },
    [confirm, getApplication, getPreparationOwner]
  );

  const choosePreparedSourceReplacement = useCallback(
    (choice: PreparedSourceReplacementChoice) => {
      const resolve = sourceReplacementResolverRef.current;
      if (!resolve) return;
      sourceReplacementResolverRef.current = null;
      setSourceReplacementPromptOpen(false);
      if (sourceReplacementOwnerRef.current !== getPreparationOwner()) {
        sourceReplacementOwnerRef.current = "";
        resolve({ choice: "cancel", isCurrent: () => false });
        return;
      }
      sourceReplacementOwnerRef.current = "";
      if (choice === "keep-current") {
        const saved = lastPreparedSourceRef.current;
        if (saved) {
          setJobUrl(saved.jobUrl);
          setJobDescription(saved.jobDescription);
          setJobRawText(saved.jobRawText);
          setImportedJob(saved.snapshot);
          setPipelineAiUsage(copyAiUsage(saved.aiUsage));
        }
        setLinkStatus("Kept the posting attached to the saved record.");
        setPolishStatus("Kept the posting attached to the saved record.");
        const owner = getPreparationOwner();
        resolve({
          choice: "keep-current",
          isCurrent: () => getPreparationOwner() === owner
        });
        return;
      }
      if (choice === "start-new") {
        publishPreparationSession(newPreparationSession(), true);
        const owner = getPreparationOwner();
        resolve({
          choice: "continue",
          isCurrent: () => getPreparationOwner() === owner
        });
        return;
      }
      const owner = getPreparationOwner();
      resolve({
        choice: "cancel",
        isCurrent: () => getPreparationOwner() === owner
      });
    },
    [getPreparationOwner, publishPreparationSession]
  );

  // ----- Job intake (job analysis/import flows) -----
  // Link analysis, pasted-posting analysis, the browser-extension inbox import, and
  // each entry point's Retry — extracted to
  // src/hooks/useJobIntake.ts. isExtractingLink/jobAnalysisProgress/
  // jobAnalysisProgressVisible/jobAnalysisRetry are owned by the hook; App only reads
  // them below for render + the presence phase + the before-unload guard.
  function handleExtensionNewPreparation() {
    setPendingAutosaveDraft(null);
    setPendingCoverDraft(null);
    setActiveOutputTab("prepare");
  }
  const {
    currentPreparationId,
    getCurrentPreparationId,
    isExtractingLink,
    extensionImportPhase,
    jobAnalysisProgress,
    jobAnalysisProgressVisible,
    dismissJobAnalysisProgress,
    stopJobAnalysis,
    jobAnalysisRetry,
    fitAssessmentState,
    fitAssessmentRequestActive,
    preparationAutomationPending,
    acknowledgeFitAutomation,
    restorePreparedFitAssessment,
    reassessFit,
    canAssessFit,
    assessFitForResume,
    localPreparedPreview,
    handleManualJobDescriptionChange,
    handleJobUrlChange,
    handleExtractFromLink,
    handleAnalyzePaste
  } = useJobIntake({
    jobUrl,
    setJobUrl,
    jobDescription,
    setJobDescription,
    jobRawText,
    setImportedJob: setImportedJobAndDocumentTitle,
    setResult,
    resetCoverWorkflow,
    setPipelineAiUsage,
    setJobRawText,
    setPolishStatus,
    setLinkStatus,
    onExtensionPrepareStarted: handleExtensionNewPreparation,
    onExtensionJobReceived: handleExtensionNewPreparation,
    confirmDuplicateBeforeJobAnalysis: duplicateGuard.confirmDuplicateBeforeJobAnalysis,
    confirmDuplicateAfterJobAnalysis: duplicateGuard.confirmDuplicateAfterJobAnalysis,
    confirmPreparedSourceReplacement,
    jobAnalysisRequestFields,
    fitAssessmentRequestFields,
    ensureProviderReady: ensureJobAnalysisProvider,
    ensureFitAssessmentProviderReady: ensureFitAssessmentProvider,
    fitAssessmentAuto,
    resolvePreparedResume,
    cancelPreparedResumeResolution,
    candidateContext: () => candidateContext,
    profileLimitMessage: () => profileLimitMessage,
    currentResume: () => currentResumeSelection(readPreparedResumeState()),
    extensionImportsReady: hasLoadedApplications,
  });
  const polishFitFindings = fitFindingsForPolish(fitAssessmentState);
  const jobPreparationActive =
    isExtractingLink
    || extensionImportPhase !== null
    || jobAnalysisProgress.status === "running"
    || preparationAutomationPending;
  useEffect(() => {
    if (!jobPreparationActive) answersDiscardApprovedRef.current = false;
  }, [jobPreparationActive]);

  const answersConversationId = `preparation-${preparationGenerationRef.current}-${currentPreparationId}`;
  const answersDraftIds = useRef(new Map<string, string>());
  const applicationActionPendingRef = useRef<() => boolean>(() => false);
  // Source edits clear the prepared job but keep the conversation, so a first
  // Save describes the job as last prepared here, never unprepared draft input.
  const answersDraftSourceRef = useRef<{
    conversationId: string;
    relationship: PreparationSession["pendingRelationship"];
    target: Omit<Extract<SaveApplicationAnswerTarget, { draftId: string }>, "draftId">;
  } | null>(null);
  if (jobPrepared) {
    const fit = fitAssessmentPersistenceDecision(fitAssessmentState);
    answersDraftSourceRef.current = {
      conversationId: answersConversationId,
      relationship: preparationSession.pendingRelationship,
      target: {
        jobUrl, jobDescription: preparedApplicationJobDescription,
        rawJobDescription: jobRawText, metadata: jobTracking,
        jobWarnings: importedJob?.jobWarnings, aiUsage: pipelineAiUsage,
        ...(fit.action === "set" ? { fitAssessment: fit.snapshot } : {})
      }
    };
  }
  async function handleSaveAnswer(answer: ApplicationAnswerRevision, conversationId: string, preserveDraft: boolean) {
    if (applicationActionPendingRef.current()) throw new Error("Finish or cancel Apply / Skip before saving an answer. Your draft is still here.");
    if (conversationId !== `preparation-${preparationGenerationRef.current}-${getCurrentPreparationId()}`) {
      throw new Error("The preparation changed. Reopen the original application to save this answer.");
    }
    if (!hasLoadedApplications) throw new Error("Wait for Applications to finish loading before saving.");
    const session = preparationSessionRef.current;
    const generation = preparationGenerationRef.current;
    const preparationId = getCurrentPreparationId();
    const draftSource = answersDraftSourceRef.current;
    if (!session.applicationId && draftSource?.conversationId !== conversationId) {
      throw new Error("Prepare the posting before saving this answer. Your draft is still here.");
    }
    let draftId = answersDraftIds.current.get(conversationId);
    if (!draftId) {
      draftId = crypto.randomUUID();
      answersDraftIds.current.set(conversationId, draftId);
    }
    // As at Polish, Apply and Skip, a choice remembered for this exact posting wins over the committed one.
    const remembered = session.mode === "new" && draftSource
      ? duplicateGuard.rememberedRelationship({
        jobUrl: draftSource.target.jobUrl.trim(),
        jobText: draftSource.target.rawJobDescription?.trim() || draftSource.target.jobDescription,
        company: draftSource.target.metadata?.company,
        role: draftSource.target.metadata?.role,
        location: draftSource.target.metadata?.location
      }, draftId)
      : undefined;
    const relationship = remembered === undefined ? draftSource?.relationship : remembered;
    let saved = await saveApplicationAnswer({
      answer, preserveDraft,
      target: session.applicationId ? { applicationId: session.applicationId } : { draftId, ...draftSource!.target }
    });
    if (session.mode === "new" && relationship) {
      const linked = await linkPostingRecords(
        [saved.id, relationship.matchedApplicationId], relationship.jobPostingGroupId
      );
      if (!linked) throw new Error("The answer was saved, but linking the related application failed. Retry Save to finish linking.");
      saved = getApplication(saved.id) ?? saved;
    }
    if (generation === preparationGenerationRef.current && preparationId === getCurrentPreparationId()) {
      // Later Polish/Apply gates must not report this preparation's own Draft as a duplicate.
      duplicateGuard.ackApplication(saved);
      publishPreparationSession({ mode: "update", applicationId: saved.id, pendingRelationship: null });
    }
    return saved;
  }
  const answerController = useApplicationAnswers({
    conversationId: answersConversationId,
    applicationId: preparationSession.applicationId ?? undefined,
    resumeText: currentResumeText || resumeText, resumeReady,
    jobDescription, jobReady, rawJobText: jobRawText, jobUrl, candidateContext,
    profileLimitMessage, sourceWarnings: resumeSourceWarnings,
    customInstructions: customInstructionsFor("application-answers"),
    aiRequest: stages["application-answers"],
    providerReady: answersProviderReady, providerMessage: answersProviderMessage,
    savedAnswers: preparationApplication?.applicationAnswers ?? [],
    saveBlocker: applicationActionPendingRef.current() ? "Finish or cancel Apply / Skip before saving an answer." : undefined,
    // Prepare commits a new conversation, so nothing may be typed or edited once it has asked.
    editBlocker: jobPreparationActive ? "Paused while the job is prepared." : undefined,
    onSaveAnswer: handleSaveAnswer
  });
  answersUnsavedRef.current = answerController.hasUnsavedAnswersNow;
  const { answersProgress, stopAnswers, retryAnswers } = answerController;
  // The Answers thread shows its own drafting state; the dock reports only what
  // happened while that thread was out of view. Hiding the card never resets the
  // conversation's progress, which also drives Stop, Retry, and the unload guard.
  const answersTabActive = activeOutputTab === "materials";
  const [answersProgressSeen, setAnswersProgressSeen] = useState(answersProgress);
  const [answersProgressHidden, setAnswersProgressHidden] = useState<typeof answersProgress | null>(null);
  useLayoutEffect(() => { if (answersTabActive) setAnswersProgressSeen(answersProgress); }, [answersTabActive, answersProgress]);
  const answersProgressVisible = !answersTabActive && answersProgress.status !== "idle"
    && answersProgress !== answersProgressHidden
    && (answersProgress.status === "running" || answersProgress !== answersProgressSeen);
  const hideAnswersProgress = () => setAnswersProgressHidden(answersProgress);

  // ----- Resume Polish -----
  // Proposal generation, retry, cancellation, and stale-response protection are
  // extracted to
  // src/hooks/useResumePolishPipeline.ts. The hook owns the pre-dispatch and active
  // phases plus progress state; App only reads them for orchestration, render,
  // presence, and unload protection.
  const {
    isPolishStarting,
    isPolishing,
    polishProgress,
    polishProgressVisible,
    setPolishProgressVisible,
    handlePolish,
    retryStage,
    stopPolish,
    terminologyInputKey
  } = useResumePolishPipeline({
    editedResume,
    getDocumentGeneration: resumeEditorActions.getDocumentGeneration,
    previousResult: result,
    polishScopeModes,
    currentResumeText,
    jobDescription,
    candidateContext,
    fitFindings: polishFitFindings,
    profileLimitMessage,
    customInstructionsFor,
    boldBulletKeywords,
    resumePolishReview,
    resumePolish: resumePolishStage,
    ensureResumePolishProviderReady: ensureResumePolishProvider,
    setResult,
    setActiveOutputTab,
    setPipelineAiUsage,
    setPolishStatus,
    resetExportStatuses,
    setExportStatus,
    confirmDuplicateBeforePolish: duplicateGuard.confirmDuplicateBeforePolish
  });
  // Accept / edit / discard state for the proposal's individual edits.
  const resumeProposalDecisions = useResumeProposalDecisions({
    result,
    resume: editedResume,
    actions: resumeEditorActions,
    terminologyInputKey,
    jobText: jobDescription
  });
  // Cross-tab presence: each browser tab is an independent RoleFit session, so
  // we publish this tab's coarse phase (derived from existing flow state — never
  // instrumented into the stage runners) and read back the OTHER live tabs for
  // the shared in-progress card. Privacy: only the role · company label leaves
  // the tab, never JD/resume text.
  const _myPhase: PresencePhase =
    jobAnalysisProgress.status === "running"
      ? "analyzing-job"
      : isPolishing
        ? "tailoring"
        : resumeDocumentDirty
          ? "editing"
          : "idle";
  const otherSessions = useTabPresence({
    jobLabel: _autosaveJobLabel,
    phase: _myPhase
  });

  // ----- Handlers -----

  const handleSelectBaseResumeVariant = useCallback(
    async (fileName: string) => {
      if (
        !fileName ||
        fileName === baseResumeName ||
        resumeManualVariantSelectionInFlightRef.current
      ) {
        return;
      }
      resumeManualVariantSelectionInFlightRef.current = true;
      setIsManuallySelectingResumeVariant(true);
      try {
        const loaded = await loadBaseResumeVersion(fileName);
        if (loaded && fitAssessmentAuto && jobPrepared) {
          assessFitForResume(loaded);
        }
      } finally {
        resumeManualVariantSelectionInFlightRef.current = false;
        setIsManuallySelectingResumeVariant(false);
      }
    },
    [
      baseResumeName,
      jobPrepared,
      loadBaseResumeVersion,
      assessFitForResume,
      fitAssessmentAuto
    ]
  );

  const workspaceRestoreAdoptionHandlerRef = useRef<() => void>(() => undefined);
  workspaceRestoreAdoptionHandlerRef.current = () => {
    if (resumeDocumentDirty) {
      setLinkStatus(
        "A workspace restore finished in another window. Your unsaved resume remains preserved in this tab."
      );
    } else {
      // A sibling restore refreshes workspace choices only. Automatically
      // applying its base document would race with edits begun after this
      // event but before the workspace response returns.
      void loadWorkspace(false);
      setLinkStatus("Workspace restored in another window. Refreshed saved resume options.");
    }
    coverLetterEditor.setStatus(
      coverLetterEditor.recoveryDirty
        ? "A workspace restore finished in another window. Your unsaved cover letter remains preserved in this tab."
        : "Workspace restored in another window. Reopen a saved cover letter to use the restored copy."
    );
  };
  useEffect(
    () =>
      subscribeWorkspaceRestoreAdoption(() => {
        workspaceRestoreAdoptionHandlerRef.current();
      }),
    []
  );

  // The friendly name of the base resume currently loaded. Both the Open menu's
  // description and the Save menu's "update this base" row name it, so it is
  // derived once here rather than recomputed at each call site.
  const activeBaseResumeLabel =
    baseResumeOptions.find((option) => option.fileName === baseResumeName)?.label || baseResumeName;

  const rankingJobDescription = debouncedPreparedJobDescription.trim();

  const preparedCoverLetterState = {
    activeFileName: coverLetterEditor.activeCoverFileName,
    options: coverLetterEditor.coverLetterOptions,
    applicationOwned: applicationOfRecordId !== null,
    documentDirty: coverLetterEditor.dirty,
    documentFingerprint: coverLetterEditor.sourcePayload ?? "",
    workspaceSaving: coverLetterEditor.isWorkspaceSaving,
    candidateRevision: coverLetterEditor.coverLetterCandidatesRevision,
    excludedVariants: excludedCoverLetterVariants
  };
  const {
    coverLetterVariantRecommendation,
    isResolvingPreparedCoverLetter: isRankingCoverLetterVariants,
    preparedCoverLetterResolutionPending: coverVariantResolutionPending,
    preemptPreparedCoverLetterResolution
  } = usePreparedCoverLetter({
    preparationId: currentPreparationId,
    jobPrepared,
    jobText: jobDescription,
    rankingJobText: rankingJobDescription,
    state: preparedCoverLetterState,
    isWorkspaceBootstrapping: coverLetterEditor.isWorkspaceBootstrapping,
    isWorkspaceReplacing: coverLetterEditor.isWorkspaceReplacing,
    readCandidates: coverLetterEditor.readCoverLetterVariantCandidates,
    openWorkspaceCoverLetter: coverLetterEditor.openWorkspaceCoverLetter
  });
  const coverLetterSelectionPending =
    isSelectingCoverVariant || coverVariantResolutionPending;
  const handleSelectPreparedCoverLetter = useCallback(
    async (fileName: string) => {
      if (
        !fileName ||
        fileName === coverLetterEditor.activeCoverFileName ||
        coverManualVariantSelectionInFlightRef.current
      ) {
        return;
      }
      coverManualVariantSelectionInFlightRef.current = true;
      preemptPreparedCoverLetterResolution();
      setIsSelectingCoverVariant(true);
      try {
        await coverLetterEditor.openWorkspaceCoverLetter(fileName, {
          confirmReplace: async () =>
            !coverReplacementStateRef.current.dirty || confirmReplaceCoverLetter()
        });
      } finally {
        coverManualVariantSelectionInFlightRef.current = false;
        setIsSelectingCoverVariant(false);
      }
    },
    [
      confirmReplaceCoverLetter,
      coverLetterEditor.activeCoverFileName,
      coverLetterEditor.openWorkspaceCoverLetter,
      preemptPreparedCoverLetterResolution
    ]
  );

  // Starting Polish — directly or through the user's enabled automatic proposal
  // setting — is a decision to work on that document for this application.
  // Reflect that intent in the package without coupling the sibling material.
  function includeMaterialForPolish(material: "resume" | "coverLetter") {
    setMaterialSelection((current) =>
      current[material] ? current : { ...current, [material]: true }
    );
  }

  function handleResumePolish(
    options: PolishRunOptions = {}
  ): boolean {
    if (
      isPolishStarting
      || isPolishing
      || isSavingBaseResume
      || isManuallySelectingResumeVariant
      || isResolvingPreparedResume
      || resumeImport.reviewOpen
    ) return false;
    const claimed = handlePolish(options);
    if (!claimed) return false;
    includeMaterialForPolish("resume");
    return true;
  }

  function handleCoverLetterPolish(): boolean {
    if (
      isGeneratingCover
      || coverLetterSelectionPending
      || resumeImport.reviewOpen
    ) return false;
    includeMaterialForPolish("coverLetter");
    void handleTailorCoverLetter();
    return true;
  }

  const answerSavePending = answerController.isSavingAnswers;
  const applicationPreparationActive =
    answerSavePending ||
    jobPreparationActive ||
    (materialSelection.resume &&
      (isPolishStarting ||
        isPolishing ||
        isResolvingPreparedResume ||
        isSavingBaseResume ||
        isManuallySelectingResumeVariant ||
        isWorkspaceBootstrapping)) ||
    (materialSelection.coverLetter &&
      (isGeneratingCover || coverLetterSelectionPending));
  const preparationReadiness = getPreparationReadiness({
    jobPrepared,
    includeResume: materialSelection.resume,
    resumeReady,
    resumeSaveProblem,
    includeCoverLetter: materialSelection.coverLetter,
    coverLetterReady,
    isPreparing: applicationPreparationActive
  });
  const trackerReadinessBlocker = trackerNewer
    ? "Update RoleFit to save applications; they were saved by a newer version."
    : !hasLoadedApplications
      ? isApplicationsLoading
        ? "Wait for Applications to finish loading."
        : "Open Applications and choose Refresh before continuing."
      : "";
  const trackerWritable = hasLoadedApplications && !trackerNewer;
  const applyReady = trackerWritable && preparationReadiness.canApply;
  const applyBlocker = trackerReadinessBlocker || preparationReadiness.primaryBlocker;
  function handlePolishPreparedResume() {
    if (
      !jobPrepared ||
      !canPolish ||
      isPolishStarting ||
      isPolishing ||
      isSavingBaseResume ||
      isManuallySelectingResumeVariant ||
      isResolvingPreparedResume
    ) return;
    // This click is explicit: it polishes exactly the resume currently shown;
    // loading a different variant remains protected by useWorkspaceResume's
    // dirty-document confirmation.
    void handleResumePolish({ revealResumeOnSuccess: false });
  }

  useEffect(() => {
    const pendingToken = fitAssessmentState.latestCompleted?.automationToken;
    const candidate = fitAssessmentAuto
      ? fitAssessmentMayTriggerAutoPolish(fitAssessmentState)
      : null;
    if (!candidate) {
      // A stale, disabled, or previous-preparation assessment is a permanent
      // decline, not an automation decision that can be revived by later edits.
      if (pendingToken) acknowledgeFitAutomation(pendingToken);
      return;
    }
    const { result: fit } = candidate.snapshot;
    const key = candidate.automationToken;
    if (autoProposalFitRef.current.key !== key) {
      autoProposalFitRef.current = {
        key,
        resumeClaimed: false,
        resumeSettled: false,
        coverStarted: false
      };
    }
    const receipt = autoProposalFitRef.current;
    const automationBlocked = fit.eligibility?.status === "BLOCKED";
    const resumePolishCanStart =
      jobPrepared &&
      canPolish &&
      !isPolishStarting &&
      !isPolishing &&
      !isSavingBaseResume &&
      !isManuallySelectingResumeVariant &&
      !isResolvingPreparedResume;
    const resumeDecision = automaticPolishActionDecision({
      enabled: resumePolishAuto,
      thresholdMet: fitAssessmentMeetsThreshold(
        fit.verdict,
        resumePolishAutoThreshold
      ),
      automationBlocked,
      prerequisitePending: false,
      canStart: resumePolishCanStart
    });
    if (!receipt.resumeClaimed && !receipt.resumeSettled && resumeDecision === "start") {
      const resumeClaimed = handleResumePolish({
        revealResumeOnSuccess: false,
        onStartSettled: () => {
          const current = autoProposalFitRef.current;
          if (current.key !== key || current.resumeSettled) return;
          current.resumeSettled = true;
          setAutoProposalSettlementRevision((revision) => revision + 1);
        }
      });
      receipt.resumeClaimed = resumeClaimed;
      if (!resumeClaimed) receipt.resumeSettled = true;
    }

    const coverPolishCanStart =
      coverLetterPreflight.canTailor &&
      resumeReady &&
      jobPrepared &&
      coverProviderReady &&
      !isGeneratingCover &&
      !coverLetterSelectionPending &&
      !resumeImport.reviewOpen;
    const coverDecision = automaticPolishActionDecision({
      enabled: coverPolishAuto,
      thresholdMet: fitAssessmentMeetsThreshold(
        fit.verdict,
        coverPolishAutoThreshold
      ),
      automationBlocked,
      prerequisitePending: coverLetterSelectionPending,
      canStart: coverPolishCanStart
    });
    if (!receipt.coverStarted && coverDecision === "start") {
      receipt.coverStarted = handleCoverLetterPolish();
    }
    // The token represents this Prepare run's one automation decision. Once
    // both configured actions have either started or declined, later Settings
    // changes cannot revive automation from an old Fit result.
    const resumeSettled = receipt.resumeSettled
      || (!receipt.resumeClaimed && resumeDecision === "decline");
    const coverSettled = receipt.coverStarted || coverDecision === "decline";
    if (resumeSettled && coverSettled) {
      acknowledgeFitAutomation(candidate.automationToken);
    }
  }, [
    coverPolishAuto,
    resumePolishAuto,
    autoProposalSettlementRevision,
    canPolish,
    coverLetterPreflight.canTailor,
    coverPolishAutoThreshold,
    coverProviderReady,
    coverLetterSelectionPending,
    currentResumeText,
    handlePolish,
    handleTailorCoverLetter,
    importedJob?.sourceText,
    isGeneratingCover,
    isManuallySelectingResumeVariant,
    isPolishStarting,
    isPolishing,
    isResolvingPreparedResume,
    isSavingBaseResume,
    jobDescription,
    jobPrepared,
    jobRawText,
    fitAssessmentState,
    resumePolishAutoThreshold,
    resumeImport.reviewOpen,
    resumeReady,
    resumeText,
    fitAssessmentAuto
  ]);

  // Called from the document review rails when a candidate claim needs evidence.
  // Appends a template note to the Profile Background (unless the keyword is
  // already there), then opens Settings on Background with that note selected.
  function handleAddProfileEvidence(keyword: string) {
    const alreadyPresent = profileBackground.toLowerCase().includes(keyword.toLowerCase());
    if (!alreadyPresent) {
      // Its own heading keeps the new fact from inheriting the last entry's type.
      const appended = appendProfileBlock(profileBackground, `${keyword} ([type], [dates])`, resumeReady ? profileNotesScope(editedResume) : null);
      const next = `${appended.background}[describe your exact experience: what you did and where]`;
      if (next.length > PROFILE_BACKGROUND_STORAGE_LIMIT) {
        setPolishStatus("Your Profile Background is full. Shorten it in Settings > Background first.");
        return;
      }
      setProfileBackground(next);
      setProfileNoteFocus({ line: appended.start, nonce: Date.now() });
    }
    setSettingsSection("background");
    setSettingsEntry("evidence");
    setPolishStatus(`Added an evidence prompt for "${keyword}". Fill it in, then Polish again.`);
  }

  function closeSettings() {
    setSettingsEntry(null);
    setProfileNoteFocus(null);
  }

  // Settings' reset is destructive to preferences (providers, guidance, and the
  // declared candidate facts), so it confirms first. Documents and tracked
  // applications live in the workspace and are not touched.
  async function handleResetSettings() {
    const confirmed = await confirm({
      title: "Reset all settings?",
      message:
        "This clears your AI providers and models, your Profile, and custom instructions. Resumes, cover letters, and tracked applications are not affected.",
      confirmLabel: "Reset settings",
      tone: "danger"
    });
    if (confirmed) resetSettings();
  }

  // Reads the memoized job analysis above (apply/export callers run at click time,
  // so the value is always current); kept as a function for call-site stability.
  function currentJobTracking(): ExtractedJobTracking {
    return jobTracking;
  }

  const [applicationPersistenceReceipt, setApplicationPersistenceReceipt] =
    useState<ApplicationPersistenceReceipt | null>(null);
  useEffect(() => {
    setApplicationPersistenceReceipt((current) =>
      current && current.applicationId !== preparationSession.applicationId ? null : current
    );
  }, [preparationSession.applicationId]);
  const handleResumeApplicationDocumentSaved = useCallback(
    (applicationId: string, version: string) => {
      markResumeApplicationSaved();
      setApplicationPersistenceReceipt((current) =>
        applicationPersistenceReceiptAfterDocumentSave(current, "resume", applicationId, version)
      );
    },
    [markResumeApplicationSaved]
  );
  const handleCoverApplicationDocumentSaved = useCallback(
    (applicationId: string, version: string) => {
      coverLetterEditor.markApplicationSaved();
      setApplicationPersistenceReceipt((current) =>
        applicationPersistenceReceiptAfterDocumentSave(current, "coverLetter", applicationId, version)
      );
    },
    [coverLetterEditor.markApplicationSaved]
  );

  // Per-document application saves. Apply snapshots only the selected package;
  // afterwards each editor keeps its own saved/unsaved state and explicit
  // "Update application" action in its Save menu.
  const {
    application: preparedApplication,
    resume: resumeApplicationSync,
    coverLetter: coverLetterApplicationSync
  } = useApplicationDocumentSync({
    applications,
    applicationId: preparationSession.applicationId,
    currentResumeText,
    currentResumeSource,
    resumeDocumentVersion: resumeReplacementStateRef.current.version,
    coverLetterText: coverLetterEditor.text,
    currentCoverLetterSource: coverLetterEditor.sourcePayload ?? "",
    coverLetterDocumentVersion: coverReplacementStateRef.current.version,
    saveApplicationDocument: applicationFiles.saveDocument,
    getResumeArtifacts,
    getCoverLetterArtifacts: coverLetterEditor.getArtifacts,
    onResumeSaved: handleResumeApplicationDocumentSaved,
    onCoverLetterSaved: handleCoverApplicationDocumentSaved
  });
  const linkPreparedApplication = useCallback(
    (id: string | null) => {
      publishPreparationSession(
        id
          ? { mode: "update", applicationId: id, pendingRelationship: null }
          : newPreparationSession()
      );
    },
    [publishPreparationSession]
  );
  // A one-pass proposal stays usable after per-field decisions: each edit card
  // validates its own original target against the live document. Only a changed
  // job invalidates the proposal wholesale.
  const polishOutputCurrent = result?.source === "ai" && !proposalStale;

  const {
    applyDownloadPrompt,
    isApplying,
    isApplyPending,
    applicationSavePending,
    applySaveError,
    handleApply,
    handleApplyDownloadPick,
    handleApplyOnly,
    cancelApply
  } = useApplyFlow({
    canApply: applyReady,
    applyBlocker,
    includeResume: materialSelection.resume,
    includeCoverLetter: materialSelection.coverLetter,
    jobUrl,
    preparedJobDescription: preparedApplicationJobDescription,
    jobWarnings: importedJob?.jobWarnings,
    jobRawText,
    result,
    currentResumeText,
    fitAssessmentPersistence: fitAssessmentPersistenceDecision(fitAssessmentState),
    pipelineAiUsage,
    preparationSession,
    currentPreparationId,
    getCurrentPreparationId,
    getPreparationGeneration: () => preparationGenerationRef.current,
    getApplication,
    confirmCreated,
    refreshApplications,
    createApplication,
    updateApplicationById,
    linkPostingRecords,
    markPostingRecordsUnrelated,
    saveApplicationDocument: applicationFiles.saveDocument,
    linkApplication: linkPreparedApplication,
    currentJobTracking,
    resolveApplyDuplicate: duplicateGuard.resolveApplyDuplicate,
    // Stricter than canExportResume: the engine typesets the structured model
    // only, so a text-only polish result has nothing to put in the PDF prompt.
    canExportResumePdf: Boolean(editedResume),
    canExportCoverLetter,
    resumeSavedToApplication: resumeApplicationSync.state === "saved",
    coverLetterSavedToApplication: coverLetterApplicationSync.state === "saved",
    handleDownloadPdf,
    handleDownloadCoverLetterPdf: coverLetterEditor.downloadPdf,
    getResumeArtifacts,
    getCoverLetterArtifacts: coverLetterEditor.getArtifacts,
    resumeDocumentVersion: resumeReplacementStateRef.current.version,
    coverLetterDocumentVersion: coverReplacementStateRef.current.version,
    onResumeSaved: markResumeApplicationSaved,
    onCoverLetterSaved: coverLetterEditor.markApplicationSaved,
    setApplicationPersistenceReceipt,
    setApplicationActionStatus,
    setActiveOutputTab,
    setExpandedApplicationId
  });

  const finalReviewInput = useMemo(() => buildApplicationReviewInput({
    jobText: jobRawText,
    company: jobTracking.company ?? "",
    role: jobTracking.role || jobTracking.title || "",
    includeResume: materialSelection.resume,
    includeCoverLetter: materialSelection.coverLetter,
    resumeText: currentResumeText,
    coverLetterText: coverLetterEditor.text,
    originalResumeText: ["saved", "uploaded", "authored"].includes(resumeOrigin) ? resumeText : "",
    candidateContext
  }), [jobRawText, jobTracking.company, jobTracking.role, jobTracking.title, materialSelection, currentResumeText, coverLetterEditor.text, resumeOrigin, resumeText, candidateContext]);
  const finalReview = useApplicationReview({
    input: finalReviewInput,
    stage: stages["application-review"],
    preparationIdentity: JSON.stringify([currentPreparationId, preparationSession, coverLetterEditor.sourceRevision, baseResumeName, isApplying, ["prepare", "resume", "cover"].includes(activeOutputTab) ? "draft" : activeOutputTab]),
    ensureProviderReady: () => providerAvailability.ensureProvider(stages["application-review"].provider),
    profileLimitMessage
  });

  const skipModeAvailable = preparationSession.mode === "new" || preparationApplication?.status === "draft";
  const skipBlocker = trackerReadinessBlocker
    ? trackerReadinessBlocker
    : !jobPrepared
      ? "Prepare the posting first."
      : preparationSession.mode === "update" && preparationApplication?.status !== "draft"
        ? "Skip is unavailable while editing a saved record."
        : pendingApplicationWrites > 0 || isApplying || answerSavePending
          ? "Wait for the current application save to finish."
          : "";
  const {
    skipPrompt,
    skipError,
    isSkipping,
    isSkipPending,
    handleSkip,
    saveSkip,
    saveJobUpdates,
    cancelSkip
  } = useSkipFlow({
    canSkip: !skipBlocker,
    skipBlocker,
    jobUrl,
    preparedJobDescription: preparedApplicationJobDescription,
    jobWarnings: importedJob?.jobWarnings,
    jobRawText,
    pipelineAiUsage,
    fitAssessmentPersistence: fitAssessmentPersistenceDecision(fitAssessmentState),
    currentFitResult: fitAssessmentCurrentResult(fitAssessmentState),
    preparationSession,
    currentPreparationId,
    getCurrentPreparationId,
    getPreparationGeneration: () => preparationGenerationRef.current,
    getApplication,
    confirmCreated,
    refreshApplications,
    currentJobTracking,
    resolvePreparationDuplicate: duplicateGuard.resolveApplyDuplicate,
    createApplication,
    updateApplicationById,
    linkPostingRecords,
    markPostingRecordsUnrelated,
    linkApplication: linkPreparedApplication,
    setApplicationActionStatus
  });
  const applicationActionsBusy = isApplying || isSkipping;
  applicationActionPendingRef.current = () => isApplyPending() || isSkipPending();
  const visibleApplicationActionStatus = applyDownloadPrompt || skipPrompt ? null : applicationActionStatus;
  const progressDockVisible = Boolean(
    visibleApplicationActionStatus
    || polishProgressVisible
    || jobAnalysisProgressVisible
    || coverProgress.status !== "idle"
    || answersProgressVisible
  );
  const primaryActionBusy = isApplying || (
    primaryPreparationAction.kind === "update-job" && isSkipping
  );
  const primaryActionReady = primaryPreparationAction.kind === "update-job"
    ? trackerWritable && jobPrepared && !jobPreparationActive && pendingApplicationWrites === 0
    : applyReady;
  const primaryActionBlocker = primaryPreparationAction.kind === "update-job"
    ? trackerReadinessBlocker
      ? trackerReadinessBlocker
      : !jobPrepared
      ? "Prepare the posting first."
      : jobPreparationActive
        ? "Wait for job preparation to finish."
        : pendingApplicationWrites > 0
          ? "Wait for the current save to finish."
          : ""
    : trackerReadinessBlocker || applyBlocker;
  const primaryActionDisabledHint = applicationActionsBusy
    ? "Wait for the current application action to finish."
    : primaryActionBlocker;
  // Work the Apply pill reports while it runs (Apply's own busy label wins).
  const applyActivity = jobPreparationActive
    ? "Preparing job…"
    : isPolishing
      ? `${AI_STAGE_COPY["resume-polish"].running}…`
      : coverProgress.status === "running"
        ? `${AI_STAGE_COPY["cover-polish"].running}…`
        : null;
  const preparedJob = jobPrepared && importedJob ? preparedJobName(importedJob.tracking) : null;
  const handlePrimaryPreparationAction = async (): Promise<void> => {
    if (answerController.isSavePending()) return;
    if (primaryPreparationAction.kind === "update-job") {
      await saveJobUpdates();
      return;
    }
    await handleApply();
  };

  const applicationPersistencePending =
    answerSavePending ||
    applicationSavePending ||
    resumeApplicationSync.isSaving ||
    coverLetterApplicationSync.isSaving ||
    applicationFiles.isBusy ||
    applicationDocumentActionBusy;

  // PDF exports are recoverable; tracker and editable-source writes are not.
  const resumeNeedsUnloadGuard = applicationDocumentNeedsUnloadGuard({
    kind: "resume",
    dirty: resumeDocumentDirty,
    currentVersion: resumeReplacementStateRef.current.version,
    recoveryDraftSaved: draftAutosaveState === "saved",
    applicationId: preparationSession.applicationId,
    jobOnlyRecord: resumeApplicationSync.state === "job-only",
    receipt: applicationPersistenceReceipt
  });
  const coverLetterNeedsUnloadGuard = applicationDocumentNeedsUnloadGuard({
    kind: "coverLetter",
    dirty: coverLetterEditor.recoveryDirty,
    currentVersion: coverReplacementStateRef.current.version,
    recoveryDraftSaved: coverDraftAutosaveState === "saved" && !coverLetterEditor.overLimit,
    applicationId: preparationSession.applicationId,
    jobOnlyRecord: coverLetterApplicationSync.state === "job-only",
    receipt: applicationPersistenceReceipt
  });
  useBeforeUnloadGuard(
    answerController.hasUnsavedAnswers || applicationUnloadGuardActive({
      resumeNeedsUnloadGuard,
      coverLetterNeedsUnloadGuard,
      isGeneratingCover,
      isPolishStarting,
      isPolishing,
      jobAnalysisRunning: jobAnalysisProgress.status === "running",
      fitAssessmentRequestActive,
      preparationAutomationPending,
      pendingApplicationWrites,
      applicationSavePending: applicationPersistencePending,
      isSkipping
    })
  );

  async function handleLoadApplication(
    app: Application,
    isCurrent: () => boolean = () => true
  ): Promise<boolean> {
    if (applicationOpenInFlightRef.current) return false;
    applicationOpenInFlightRef.current = true;
    try {
      const answersUnsaved = answersUnsavedRef.current();
      const answersAtRisk = answersUnsaved && !answersDiscardApprovedRef.current;
      if (resumeReplacementStateRef.current.dirty || coverReplacementStateRef.current.dirty || answersAtRisk) {
        if (!(await confirmReplacePreparedMaterials(answersAtRisk))) return false;
      }
      preemptPreparedCoverLetterResolution();
      const approvedResumeVersion = resumeReplacementStateRef.current.version;
      const approvedCoverVersion = coverReplacementStateRef.current.version;

      // Strict application sources are authoritative for editor content and
      // style. Validate both before replacing either current editor.
      let savedResumeSource: ReturnType<typeof parseResumeFile> | null = null;
      let savedCoverSource = "";
      try {
        if (app.resumeArtifacts?.hasSource) {
          const response = await fetch(applicationDocumentUrl(app.id, "resume", "source"));
          if (!response.ok) throw new Error("The saved resume source could not be read.");
          savedResumeSource = parseResumeFile(await response.arrayBuffer());
        }
        if (app.coverLetterArtifacts?.hasSource) {
          const response = await fetch(applicationDocumentUrl(app.id, "cover", "source"));
          if (!response.ok) throw new Error("The saved cover letter source could not be read.");
          savedCoverSource = await response.text();
        }
      } catch (error) {
        await alert({
          title: "Open failed",
          message: error instanceof Error ? error.message : "The saved application documents could not be read."
        });
        return false;
      }
      if (
        resumeReplacementStateRef.current.version !== approvedResumeVersion ||
        coverReplacementStateRef.current.version !== approvedCoverVersion ||
        (!answersUnsaved && answersUnsavedRef.current())
      ) {
        await alert({
          title: "Open paused",
          message:
            "The resume, cover letter, or Answers changed while the saved application was loading. Your current work was kept; open the preparation again when you are ready."
        });
        return false;
      }
      if (!isCurrent()) return false;

      const restoredResumeData = savedResumeSource?.data ?? null;
      const restoredResume = restoredResumeData ? serializeResumeData(restoredResumeData) : "";
      const applicantName = resolveResumeApplicantName(
        restoredResumeData?.header?.name,
        restoredResume || currentResumeText || resumeText
      );
      const restoredJobDescription = (app.jobDescription || "").trim();
      const restoredSourceText = (app.rawJobDescription || restoredJobDescription).trim();
      const restoredExtraction = extractJobPosting(restoredSourceText, {
        url: app.jobUrl || undefined
      });
      const restoredTracking: ExtractedJobTracking = definedTracking({
        ...restoredExtraction.tracking,
        title: app.role,
        role: app.role,
        company: app.company,
        source: app.source,
        location: app.location,
        jobType: app.jobType,
        workAuth: app.workAuth,
        salaryMin: app.salaryMin,
        salaryMax: app.salaryMax,
        salaryCurrency: app.salaryCurrency,
        salaryPeriod: app.salaryPeriod,
        roleDescription: app.roleDescription
      });
      const storedBrief = removePreparedJobRoleSummary(
        buildSavedPreparedJobBrief(restoredJobDescription),
        app.roleDescription
      );
      const fallbackBrief = buildPreparedJobBrief(restoredExtraction.tailoringText, restoredSourceText);
      const storedPreparedDescription =
        /^Job Title\s*:/im.test(restoredJobDescription) &&
        /^Company \/ Product Context\s*:/im.test(restoredJobDescription) &&
        /^Core Responsibilities\s*:/im.test(restoredJobDescription) &&
        /^Required Qualifications\s*:/im.test(restoredJobDescription);
      const storedBenefitsSection = /^Benefits\s*:/im.test(restoredJobDescription);
      const restoredBrief = storedPreparedDescription
        ? {
            ...storedBrief,
            // New prepared applications always persist an explicit Benefits
            // section. "Not specified" is an intentional empty edit; only
            // legacy structured text with no section falls back to raw source.
            benefits: storedBenefitsSection ? storedBrief.benefits : fallbackBrief.benefits
          }
        : fallbackBrief;
      const restoredManualReviewFields = reconcilePreparedJobManualReviewFields(
        restoredTracking,
        restoredBrief,
        restoredExtraction.manualReviewFields
      );
      const restoredTailoringText = assemblePreparedJobTailoringText(restoredTracking, restoredBrief);
      const resumeTitle = documentTitleForJob("resume", restoredTracking, applicantName);
      const restoredCompany = (restoredTracking.company || "").trim();
      const coverTitleFor = (data: ResumeData) => documentTitleForHeader("coverLetter", data, restoredCompany);
      if (savedCoverSource && !coverLetterEditor.openApplicationSource(savedCoverSource, coverTitleFor)) {
        await alert({
          title: "Open failed",
          message: "The saved cover letter source could not be read."
        });
        return false;
      }
      preparationGenerationRef.current += 1;

      // Opening a tracked application supersedes any recovery prompt from the
      // previous desk state, even when that state happened to be clean.
      clearAutosaveDraft();
      clearCoverLetterAutosaveDraft();
      setPendingAutosaveDraft(null);
      setPendingCoverDraft(null);
      // Description and link are separate fields: restore each from its own slot.
      setJobDescription(restoredTailoringText);
      setJobUrl(app.jobUrl || "");
      setImportedJob(
        restoredTailoringText.length > 40
          ? {
              url: (app.jobUrl || "").trim(),
              sourceText: restoredSourceText,
              tailoringText: restoredTailoringText,
              tracking: restoredTracking,
              brief: restoredBrief,
              manualReviewFields: restoredManualReviewFields,
              ...(app.jobWarnings ? { jobWarnings: app.jobWarnings } : {})
            }
          : null
      );
      // Set before startBlank so a Blank opened here is titled for the restored company.
      titleCompanyRef.current = restoredCompany;
      setDocumentTitle(resumeTitle);
      if (!savedCoverSource) coverLetterEditor.startBlank();
      // Restore a consistent AI-usage/raw-text pair regardless of which branch
      // below runs — a tracker-restore must not carry over the PREVIOUS working
      // job's provider attribution or raw text.
      setPipelineAiUsage(
        copyAiUsage(app.aiUsage ?? { "job-analysis": { source: "none" } })
      );
      setJobRawText(restoredSourceText);
      restorePreparedFitAssessment(
        {
          localJobText: restoredTailoringText,
          screeningJobText: restoredSourceText
        },
        app.fitAssessment,
        {
          url: (app.jobUrl || "").trim(),
          sourceText: restoredSourceText
        }
      );
      // Include controls describe the NEXT Apply package, not which historical
      // artifacts happen to exist. Reopen with the documented defaults; retained
      // excluded artifacts remain visible in the saved-application summary.
      setMaterialSelection(DEFAULT_MATERIAL_SELECTION);
      // Deliberately reloading a tracked application for another pass: pre-ack
      // its own record so the polish/apply duplicate gates don't nag that it
      // "already exists" — merging back into it is the point.
      duplicateGuard.ackApplication(app);
      // Work continues against THIS record: later document saves update it rather
      // than creating a second row for the same posting.
      publishPreparationSession(preparationSessionForApplication(app));
      detachBaseResumeIdentity();
      setFileName("");
      // The only origin transition useWorkspaceResume cannot see: a restored
      // application seeds the editor directly, outside every workspace path.
      setResumeOrigin(restoredResumeData || restoredResume ? "application" : "blank");
      if (restoredResumeData || restoredResume) {
        const restoredAnalysis = analyzeResumeText(restoredResume, restoredTailoringText);
        setResumeText(restoredResume);
        setFileStatus("Loaded the saved resume into the editor. Save it as base if you want it at startup.");
        // Single-owner cover letter: show the saved letter alongside its restored
        // resume in the dedicated editor.
        setResult({
          ...restoredAnalysis,
          proposalBaselineText: restoredResume
        });
        if (restoredResumeData) {
          seedResumeData(restoredResumeData);
          if (savedResumeSource) {
            docStyle.replaceDocumentStyle(savedResumeSource.documentStyle);
          }
        } else {
          seedResumeEditor(restoredResume, "");
        }
        setLinkStatus(`Opened "${app.title}" preparation with its saved resume.`);
      } else {
        setLinkStatus(`Opened "${app.title}" preparation.`);
        setResult(null);
        seedResumeEditor("");
      }
      setPolishStatus("");
      resetExportStatuses();
      setExportStatus("");
      setActiveOutputTab("prepare");
      window.requestAnimationFrame(() => {
        document.getElementById("tab-prepare")?.focus();
      });
      return true;
    } catch (error) {
      await alert({
        title: "Open failed",
        message: error instanceof Error ? error.message : "The saved application could not be opened."
      });
      return false;
    } finally {
      applicationOpenInFlightRef.current = false;
    }
  }

  // Restore seeds a clean editor, so retain the stored copy until the document
  // becomes durable or the user dismisses it.
  async function handleRestoreAutosaveDraft(draft: AutosavedDraft) {
    if (resumeDocumentDirty) {
      if (!(await confirmReplaceEditor())) return;
    }
    const restored = parseResumeFile(draft.resumeSource);
    seedResumeData(restored.data);
    docStyle.replaceDocumentStyle(restored.documentStyle);
    // Recovery cannot prove that the current workspace/file identity belongs to
    // these draft bytes. Keep the draft's applicant origin, but require an
    // explicit save target instead of risking an overwrite of another variant.
    detachBaseResumeIdentity();
    setFileName("");
    setResumeOrigin(draft.resumeOrigin);
    restoredDraftSeedRef.current = getResumeSeedRevision();
    resetCoverWorkflow();
    // The autosave doesn't carry the job description/URL, so a saved
    // pipelineAiUsage/rawText only applies when the SAME job target is still
    // loaded — restoring onto an unrelated job would misattribute stale
    // AI-usage. Gate on the draft's job-key hash when present (exact target
    // identity); fall back to the role · company label for older drafts (a
    // label collides across reposts of the same role, so it's belt-only).
    const provenanceApplies = draft.jobKeyHash
      ? draft.jobKeyHash === duplicateGuard.currentJobKeyHash()
      : Boolean(draft.jobLabel && draft.jobLabel === _autosaveJobLabel);
    if (provenanceApplies) {
      if (draft.pipelineAiUsage) {
        setPipelineAiUsage(copyAiUsage(draft.pipelineAiUsage));
      }
      if (draft.jobRawText) setJobRawText(draft.jobRawText);
    }
    setPendingAutosaveDraft(null);
    setFileStatus(`Restored unsaved draft${draft.jobLabel ? ` (${draft.jobLabel})` : ""}.`);
  }

  function handleDismissAutosaveDraft() {
    clearAutosaveDraft();
    setPendingAutosaveDraft(null);
  }

  // Same contract as the resume restore above, including keeping the stored copy
  // until the letter is safe elsewhere: openRecoveryDraft seeds CLEAN, so a
  // crash immediately after restoring still has something to recover.
  async function handleRestoreCoverDraft(draft: CoverLetterAutosavedDraft) {
    if (coverLetterEditor.recoveryDirty && !(await confirmReplaceCoverLetter())) return;
    preemptPreparedCoverLetterResolution();
    if (coverLetterEditor.openRecoveryDraft(draft.coverPayload, draft.documentTitle)) {
      setPendingCoverDraft(null);
    }
  }

  function handleDismissCoverDraft() {
    clearCoverLetterAutosaveDraft();
    setPendingCoverDraft(null);
  }

  async function handleDeleteApplication(id: string, title: string) {
    if (
      !(await confirm({
        title: "Delete application?",
        message: `Delete "${title}" from the pipeline?`,
        confirmLabel: "Delete",
        tone: "danger"
      }))
    )
      return;
    removeApplication(id);
    if (modalApplicationId === id) closeApplicationModal();
  }

  // Double-click in any tracker view opens the full detail modal for that role.
  function handleOpenApplicationDetail(application: Application) {
    modalApplicationSnapshotRef.current = application;
    setModalApplicationId(application.id);
    setExpandedApplicationId(application.id);
    setIsApplicationModalOpen(true);
  }

  function handleOpenApplicationDetailById(id: string) {
    const application = getApplication(id);
    if (application) handleOpenApplicationDetail(application);
  }

  // A manual bulk mark is dated the day the user made it.
  function handleMarkGhosted(ids: string[]) {
    const at = todayIso();
    return markGhosted(ids.map((id) => ({ id, at })));
  }

  // Source-only `.resume`/`.cover` documents are rendered on demand so the
  // workspace does not need duplicate PDF bytes. Stored PDFs are fetched first
  // as well, so a missing file surfaces through the same recoverable dialog.
  async function handlePreviewApplicationDocument(application: Application, kind: ApplicationDocumentKind = "resume") {
    const base = sanitizeFileBase(application.company || application.role || application.title || "resume");
    const requestId = ++applicationPreviewRequestRef.current;
    try {
      const blob = await applicationDocumentPdfBlob(application, kind, import.meta.env.BASE_URL);
      if (requestId !== applicationPreviewRequestRef.current) return;
      setDocumentPreview({
        url: URL.createObjectURL(blob),
        name: `${base}_${kind === "resume" ? "Resume" : "Cover_Letter"}.pdf`
      });
    } catch (error) {
      if (requestId !== applicationPreviewRequestRef.current) return;
      await alert({
        title: "Preview failed",
        message: error instanceof Error ? error.message : "The saved document could not be previewed."
      });
    }
  }

  function closeApplicationPreview() {
    applicationPreviewRequestRef.current += 1;
    setDocumentPreview(null);
  }

  function closeApplicationModal() {
    applicationPreviewRequestRef.current += 1;
    modalApplicationSnapshotRef.current = null;
    setIsApplicationModalOpen(false);
  }

  async function handleDownloadApplicationDocument(application: Application, kind: ApplicationDocumentKind) {
    const base = sanitizeFileBase(application.company || application.role || application.title || "resume");
    try {
      const [{ downloadBlob }, blob] = await Promise.all([
        import("@typeset/engine/lib/download.ts"),
        applicationDocumentPdfBlob(application, kind, import.meta.env.BASE_URL)
      ]);
      downloadBlob(blob, `${base}_${kind === "resume" ? "Resume" : "Cover_Letter"}.pdf`);
    } catch (error) {
      await alert({
        title: "Download failed",
        message: error instanceof Error ? error.message : "The saved document could not be downloaded."
      });
    }
  }

  function handlePrepareApplication() {
    setActiveOutputTab("prepare");
    window.requestAnimationFrame(() => {
      document.getElementById("tab-prepare")?.focus();
    });
  }

  async function handleSaveApplicationFromModal(application: Application): Promise<boolean> {
    const saved = await saveApplication(application);
    if (saved) setExpandedApplicationId(application.id);
    return saved;
  }

  // ----- Render -----

  const settingsNewer = workspacePreferencesStatus === "newer";

  return (
    <div className={`app-shell${trackerNewer || settingsNewer ? " has-workspace-notice" : ""}`}>
      {trackerNewer || settingsNewer ? <WorkspaceNewerNotice tracker={trackerNewer} settings={settingsNewer} /> : null}
      {progressDockVisible ? (
        <div
          ref={dock.ref}
          className={`progress-dock${dock.dragging ? " is-dragging" : ""}`}
          style={dock.style}
          onPointerDown={dock.onPointerDown}
        >
          <ActionStatus
            status={visibleApplicationActionStatus}
            suspendExpiry={applicationActionsBusy || dock.dragging}
            onDismiss={dismissApplicationActionStatus}
            onDismissButton={dismissApplicationActionStatusFromButton}
          />
          {jobAnalysisProgressVisible ? (
            <TaskProgress
              stageKey="job-analysis"
              state={jobAnalysisProgress}
              onRetry={jobAnalysisRetry}
              onStop={isExtractingLink ? stopJobAnalysis : undefined}
              onDismiss={dismissJobAnalysisProgress}
              onDismissButton={() => dismissTaskProgressFromButton(dismissJobAnalysisProgress)}
              suspendExpiry={dock.dragging}
            />
          ) : null}
          {polishProgressVisible ? (
            <TaskProgress
              stageKey="resume-polish"
              state={polishProgress.polish}
              onRetry={resumeImport.reviewOpen ? undefined : retryResumePolish}
              onStop={stopPolish}
              onDismiss={() => setPolishProgressVisible(false)}
              onDismissButton={() => dismissTaskProgressFromButton(() => setPolishProgressVisible(false))}
              suspendExpiry={dock.dragging}
            />
          ) : null}
          <TaskProgress
            stageKey="cover-polish"
            state={coverProgress}
            onRetry={resumeImport.reviewOpen ? undefined : retryCoverPolish}
            onStop={stopCoverPolish}
            onDismiss={dismissCoverProgress}
            onDismissButton={() => dismissTaskProgressFromButton(dismissCoverProgress)}
            suspendExpiry={dock.dragging}
          />
          {answersProgressVisible ? (
            <TaskProgress
              stageKey="application-answers"
              state={answersProgress}
              onRetry={retryAnswers}
              onStop={stopAnswers}
              onDismiss={hideAnswersProgress}
              onDismissButton={() => dismissTaskProgressFromButton(hideAnswersProgress)}
              suspendExpiry={dock.dragging}
            />
          ) : null}
        </div>
      ) : null}

      <div className="workspace-grid">
        <StudioPane
          activeOutputTab={activeOutputTab}
          setActiveOutputTab={setActiveOutputTab}
          outputTabs={OUTPUT_TABS}
          onPrefetchOutputTab={prefetchOutputTab}
          railCollapsed={sidebar.collapsed}
          railWidth={sidebar.width}
          onRailResize={sidebar.canToggle
            ? (width, collapsed) => {
                sidebar.setWidth(width);
                sidebar.setCollapsed(collapsed);
              }
            : undefined}
          sidebarHeader={
            <Masthead
              railCollapsed={sidebar.collapsed}
              canToggleRail={sidebar.canToggle}
              onToggleRail={sidebar.toggle}
            />
          }
          sidebarUtilities={
            <>
              <SessionsMenu self={{ jobLabel: _autosaveJobLabel, phase: _myPhase }} others={otherSessions} />
              <button
                type="button"
                className="studio-settings-trigger"
                aria-haspopup="dialog"
                aria-expanded={Boolean(settingsEntry)}
                onPointerEnter={prefetchSettings}
                onFocus={prefetchSettings}
                onClick={() => (settingsEntry ? closeSettings() : setSettingsEntry("settings"))}
                title="Settings"
              >
                <span className="studio-settings-trigger__icon" aria-hidden="true">
                  <Settings size={15} />
                </span>
                <span className="studio-settings-trigger__label">Settings</span>
              </button>
            </>
          }
          overlay={
            documentPreview ? (
              <Suspense fallback={null}>
                {/* Saved-application resume preview (react-pdf): views a PDF saved
                    in the tracker. The live editor is its own WYSIWYG preview, so
                    there is no separate compile-preview of the current resume. */}
                <PreviewOverlay
                  isOpen
                  pdfUrl={documentPreview.url}
                  fileName={documentPreview.name}
                  onClose={closeApplicationPreview}
                />
              </Suspense>
            ) : null
          }
        >
          {activeOutputTab === "prepare" ? (
            <PrepareTab
              finalReview={<ApplicationReview review={finalReview}
                providerLabel={`${stages["application-review"].provider} · ${stages["application-review"].selectedModel}`}
                onSettings={() => { setSettingsSection("models"); setSettingsEntry("settings"); }}
                onOpenDocument={(document) => {
                  // A null initial caret places the cursor when the editor actually mounts.
                  if (document === "resume") {
                    resumeCaretRef.current = null;
                    resumeScrollTopRef.current = 0;
                  } else {
                    coverLetterCaretRef.current = null;
                    coverLetterScrollTopRef.current = 0;
                  }
                  setActiveOutputTab(document === "resume" ? "resume" : "cover");
                }}
                pendingProposals={Boolean(resumeProposalDecisions.outstanding || coverLetterProposal)}
                disabled={isApplying || jobPreparationActive || isManuallySelectingResumeVariant || isResolvingPreparedResume || coverLetterSelectionPending}
              />}
              jobUrl={jobUrl}
              onJobUrlChange={handleJobUrlChange}
              jobDescription={jobDescription}
              onJobDescriptionChange={handleManualJobDescriptionChange}
              jobRawText={jobRawText}
              importedJob={importedJob}
              localPreparedPreview={localPreparedPreview}
              onJobTrackingChange={handlePreparedJobTrackingChange}
              onJobBriefChange={handlePreparedJobBriefChange}
              jobPrepared={jobPrepared}
              isPreparing={jobPreparationActive}
              extensionImportPhase={extensionImportPhase}
              jobAnalysisProgress={jobAnalysisProgress}
              preparationStatus={linkStatus}
              jobAnalysisProviderReady={jobAnalysisProviderReady}
              jobAnalysisProviderMessage={jobAnalysisProviderMessage}
              resumePolishBlocker={resumePolishBlocker}
              onFetchPosting={handleExtractFromLink}
              onPreparePosting={handleAnalyzePaste}
              resumeReady={resumeReady}
              includeResume={materialSelection.resume}
              onIncludeResumeChange={(resume) => setMaterialSelection((current) => ({ ...current, resume }))}
              baseResumeName={baseResumeName}
              baseResumeOptions={baseResumeOptions}
              onSelectBaseResume={handleSelectBaseResumeVariant}
              resumeVariantRecommendation={resumeVariantRecommendation}
              isResolvingPreparedResume={isResolvingPreparedResume}
              resumeIsStarterSample={resumeIsStarterSample}
              isSelectingResume={isSavingBaseResume || isManuallySelectingResumeVariant}
              canPolishResume={
                canPolish &&
                !isSavingBaseResume &&
                !isManuallySelectingResumeVariant &&
                !isResolvingPreparedResume
              }
              isPolishStarting={isPolishStarting}
              isPolishing={isPolishing}
              polishProgress={polishProgress}
              polishOutputCurrent={polishOutputCurrent}
              // A restored held-back edit turns a reviewed "no changes" into a proposal.
              polishOutcome={result?.polishOutcome === "NO_CHANGES" && resumeProposalDecisions.total ? "PROPOSAL" : result?.polishOutcome}
              polishStatus={polishStatus}
              onPolishPreparedResume={handlePolishPreparedResume}
              onReviewResume={() => setActiveOutputTab("resume")}
              includeCoverLetter={materialSelection.coverLetter}
              onIncludeCoverLetterChange={(coverLetter) =>
                setMaterialSelection((current) => ({ ...current, coverLetter }))
              }
              coverLetterReady={coverLetterReady}
              coverLetterWordCount={coverLetterPreflight.authoredWordCount}
              coverLetterPlaceholderCount={coverLetterPreflight.template.slots.length}
              coverLetterFileName={coverLetterEditor.activeCoverFileName}
              coverLetterOptions={coverLetterEditor.coverLetterOptions}
              coverLetterVariantRecommendation={coverLetterVariantRecommendation}
              isRankingCoverLetterVariants={isRankingCoverLetterVariants}
              coverLetterSelectionPending={coverLetterSelectionPending}
              onSelectCoverLetter={handleSelectPreparedCoverLetter}
              canTailorCoverLetter={
                coverLetterPreflight.canTailor &&
                resumeReady &&
                jobReady &&
                coverProviderReady &&
                !isGeneratingCover &&
                !coverLetterSelectionPending &&
                !resumeImport.reviewOpen
              }
              coverLetterTailorHint={
                resumeImportBlocker || (
                  !resumeReady && !jobReady
                    ? "Add your resume and prepare the job first."
                    : !resumeReady
                      ? "Add your resume first."
                      : !jobReady
                        ? "Prepare the job first."
                        : coverLetterSelectionPending
                          ? "Wait for the cover-letter variant selection to finish."
                        : !coverProviderReady
                          ? coverProviderMessage
                          : (coverLetterPreflight.blockers[0] ?? "")
                )
              }
              isTailoringCoverLetter={isGeneratingCover}
              coverLetterStatus={coverStatus}
              onTailorCoverLetter={() => {
                handleCoverLetterPolish();
              }}
              onOpenCoverLetter={() => setActiveOutputTab("cover")}
              fitAssessment={fitAssessmentState}
              onAssessFit={() => void reassessFit()}
              canAssessFit={canAssessFit}
              linkedApplication={preparedApplication}
              readiness={preparationReadiness}
              primaryAction={primaryPreparationAction}
              primaryActionReady={primaryActionReady}
              primaryActionBlocker={primaryActionDisabledHint}
              isApplying={primaryActionBusy}
              applicationActionsBusy={applicationActionsBusy}
              onApply={handlePrimaryPreparationAction}
              showSkip={skipModeAvailable}
              canSkip={!skipBlocker}
              skipHint={skipBlocker}
              isSkipping={isSkipping}
              onSkip={() => { if (!answerController.isSavePending()) void handleSkip(); }}
            />
          ) : null}

          {activeOutputTab === "resume" ? (
            <ResumeTab
              documentTitle={documentTitle}
              onDocumentTitleChange={setDocumentTitle}
              editedResume={editedResume}
              actions={resumeEditorActions}
              canUndo={canUndoResume}
              canRedo={canRedoResume}
              contentUndoSequence={resumeUndoSequence}
              contentRedoSequence={resumeRedoSequence}
              dirty={resumeDocumentDirty}
              draftAutosaveState={draftAutosaveState}
              saveProblem={resumeSaveProblem}
              result={result}
              docStyle={docStyle}
              formattingToolbar={
                <FormattingToolbar
                  onUndo={() => {
                    if (typesetEditorRef.current) typesetEditorRef.current.undo();
                    else commitUnmountedResumeHistory("undo");
                  }}
                  onRedo={() => {
                    if (typesetEditorRef.current) typesetEditorRef.current.redo();
                    else commitUnmountedResumeHistory("redo");
                  }}
                  canUndo={canUndoResume || docStyle.canUndo}
                  canRedo={canRedoResume || docStyle.canRedo}
                  formattingDisabled={false}
                  inlineFormatting={{
                    onRequestEditorFocus: () => typesetEditorRef.current?.focusSelection(),
                    fontFamily: {
                      value: inlineFormat.fontFamily,
                      onChange: (fontFamily) => typesetEditorRef.current?.setFontFamily(fontFamily),
                      disabled: false
                    },
                    fontSize: {
                      value: inlineFormat.fontSizePt,
                      onChange: (fontSizePt) => typesetEditorRef.current?.setFontSize(fontSizePt),
                      onStep: (deltaPt) => typesetEditorRef.current?.stepFontSize(deltaPt),
                      disabled: false
                    },
                    alignment: {
                      value: inlineFormat.alignment,
                      onChange: (alignment) => typesetEditorRef.current?.setAlignment(alignment),
                      disabled: false
                    },
                    bold: {
                      onToggle: () => typesetEditorRef.current?.toggleMark("bold"),
                      pressed: inlineFormat.bold,
                      disabled: inlineFormat.alignmentScope === "heading" && docStyle.style.headingCase === "smallcaps"
                    },
                    italic: {
                      onToggle: () => typesetEditorRef.current?.toggleMark("italic"),
                      pressed: inlineFormat.italic,
                      disabled: inlineFormat.alignmentScope === "heading" && docStyle.style.headingCase === "smallcaps"
                    },
                    underline: {
                      onToggle: () => typesetEditorRef.current?.toggleMark("underline"),
                      pressed: inlineFormat.underline,
                      disabled: inlineFormat.alignmentScope === "heading" && docStyle.style.headingCase === "smallcaps"
                    },
                    link: {
                      href: inlineFormat.linkHref,
                      text: inlineFormat.linkText,
                      automatic: inlineFormat.linkAutomatic,
                      textEditable: inlineFormat.linkTextEditable,
                      onApply: ({ text, href }) => typesetEditorRef.current?.applyLink(text, href),
                      onRemove: () => typesetEditorRef.current?.removeLink(),
                      disabled: !inlineFormat.canLink,
                      open: linkEditorOpen,
                      onOpenChange: setLinkEditorOpen
                    },
                    clearFormatting: {
                      onClear: () => typesetEditorRef.current?.clearFormatting(),
                      disabled: !inlineFormat.canClearFormatting
                    }
                  }}
                  docStyle={docStyle}
                  globalAlignments={globalAlignments ?? undefined}
                  onGlobalAlignmentChange={(scope, alignment) => {
                    // Clearing the overrides and setting the default are one undo step.
                    docStyle.groupHistory(() => {
                      resumeEditorActions.clearAlignmentOverrides(scope);
                      if (scope === "body") docStyle.set("bodyAlign", alignment);
                      else if (scope === "header")
                        docStyle.set("headerAlign", alignment === "justify" ? "left" : alignment);
                      else docStyle.set("headingAlign", alignment === "justify" ? "left" : alignment);
                    });
                    setInlineFormat((current) =>
                      current.alignmentScope === scope ? { ...current, alignment } : current
                    );
                  }}
                  styleMarkStates={styleMarkStates}
                  onStyleFieldMarkChange={(field, mark, on) => {
                    resumeEditorActions.setStyleFieldMark(field, mark, on);
                    setInlineFormat((current) => (current.entryField === field ? { ...current, [mark]: on } : current));
                  }}
                  styleFontStates={styleFontStates}
                  onStyleFieldFontChange={(field, family) => {
                    resumeEditorActions.setStyleFieldFont(
                      field,
                      family === docStyle.style.fontFamily ? "default" : family
                    );
                    setInlineFormat((current) =>
                      current.entryField === field ? { ...current, fontFamily: family } : current
                    );
                  }}
                  styleSizeStates={styleSizeStates}
                  onStyleFieldSizeChange={(field, sizePt) => {
                    const isDefault =
                      Math.abs(sizePt - styleFieldDefaultSizePt(field)) < 0.05;
                    resumeEditorActions.setStyleFieldSize(field, isDefault ? "default" : sizePt);
                    setInlineFormat((current) =>
                      current.entryField === field ? { ...current, fontSizePt: sizePt } : current
                    );
                  }}
                  onResetStyleFormatting={() => {
                    resumeEditorActions.resetStyleFieldFormatting();
                    setInlineFormat((current) =>
                      current.entryField
                        ? {
                            ...current,
                            ...STYLE_FIELD_MARK_DEFAULTS[current.entryField]
                          }
                        : current
                    );
                  }}
                  onFitZoom={fitResumePage}
                  fitViewportRef={resumeFitViewportRef}
                  documentStructureTools={
                    <DocumentStructureControls
                      header={editedResume.header}
                      contactDivider={docStyle.style.contactDivider}
                      disabled={false}
                      onCreateHeader={() => {
                        if (typesetEditorRef.current) {
                          typesetEditorRef.current.createHeader();
                        } else {
                          resumeEditorActions.createHeader();
                        }
                      }}
                      onSetHeaderVisible={resumeEditorActions.setHeaderVisible}
                      onRemoveHeaderName={resumeEditorActions.removeHeaderName}
                      onSetHeaderName={(nextText) => {
                        if (typesetEditorRef.current) {
                          typesetEditorRef.current.replaceHeaderNameText(nextText);
                        } else {
                          resumeEditorActions.setHeaderName(nextText);
                        }
                      }}
                      onUpdateContact={(index, nextText) => {
                        if (typesetEditorRef.current) {
                          typesetEditorRef.current.replaceHeaderContactText(index, nextText);
                        } else {
                          resumeEditorActions.updateContact(index, nextText);
                        }
                      }}
                      onInsertContact={resumeEditorActions.insertContact}
                      onRemoveContact={resumeEditorActions.removeContact}
                      onContactDividerChange={(value) => docStyle.set("contactDivider", value)}
                      onAddSection={(type, position) => typesetEditorRef.current?.addSection(type, position)}
                    />
                  }
                />
              }
              editorRef={typesetEditorRef}
              fitViewportRef={resumeFitViewportRef}
              initialCaret={resumeCaretRef.current}
              onCaretExit={(caret) => {
                resumeCaretRef.current = caret;
              }}
              initialScrollTop={resumeScrollTopRef.current}
              onScrollExit={(top) => {
                resumeScrollTopRef.current = top;
              }}
              onInlineFormatStateChange={setInlineFormat}
              onRequestLinkEditor={() => setLinkEditorOpen(true)}
              polishScopeModes={polishScopeModes}
              onSetPolishScopeMode={setPolishScopeMode}
              pendingAutosaveDraft={pendingAutosaveDraft}
              onRestoreAutosaveDraft={handleRestoreAutosaveDraft}
              onDismissAutosaveDraft={handleDismissAutosaveDraft}
              proposalStale={proposalStale}
              resumeReady={resumeReady}
              jobReady={jobReady}
              resumePolishProviderReady={resumePolishProviderReady}
              resumePolishProviderMessage={resumePolishProviderMessage}
              isPolishStarting={isPolishStarting}
              isPolishing={isPolishing}
              polishProgress={polishProgress}
              polishStatus={polishStatus}
              proposalDecisions={resumeProposalDecisions}
              onPolish={() => void handleResumePolish()}
              onRetryPolish={retryResumePolish}
              onStopPolish={stopPolish}
              jobTarget={materialsJobTarget}
              importReview={resumeImport.status.kind !== "idle" || resumeImport.review ? {
                status: resumeImport.status,
                review: resumeImport.review,
                existingVariantNames: baseResumeOptions.map((option) => option.fileName),
                variantFileName: resumeVariantFileName,
                saving: isSavingBaseResume,
                saveBlocked: Boolean(resumeSaveProblem),
                onSave: (variantFileName) => void saveCurrentAsBaseResume(variantFileName),
                onDiscard: () => void resumeImport.discard(),
                onDismissRefusal: resumeImport.dismissRefusal,
                onViewOriginal: () => {
                  const original = resumeImport.original;
                  if (original) setDocumentPreview({ url: URL.createObjectURL(original.blob), name: original.fileName });
                },
                interpretation: {
                  label: describeProviderModel(resumeImportStage.provider, resumeImportStage.selectedModel),
                  ready: providerReady(resumeImportStage.provider),
                  blocker: providerRecoveryMessage(resumeImportStage.provider),
                  state: resumeImport.interpretation,
                  onInterpret: () => void resumeImport.interpret(),
                  onStop: resumeImport.stopInterpretation,
                  onDismiss: resumeImport.dismissInterpretation,
                  onShowLocal: () => void resumeImport.showLocalReading()
                }
              } : null}
              documentActions={
                <>
                  {/* The resume file pickers are hidden inputs the menu's "Choose a
                      file" and "Import PDF" rows click, matching the cover letter —
                      the menu is the same component for both. */}
                  <input
                    ref={resumeFileInputRef}
                    className="sr-only"
                    type="file"
                    accept=".resume"
                    onChange={handleFileUpload}
                  />
                  <input
                    ref={resumePdfInputRef}
                    className="sr-only"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      // Reset first so choosing the same file again still fires.
                      event.target.value = "";
                      if (file) void resumeImport.importFile(file);
                    }}
                  />
                  <DocumentOpenMenu
                    tooltip="Open a resume"
                    icon={<FolderOpen size={16} />}
                    disabled={isWorkspaceBootstrapping}
                    title={isWorkspaceBootstrapping ? "Checking workspace…" : "Open resume"}
                    description={
                      activeBaseResumeLabel ? `Current variant: ${activeBaseResumeLabel}` : "No workspace variant open."
                    }
                    actions={[
                      {
                        key: "starter",
                        icon: <LayoutTemplate size={15} aria-hidden="true" />,
                        title: "Bundled starter",
                        description: "An example resume to edit.",
                        disabled: isSavingBaseResume,
                        onSelect: () => void loadStarterTemplate()
                      },
                      {
                        key: "blank",
                        icon: <FilePlus2 size={15} aria-hidden="true" />,
                        title: "Blank document",
                        description: "Start with an empty resume.",
                        disabled: isSavingBaseResume,
                        onSelect: () => void startBlankResume()
                      },
                      {
                        key: "file",
                        icon: <Upload size={15} aria-hidden="true" />,
                        title: "Choose a file",
                        description: ".resume only",
                        onSelect: () => resumeFileInputRef.current?.click()
                      },
                      {
                        key: "import-pdf",
                        icon: <FileText size={15} aria-hidden="true" />,
                        title: "Import PDF",
                        description: "Text-based PDF, read on this computer; review before saving.",
                        disabled: isSavingBaseResume || resumeImport.status.kind === "reading",
                        onSelect: () => resumePdfInputRef.current?.click()
                      }
                    ]}
                    saved={{
                      label: "Saved in workspace",
                      emptyNote: "No saved resume variants yet.",
                      groups: [
                        {
                          key: "bases",
                          label: "Variants",
                          icon: <FolderOpen size={11} aria-hidden="true" />,
                          entries: baseResumeOptions.map((option) => ({
                            key: option.fileName,
                            title: option.label,
                            meta: option.fileName,
                            active: option.fileName === baseResumeName,
                            onOpen: () => void handleSelectBaseResumeVariant(option.fileName)
                          }))
                        },
                        ...baseResumeHistory.map((group) => ({
                          key: `history-${group.variant}`,
                          label: `${group.label} earlier versions`,
                          collapsible: true,
                          defaultOpen:
                            baseResumeName.replace(/\.[a-z]+$/i, "") === group.variant &&
                            baseResumeHistory.length === 1,
                          entries: group.entries.map((entry) => ({
                            key: entry.key,
                            title: formatHistoryDate(entry.date),
                            meta: entry.kind.toUpperCase(),
                            openLabel: "Restore",
                            onOpen: () => restoreBaseResume(entry.key)
                          }))
                        }))
                      ]
                    }}
                    footer={
                      <>
                        {fileError ? (
                          <p className="document-open-note document-open-note--warn" role="status">
                            {fileError}
                          </p>
                        ) : null}
                        {fileStatus ? (
                          <p className="document-open-note" role="status">
                            {fileStatus}
                          </p>
                        ) : null}
                        {workspaceStatus ? (
                          <p className="document-open-note" role="status">
                            {workspaceStatus}
                          </p>
                        ) : null}
                      </>
                    }
                  />
                  <DocumentSaveMenu
                    tooltip="Save the resume"
                    icon={<Save size={16} />}
                    disabled={false}
                    title="Save resume"
                    description="Keep a workspace base or take a file away."
                    primary={{
                      title: baseResumeName ? `Update ${activeBaseResumeLabel}` : "Save as default base",
                      description: baseResumeName
                        ? "The version it replaces goes to history."
                        : "Opens automatically next time.",
                      disabled: isWorkspaceBootstrapping || isSavingBaseResume || Boolean(resumeSaveProblem),
                      onSelect: () => saveCurrentAsBaseResume()
                    }}
                    variant={{
                      fieldId: "resume-variant-name",
                      fieldLabel: "New base variant",
                      placeholder: "e.g. Full stack",
                      fileNameFor: resumeVariantFileName,
                      existingNames: baseResumeOptions.map((option) => option.fileName),
                      disabled: isWorkspaceBootstrapping || isSavingBaseResume || Boolean(resumeSaveProblem),
                      onSave: (fileName) => saveCurrentAsBaseResume(fileName)
                    }}
                    applicationSync={resumeSaveProblem && !resumeApplicationSync.disabled
                      ? { ...resumeApplicationSync, disabled: true, description: "Fix the resume before saving." }
                      : resumeApplicationSync}
                    actions={[
                      {
                        key: "resume",
                        icon: <Download size={15} aria-hidden="true" />,
                        title: "Download .resume",
                        disabled: Boolean(resumeSaveProblem),
                        onSelect: () => void handleDownloadResume()
                      },
                      {
                        key: "pdf",
                        icon: <FileDown size={15} aria-hidden="true" />,
                        title: isRenderingPdf ? "Exporting PDF…" : "Download PDF",
                        disabled: !canExportResume || isRenderingPdf,
                        onSelect: () => setPdfPromptOpen(true)
                      }
                    ]}
                    status={workspaceStatus}
                  />
                  {/* Keeps the rename dialog and the export status beside the action
                      bar; its trigger is the Save menu's PDF row. */}
                  <ExportMenu
                    defaultFileBaseName={resumeDownloadName("pdf").replace(/\.pdf$/i, "")}
                    promptOpen={pdfPromptOpen}
                    onPromptOpenChange={setPdfPromptOpen}
                    status={exportStatus}
                    statusIsError={exportStatusIsError}
                    onDismissStatus={() => setExportStatus("")}
                    onDownloadPdf={handleDownloadPdf}
                  />
                </>
              }
            />
          ) : null}

          {activeOutputTab === "cover" ? (
            <CoverLetterTab
              editor={coverLetterEditor}
              editorRef={coverLetterEditorRef}
              initialCaret={coverLetterCaretRef.current}
              onCaretExit={(caret) => {
                coverLetterCaretRef.current = caret;
              }}
              initialScrollTop={coverLetterScrollTopRef.current}
              onScrollExit={(top) => {
                coverLetterScrollTopRef.current = top;
              }}
              inlineFormat={coverLetterInlineFormat}
              onInlineFormatStateChange={setCoverLetterInlineFormat}
              onTailor={() => {
                handleCoverLetterPolish();
              }}
              onStopTailor={stopCoverPolish}
              onDocumentChoice={preemptPreparedCoverLetterResolution}
              applicationSync={coverLetterApplicationSync}
              draftAutosaveState={coverDraftAutosaveState}
              pendingAutosaveDraft={pendingCoverDraft}
              onRestoreAutosaveDraft={handleRestoreCoverDraft}
              onDismissAutosaveDraft={handleDismissCoverDraft}
              isTailoring={isGeneratingCover}
              tailorStartedAt={coverProgress.status === "running" ? coverProgress.startedAt : undefined}
              tailorStatus={coverStatus}
              resumeReady={resumeReady && !resumeImport.reviewOpen}
              resumeBlocker={resumeImportBlocker}
              jobReady={jobReady}
              providerReady={coverProviderReady}
              providerBlocker={coverProviderMessage}
              jobTarget={materialsJobTarget}
              preflight={coverLetterPreflight}
              proposal={coverLetterProposal}
              appliedResult={appliedCoverLetterResult}
              failure={coverLetterFailure}
              slotAnswers={coverLetterSlotAnswers}
              onDetailChange={updateCoverLetterDetail}
              onSlotAnswerChange={updateCoverLetterSlotAnswer}
              onAcceptProposal={acceptCoverLetterProposal}
              onDiscardProposal={discardCoverLetterProposal}
              onAddProfileEvidence={handleAddProfileEvidence}
              onRestorePreTailor={() => {
                preemptPreparedCoverLetterResolution();
                coverLetterEditor.restorePreTailor();
              }}
            />
          ) : null}

          {activeOutputTab === "applications" ? (
            <Suspense
              fallback={<ApplicationsLoadingSkeleton view={trackerView} />}
            >
              {isApplicationsLoading && applications.length === 0 ? (
                <ApplicationsLoadingSkeleton view={trackerView} />
              ) : (
                <TrackerTab
                  applications={applications}
                  applicationsPath={applicationsPath}
                  loadError={!hasLoadedApplications ? applicationsError : ""}
                  applicationsError={hasLoadedApplications ? applicationsError : ""}
                  pendingApplicationWrites={pendingApplicationWrites}
                  statusFilter={statusFilter}
                  setStatusFilter={setStatusFilter}
                  expandedApplicationId={expandedApplicationId}
                  setExpandedApplicationId={setExpandedApplicationId}
                  trackerView={trackerView}
                  setTrackerView={setTrackerView}
                  onUpdateStatus={updateApplicationStatus}
                  onLoad={handleLoadApplication}
                  onOpenApplication={handleOpenApplicationDetail}
                  onPreviewResume={(app) => handlePreviewApplicationDocument(app, "resume")}
                  onDelete={handleDeleteApplication}
                  onPrepareApplication={handlePrepareApplication}
                  onRefresh={refreshApplications}
                  onMergeApplications={mergeApplications}
                  onDismissDuplicateGroup={dismissDuplicateGroup}
                  ghostedAfterDays={ghostedAfterDays}
                />
              )}
            </Suspense>
          ) : null}

          <div
            className="materials-tab-mount"
            hidden={activeOutputTab !== "materials"}
            aria-hidden={activeOutputTab !== "materials"}
          >
            {activeOutputTab === "materials" ? <AnswersTab
              controller={answerController}
              resumeReady={resumeReady}
              jobReady={jobReady}
              jobTarget={materialsJobTarget}
              resumeLabel={baseResumeName || documentTitle}
              hasProfile={Boolean(candidateContext.trim())}
              hasOriginalPosting={Boolean(jobRawText.trim())}
              modelPicker={{
                config: stages["application-answers"],
                providers: providerAvailability.providers,
                availabilityStatus: providerAvailability.status,
                availabilityMessage: providerAvailability.message,
                onRefreshProviders: providerAvailability.refresh,
                onChange: (patch) => updateStage("application-answers", patch),
                onProviderChange: (provider) => changeStageProvider("application-answers", provider)
              }}
            /> : null}
          </div>

          {activeOutputTab === "analytics" ? (
            <Suspense
              fallback={<AnalyticsLoadingSkeleton />}
            >
              {isApplicationsLoading && applications.length === 0 ? (
                <AnalyticsLoadingSkeleton />
              ) : (
                <AnalyticsTab
                  applications={applications}
                  loadError={!hasLoadedApplications ? applicationsError : ""}
                  trackerError={hasLoadedApplications ? applicationsError : ""}
                  pendingWrites={pendingApplicationWrites}
                  ghostedAfterDays={ghostedAfterDays}
                  onGhostedAfterDaysChange={setGhostedAfterDays}
                  autoMarkGhosted={autoMarkGhosted}
                  onAutoMarkGhostedChange={setAutoMarkGhosted}
                  onMarkGhosted={handleMarkGhosted}
                  autoMarkedCount={autoGhosting.autoMarkedCount}
                  onDismissAutoMarked={autoGhosting.dismissAutoMarked}
                  onOpenApplication={handleOpenApplicationDetailById}
                  onOpenApplications={() => setActiveOutputTab("applications")}
                  onViewStage={(status) => {
                    setStatusFilter(status);
                    setActiveOutputTab("applications");
                  }}
                />
              )}
            </Suspense>
          ) : null}
        </StudioPane>
      </div>

      {/* After the workspace in focus order, matching its bottom-right place. */}
      <ApplyAction
        onApply={handlePrimaryPreparationAction}
        primaryAction={primaryPreparationAction}
        busy={primaryActionBusy}
        applyDisabled={!primaryActionReady || applicationActionsBusy}
        applyHint={primaryActionBusy ? primaryPreparationAction.busyLabel : primaryActionDisabledHint}
        actionRef={primaryActionRef}
        job={preparedJob}
        activity={applyActivity}
      />

      {settingsEntry ? (
        <Suspense fallback={<ModalLoading label="Settings" onClose={closeSettings} />}>
          <SettingsDialog
            section={settingsSection}
            onSectionChange={(next) => {
              setSettingsSection(next);
              // A spent request must not reselect its note when Background mounts again.
              setProfileNoteFocus(null);
            }}
            onClose={closeSettings}
            stages={stages}
            onStageChange={updateStage}
            onStageProviderChange={changeStageProvider}
            onCopyStage={copyStage}
            onApplyPlan={applyPlan}
            onSwitchTransport={switchTransport}
            providers={providerAvailability.providers}
            availabilityStatus={providerAvailability.status}
            availabilityMessage={providerAvailability.message}
            onRefreshProviders={providerAvailability.refresh}
            fitAssessmentAuto={fitAssessmentAuto}
            onFitAssessmentAutoChange={setFitAssessmentAuto}
            resumePolishAuto={resumePolishAuto}
            onResumePolishAutoChange={setResumePolishAuto}
            resumePolishAutoThreshold={resumePolishAutoThreshold}
            onResumePolishAutoThresholdChange={setResumePolishAutoThreshold}
            coverPolishAuto={coverPolishAuto}
            onCoverPolishAutoChange={setCoverPolishAuto}
            coverPolishAutoThreshold={coverPolishAutoThreshold}
            onCoverPolishAutoThresholdChange={setCoverPolishAutoThreshold}
            ghostedAfterDays={ghostedAfterDays}
            onGhostedAfterDaysChange={setGhostedAfterDays}
            autoMarkGhosted={autoMarkGhosted}
            onAutoMarkGhostedChange={setAutoMarkGhosted}
            resumeVariants={isWorkspaceBootstrapping ? null : baseResumeOptions}
            coverLetterVariants={coverLetterEditor.isWorkspaceBootstrapping ? null : coverLetterEditor.coverLetterOptions}
            excludedResumeVariants={excludedResumeVariants}
            excludedCoverLetterVariants={excludedCoverLetterVariants}
            onVariantEligibilityChange={setVariantEligibility}
            citizenshipStatus={citizenshipStatus}
            onCitizenshipChange={setCitizenshipStatus}
            legallyAuthorizedToWork={legallyAuthorizedToWork}
            onLegallyAuthorizedChange={setLegallyAuthorizedToWork}
            requiresSponsorship={requiresSponsorship}
            onRequiresSponsorshipChange={setRequiresSponsorship}
            educationLevel={educationLevel}
            onEducationLevelChange={setEducationLevel}
            major={major}
            onMajorChange={setMajor}
            gpa={gpa}
            onGpaChange={setGpa}
            availabilityNotice={availabilityNotice}
            onAvailabilityNoticeChange={setAvailabilityNotice}
            availabilityDate={availabilityDate}
            onAvailabilityDateChange={setAvailabilityDate}
            workspacePreferencesStatus={workspacePreferencesStatus}
            boldBulletKeywords={boldBulletKeywords}
            onBoldBulletKeywordsChange={setBoldBulletKeywords}
            resumePolishReview={resumePolishReview}
            onResumePolishReviewChange={setResumePolishReview}
            profileBackground={profileBackground}
            onProfileBackgroundChange={setProfileBackground}
            profileBackgroundRef={settingsEntry === "evidence" && !resumeReady ? profileBackgroundTextareaRef : undefined}
            profileResume={resumeReady ? editedResume : null}
            profileNoteFocus={profileNoteFocus}
            customInstructions={customInstructions}
            onCustomInstructionsChange={setCustomInstructions}
            stageCustomInstructions={stageCustomInstructions}
            onStageCustomInstructionChange={setStageCustomInstruction}
            appearance={appearance}
            onAppearanceChange={setAppearance}
            onReset={handleResetSettings}
          />
        </Suspense>
      ) : null}

      {isApplicationModalOpen ? (
        <Suspense
          fallback={(
            <ModalLoading
              label="Application details"
              onClose={closeApplicationModal}
              returnFocusRef={primaryActionRef}
            />
          )}
        >
          <ApplicationModal
            open
            application={modalApplication}
            retainedApplication={modalApplicationSnapshotRef.current}
            stackedViewerOpen={Boolean(documentPreview)}
            relatedApplications={modalRelatedApplications}
            onOpenRelated={(application) => {
              applicationPreviewRequestRef.current += 1;
              modalApplicationSnapshotRef.current = application;
              setModalApplicationId(application.id);
              setExpandedApplicationId(application.id);
            }}
            onMarkRelatedUnrelated={(application) => unlinkPostingRecord(application.id)}
            onMergeRelated={(application) => {
              if (!modalApplication) return Promise.resolve(false);
              return mergeApplications(
                [modalApplication.id, application.id],
                modalApplication.id
              );
            }}
            onClose={closeApplicationModal}
            onSave={handleSaveApplicationFromModal}
            onDelete={handleDeleteApplication}
            onLoad={handleLoadApplication}
            onPreviewDocument={handlePreviewApplicationDocument}
            onDownloadDocument={handleDownloadApplicationDocument}
            onSaveDocument={applicationFiles.saveDocument}
            onRemoveDocument={applicationFiles.removeDocument}
            onSaveAttachment={applicationFiles.saveAttachment}
            onRemoveAttachment={applicationFiles.removeAttachment}
            onDocumentsBusyChange={setApplicationDocumentActionBusy}
            ghostedAfterDays={ghostedAfterDays}
          />
        </Suspense>
      ) : null}

      {applyDownloadPrompt ? (
        <ApplyDownloadDialog
          label={applyDownloadPrompt.label}
          action={applyDownloadPrompt.action}
          defaultFileBaseName={resumeDownloadName("pdf").replace(/\.pdf$/i, "")}
          canDownloadResume={applyDownloadPrompt.canDownloadResume}
          canDownloadCoverLetter={applyDownloadPrompt.canDownloadCoverLetter}
          busy={isApplying}
          error={applySaveError}
          returnFocusRef={primaryActionRef}
          onDownload={handleApplyDownloadPick}
          onSkip={cancelApply}
          onApplyOnly={handleApplyOnly}
        />
      ) : null}

      {skipPrompt ? (
        <SkipJobDialog
          initialReasons={skipPrompt.initialReasons}
          initialNote={skipPrompt.initialNote}
          suggestions={skipPrompt.suggestions}
          busy={isSkipping}
          error={skipError}
          returnFocusRef={primaryActionRef}
          onSave={(reasons, note) => {
            void saveSkip(reasons, note);
          }}
          onCancel={cancelSkip}
        />
      ) : null}

      {duplicateGuard.duplicatePrompt ? (
        <PreparationDuplicateDialog
          prompt={duplicateGuard.duplicatePrompt}
          onChoose={duplicateGuard.chooseDuplicate}
        />
      ) : null}

      {sourceReplacementPromptOpen ? (
        <PreparedSourceReplacementDialog onChoose={choosePreparedSourceReplacement} />
      ) : null}

      <ResumePrintLayer resume={editedResume} docStyle={docStyle.style} />
    </div>
  );
}

export default App;
