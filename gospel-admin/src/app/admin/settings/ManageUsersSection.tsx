import Link from "next/link";
import GrokVoiceCodesSettings from "@/components/GrokVoiceCodesSettings";

type ManageUsersSectionProps = {
  userRole: string | null;
};

export function ManageUsersSection({ userRole }: ManageUsersSectionProps) {
  if (userRole !== "admin") {
    return null;
  }

  return (
    <>
      <div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
        <div className="border-b border-slate-200 px-6 sm:px-8 py-6">
          <h2 className="text-2xl font-bold text-slate-900">Manage users</h2>
          <p className="text-slate-600 text-sm mt-2">
            Open the user directory to invite people, assign roles, and control who can sign in to the admin area.
          </p>
        </div>
        <div className="px-6 sm:px-8 py-6">
          <Link
            href="/admin/users"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:shadow-md"
          >
            <span className="sm:hidden">Users</span>
            <span className="hidden sm:inline">Manage Users</span>
          </Link>
        </div>
      </div>
      <GrokVoiceCodesSettings />
    </>
  );
}