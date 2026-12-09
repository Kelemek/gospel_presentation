"use client";

import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { logger } from "@/lib/logger";
import SettingsSectionChevron from "@/components/admin/SettingsSectionChevron";

export function useVerificationCodeSection(onReload: () => Promise<void>) {
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [codeLength, setCodeLength] = useState<number>(6);
  const [expiryMinutes, setExpiryMinutes] = useState<number>(15);
  const [verificationCodeSectionExpanded, setVerificationCodeSectionExpanded] = useState(false);

  const applyVerificationCodeSettings = useCallback(
    (row: { verification_code_length?: number; verification_code_expiry_minutes?: number } | null) => {
      if (row) {
        setCodeLength(row.verification_code_length || 6);
        setExpiryMinutes(row.verification_code_expiry_minutes || 15);
      }
    },
    []
  );

  const handleSaveSettings = async (setError: (message: string | null) => void) => {
    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const supabase = createClient();

      const updateData = {
        verification_code_length: codeLength,
        verification_code_expiry_minutes: expiryMinutes,
      };

      const { error: updateError } = await (supabase.from("admin_settings") as any)
        .update(updateData)
        .eq("id", 1);

      if (updateError) {
        throw updateError;
      }

      setSuccess("Settings saved successfully!");
      logger.info("Admin settings updated");

      await onReload();

      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      logger.error("Failed to save admin settings:", err);
      setError("Failed to save settings. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return {
    isSaving,
    success,
    codeLength,
    setCodeLength,
    expiryMinutes,
    setExpiryMinutes,
    verificationCodeSectionExpanded,
    setVerificationCodeSectionExpanded,
    applyVerificationCodeSettings,
    handleSaveSettings,
  };
}

type VerificationCodeSectionProps = ReturnType<typeof useVerificationCodeSection> & {
  setError: (message: string | null) => void;
};

export function VerificationCodeSection({
  isSaving,
  codeLength,
  setCodeLength,
  expiryMinutes,
  setExpiryMinutes,
  verificationCodeSectionExpanded,
  setVerificationCodeSectionExpanded,
  handleSaveSettings,
  setError,
}: VerificationCodeSectionProps) {
  return (
    <div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
      <button
        type="button"
        id="verification-code-settings-trigger"
        className="w-full text-left px-6 sm:px-8 py-6 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 transition-colors"
        onClick={() => setVerificationCodeSectionExpanded((expanded) => !expanded)}
        aria-expanded={verificationCodeSectionExpanded}
        aria-controls="verification-code-settings-panel"
      >
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-900">Verification Code Authentication</h2>
          <p className="text-slate-600 text-sm mt-2">
            Configure email-based verification code login as an alternative to magic links.
          </p>
        </div>
        <SettingsSectionChevron expanded={verificationCodeSectionExpanded} />
      </button>

      {verificationCodeSectionExpanded ? (
        <>
          <div id="verification-code-settings-panel" className="border-t border-slate-200 px-6 sm:px-8 py-6 space-y-6">
            <div>
              <label htmlFor="code-length" className="block text-base font-semibold text-slate-900 mb-2">
                Verification Code Length
              </label>
              <p className="text-slate-600 text-sm mb-4">
                Number of digits in the verification code. Longer codes are more secure but harder to type.
              </p>
              <select
                id="code-length"
                value={codeLength}
                onChange={(e) => setCodeLength(Number(e.target.value))}
                disabled={isSaving}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500 appearance-none cursor-pointer bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20fill%3D%22none%22%20viewBox%3D%220%200%2020%2020%22%3E%3Cpath%20stroke%3D%22%236b7280%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%221.5%22%20d%3D%22m6%208%204%204%204-4%22%2F%3E%3C%2Fsvg%3E')] bg-size-[1.25rem] bg-position-[right_0.75rem_center] bg-no-repeat pr-10"
              >
                <option value={4}>4 digits</option>
                <option value={6}>6 digits (recommended)</option>
                <option value={8}>8 digits</option>
              </select>
            </div>

            <div className="border-t border-slate-200" />

            <div>
              <label htmlFor="expiry-minutes" className="block text-base font-semibold text-slate-900 mb-2">
                Code Expiry Time
              </label>
              <p className="text-slate-600 text-sm mb-4">
                How long verification codes remain valid after being sent. Shorter times are more secure.
              </p>
              <select
                id="expiry-minutes"
                value={expiryMinutes}
                onChange={(e) => setExpiryMinutes(Number(e.target.value))}
                disabled={isSaving}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500 appearance-none cursor-pointer bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20fill%3D%22none%22%20viewBox%3D%220%200%2020%2020%22%3E%3Cpath%20stroke%3D%22%236b7280%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%221.5%22%20d%3D%22m6%208%204%204%204-4%22%2F%3E%3C%2Fsvg%3E')] bg-size-[1.25rem] bg-position-[right_0.75rem_center] bg-no-repeat pr-10"
              >
                <option value={5}>5 minutes</option>
                <option value={10}>10 minutes</option>
                <option value={15}>15 minutes (recommended)</option>
                <option value={30}>30 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>

            <div className="border-t border-slate-200" />
          </div>

          <div className="border-t border-slate-200 px-6 sm:px-8 py-6 flex justify-end">
            <button
              onClick={() => void handleSaveSettings(setError)}
              disabled={isSaving}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white border border-blue-600 hover:border-blue-700 disabled:opacity-50 disabled:bg-slate-400 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md font-medium flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}