import React from 'react';
import { MessageSquare, ThumbsUp, Send, CalendarClock, CheckCircle2, Trash2, Loader2, Filter } from 'lucide-react';
import { STATUS_META, TYPE_META, type CommunityPost, type CommunityPostStatus, type CommunityPostType } from './communityMeta';
import type { CommunityAppController } from './useCommunityApp';

export const CommunityIssuesTab: React.FC<{ ctx: CommunityAppController }> = ({ ctx }) => {
  const { body, canPost, cloud, commentDrafts, filterTab, filteredPosts, handleAddComment, handleAdminUpdate, handleCreatePost, handleDeletePost, handleToggleUpvote, isModerator, loading, moduleName, platform, postComments, postType, posts, releaseDrafts, section, setBody, setCommentDrafts, setFilterTab, setModuleName, setPlatform, setPostType, setReleaseDrafts, setSeverity, setTitle, severity, submitting, title } = ctx;
  return (
    <>
      {section === 'issues' && (
        <div className="space-y-4">
          <form onSubmit={handleCreatePost} className="p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                Report a Bug Source or Request a Feature
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <select
                value={postType}
                onChange={(e) => setPostType(e.target.value as CommunityPostType)}
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              >
                <option value="bug">🐞 Bug Report</option>
                <option value="feature">✨ Feature Request</option>
                <option value="issue">❓ Issue / Question</option>
                <option value="message">💬 Community Message</option>
              </select>
              <select
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
              >
                <option>Finances</option>
                <option>Life Desk</option>
                <option>Calendar &amp; Reminders</option>
                <option>Home &amp; Shop</option>
                <option>Watchlist &amp; Journal</option>
                <option>Sync / Orbit Cloud</option>
                <option>Desktop Installer</option>
                <option>Web App</option>
                <option>Other</option>
              </select>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as CommunityPost['platform'])}
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
              >
                <option value="Windows">Windows</option>
                <option value="macOS">macOS</option>
                <option value="Web">Web App</option>
                <option value="All">All Platforms</option>
              </select>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as NonNullable<CommunityPost['severity']>)}
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
              >
                <option value="low">Severity: Low</option>
                <option value="medium">Severity: Medium</option>
                <option value="high">Severity: High</option>
                <option value="critical">Severity: Critical</option>
              </select>
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short title..."
              className="w-full px-3.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              required
            />
            <textarea
              rows={2}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Describe the bug source, steps to reproduce, or feature idea..."
              className="w-full px-3.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              required
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!canPost || submitting}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Publish
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500 mr-1" />
            {(
              [
                ['all', `All (${posts.length})`],
                ['bug', `Bugs (${posts.filter((p) => p.type === 'bug' || p.type === 'issue').length})`],
                ['feature', `Features (${posts.filter((p) => p.type === 'feature').length})`],
                ['roadmap', `Roadmap (${posts.filter((p) => p.scheduledRelease && p.status !== 'fixed').length})`],
                ['fixed', `Shipped (${posts.filter((p) => p.status === 'fixed').length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilterTab(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  filterTab === id
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                    : 'bg-orbit-card text-slate-400 border border-white/8 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading...</div>
          ) : (
            <div className="space-y-3">
              {filteredPosts.map((post) => {
                const hasUpvoted = Boolean(cloud.user && (post.upvoterUids || []).includes(cloud.user.uid));
                const canDelete = isModerator || (cloud.user && cloud.user.uid === post.authorUid);
                return (
                  <div key={post.id} className="p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${TYPE_META[post.type].cls}`}>
                            {TYPE_META[post.type].label}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_META[post.status].cls}`}>
                            {STATUS_META[post.status].label}
                          </span>
                          {post.scheduledRelease && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/35">
                              <CalendarClock className="w-3 h-3" /> Scheduled: {post.scheduledRelease}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/6 text-slate-300">
                            {post.module} · {post.platform}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-white">{post.title}</h3>
                        <p className="text-xs text-slate-300 whitespace-pre-line">{post.body}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleUpvote(post)}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                            hasUpvoted
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                              : 'bg-orbit-bg border-white/10 text-slate-300'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" /> {(post.upvoterUids || []).length}
                        </button>
                        {canDelete && (
                          <button type="button" onClick={() => handleDeletePost(post.id)} className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isModerator && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/8 border border-emerald-500/25 flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase text-emerald-300">Triage:</span>
                        <select
                          value={post.status}
                          onChange={(e) => handleAdminUpdate(post.id, { status: e.target.value as CommunityPostStatus })}
                          className="px-2 py-1 rounded-lg bg-orbit-bg border border-emerald-500/30 text-[11px] text-white"
                        >
                          <option value="open">Open</option>
                          <option value="investigating">Investigating</option>
                          <option value="planned">Planned</option>
                          <option value="in_progress">In Progress</option>
                          <option value="fixed">Fixed / Shipped</option>
                          <option value="wont_fix">Closed</option>
                        </select>
                        <input
                          value={releaseDrafts[post.id] ?? post.scheduledRelease ?? ''}
                          onChange={(e) => setReleaseDrafts((p) => ({ ...p, [post.id]: e.target.value }))}
                          placeholder="Release (e.g. v3.17.0)"
                          className="px-2 py-1 rounded-lg bg-orbit-bg border border-emerald-500/30 text-[11px] text-amber-300 font-mono w-36"
                        />
                        <button
                          type="button"
                          onClick={() => handleAdminUpdate(post.id, { scheduledRelease: (releaseDrafts[post.id] ?? post.scheduledRelease ?? '').trim() })}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[11px] cursor-pointer"
                        >
                          Schedule
                        </button>
                      </div>
                    )}

                    <div className="space-y-1.5 pt-2 border-t border-white/6">
                      {[
                        ...(post.comments || []),
                        ...(postComments[post.id] || []),
                      ]
                        .filter((c, idx, arr) => arr.findIndex((x) => x.id === c.id) === idx)
                        .map((c) => (
                        <div key={c.id} className={`p-2.5 rounded-xl border text-xs ${c.isAdmin ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-orbit-bg border-white/6'}`}>
                          <div className="flex items-center justify-between text-[10px] mb-0.5">
                            <span className="font-bold text-white flex items-center gap-1">
                              {c.authorName}
                              {c.isAdmin && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 rounded-full bg-emerald-500 text-slate-950 font-extrabold text-[9px]">
                                  <CheckCircle2 className="w-2.5 h-2.5" /> Admin
                                </span>
                              )}
                              {c.isModerator && (
                                <span className="px-1.5 rounded-full bg-indigo-500 text-white font-extrabold text-[9px]">
                                  Mod
                                </span>
                              )}
                            </span>
                            <span className="text-slate-500">{new Date(c.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-slate-200">{c.text}</p>
                        </div>
                      ))}
                      <div className="flex items-center gap-2">
                        <input
                          value={commentDrafts[post.id] || ''}
                          onChange={(e) => setCommentDrafts((p) => ({ ...p, [post.id]: e.target.value }))}
                          placeholder="Reply..."
                          className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                        />
                        <button
                          type="button"
                          disabled={!canPost}
                          onClick={() => handleAddComment(post)}
                          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
};
