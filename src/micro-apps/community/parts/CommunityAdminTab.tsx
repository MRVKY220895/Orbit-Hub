import React from 'react';
import { Activity, Bug, Laptop, Layers, Monitor, ShieldCheck, Smartphone, Sparkles, Users } from 'lucide-react';
import { formatRelativeTime, isUserOnline, type PresenceRecord } from '../../../core/presence';
import { CommunityRolesTab } from './CommunityRolesTab';
import type { CommunityAppController } from './useCommunityApp';

const MODULE_LABELS: Record<string, string> = {
  hub: 'Orbit Hub',
  finance: 'Finances',
  tasks: 'Life Desk',
  habits: 'Habits & Fitness',
  travel: 'Planner',
  arcade: 'Arcade',
  community: 'Community',
};

function DeviceIcon({ device }: { device: PresenceRecord['device'] }) {
  if (device === 'Desktop') return <Monitor className="w-3.5 h-3.5 text-slate-400" />;
  if (device === 'Mobile') return <Smartphone className="w-3.5 h-3.5 text-slate-400" />;
  return <Laptop className="w-3.5 h-3.5 text-slate-400" />;
}

export const CommunityAdminTab: React.FC<{ ctx: CommunityAppController }> = ({ ctx }) => {
  const {
    section,
    isAdmin,
    presenceRecords,
    shares,
    posts,
    gameSuggestions,
    setSection,
    setFilterTab,
  } = ctx;

  if (section !== 'admin' || !isAdmin) return null;

  const now = Date.now();
  const onlineUsers = presenceRecords.filter((r) => isUserOnline(r, now));
  const recent24h = presenceRecords.filter((r) => now - r.lastSeenMs <= 24 * 3600 * 1000);
  const openBugs = posts.filter((p) => (p.type === 'bug' || p.type === 'issue') && p.status !== 'fixed' && p.status !== 'wont_fix');
  const openFeatures = posts.filter((p) => p.type === 'feature' && p.status !== 'fixed' && p.status !== 'wont_fix');
  const topGame = [...gameSuggestions].sort(
    (a, b) => (b.likerUids.length - b.unlikerUids.length) - (a.likerUids.length - a.unlikerUids.length)
  )[0];

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-orbit-card border border-white/8 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>Online now</span>
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </div>
          <div className="text-2xl font-semibold font-mono-num text-white">{onlineUsers.length}</div>
          <div className="text-[11px] text-slate-500">Active within 5 min</div>
        </div>

        <div className="p-4 rounded-2xl bg-orbit-card border border-white/8 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>Active (24h)</span>
            <Users className="w-3.5 h-3.5 text-slate-500" />
          </div>
          <div className="text-2xl font-semibold font-mono-num text-white">{recent24h.length}</div>
          <div className="text-[11px] text-slate-500">{presenceRecords.length} total tracked</div>
        </div>

        <div className="p-4 rounded-2xl bg-orbit-card border border-white/8 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>Open bugs</span>
            <Bug className="w-3.5 h-3.5 text-slate-500" />
          </div>
          <div className="text-2xl font-semibold font-mono-num text-white">{openBugs.length}</div>
          <button
            type="button"
            onClick={() => {
              setFilterTab('bug');
              setSection('issues');
            }}
            className="text-[11px] font-medium text-emerald-400 hover:underline cursor-pointer"
          >
            Review queue →
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-orbit-card border border-white/8 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>Community shares</span>
            <Layers className="w-3.5 h-3.5 text-slate-500" />
          </div>
          <div className="text-2xl font-semibold font-mono-num text-white">{shares.length}</div>
          <div className="text-[11px] text-slate-500">{openFeatures.length} open ideas</div>
        </div>
      </div>

      {/* Live Presence Table */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Activity className="w-4 h-4 text-emerald-400" />
            Live Users &amp; Recent Activity
          </div>
          <span className="text-[11px] text-slate-500">Admin-only · Firestore protected</span>
        </div>

        {presenceRecords.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No user heartbeats recorded yet. Presence pings every 2 minutes while signed-in users are active.
          </div>
        ) : (
          <div className="divide-y divide-white/6">
            {presenceRecords.map((rec) => {
              const online = isUserOnline(rec, now);
              return (
                <div key={rec.uid} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        online ? 'bg-emerald-400' : 'bg-slate-600'
                      }`}
                      title={online ? 'Online' : 'Offline'}
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {rec.displayName}
                        <span className="ml-2 font-normal text-slate-500 text-[11px]">{rec.email}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <DeviceIcon device={rec.device} />
                          {rec.device} ({rec.platform})
                        </span>
                        <span>·</span>
                        <span>v{rec.appVersion}</span>
                        <span>·</span>
                        <span>{MODULE_LABELS[rec.currentModule] || rec.currentModule}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-400 shrink-0">
                    {online ? (
                      <span className="text-emerald-400 font-medium">Online · {formatRelativeTime(rec.lastSeenMs, now)}</span>
                    ) : (
                      formatRelativeTime(rec.lastSeenMs, now)
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Admin Opportunities */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          Admin Opportunities
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setFilterTab('feature');
              setSection('issues');
            }}
            className="text-left p-3 rounded-xl bg-orbit-bg border border-white/8 hover:border-emerald-500/35 cursor-pointer space-y-1"
          >
            <div className="font-semibold text-white">{openFeatures.length} Feature requests</div>
            <div className="text-[11px] text-slate-400">Assign status or target release version.</div>
          </button>
          <button
            type="button"
            onClick={() => setSection('leaderboard')}
            className="text-left p-3 rounded-xl bg-orbit-bg border border-white/8 hover:border-emerald-500/35 cursor-pointer space-y-1"
          >
            <div className="font-semibold text-white truncate">
              {topGame ? `Top game vote: ${topGame.title}` : 'Arcade game votes'}
            </div>
            <div className="text-[11px] text-slate-400">
              {topGame
                ? `${topGame.likerUids.length} likes · See what players want next.`
                : 'Review community game requests.'}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setSection('shares')}
            className="text-left p-3 rounded-xl bg-orbit-bg border border-white/8 hover:border-emerald-500/35 cursor-pointer space-y-1"
          >
            <div className="font-semibold text-white">Moderate shares</div>
            <div className="text-[11px] text-slate-400">
              {shares.length} public recipes, reviews, trips &amp; templates.
            </div>
          </button>
        </div>
      </div>

      {/* Role Management (exclusively Primary Owner) */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 px-1">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
          Access &amp; Moderator Roles
        </div>
        <CommunityRolesTab ctx={ctx} forceVisible />
      </div>
    </div>
  );
};
