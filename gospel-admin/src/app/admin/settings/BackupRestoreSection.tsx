"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { restoreNewProfileFromBackupFile } from "@/lib/createProfileFromBackup";
type BackupRestoreSectionProps = {
  showAlert: (message: string) => void;
  setError: (message: string | null) => void;
};

export function BackupRestoreSection({ showAlert, setError }: BackupRestoreSectionProps) {
  const router = useRouter();
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);

  const handleCreateFromBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsRestoringBackup(true);
    setError(null);
    try {
      const result = await restoreNewProfileFromBackupFile(file);
      showAlert(result.message);
      router.push(`/admin/profiles/${result.newSlug}/content`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to restore backup";
      setError(`Restore failed: ${msg}`);
    } finally {
      setIsRestoringBackup(false);
      event.target.value = "";
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
      <div className="border-b border-slate-200 px-6 sm:px-8 py-6">
        <h2 className="text-2xl font-bold text-slate-900">Create from backup</h2>
        <p className="text-slate-600 text-sm mt-2">
          Choose a JSON profile export (from the admin backup download or the content editor export). A new resource is
          created and you are taken to its content editor when the import succeeds.
        </p>
      </div>
      <div className="px-6 sm:px-8 py-6">
        <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50">
          {isRestoringBackup ? "Restoring…" : "Choose backup file"}
          <input
            type="file"
            accept=".json"
            className="hidden"
            disabled={isRestoringBackup}
            onChange={handleCreateFromBackup}
          />
        </label>
      </div>
    </div>
  );
}