import React, { useEffect, useMemo, useState } from 'react';
import {
  Bug,
  MessageSquare,
  Coffee,
  ThumbsUp,
  Send,
  ShieldCheck,
  Shield,
  CalendarClock,
  CheckCircle2,
  Trash2,
  ExternalLink,
  AlertCircle,
  Loader2,
  Filter,
  MessagesSquare,
  Users,
  Plus,
  Lock,
  Unlock,
  Search,
  LogIn,
  LogOut,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from '../../core/firebaseConfig';
import { orbitConfirm } from '../../shell/ConfirmDialog';
import {
  clearRoleCache,
  isPrimaryCloudAdmin,
  resolveOrbitUserRole,
  type OrbitUserRole,
} from '../../core/rbac';
import {
  getCloudSyncStatus,
  subscribeCloudSyncStatus,
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogleCloud,
  signOutCloud,
  resendVerificationEmail,
  refreshAuthUser,
  requestPasswordReset,
  type CloudSyncStatus,
} from '../../core/firebaseSync';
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
  isModerator?: boolean;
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

export interface CommunityThread {
  id: string;
  title: string;
  topic: 'App Improvement' | 'General Chat' | 'Tips & Workflows' | 'Beta Testing' | 'Q&A';
  authorUid: string;
  authorName: string;
  authorRole: 'admin' | 'moderator' | 'member';
  locked?: boolean;
  messageCount: number;
  createdAt: string;
  lastMessageAt: string;
}

export interface ThreadMessage {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: 'admin' | 'moderator' | 'member';
  text: string;
  createdAt: string;
}

export interface CommunityRoleDoc {
  email: string;
  name?: string;
  role: 'admin' | 'moderator' | 'member';
  assignedBy: string;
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
  const [section, setSection] = useState<'threads' | 'issues' | 'roles'>('threads');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [threads, setThreads] = useState<CommunityThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<ThreadMessage[]>([]);
  const [rolesList, setRolesList] = useState<CommunityRoleDoc[]>([]);
  const [resolvedRole, setResolvedRole] = useState<OrbitUserRole>('local');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Thread creation & chat state
  const [newThreadTitle, setNewThreadTitle] = useState('');
  const [newThreadTopic, setNewThreadTopic] = useState<CommunityThread['topic']>('App Improvement');
  const [chatText, setChatText] = useState('');

  // Admin Roles Manager state
  const [roleEmail, setRoleEmail] = useState('');
  const [roleName, setRoleName] = useState('');
  const [roleGrantType, setRoleGrantType] = useState<'moderator' | 'admin'>('moderator');

  // Inline Cloud / Admin Sign-In state
  const [showAuthCard, setShowAuthCard] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  // Live Search across Threads & Bugs/Roadmap
  const [searchQuery, setSearchQuery] = useState('');

  // Bugs / Issues state
  const [filterTab, setFilterTab] = useState<'all' | 'bug' | 'feature' | 'roadmap' | 'fixed'>('all');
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
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [releaseDrafts, setReleaseDrafts] = useState<Record<string, string>>({});

  const isAdmin = resolvedRole === 'admin';
  const isPrimaryOwner = isAdmin && isPrimaryCloudAdmin(cloud.user);
  const isModerator = resolvedRole === 'admin' || resolvedRole === 'moderator';
  const myRole: 'admin' | 'moderator' | 'member' = isAdmin
    ? 'admin'
    : isModerator
    ? 'moderator'
    : 'member';
  const canPost = Boolean(cloud.user && cloud.user.emailVerified);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    return subscribeCloudSyncStatus(setCloud);
  }, []);

  // Strictly resolve RBAC role from BOTH verified Cloud email AND active Orbit Profile
  useEffect(() => {
    resolveOrbitUserRole(cloud.user, profile)
      .then(setResolvedRole)
      .catch(() => setResolvedRole('local'));
  }, [cloud.user?.email, cloud.user?.emailVerified, profile?.id, profile?.role, profile?.name, profile?.email]);

  // Admin-only live subscription to /communityRoles
  useEffect(() => {
    if (!isAdmin || !isFirebaseConfigured()) {
      setRolesList([]);
      return;
    }
    const { db } = getFirebaseInstances();
    return onSnapshot(collection(db, 'communityRoles'), (snap) => {
      setRolesList(snap.docs.map((d) => d.data() as CommunityRoleDoc));
    });
  }, [isAdmin]);

  // Live subscription to /communityPosts and /communityThreads
  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setLoading(false);
      return;
    }
    try {
      const { db } = getFirebaseInstances();
      const unsubPosts = onSnapshot(
        query(collection(db, 'communityPosts'), orderBy('createdAt', 'desc')),
        (snap) => {
          setPosts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityPost, 'id'>) })));
          setLoading(false);
        },
        (err) => {
          setError(err?.message || 'Unable to load community posts.');
          setLoading(false);
        }
      );
      const unsubThreads = onSnapshot(
        query(collection(db, 'communityThreads'), orderBy('lastMessageAt', 'desc')),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityThread, 'id'>) }));
          setThreads(list);
          setActiveThreadId((curr) => (curr && list.some((t) => t.id === curr) ? curr : list[0]?.id || null));
        },
        () => {}
      );
      return () => {
        unsubPosts();
        unsubThreads();
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Community unavailable offline.');
      setLoading(false);
    }
  }, []);

  // Live subscription to messages of the selected thread
  useEffect(() => {
    if (!activeThreadId || !isFirebaseConfigured()) {
      setThreadMessages([]);
      return;
    }
    const { db } = getFirebaseInstances();
    const q = query(
      collection(db, 'communityThreads', activeThreadId, 'messages'),
      orderBy('createdAt', 'asc')
    );
    return onSnapshot(q, (snap) => {
      setThreadMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ThreadMessage, 'id'>) })));
    });
  }, [activeThreadId]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.topic.toLowerCase().includes(q) ||
        t.authorName.toLowerCase().includes(q)
    );
  }, [threads, searchQuery]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (filterTab === 'bug' && p.type !== 'bug' && p.type !== 'issue') return false;
      if (filterTab === 'feature' && p.type !== 'feature') return false;
      if (filterTab === 'roadmap' && (!p.scheduledRelease || p.status === 'fixed')) return false;
      if (filterTab === 'fixed' && p.status !== 'fixed') return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.module.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        (p.scheduledRelease || '').toLowerCase().includes(q)
      );
    });
  }, [posts, filterTab, searchQuery]);

  const handleInlineAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || !authPassword) return;
    setAuthBusy(true);
    setAuthMessage(null);
    setError(null);
    try {
      if (authMode === 'signup') {
        await signUpWithEmail(authEmail.trim(), authPassword);
        setAuthMessage('Account created! Check your inbox to verify your email, then click "I Verified — Refresh".');
      } else {
        await signInWithEmail(authEmail.trim(), authPassword);
        setAuthPassword('');
        setShowAuthCard(false);
        showToast('Signed in to Orbit Cloud!');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleInlineGoogleSignIn = async () => {
    setAuthBusy(true);
    setError(null);
    try {
      await signInWithGoogleCloud();
      setShowAuthCard(false);
      showToast('Signed in with Google!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleInlinePasswordReset = async () => {
    if (!authEmail.trim()) {
      setError('Enter your email address first to receive a password reset link.');
      return;
    }
    setAuthBusy(true);
    setError(null);
    try {
      await requestPasswordReset(authEmail.trim());
      setAuthMessage(`Password reset email sent to ${authEmail.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleInlineRefreshVerification = async () => {
    setAuthBusy(true);
    try {
      const verified = await refreshAuthUser();
      if (verified) {
        setShowAuthCard(false);
        showToast('Email verified! Full Community & Admin access unlocked.');
      } else {
        setAuthMessage('Still waiting for email verification. Check your inbox (and spam folder).');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  // ---- Thread Handlers ----
  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPost || !cloud.user || !newThreadTitle.trim()) return;
    try {
      const { db } = getFirebaseInstances();
      const nowIso = new Date().toISOString();
      const created = await addDoc(collection(db, 'communityThreads'), {
        title: newThreadTitle.trim().slice(0, 140),
        topic: newThreadTopic,
        authorUid: cloud.user.uid,
        authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile?.name || cloud.user.email?.split('@')[0] || 'User',
        authorRole: myRole,
        locked: false,
        messageCount: 0,
        createdAt: nowIso,
        lastMessageAt: nowIso,
      });
      setNewThreadTitle('');
      setActiveThreadId(created.id);
      showToast('Started new Community Thread!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create thread.');
    }
  };

  const handleSendThreadMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPost || !cloud.user || !activeThread || !chatText.trim()) return;
    if (activeThread.locked && !isModerator) {
      showToast('This thread is locked by a moderator.');
      return;
    }
    try {
      const { db } = getFirebaseInstances();
      const nowIso = new Date().toISOString();
      await addDoc(collection(db, 'communityThreads', activeThread.id, 'messages'), {
        authorUid: cloud.user.uid,
        authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile?.name || cloud.user.email?.split('@')[0] || 'User',
        authorRole: myRole,
        text: chatText.trim().slice(0, 1400),
        createdAt: nowIso,
      });
      await updateDoc(doc(db, 'communityThreads', activeThread.id), {
        lastMessageAt: nowIso,
        messageCount: increment(1),
      });
      setChatText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    if (!(await orbitConfirm({ title: 'Delete Thread', message: 'Delete this thread? (Admin / Moderator action)' }))) return;
    try {
      const { db } = getFirebaseInstances();
      await deleteDoc(doc(db, 'communityThreads', threadId));
      if (activeThreadId === threadId) setActiveThreadId(null);
      showToast('Thread deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete thread.');
    }
  };

  const handleToggleLockThread = async (thread: CommunityThread) => {
    if (!isModerator) return;
    const { db } = getFirebaseInstances();
    await updateDoc(doc(db, 'communityThreads', thread.id), { locked: !thread.locked });
    showToast(thread.locked ? 'Thread unlocked.' : 'Thread locked.');
  };

  const handleDeleteMessage = async (threadId: string, msgId: string) => {
    try {
      const { db } = getFirebaseInstances();
      await deleteDoc(doc(db, 'communityThreads', threadId, 'messages', msgId));
    } catch {}
  };

  // ---- Admin-Only Roles Handlers ----
  const handleAssignModerator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPrimaryOwner || !roleEmail.trim()) return;
    const key = roleEmail.trim().toLowerCase();
    if (key === ADMIN_EMAIL) {
      showToast('Vignesh R is already the permanent Admin.');
      return;
    }
    try {
      const { db } = getFirebaseInstances();
      await setDoc(doc(db, 'communityRoles', key), {
        email: key,
        name: roleName.trim() || key.split('@')[0],
        role: roleGrantType,
        assignedBy: ADMIN_DISPLAY_NAME,
        updatedAt: new Date().toISOString(),
      } satisfies CommunityRoleDoc);
      clearRoleCache(key);
      setRoleEmail('');
      setRoleName('');
      showToast(`Assigned ${roleGrantType === 'admin' ? 'Admin' : 'Moderator'} role to ${key}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const handleRevokeModerator = async (emailKey: string) => {
    if (!isPrimaryOwner) return;
    const { db } = getFirebaseInstances();
    await deleteDoc(doc(db, 'communityRoles', emailKey));
    clearRoleCache(emailKey);
    showToast(`Revoked elevated role for ${emailKey}`);
  };

  // ---- Bugs / Feature Posts Handlers ----
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPost || !cloud.user || !title.trim() || !body.trim()) return;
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
      showToast('Posted to Bugs & Roadmap!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleUpvote = async (post: CommunityPost) => {
    if (!canPost || !cloud.user) return;
    const { db } = getFirebaseInstances();
    const hasVoted = (post.upvoterUids || []).includes(cloud.user.uid);
    await updateDoc(doc(db, 'communityPosts', post.id), {
      upvoterUids: hasVoted ? arrayRemove(cloud.user.uid) : arrayUnion(cloud.user.uid),
    });
  };

  const handleAddComment = async (post: CommunityPost) => {
    if (!canPost || !cloud.user) return;
    const text = (commentDrafts[post.id] || '').trim();
    if (!text) return;
    const { db } = getFirebaseInstances();
    const newComment: CommunityComment = {
      id: `c_${Date.now().toString(36)}`,
      authorUid: cloud.user.uid,
      authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile?.name || cloud.user.email?.split('@')[0] || 'User',
      isAdmin,
      isModerator: isModerator && !isAdmin,
      text: text.slice(0, 1000),
      createdAt: new Date().toISOString(),
    };
    await updateDoc(doc(db, 'communityPosts', post.id), {
      comments: [...(post.comments || []), newComment],
      updatedAt: new Date().toISOString(),
    });
    setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
  };

  const handleAdminUpdate = async (
    postId: string,
    patch: { status?: CommunityPostStatus; scheduledRelease?: string }
  ) => {
    if (!isModerator) return;
    const { db } = getFirebaseInstances();
    await updateDoc(doc(db, 'communityPosts', postId), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    showToast('Post updated!');
  };

  const handleDeletePost = async (postId: string) => {
    if (!(await orbitConfirm({ title: 'Delete Post', message: 'Delete this post permanently?' }))) return;
    const { db } = getFirebaseInstances();
    await deleteDoc(doc(db, 'communityPosts', postId));
    showToast('Post deleted.');
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-24 sm:pb-8 max-w-6xl w-full mx-auto space-y-5">
      {/* Hero Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-emerald-500/12 via-[#12151E] to-amber-500/12 border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div>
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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!canPost ? (
            <button
              type="button"
              onClick={() => setShowAuthCard((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-500/20 transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {cloud.user && !cloud.user.emailVerified ? 'Verify Email' : 'Sign In / Admin Login'}
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/5 border border-white/10 text-[11px] text-slate-300">
              <span className="truncate max-w-[170px]">{cloud.user?.email}</span>
              <button
                type="button"
                onClick={() => signOutCloud().then(() => showToast('Signed out of Orbit Cloud.'))}
                className="text-slate-400 hover:text-rose-300 cursor-pointer"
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-lg shadow-amber-500/20 transition shrink-0"
          >
            <Coffee className="w-4 h-4" />
            Buy Me a Coffee
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Inline Cloud / Admin Sign-In Card */}
      {(!canPost && (showAuthCard || (cloud.user && !cloud.user.emailVerified))) && (
        <div className="p-4 rounded-2xl bg-[#12151E] border border-emerald-500/30 space-y-3">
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
                <div className="flex items-center gap-1 bg-[#0B0D12] p-0.5 rounded-xl border border-white/10">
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
                  className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                  required
                />
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-[#12151E] border border-white/8 w-fit">
        <button
          type="button"
          onClick={() => setSection('threads')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            section === 'threads' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          <MessagesSquare className="w-3.5 h-3.5" />
          Discussion Threads ({threads.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('issues')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            section === 'issues' ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Bug className="w-3.5 h-3.5" />
          Bugs &amp; Release Roadmap ({posts.length})
        </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSection('roles')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                section === 'roles' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Manage Roles (Admin Only)
            </button>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search threads, bugs, releases..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/40"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ================= SECTION 1: LIVE COMMUNITY THREADS ================= */}
      {section === 'threads' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Thread List + New Thread */}
          <div className="lg:col-span-4 space-y-3">
            <form onSubmit={handleCreateThread} className="p-3.5 rounded-2xl bg-[#12151E] border border-white/10 space-y-2">
              <div className="text-xs font-bold text-white">Start a Community Thread</div>
              <input
                value={newThreadTitle}
                onChange={(e) => setNewThreadTitle(e.target.value)}
                placeholder="Thread topic (e.g. Ideas for v3.17)"
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                required
              />
              <div className="flex items-center gap-2">
                <select
                  value={newThreadTopic}
                  onChange={(e) => setNewThreadTopic(e.target.value as CommunityThread['topic'])}
                  className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
                >
                  <option>App Improvement</option>
                  <option>General Chat</option>
                  <option>Tips &amp; Workflows</option>
                  <option>Beta Testing</option>
                  <option>Q&amp;A</option>
                </select>
                <button
                  type="submit"
                  disabled={!canPost}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Start
                </button>
              </div>
              {!canPost && (
                <p className="text-[10px] text-amber-300">
                  Sign in via Setup Sync → Orbit Cloud to start or chat in threads.
                </p>
              )}
            </form>

            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {filteredThreads.length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                  {searchQuery.trim() ? 'No threads match your search.' : 'No threads yet. Start the first discussion!'}
                </div>
              ) : (
                filteredThreads.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setActiveThreadId(t.id)}
                    className={`p-3 rounded-2xl border cursor-pointer transition ${
                      activeThreadId === t.id
                        ? 'bg-emerald-500/12 border-emerald-500/40'
                        : 'bg-[#12151E] border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-white/8 text-[9px] font-bold text-slate-300">
                            {t.topic}
                          </span>
                          {t.locked && <Lock className="w-3 h-3 text-amber-400" />}
                        </div>
                        <div className="text-xs font-bold text-white truncate mt-1">{t.title}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          By {t.authorName} · {t.messageCount || 0} msgs
                        </div>
                      </div>
                      {(isModerator || (cloud.user && cloud.user.uid === t.authorUid)) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteThread(t.id);
                          }}
                          className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          title="Delete Thread"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right: Active Thread Live Chat */}
          <div className="lg:col-span-8 rounded-2xl bg-[#12151E] border border-white/10 flex flex-col min-h-[460px] max-h-[600px]">
            {!activeThread ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-500 p-8">
                Select a thread on the left or start a new one to chat with the community.
              </div>
            ) : (
              <>
                <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-white flex items-center gap-2">
                      {activeThread.title}
                      {activeThread.locked && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                          Locked
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {activeThread.topic} · Started by {activeThread.authorName}
                    </div>
                  </div>
                  {isModerator && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleLockThread(activeThread)}
                        className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-xs text-amber-300 flex items-center gap-1 cursor-pointer"
                      >
                        {activeThread.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        {activeThread.locked ? 'Unlock' : 'Lock'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteThread(activeThread.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete Thread
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {threadMessages.length === 0 ? (
                    <div className="text-center text-xs text-slate-500 py-10">
                      No messages yet — say hello or share your idea!
                    </div>
                  ) : (
                    threadMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 rounded-2xl border text-xs ${
                          m.authorRole === 'admin'
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : m.authorRole === 'moderator'
                            ? 'bg-indigo-500/10 border-indigo-500/30'
                            : 'bg-[#0B0D12] border-white/6'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 font-bold text-white">
                            <span>{m.authorName}</span>
                            {m.authorRole === 'admin' && (
                              <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-extrabold">
                                Admin
                              </span>
                            )}
                            {m.authorRole === 'moderator' && (
                              <span className="px-1.5 py-0.2 rounded-full bg-indigo-500 text-white text-[9px] font-extrabold">
                                Moderator
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-500">
                            <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            {(isModerator || (cloud.user && cloud.user.uid === m.authorUid)) && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(activeThread.id, m.id)}
                                className="text-slate-500 hover:text-rose-400 cursor-pointer"
                                title="Delete message"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-slate-200 whitespace-pre-line leading-relaxed">{m.text}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleSendThreadMessage} className="p-3 border-t border-white/8 flex items-center gap-2">
                  <input
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    disabled={!canPost || (Boolean(activeThread.locked) && !isModerator)}
                    placeholder={
                      activeThread.locked && !isModerator
                        ? 'Thread is locked'
                        : canPost
                        ? 'Write a message in this thread...'
                        : 'Sign in via Orbit Cloud to chat'
                    }
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={!canPost || !chatText.trim()}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= SECTION 2: BUGS & RELEASE ROADMAP ================= */}
      {section === 'issues' && (
        <div className="space-y-4">
          <form onSubmit={handleCreatePost} className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-3">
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
              placeholder="Short title..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <textarea
              rows={2}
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
                    : 'bg-[#12151E] text-slate-400 border border-white/8 hover:text-white'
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
                  <div key={post.id} className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-3">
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
                              : 'bg-[#0B0D12] border-white/10 text-slate-300'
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
                          className="px-2 py-1 rounded-lg bg-[#0B0D12] border border-emerald-500/30 text-[11px] text-white"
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
                          className="px-2 py-1 rounded-lg bg-[#0B0D12] border border-emerald-500/30 text-[11px] text-amber-300 font-mono w-36"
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
                      {(post.comments || []).map((c) => (
                        <div key={c.id} className={`p-2.5 rounded-xl border text-xs ${c.isAdmin ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-[#0B0D12] border-white/6'}`}>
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
        </div>
      )}

          {/* ================= SECTION 3: ADMIN-ONLY ROLES MANAGER ================= */}
      {section === 'roles' && isPrimaryOwner && (
        <div className="p-5 rounded-2xl bg-[#12151E] border border-amber-500/30 space-y-4">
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
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <input
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="Display Name (optional)"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <select
              value={roleGrantType}
              onChange={(e) => setRoleGrantType(e.target.value as 'moderator' | 'admin')}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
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
              <div key={r.email} className="p-3 rounded-xl bg-[#0B0D12] border border-white/8 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-white">{r.name || r.email}</span>
                  <span className="ml-2 text-slate-400 font-mono">{r.email}</span>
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

      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
