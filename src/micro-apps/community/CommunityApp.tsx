import React from 'react';
import { MobileTabDropdown } from '../../shell/MobileTabDropdown';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Coffee,
  LayoutGrid,
  LogIn,
  LogOut,
  MailCheck,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Trophy,
} from 'lucide-react';
import { signOutCloud, resendVerificationEmail } from '../../core/firebaseSync';
import { isUserOnline } from '../../core/presence';
import type { MicroAppProps } from '../../core/types';
import { useCommunityApp } from './parts/useCommunityApp';
import { ADMIN_DISPLAY_NAME, ADMIN_EMAIL, BUY_ME_COFFEE_URL } from './parts/communityMeta';
import { CommunitySharesTab } from './parts/CommunitySharesTab';
import { CommunityShareModal } from './parts/CommunityShareModal';
import { CommunityThreadsTab } from './parts/CommunityThreadsTab';
import { CommunityIssuesTab } from './parts/CommunityIssuesTab';
import { CommunityLeaderboardTab } from './parts/CommunityLeaderboardTab';
import { CommunityAdminTab } from './parts/CommunityAdminTab';
import { CommunityRolesTab } from './parts/CommunityRolesTab';

export {
  ADMIN_EMAIL,
  ADMIN_DISPLAY_NAME,
  BUY_ME_COFFEE_URL,
  type CommunityPostType,
  type CommunityPostStatus,
  type CommunityComment,
  type CommunityPost,
  type CommunityThread,
  type ThreadMessage,
  type CommunityRoleDoc,
} from './parts/communityMeta';

