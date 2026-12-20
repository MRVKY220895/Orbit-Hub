import React, { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, getDocs, increment, onSnapshot, orderBy, query, setDoc, updateDoc, writeBatch, arrayUnion, arrayRemove } from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from '../../../core/firebaseConfig';
import { logDiagnostic } from '../../../core/diagnostics';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import { clearRoleCache, isPrimaryCloudAdmin, resolveOrbitUserRole } from '../../../core/rbac';
import type { OrbitUserRole } from '../../../core/rbac';
import { getCloudSyncStatus, subscribeCloudSyncStatus, signInWithEmail, signUpWithEmail, signInWithGoogleCloud, refreshAuthUser, requestPasswordReset } from '../../../core/firebaseSync';
import type { CloudSyncStatus } from '../../../core/firebaseSync';
import type { MicroAppProps } from '../../../core/types';
import { ADMIN_DISPLAY_NAME, ADMIN_EMAIL, CommunityPost, CommunityThread, ThreadMessage, CommunityRoleDoc, CommunityPostType, CommunityComment, CommunityPostStatus } from './communityMeta';

export function useCommunityApp({ profile }: MicroAppProps) {
  const [cloud, setCloud] = useState<CloudSyncStatus>(() => getCloudSyncStatus());
  const [section, setSection] = useState<'threads' | 'issues' | 'leaderboard' | 'roles'>('threads');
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
  const [postComments, setPostComments] = useState<Record<string, CommunityComment[]>>({});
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
        (err) => {
          logDiagnostic('community.threadsSnapshot', err);
        }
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

  // Live subscription to subcollection comments for each visible community post (no 100-comment cap, zero write races)
  const postIdKey = useMemo(() => posts.map((p) => p.id).join(','), [posts]);
  useEffect(() => {
    if (!postIdKey || !isFirebaseConfigured()) {
      setPostComments({});
      return;
    }
    const { db } = getFirebaseInstances();
    const unsubs = postIdKey.split(',').filter(Boolean).map((pid) =>
      onSnapshot(
        query(collection(db, 'communityPosts', pid, 'comments'), orderBy('createdAt', 'asc')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CommunityComment, 'id'>),
          }));
          setPostComments((prev) => ({ ...prev, [pid]: list }));
        },
        (err) => logDiagnostic('community.postComments', err)
      )
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [postIdKey]);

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

  const cascadeDeleteSubcollection = async (
    db: ReturnType<typeof getFirebaseInstances>['db'],
    parentCollection: string,
    parentId: string,
    subcollection: string
  ) => {
    const snap = await getDocs(collection(db, parentCollection, parentId, subcollection));
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    if (!(await orbitConfirm({ title: 'Delete Thread', message: 'Delete this thread and all its messages? (Admin / Moderator action)' }))) return;
    try {
      const { db } = getFirebaseInstances();
      await cascadeDeleteSubcollection(db, 'communityThreads', threadId, 'messages');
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
    } catch (err) {
      logDiagnostic('community.deleteMessage', err);
    }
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
    try {
      const { db } = getFirebaseInstances();
      await addDoc(collection(db, 'communityPosts', post.id, 'comments'), {
        authorUid: cloud.user.uid,
        authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile?.name || cloud.user.email?.split('@')[0] || 'User',
        isAdmin,
        isModerator: isModerator && !isAdmin,
        text: text.slice(0, 1000),
        createdAt: new Date().toISOString(),
      });
      setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reply.');
    }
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
    if (!(await orbitConfirm({ title: 'Delete Post', message: 'Delete this post and all replies permanently?' }))) return;
    try {
      const { db } = getFirebaseInstances();
      await cascadeDeleteSubcollection(db, 'communityPosts', postId, 'comments');
      await deleteDoc(doc(db, 'communityPosts', postId));
      showToast('Post deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete post.');
    }
  };
  return {
    activeThread,
    activeThreadId,
    authBusy,
    authEmail,
    authMessage,
    authMode,
    authPassword,
    body,
    canPost,
    chatText,
    cloud,
    commentDrafts,
    error,
    filterTab,
    filteredPosts,
    filteredThreads,
    handleAddComment,
    handleAdminUpdate,
    handleAssignModerator,
    handleCreatePost,
    handleCreateThread,
    handleDeleteMessage,
    handleDeletePost,
    handleDeleteThread,
    handleInlineAuthSubmit,
    handleInlineGoogleSignIn,
    handleInlinePasswordReset,
    handleInlineRefreshVerification,
    handleRevokeModerator,
    handleSendThreadMessage,
    handleToggleLockThread,
    handleToggleUpvote,
    isAdmin,
    isModerator,
    isPrimaryOwner,
    loading,
    moduleName,
    newThreadTitle,
    newThreadTopic,
    platform,
    postComments,
    postType,
    posts,
    profile,
    releaseDrafts,
    roleEmail,
    roleGrantType,
    roleName,
    rolesList,
    searchQuery,
    section,
    setActiveThreadId,
    setAuthEmail,
    setAuthMessage,
    setAuthMode,
    setAuthPassword,
    setBody,
    setChatText,
    setCommentDrafts,
    setFilterTab,
    setModuleName,
    setNewThreadTitle,
    setNewThreadTopic,
    setPlatform,
    setPostType,
    setReleaseDrafts,
    setRoleEmail,
    setRoleGrantType,
    setRoleName,
    setSearchQuery,
    setSection,
    setSeverity,
    setShowAuthCard,
    setTitle,
    severity,
    showAuthCard,
    showToast,
    submitting,
    threadMessages,
    threads,
    title,
    toast,
  };
}

export type CommunityAppController = ReturnType<typeof useCommunityApp>;
