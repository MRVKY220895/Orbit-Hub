import React, { useEffect, useMemo, useState } from 'react';
import {
  Bug,
  Sparkles,
  MessageSquare,
  Coffee,
  ThumbsUp,
  Send,
  ShieldCheck,
  CalendarClock,
  CheckCircle2,
  Trash2,
  ExternalLink,
  AlertCircle,
  Loader2,
  Filter,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from '../../core/firebaseConfig';
import { getCloudSyncStatus, subscribeCloudSyncStatus, type CloudSyncStatus } from '../../core/firebaseSync';
import type { MicroAppProps } from '../../core/types';

export const ADMIN_EMAIL = 'vickykalam34@gmail.com';
export const ADMIN_DISPLAY_NAME = 'Vignesh R';
export const BUY_ME_COFFEE_URL = 'https://buymeacoffee.com/vickykalamg';

export type CommunityPostType = 'bug' | 'feature' | 'issue' | 'message';
export type CommunityPostStatus =
  | 'open'
  | 'investigating'
  | 'planned'
  | 'in_progress'
  | 'fixed'
  | 'wont_fix';

export interface CommunityComment {
  id: string;
  authorUid: string;
  authorName: string;
  isAdmin: boolean;
  text: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  type: CommunityPostType;
  title: string;
  body: string;
  module: string;
  platform: 'Windows' | 'macOS' | 'Web' | 'All';
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status: CommunityPostStatus;
  scheduledRelease?: string;
  authorUid: string;
  authorName: string;
  authorIsAdmin: boolean;
  upvoterUids: string[];
  comments: CommunityComment[];
  createdAt: string;
  updatedAt: string;
}

const STATUS_META: Record<CommunityPostStatus, { label: string; cls: string }> = {
  open: { label: 'Open', cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' },
  investigating: { label: 'Investigating', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  planned: { label: 'Planned', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' },
  in_progress: { label: 'In Progress', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  fixed: { label: 'Fixed / Shipped', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  wont_fix: { label: 'Closed', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

const TYPE_META: Record<CommunityPostType, { label: string; cls: string }> = {
  bug: { label: 'Bug Report', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  feature: { label: 'Feature Request', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  issue: { label: 'Issue / Help', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  message: { label: 'Community Message', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};

export const CommunityApp: React.FC<MicroAppProps> = ({ profile }) => {
  const [cloud, setCloud] = useState<CloudSyncStatus>(() => getCloudSyncStatus());
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filter state
  const [filterTab, setFilterTab] = useState<'all' | 'bug' | 'feature' | 'roadmap' | 'fixed'>('all');

  // New Post Form
  const [postType, setPostType] = useState<CommunityPostType>('bug');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [moduleName, setModuleName] = useState('Finances');
  const [platform, setPlatform] = useState<CommunityPost['platform']>(
    window.orbitDesktop?.isElectron
      ? window.orbitDesktop.platform === 'darwin'
        ? 'macOS'
        : 'Windows'
      : 'Web'
  );
  const [severity, setSeverity] = useState<NonNullable<CommunityPost['severity']>>('medium');
  const [submitting, setSubmitting] = useState(false);

  // Comment & Admin release scheduling drafts
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [releaseDrafts, setReleaseDrafts] = useState<Record<string, string>>({});

  const isAdmin =
    Boolean(cloud.user?.emailVerified) &&
    (cloud.user?.email || '').toLowerCase() === ADMIN_EMAIL;

  const canPost = Boolean(cloud.user && cloud.user.emailVerified);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const unsub = subscribeCloudSyncStatus(setCloud);
    return unsub;
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setLoading(false);
      return;
    }
    try {
      const { db } = getFirebaseInstances();
      const q = query(collection(db, 'communityPosts'), orderBy('createdAt', 'desc'));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const list: CommunityPost[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CommunityPost, 'id'>),
          }));
          setPosts(list);
          setLoading(false);
          setError(null);
        },
        (err) => {
          setError(err?.message || 'Unable to load community board.');
          setLoading(false);
        }
      );
      return () => unsub();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Community unavailable offline.');
      setLoading(false);
    }
  }, []);

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if (filterTab === 'bug') return p.type === 'bug' || p.type === 'issue';
      if (filterTab === 'feature') return p.type === 'feature';
      if (filterTab === 'roadmap') return Boolean(p.scheduledRelease) && p.status !== 'fixed';
      if (filterTab === 'fixed') return p.status === 'fixed';
      return true;
    });
  }, [posts, filterTab]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPost || !cloud.user) {
      setError('Sign in & verify your email via "Setup Sync → Orbit Cloud" in the top bar to post.');
      return;
    }
    if (!title.trim() || !body.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const { db } = getFirebaseInstances();
      const nowIso = new Date().toISOString();
      await addDoc(collection(db, 'communityPosts'), {
        type: postType,
        title: title.trim().slice(0, 140),
        body: body.trim().slice(0, 2000),
        module: moduleName,
        platform,
        severity: postType === 'bug' || postType === 'issue' ? severity : 'low',
        status: 'open',
        scheduledRelease: '',
        authorUid: cloud.user.uid,
        authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile?.name || cloud.user.email?.split('@')[0] || 'User',
        authorIsAdmin: isAdmin,
        upvoterUids: [cloud.user.uid],
        comments: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      setTitle('');
      setBody('');
      showToast('Posted to Orbit Open Community!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleUpvote = async (post: CommunityPost) => {
    if (!canPost || !cloud.user) {
      showToast('Sign in via Setup Sync → Orbit Cloud to upvote.');
      return;
    }
    try {
      const { db } = getFirebaseInstances();
      const ref = doc(db, 'communityPosts', post.id);
      const hasVoted = (post.upvoterUids || []).includes(cloud.user.uid);
      await updateDoc(ref, {
        upvoterUids: hasVoted ? arrayRemove(cloud.user.uid) : arrayUnion(cloud.user.uid),
      });
    } catch {}
  };

  const handleAddComment = async (post: CommunityPost) => {
    if (!canPost || !cloud.user) {
      showToast('Sign in via Setup Sync → Orbit Cloud to comment.');
      return;
    }
    const text = (commentDrafts[post.id] || '').trim();
    if (!text) return;
    try {
      const { db } = getFirebaseInstances();
      const newComment: CommunityComment = {
        id: `c_${Date.now().toString(36)}`,
        authorUid: cloud.user.uid,
        authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile?.name || cloud.user.email?.split('@')[0] || 'User',
        isAdmin,
        text: text.slice(0, 1000),
        createdAt: new Date().toISOString(),
      };
      await updateDoc(doc(db, 'communityPosts', post.id), {
        comments: [...(post.comments || []), newComment],
        updatedAt: new Date().toISOString(),
      });
      setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
      showToast(isAdmin ? 'Posted Official Admin Reply!' : 'Comment posted!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add comment.');
    }
  };

  const handleAdminUpdate = async (
    postId: string,
    patch: { status?: CommunityPostStatus; scheduledRelease?: string }
  ) => {
    if (!isAdmin) return;
    try {
      const { db } = getFirebaseInstances();
      await updateDoc(doc(db, 'communityPosts', postId), {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
      showToast('Updated by Admin (Vignesh R)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin update failed.');
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!window.confirm('Delete this community post?')) return;
    try {
      const { db } = getFirebaseInstances();
      await deleteDoc(doc(db, 'communityPosts', postId));
      showToast('Post deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-24 sm:pb-8 max-w-6xl w-full mx-auto space-y-5">
      {/* Hero Banner + Buy Me a Coffee + Admin Status */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-emerald-500/12 via-[#12151E] to-amber-500/12 border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-extrabold text-white">Orbit Open Community</h1>
            {isAdmin ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                <ShieldCheck className="w-3.5 h-3.5" /> {ADMIN_DISPLAY_NAME} · Admin Mode Active
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white/8 text-slate-300">
                Maintained by {ADMIN_DISPLAY_NAME}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Report bugs &amp; bug sources, suggest features, track scheduled release fixes, and chat with the Orbit community across Web, Windows &amp; macOS.
          </p>
        </div>

        <a
          href={BUY_ME_COFFEE_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-lg shadow-amber-500/20 transition shrink-0"
        >
          <Coffee className="w-4 h-4" />
          Buy Me a Coffee
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* New Post Composer */}
      <form
        onSubmit={handleCreatePost}
        className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            Post a Bug Source, Feature Idea, or Message
          </div>
          {!canPost && (
            <span className="text-[11px] text-amber-300">
              Sign in via <strong>Setup Sync → Orbit Cloud</strong> (top bar) to post &amp; comment
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select
            value={postType}
            onChange={(e) => setPostType(e.target.value as CommunityPostType)}
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          >
            <option value="bug">🐞 Bug Report</option>
            <option value="feature">✨ Feature Request</option>
            <option value="issue">❓ Issue / Question</option>
            <option value="message">💬 Community Message</option>
          </select>
          <select
            value={moduleName}
            onChange={(e) => setModuleName(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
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
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
          >
            <option value="Windows">Windows</option>
            <option value="macOS">macOS</option>
            <option value="Web">Web App</option>
            <option value="All">All Platforms</option>
          </select>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value as NonNullable<CommunityPost['severity']>)}
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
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
          placeholder="Short title (e.g., Home Staff leave deduction in PDF slip, Dark mode contrast on macOS)"
          className="w-full px-3.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          required
        />
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Describe the bug source, steps to reproduce, or feature idea..."
          className="w-full px-3.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          required
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canPost || submitting}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Publish Post
          </button>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Filter className="w-3.5 h-3.5 text-slate-500 mr-1" />
        {(
          [
            ['all', `All Posts (${posts.length})`],
            ['bug', `Bugs & Issues (${posts.filter((p) => p.type === 'bug' || p.type === 'issue').length})`],
            ['feature', `Features (${posts.filter((p) => p.type === 'feature').length})`],
            ['roadmap', `Release Roadmap (${posts.filter((p) => p.scheduledRelease && p.status !== 'fixed').length})`],
            ['fixed', `Fixed / Shipped (${posts.filter((p) => p.status === 'fixed').length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilterTab(id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              filterTab === id
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                : 'bg-[#12151E] text-slate-400 border border-white/8 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Posts Feed */}
      {loading ? (
        <div className="p-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading live community posts...
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
          No posts in this view yet. Be the first to report a bug or suggest a feature!
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const hasUpvoted = Boolean(cloud.user && (post.upvoterUids || []).includes(cloud.user.uid));
            const canDelete = isAdmin || (cloud.user && cloud.user.uid === post.authorUid);
            return (
              <div key={post.id} className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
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
                    <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">{post.body}</p>
                    <div className="text-[10px] text-slate-500 flex items-center gap-2">
                      <span>
                        By <strong className="text-slate-300">{post.authorName}</strong>
                        {post.authorIsAdmin && (
                          <span className="ml-1 px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                            Admin
                          </span>
                        )}
                      </span>
                      <span>· {new Date(post.createdAt).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleUpvote(post)}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                        hasUpvoted
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                          : 'bg-[#0B0D12] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      {(post.upvoterUids || []).length}
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        className="p-1.5 rounded-xl text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Delete post"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Admin Controls (Visible ONLY to Vignesh R / vickykalam34@gmail.com) */}
                {isAdmin && (
                  <div className="p-3 rounded-xl bg-emerald-500/8 border border-emerald-500/25 flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Admin Triage:
                    </span>
                    <select
                      value={post.status}
                      onChange={(e) =>
                        handleAdminUpdate(post.id, { status: e.target.value as CommunityPostStatus })
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#0B0D12] border border-emerald-500/30 text-[11px] text-white"
                    >
                      <option value="open">Open</option>
                      <option value="investigating">Investigating</option>
                      <option value="planned">Planned</option>
                      <option value="in_progress">In Progress</option>
                      <option value="fixed">Fixed / Shipped</option>
                      <option value="wont_fix">Closed / Won't Fix</option>
                    </select>
                    <input
                      value={releaseDrafts[post.id] ?? post.scheduledRelease ?? ''}
                      onChange={(e) =>
                        setReleaseDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      placeholder="Target Release (e.g. v3.16.0)"
                      className="px-2.5 py-1 rounded-lg bg-[#0B0D12] border border-emerald-500/30 text-[11px] text-amber-300 font-mono w-40"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleAdminUpdate(post.id, {
                          scheduledRelease: (releaseDrafts[post.id] ?? post.scheduledRelease ?? '').trim(),
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                    >
                      Schedule Release
                    </button>
                  </div>
                )}

                {/* Comments Thread */}
                <div className="space-y-2 pt-2 border-t border-white/6">
                  {(post.comments || []).map((c) => (
                    <div
                      key={c.id}
                      className={`p-2.5 rounded-xl border text-xs ${
                        c.isAdmin
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : 'bg-[#0B0D12] border-white/6'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] mb-1">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          {c.authorName}
                          {c.isAdmin && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 font-extrabold text-[9px]">
                              <CheckCircle2 className="w-2.5 h-2.5" /> Official Admin
                            </span>
                          )}
                        </span>
                        <span className="text-slate-500">{new Date(c.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-200 whitespace-pre-line">{c.text}</p>
                    </div>
                  ))}

                  <div className="flex items-center gap-2">
                    <input
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleAddComment(post);
                        }
                      }}
                      placeholder={
                        isAdmin
                          ? 'Write an official Admin response as Vignesh R...'
                          : 'Add a comment or follow-up...'
                      }
                      className="flex-1 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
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

      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
