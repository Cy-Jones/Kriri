import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  RiDeleteBinLine,
  RiDownload2Line,
  RiExternalLinkLine,
  RiFileLine,
  RiFileTextLine,
  RiHardDrive2Line,
  RiImageLine,
  RiRefreshLine,
} from "@remixicon/react";
import { api } from "@/lib/api";
import { sileo } from "sileo";
import { playUiSound } from "@/lib/sound";
import { formatKririDate } from "@/lib/userPreferences";
import { Button } from "@/components/base/buttons/button";
import { AlertDialog } from "@/components/base/modal/modal";
import { ProgressTrack } from "@/components/base/progress/progress";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionLabel,
} from "@/components/application/settings/settings-rows";

function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (!Number.isFinite(num) || num <= 0) return "0 B";
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(contentType = "") {
  const ct = String(contentType).toLowerCase();
  if (ct.startsWith("image/")) return RiImageLine;
  if (ct.includes("pdf") || ct.includes("text") || ct.includes("json") || ct.includes("csv")) {
    return RiFileTextLine;
  }
  return RiFileLine;
}

export default function WorkspaceStorageSettings({
  isAdminOrOwner = false,
  currentUserId = null,
}) {
  const [storage, setStorage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fileToDelete, setFileToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exportingFormat, setExportingFormat] = useState(null);

  const fetchStorage = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/workspaces/current/storage", { force: true });
      setStorage(res);
    } catch (err) {
      console.error("Failed to load storage usage:", err);
      sileo.error({
        title: "Could not load storage",
        description: err?.message || "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStorage();
  }, [fetchStorage]);

  const handleConfirmDelete = async () => {
    if (!fileToDelete) return;
    setDeleting(true);
    try {
      const res = await api.delete(
        `/workspaces/current/storage/${fileToDelete.project_id}/${encodeURIComponent(fileToDelete.id)}`,
      );
      setStorage((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          used_bytes: res.used_bytes ?? prev.used_bytes,
          quota_bytes: res.quota_bytes ?? prev.quota_bytes,
          remaining_bytes: res.remaining_bytes ?? prev.remaining_bytes,
          file_count: Math.max(0, (prev.file_count || 1) - 1),
          files: (prev.files || []).filter(
            (f) => !(String(f.id) === String(fileToDelete.id) && String(f.project_id) === String(fileToDelete.project_id)),
          ),
        };
      });
      playUiSound("delete");
      sileo.success({
        title: "File deleted",
        description: `Removed "${fileToDelete.title}" and freed ${formatBytes(fileToDelete.size_bytes)}.`,
      });
      setFileToDelete(null);
    } catch (err) {
      sileo.error({
        title: "Delete failed",
        description: err?.message || "Could not remove this file.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async (format) => {
    setExportingFormat(format);
    try {
      const { blob, filename } = await api.download(
        `/workspaces/current/export?format=${format}`,
        `kriri-export.${format}`,
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      playUiSound("success");
      sileo.success({
        title: `Exported ${format.toUpperCase()}`,
        description: `Downloaded ${filename}.`,
      });
    } catch (err) {
      sileo.error({
        title: "Export failed",
        description: err?.message || "Could not export workspace data.",
      });
    } finally {
      setExportingFormat(null);
    }
  };

  if (loading && !storage) {
    return (
      <div aria-busy className="flex w-full flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Skeleton shape="text" className="h-3.5 w-32" />
          <div className="flex flex-col gap-3 rounded-2xl bg-background-secondary-default p-4">
            <Skeleton shape="text" className="h-5 w-48" />
            <Skeleton className="h-2 w-full rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  const usedBytes = Number(storage?.used_bytes || 0);
  const quotaBytes = Number(storage?.quota_bytes || 250 * 1024 * 1024);
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);
  const pct = quotaBytes > 0 ? Math.min(100, Math.max(0, (usedBytes / quotaBytes) * 100)) : 0;
  const files = Array.isArray(storage?.files) ? storage.files : [];

  return (
    <div className="flex w-full flex-col gap-6">
      {/* 1. Storage Quota Card (BoardUI Storage/Billing pattern) */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Per-User Storage Quota</SettingsSectionLabel>
        <SettingsCard>
          <div className="flex flex-col gap-3 border-b border-separator-border py-3.5 pe-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-background-tertiary-default text-foreground-icon-secondary">
                  <RiHardDrive2Line className="size-4" aria-hidden />
                </span>
                <div className="flex flex-col">
                  <p className="text-body-medium text-text-primary tabular-nums">
                    {formatBytes(usedBytes)} of {formatBytes(quotaBytes)} used
                  </p>
                  <p className="text-body-2-regular text-text-secondary tabular-nums">
                    {formatBytes(remainingBytes)} remaining · Max 5 MB per uploaded file
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiRefreshLine}
                disabled={loading}
                onClick={fetchStorage}
              >
                Refresh
              </Button>
            </div>
            <ProgressTrack
              percentage={pct}
              size="md"
              className={pct >= 90 ? "text-status-rose-text" : undefined}
            />
          </div>

          <SettingsRow
            label="Files in this workspace"
            description="PDF, Markdown, spreadsheets, documents, and images attached to projects."
          >
            <span className="font-mono text-body-2-medium text-text-secondary tabular-nums">
              {files.length} {files.length === 1 ? "file" : "files"}
            </span>
          </SettingsRow>
        </SettingsCard>
      </div>

      {/* 2. Uploaded Project Files List */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Uploaded Project Files</SettingsSectionLabel>
        <SettingsCard>
          {files.length > 0 ? (
            files.map((file) => {
              const Icon = getFileIcon(file.content_type);
              const canDelete =
                isAdminOrOwner ||
                (currentUserId !== null && String(file.uploaded_by ?? "") === String(currentUserId));
              return (
                <div
                  key={`${file.project_id}-${file.id}`}
                  className="flex min-h-[54px] w-full flex-col items-start justify-between gap-2.5 border-b border-separator-border py-2.5 pe-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-3"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-background-tertiary-default text-foreground-icon-secondary">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <div className="flex min-w-0 flex-col">
                      <p className="truncate text-body-regular text-text-primary">{file.title}</p>
                      <p className="truncate text-caption-1-regular text-text-secondary">
                        <Link
                          to={`/projects/${file.project_id}`}
                          className="hover:text-text-primary hover:underline"
                        >
                          {file.project_name}
                        </Link>
                        {file.added_at ? ` · ${formatKririDate(file.added_at)}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                    <span className="font-mono text-caption-1-medium text-text-secondary tabular-nums">
                      {formatBytes(file.size_bytes)}
                    </span>
                    {file.url && (
                      <Button
                        variant="secondary"
                        size="small"
                        iconOnly
                        leadingIcon={RiExternalLinkLine}
                        aria-label={`Open ${file.title}`}
                        onClick={() => window.open(file.url, "_blank", "noopener,noreferrer")}
                      />
                    )}
                    {canDelete && (
                      <Button
                        variant="secondary"
                        size="small"
                        iconOnly
                        leadingIcon={RiDeleteBinLine}
                        aria-label={`Delete ${file.title}`}
                        className="text-text-destructive"
                        onClick={() => setFileToDelete(file)}
                      />
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <SettingsRow
              label="No uploaded files yet"
              description="Project attachments you upload will appear here so you can manage storage."
            />
          )}
        </SettingsCard>
      </div>

      {/* 3. Workspace Data Export (Admins & Owners) */}
      {isAdminOrOwner && (
        <div className="flex flex-col gap-2">
          <SettingsSectionLabel>Data Export</SettingsSectionLabel>
          <SettingsCard>
            <SettingsRow
              label="Export workspace data"
              description="Download all projects, tasks, and logged hours for backups or reporting."
            >
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  variant="secondary"
                  size="small"
                  leadingIcon={RiDownload2Line}
                  loading={exportingFormat === "csv"}
                  disabled={Boolean(exportingFormat)}
                  onClick={() => handleExport("csv")}
                >
                  CSV
                </Button>
                <Button
                  variant="secondary"
                  size="small"
                  leadingIcon={RiDownload2Line}
                  loading={exportingFormat === "json"}
                  disabled={Boolean(exportingFormat)}
                  onClick={() => handleExport("json")}
                >
                  JSON
                </Button>
              </div>
            </SettingsRow>
          </SettingsCard>
        </div>
      )}

      <AlertDialog
        isOpen={Boolean(fileToDelete)}
        onOpenChange={(open) => {
          if (!open) setFileToDelete(null);
        }}
        variant="danger"
        title="Delete uploaded file?"
        description={
          fileToDelete
            ? `Permanently remove "${fileToDelete.title}" (${formatBytes(fileToDelete.size_bytes)}) from ${fileToDelete.project_name}?`
            : ""
        }
        confirmLabel="Delete file"
        pendingLabel="Deleting..."
        cancelLabel="Cancel"
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
