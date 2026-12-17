import { useCallback, useRef, useState } from "react";

import type { Application } from "./useApplications";
import {
  deleteApplicationAttachment,
  deleteApplicationDocument,
  uploadApplicationAttachment,
  uploadApplicationDocument,
  type ApplicationDocumentKind,
  type ApplicationFileMutationResult,
  type DocumentUpload
} from "../lib/applicationDocumentRequests";

type ApplicationFileActionResult = { ok: true } | { ok: false; error: string };

type UseApplicationFilesArgs = {
  getApplication: (id: string) => Application | undefined;
  refreshApplications: () => Promise<boolean>;
  getTrackerRevision: () => string | null;
  syncFileWrite: (baseRevision: string | null, result: ApplicationFileMutationResult) => Promise<void>;
};

// Owns browser-to-server mutations for files attached to an application. The
// server commits file bytes and tracker metadata together; only a confirmed
// transaction can advance the current tab without a fresh tracker read.
export function useApplicationFiles({
  getApplication,
  refreshApplications,
  getTrackerRevision,
  syncFileWrite
}: UseApplicationFilesArgs) {
  // Every mutation advances the same application revision. Queue same-tab file
  // actions so a rapid Resume + Cover letter save uses the first mutation's
  // confirmed revision instead of manufacturing an avoidable 409 conflict.
  const mutationQueue = useRef<Promise<void>>(Promise.resolve());
  const [pendingOperations, setPendingOperations] = useState(0);
  const enqueue = useCallback(<T,>(mutation: () => Promise<T>): Promise<T> => {
    setPendingOperations((count) => count + 1);
    const run = mutationQueue.current.then(mutation, mutation);
    const tracked = run.finally(() => setPendingOperations((count) => count - 1));
    mutationQueue.current = tracked.then(() => undefined, () => undefined);
    return tracked;
  }, []);

  const mutate = useCallback((
    id: string,
    request: (updatedAt: string, revision: string | null) => Promise<ApplicationFileMutationResult>
  ): Promise<ApplicationFileActionResult> => enqueue(async () => {
    if (!(await refreshApplications())) {
      return { ok: false, error: "The latest applications could not be loaded. Nothing was changed." };
    }
    const application = getApplication(id);
    if (!application) return { ok: false, error: "That application no longer exists." };
    const revision = getTrackerRevision();
    const result = await request(application.updatedAt, revision);
    await syncFileWrite(revision, result);
    return result.ok ? { ok: true } : result;
  }), [enqueue, getApplication, getTrackerRevision, refreshApplications, syncFileWrite]);

  const saveDocument = useCallback((
    id: string,
    kind: ApplicationDocumentKind,
    upload: DocumentUpload,
    sourceOrigin: "editor" | "upload" = "editor"
  ) => mutate(id, (updatedAt, revision) =>
    uploadApplicationDocument(id, kind, upload, updatedAt, revision, sourceOrigin)
  ), [mutate]);

  const removeDocument = useCallback((id: string, kind: ApplicationDocumentKind) =>
    mutate(id, (updatedAt, revision) => deleteApplicationDocument(id, kind, updatedAt, revision)), [mutate]);

  const saveAttachment = useCallback((id: string, file: File) =>
    mutate(id, (updatedAt, revision) => uploadApplicationAttachment(id, file, updatedAt, revision)), [mutate]);

  const removeAttachment = useCallback((id: string, fileName: string) =>
    mutate(id, (updatedAt, revision) => deleteApplicationAttachment(id, fileName, updatedAt, revision)), [mutate]);

  return {
    saveDocument,
    removeDocument,
    saveAttachment,
    removeAttachment,
    isBusy: pendingOperations > 0
  };
}
