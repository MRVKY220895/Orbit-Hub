import React from 'react';
import { Bug, Coffee, ShieldCheck, Shield, ExternalLink, AlertCircle, MessagesSquare, Users, Search, LogIn, LogOut, MailCheck, RefreshCw, Trophy } from 'lucide-react';
import { signOutCloud, resendVerificationEmail } from '../../core/firebaseSync';
import type { MicroAppProps } from '../../core/types';
import { useCommunityApp } from './parts/useCommunityApp';
import { ADMIN_DISPLAY_NAME, ADMIN_EMAIL, BUY_ME_COFFEE_URL } from './parts/communityMeta';
import { CommunityThreadsTab } from './parts/CommunityThreadsTab';
import { CommunityIssuesTab } from './parts/CommunityIssuesTab';
import { CommunityRolesTab } from './parts/CommunityRolesTab';
import { CommunityLeaderboardTab } from './parts/CommunityLeaderboardTab';
export { ADMIN_EMAIL, ADMIN_DISPLAY_NAME, BUY_ME_COFFEE_URL, type CommunityPostType, type CommunityPostStatus, type CommunityComment, type CommunityPost, type CommunityThread, type ThreadMessage, type CommunityRoleDoc } from './parts/communityMeta';

export const CommunityApp: React.FC<MicroAppProps> = (props) => {
  const ctx = useCommunityApp(props);
  const { authBusy, authEmail, authMessage, authMode, authPassword, canPost, cloud, error, handleInlineAuthSubmit, handleInlineGoogleSignIn, handleInlinePasswordReset, handleInlineRefreshVerification, isAdmin, isModerator, posts, searchQuery, section, setAuthEmail, setAuthMessage, setAuthMode, setAuthPassword, setSearchQuery, setSection, setShowAuthCard, showAuthCard, showToast, threads, toast } = ctx;
  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5 pb-28 sm:pb-8 max-w-6xl w-full mx-auto space-y-4 sm:space-y-5">
      <div className="orbit-bezel">
        <div className="orbit-bezel-inner p-4 sm:p-5 bg-gradient-to-r from-emerald-500/12 via-orbit-card to-amber-500/12 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3.5 sm:gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-white">Orbit Open Community</h1>
              {isAdmin ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  <ShieldCheck className="w-3.5 h-3.5" /> {ADMIN_DISPLAY_NAME} · Admin
                </span>
              ) : isModerator ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                  <Shield className="w-3.5 h-3.5" /> Moderator
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white/8 text-slate-300">
                  Admin: {ADMIN_DISPLAY_NAME}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Open discussion threads to improve Orbit Hub, live bug &amp; feature roadmap, and community moderation.
            </p>
          </div>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0">
            {!canPost ? (
              <button
                type="button"
                onClick={() => setShowAuthCard((v) => !v)}
                className="orbit-tap inline-flex items-center justify-center gap-2 pl-4 pr-1.5 py-1.5 min-h-[42px] rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-500/20 transition cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <LogIn className="w-3.5 h-3.5" />
                  {cloud.user && !cloud.user.emailVerified ? 'Verify Email' : 'Sign In / Admin'}
                </span>
                <span className="w-7 h-7 rounded-full bg-slate-950/15 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
              </button>
            ) : (
              <div className="inline-flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white/5 border border-white/10 text-[11px] text-slate-300 min-w-0">
                <span className="truncate max-w-[200px]">{cloud.user?.email}</span>
                <button
                  type="button"
                  onClick={() => signOutCloud().then(() => showToast('Signed out of Orbit Cloud.'))}
                  className="text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <a
              href={BUY_ME_COFFEE_URL}
              target="_blank"
              rel="noreferrer"
              className="orbit-tap inline-flex items-center justify-center gap-2 pl-4 pr-1.5 py-1.5 min-h-[42px] max-w-full rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-lg shadow-amber-500/20 transition"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Coffee className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Buy Me a Coffee</span>
              </span>
              <span className="w-7 h-7 rounded-full bg-slate-950/15 flex items-center justify-center shrink-0">
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </a>
          </div>
        </div>
      </div>

      {/* Inline Cloud / Admin Sign-In Card */}
      {(!canPost && (showAuthCard || (cloud.user && !cloud.user.emailVerified))) && (
        <div className="p-4 rounded-2xl bg-orbit-card border border-emerald-500/30 space-y-3">
          {cloud.user && !cloud.user.emailVerified ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-200 flex items-center gap-2">
                <MailCheck className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Signed in as <strong>{cloud.user.email}</strong> — please verify your email to unlock posting
                  {(cloud.user.email || '').toLowerCase() === ADMIN_EMAIL ? ' & Admin Mode.' : '.'}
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
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white font-semibold cursor-pointer"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleInlineRefreshVerification}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> I Verified — Refresh
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleInlineAuthSubmit} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    Orbit Cloud Sign-In (Unlocks Community &amp; Admin Controls)
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Sign in with <strong className="text-emerald-300">{ADMIN_EMAIL}</strong> to activate{' '}
                    <strong>{ADMIN_DISPLAY_NAME} · Admin</strong> &amp; Manage Roles.
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-orbit-bg p-0.5 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => setAuthMode('signin')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      authMode === 'signin' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      authMode === 'signup' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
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
                  placeholder={ADMIN_EMAIL}
                  className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                  required
                />
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                  required
                  minLength={6}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="flex-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs cursor-pointer"
                  >
                    {authBusy ? 'Signing in...' : authMode === 'signup' ? 'Sign Up' : 'Sign In'}
                  </button>
                  {!window.orbitDesktop?.isElectron && (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleInlineGoogleSignIn}
                      className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs cursor-pointer"
                    >
                      Google
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <button
                  type="button"
                  onClick={handleInlinePasswordReset}
                  className="hover:text-emerald-300 underline cursor-pointer"
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => setAuthEmail(ADMIN_EMAIL)}
                  className="text-emerald-300/80 hover:text-emerald-300 cursor-pointer"
                >
                  Fill Admin Email ({ADMIN_EMAIL})
                </button>
              </div>
            </form>
          )}
          {authMessage && <div className="text-xs text-emerald-300">{authMessage}</div>}
        </div>
      )}

      {/* Section Switcher + Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-orbit-card border border-white/8 overflow-x-auto no-scrollbar max-w-full w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setSection('threads')}
          className={`orbit-tap flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            section === 'threads' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          <MessagesSquare className="w-3.5 h-3.5" />
          <span className="sm:hidden">Threads ({threads.length})</span>
          <span className="hidden sm:inline">Discussion Threads ({threads.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('issues')}
          className={`orbit-tap flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            section === 'issues' ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Bug className="w-3.5 h-3.5" />
          <span className="sm:hidden">Roadmap ({posts.length})</span>
          <span className="hidden sm:inline">Bugs &amp; Release Roadmap ({posts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('leaderboard')}
          className={`orbit-tap flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            section === 'leaderboard' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span className="sm:hidden">Ranks</span>
          <span className="hidden sm:inline">Arcade Leaderboard</span>
        </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSection('roles')}
              className={`orbit-tap flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'roles' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span className="sm:hidden">Roles</span>
              <span className="hidden sm:inline">Manage Roles (Admin Only)</span>
            </button>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search threads, bugs, releases..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/40"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <CommunityThreadsTab ctx={ctx} />
      <CommunityIssuesTab ctx={ctx} />
      <CommunityLeaderboardTab ctx={ctx} />
      <CommunityRolesTab ctx={ctx} />
      {toast && (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl max-w-[90vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
};
