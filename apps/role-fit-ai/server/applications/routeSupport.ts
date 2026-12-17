import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import type { ServerResponse } from "node:http";

import { sendJson } from "../http.ts";
import { WorkspaceNewerError } from "../../src/lib/workspaceBackupContract.ts";
import { WorkspaceRestoreConflictError } from "../workspaceRestoreGate.ts";
import { APPLICATION_ID_RE, ApplicationsStorageError } from "./schema.ts";
import {
  ApplicationDocumentError,
  applicationFilesDir,
  writeApplicationFile
} from "./documents.ts";
import { readApplications, type writeApplicationsSnapshot } from "./storage.ts";

// File mutations replace exactly one existing row, preserving tracker order.
// Only a client holding the pre-write snapshot can advance from that row alone.
export function fileWriteResponse(
  id: string,
  baseRevision: unknown,
  previousRevision: string,
  saved: Awaited<ReturnType<typeof writeApplicationsSnapshot>>
) {
  const application = saved.applications.find((row) => row.id === id);
  if (typeof baseRevision !== "string") return { application, applications: saved.applications };
  return { application, revision: baseRevision === previousRevision ? saved.revision : null };
}

export function storageErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApplicationsStorageError ? error.message : fallback;
}

// A restore in progress or a tracker saved by a newer RoleFit: both stop the
// request before any file I/O, and neither is a tracker conflict to rebase on.
export function workspaceGateHandled(
  error: unknown,
  res: ServerResponse
): boolean {
  if (error instanceof WorkspaceNewerError) {
    sendJson(res, error.status, { error: error.message, code: error.code });
    return true;
  }
  if (!(error instanceof WorkspaceRestoreConflictError)) return false;
  sendJson(res, 409, { error: error.message });
  return true;
}

export function applicationDocumentDir(
  id: string,
  workspaceDir: string
): string | null {
  if (!APPLICATION_ID_RE.test(id)) return null;
  return applicationFilesDir(workspaceDir, id);
}

export function applicationAttachmentsDir(
  id: string,
  workspaceDir: string
): string | null {
  const base = applicationDocumentDir(id, workspaceDir);
  return base ? join(base, "attachments") : null;
}

export async function trashApplicationFiles(
  id: string,
  workspaceDir: string
): Promise<void> {
  const dir = applicationDocumentDir(id, workspaceDir);
  if (!dir) return;
  try {
    const trashDir = join(workspaceDir, "applications", ".trash");
    await mkdir(trashDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await rename(dir, join(trashDir, `${id}-${stamp}-${randomUUID()}`));
  } catch {
    // The tracker deletion is already committed; an absent/read-only personal
    // file directory must not turn it into a false failure.
  }
}

export async function readOptionalApplicationFile(
  path: string
): Promise<Buffer | null> {
  try {
    return await readFile(path);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return null;
    }
    throw error;
  }
}

export async function restoreApplicationFile(
  dir: string,
  fileName: string,
  data: Buffer | null
): Promise<void> {
  if (data) {
    await writeApplicationFile(dir, fileName, data);
  } else {
    await rm(join(dir, fileName), { force: true });
  }
}

export function requireApplicationRevision(
  applications: Awaited<ReturnType<typeof readApplications>>,
  id: string,
  baseUpdatedAt: unknown
) {
  const current = applications.find((application) => application.id === id);
  if (!current) {
    throw new ApplicationDocumentError(
      "That application no longer exists.",
      404
    );
  }
  if (
    typeof baseUpdatedAt !== "string" ||
    !baseUpdatedAt.trim() ||
    baseUpdatedAt.length > 100
  ) {
    throw new ApplicationDocumentError(
      "The application revision is required.",
      400
    );
  }
  if (current.updatedAt !== baseUpdatedAt.trim()) {
    throw new ApplicationsStorageError(
      "This application changed in another tab. Reload it before changing its documents.",
      409,
      applications
    );
  }
  return current;
}

export function assertApplicationAcceptsDocuments(application: { status: string }): void {
  if (application.status === "draft") {
    throw new ApplicationDocumentError("Apply this Draft before saving application documents.", 409);
  }
  if (application.status === "not_applying") {
    throw new ApplicationDocumentError(
      "Skipped jobs cannot store application documents. Start a new application attempt first.",
      409
    );
  }
}

export function nextApplicationRevision(previous: string): string {
  const now = Date.now();
  const previousTime = Date.parse(previous);
  return new Date(
    Number.isFinite(previousTime) ? Math.max(now, previousTime + 1) : now
  ).toISOString();
}
