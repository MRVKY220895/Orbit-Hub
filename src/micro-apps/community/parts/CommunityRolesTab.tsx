import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { ADMIN_DISPLAY_NAME, ADMIN_EMAIL } from './communityMeta';
import type { CommunityAppController } from './useCommunityApp';

export const CommunityRolesTab: React.FC<{ ctx: CommunityAppController; forceVisible?: boolean }> = ({
  ctx,
  forceVisible = false,
}) => {
  const { handleAssignModerator, handleRevokeModerator, isPrimaryOwner, roleEmail, roleGrantType, roleName, rolesList, section, setRoleEmail, setRoleGrantType, setRoleName } = ctx;
  return (
    <>
      {(forceVisible || section === 'roles') && isPrimaryOwner && (
        <div className="p-5 rounded-2xl bg-orbit-card border border-amber-500/30 space-y-4">
          <div>
            <div className="text-sm font-extrabold text-amber-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Role Management (Exclusive to Primary Admin: {ADMIN_DISPLAY_NAME})
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Grant <strong>Moderator</strong> or <strong>Admin</strong> access to verified Orbit Cloud emails. Only Primary Admin (<code>{ADMIN_EMAIL}</code>) can assign or revoke roles.
            </p>
          </div>

          <form onSubmit={handleAssignModerator} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="email"
              required
              value={roleEmail}
              onChange={(e) => setRoleEmail(e.target.value)}
              placeholder="Verified User Email"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <input
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="Display Name (optional)"
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <select
              value={roleGrantType}
              onChange={(e) => setRoleGrantType(e.target.value as 'moderator' | 'admin')}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
            >
              <option value="moderator">Role: Moderator</option>
              <option value="admin">Role: Admin</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              + Assign Role
            </button>
          </form>

          <div className="space-y-2">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-white">{ADMIN_DISPLAY_NAME}</span>
                <span className="ml-2 text-slate-400 font-mono">{ADMIN_EMAIL}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-extrabold text-[10px]">
                Permanent Admin
              </span>
            </div>
            {rolesList.map((r) => (
              <div key={r.email} className="p-3 rounded-xl bg-orbit-bg border border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold text-white">{r.name || r.email}</span>
                  <span className="block sm:inline sm:ml-2 text-slate-400 font-mono text-[11px] break-all">{r.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-bold text-[10px] uppercase">
                    {r.role}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRevokeModerator(r.email)}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-[11px] font-semibold hover:bg-rose-500/25 cursor-pointer"
                  >
                    Revoke
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
