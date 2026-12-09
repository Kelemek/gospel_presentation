"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { logger } from "@/lib/logger";
import NotionFeedbackSettings from "@/components/NotionFeedbackSettings";
import SecularTermMapSettings from "@/components/SecularTermMapSettings";
import { ManageUsersSection } from "./ManageUsersSection";
import {
  useVerificationCodeSection,
  VerificationCodeSection,
} from "./VerificationCodeSection";
import {
  useResourcesOrderSection,
  ResourcesOrderSection,
} from "./ResourcesOrderSection";
import { BackupRestoreSection } from "./BackupRestoreSection";
import { useAlertModal } from "@/contexts/AlertModalContext";

export default function AdminSettingsPage() {
  const { showAlert } = useAlertModal();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);

  const reloadSettingsRef = useRef<() => Promise<void>>(async () => {});
  const verification = useVerificationCodeSection(() => reloadSettingsRef.current());
  const { applyVerificationCodeSettings } = verification;
  const resources = useResourcesOrderSection();
  const { loadResourcesData } = resources;

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const supabase = createClient();

      const { data: authData } = await supabase.auth.getUser();
      let resolvedRole: string | null = null;
      if (authData?.user) {
        const { data: userProfile } = await supabase
          .from("user_profiles")
          .select("role")
          .eq("id", authData.user.id)
          .single();
        resolvedRole = (userProfile as { role?: string } | null)?.role ?? null;
      }
      setUserRole(resolvedRole);

      const { data, error: fetchError } = await supabase
        .from("admin_settings")
        .select("verification_code_length, verification_code_expiry_minutes")
        .eq("id", 1)
        .single();

      if (fetchError) {
        throw fetchError;
      }

      applyVerificationCodeSettings(
        data as { verification_code_length?: number; verification_code_expiry_minutes?: number }
      );

      await loadResourcesData(supabase);
    } catch (err) {
      logger.error("Failed to load admin settings:", err);
      setError("Failed to load settings. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [applyVerificationCodeSettings, loadResourcesData]);

  useEffect(() => {
    reloadSettingsRef.current = loadSettings;
  }, [loadSettings]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadSettings();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadSettings]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-linear-to-br from-slate-50 to-blue-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="bg-white rounded-xl shadow-md border border-slate-100 p-8">
            <div className="flex items-center justify-center">
              <div className="animate-pulse text-slate-600">Loading...</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 to-blue-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">
                System Settings
              </h1>
              <p className="text-slate-600">
                Configure system-wide authentication and security settings
              </p>
            </div>
            <Link
              href="/admin"
              className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-700 border border-slate-200 hover:border-slate-300 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md font-medium w-fit"
            >
              ← Back
            </Link>
          </div>
        </div>

        <div className="space-y-6">
          <ManageUsersSection userRole={userRole} />

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 px-6 py-4 rounded-lg shadow-sm" role="alert">
              <p className="font-semibold">Error</p>
              <p className="text-sm mt-1">{error}</p>
            </div>
          )}

          {verification.success && (
            <div className="bg-green-50 border border-green-200 text-green-800 px-6 py-4 rounded-lg shadow-sm" role="alert">
              <p className="font-semibold">Success</p>
              <p className="text-sm mt-1">{verification.success}</p>
            </div>
          )}

          {resources.orderSuccess && (
            <div className="bg-green-50 border border-green-200 text-green-800 px-6 py-4 rounded-lg shadow-sm" role="alert">
              <p className="text-sm">{resources.orderSuccess}</p>
            </div>
          )}

          <VerificationCodeSection {...verification} setError={setError} />
          <NotionFeedbackSettings />
          {userRole === "admin" ? <SecularTermMapSettings /> : null}
          <ResourcesOrderSection {...resources} setError={setError} />
          <BackupRestoreSection showAlert={showAlert} setError={setError} />
        </div>
      </div>
    </div>
  );
}