export const CommunityApp: React.FC<MicroAppProps> = (props) => {
  const ctx = useCommunityApp(props);
  const {
    authBusy,
    authEmail,
    authMessage,
    authMode,
    authPassword,
    canPost,
    cloud,
    error,
    gameSuggestions,
    handleInlineAuthSubmit,
    handleInlineGoogleSignIn,
    handleInlinePasswordReset,
    handleInlineRefreshVerification,
    handleSubmitGame,
    handleSubmitShare,
    isAdmin,
    openShareModal,
    posts,
    presenceRecords,
    profile,
    searchQuery,
    section,
    setAuthEmail,
    setAuthMessage,
    setAuthMode,
    setAuthPassword,
    setSearchQuery,
    setSection,
    setShareModalOpen,
    setShowAuthCard,
    shareModalMode,
    shareModalOpen,
    shares,
    showAuthCard,
    showToast,
    threads,
    toast,
  } = ctx;

  const onlineCount = isAdmin ? presenceRecords.filter((r) => isUserOnline(r)).length : 0;

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-6 pb-28 sm:pb-10 max-w-6xl w-full mx-auto space-y-5">
      {/* Clean Minimal Header (matches refined mock — zero noisy gradient banner) */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-semibold text-white">Community</h1>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" /> Maintainer
              </span>
            )}
          </div>
          <p className="text-xs sm:text-[13px] text-slate-400 mt-1 max-w-xl">
            Recipes, shelves, trip routes, grocery templates, and Arcade votes shared by Orbit users.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {!canPost ? (
            <button
              type="button"
              onClick={() => setShowAuthCard((v) => !v)}
              className="h-8.5 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              {cloud.user && !cloud.user.emailVerified ? 'Verify Email' : 'Sign In'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signOutCloud().then(() => showToast('Signed out of Orbit Cloud.'))}
              title={`Signed in as ${cloud.user?.email || ''}`}
              className="hidden sm:inline-flex h-8.5 px-2.5 rounded-lg border border-white/10 text-xs text-slate-400 hover:text-rose-400 items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
          <a
            href={BUY_ME_COFFEE_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="Support on Buy Me a Coffee"
            className="h-8.5 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 shrink-0"
          >
            <Coffee className="w-3.5 h-3.5" />
            Support
          </a>
          <button
            type="button"
            onClick={() => openShareModal('meal')}
            className="flex-1 sm:flex-initial h-8.5 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Share
          </button>
        </div>
      </header>

      {/* Inline Cloud / Admin Sign-In Card */}
      {!canPost && (showAuthCard || (cloud.user && !cloud.user.emailVerified)) && (
        <div className="p-4 rounded-2xl bg-orbit-card border border-emerald-500/30 space-y-3">
          {cloud.user && !cloud.user.emailVerified ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-200 flex items-center gap-2">
                <MailCheck className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Signed in as <strong>{cloud.user.email}</strong> — verify your email to unlock posting &amp; voting.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={async () => {
                    await resendVerificationEmail();
                    setAuthMessage('Verification email resent!');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white font-medium cursor-pointer"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleInlineRefreshVerification}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleInlineAuthSubmit} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">Sign in to Orbit Cloud to share &amp; vote</div>
                <div className="flex items-center gap-1 bg-orbit-bg p-0.5 rounded-lg border border-white/10">
                  <button
                    type="button"
                    onClick={() => setAuthMode('signin')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                      authMode === 'signin' ? 'bg-white/10 text-white' : 'text-slate-400'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                      authMode === 'signup' ? 'bg-white/10 text-white' : 'text-slate-400'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="px-3 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white"
                  required
                />
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="px-3 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white"
                  required
                  minLength={6}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="flex-1 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    {authBusy ? 'Working...' : authMode === 'signup' ? 'Sign Up' : 'Sign In'}
                  </button>
                  {!window.orbitDesktop?.isElectron && (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleInlineGoogleSignIn}
                      className="px-3 py-2 rounded-lg bg-white/10 text-white font-medium text-xs cursor-pointer"
                    >
                      Google
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <button type="button" onClick={handleInlinePasswordReset} className="hover:text-emerald-400 underline cursor-pointer">
                  Forgot password?
                </button>
                <button type="button" onClick={() => setAuthEmail(ADMIN_EMAIL)} className="text-slate-500 hover:text-slate-300 cursor-pointer">
                  Admin login
                </button>
              </div>
            </form>
          )}
          {authMessage && <div className="text-xs text-emerald-400">{authMessage}</div>}
        </div>
      )}

      {/* Primary Tab Bar: dropdown on mobile, underline strip on desktop */}
      <nav aria-label="Community sections" className="border-b border-white/8 flex items-center justify-between gap-3 pb-2 sm:pb-0">
        <MobileTabDropdown
          ariaLabel="Community tabs"
          className="w-full"
          activeId={section}
          onSelect={(id) => setSection(id as typeof section)}
          options={[
            { id: 'shares', label: `Shares (${shares.length})`, icon: <LayoutGrid className="w-4 h-4 text-emerald-400" /> },
            { id: 'issues', label: `Ideas & Bugs (${posts.length})`, icon: <CheckCircle2 className="w-4 h-4 text-indigo-400" /> },
            { id: 'leaderboard', label: `Arcade (${gameSuggestions.length})`, icon: <Trophy className="w-4 h-4 text-amber-400" /> },
            { id: 'threads', label: `Threads (${threads.length})`, icon: <MessageSquare className="w-4 h-4 text-cyan-400" /> },
            ...(isAdmin
              ? [{ id: 'admin', label: `Admin (${onlineCount} online)`, icon: <Activity className="w-4 h-4 text-emerald-400" /> }]
              : []),
          ]}
        />
        <div className="hidden sm:flex sm:flex-wrap items-center gap-1 max-w-full">
          {(
            [
              { id: 'shares', label: 'Shares', count: shares.length, Icon: LayoutGrid },
              { id: 'issues', label: 'Ideas & Bugs', count: posts.length, Icon: CheckCircle2 },
              { id: 'leaderboard', label: 'Arcade', count: gameSuggestions.length, Icon: Trophy },
              { id: 'threads', label: 'Threads', count: threads.length, Icon: MessageSquare },
            ] as const
          ).map(({ id, label, count, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`relative px-2.5 sm:px-3 py-2.5 text-xs sm:text-[13px] whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                  active ? 'text-white font-semibold' : 'text-slate-400 hover:text-slate-200 font-medium'
                }`}
              >
                <Icon className="w-3.5 h-3.5 hidden sm:block" />
                <span>{label}</span>
                <span className="hidden sm:inline font-mono-num text-[10.5px] px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-400">
                  {count}
                </span>
                {active && (
                  <span className="absolute left-2 right-2 -bottom-px h-[2px] bg-emerald-400 rounded-t-full" />
                )}
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setSection('admin')}
              className={`relative px-2.5 sm:px-3 py-2.5 text-xs sm:text-[13px] whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                section === 'admin' ? 'text-white font-semibold' : 'text-slate-400 hover:text-slate-200 font-medium'
              }`}
            >
              <Activity className="w-3.5 h-3.5 hidden sm:block text-emerald-400" />
              <span>Admin</span>
              <span className="font-mono-num text-[10.5px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {onlineCount}
              </span>
              {section === 'admin' && (
                <span className="absolute left-2 right-2 -bottom-px h-[2px] bg-emerald-400 rounded-t-full" />
              )}
            </button>
          )}
        </div>

        <div className="relative hidden md:block w-56 mb-1.5 shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search community..."
            aria-label="Search community"
            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-transparent focus:bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/40"
          />
        </div>
      </nav>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <CommunitySharesTab ctx={ctx} />
      <CommunityIssuesTab ctx={ctx} />
      <CommunityLeaderboardTab ctx={ctx} />
      <CommunityThreadsTab ctx={ctx} />
      <CommunityAdminTab ctx={ctx} />
      <CommunityRolesTab ctx={ctx} />

      <CommunityShareModal
        open={shareModalOpen}
        initialMode={shareModalMode}
        profileId={profile.id}
        onClose={() => setShareModalOpen(false)}
        onSubmitShare={handleSubmitShare}
        onSubmitGame={handleSubmitGame}
      />

      {toast && (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-white text-slate-950 font-semibold text-xs shadow-xl max-w-[90vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
};
