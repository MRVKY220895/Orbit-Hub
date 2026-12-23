import React, { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, getDocs, increment, onSnapshot, orderBy, query, setDoc, updateDoc, writeBatch, arrayUnion, arrayRemove } from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from '../../../core/firebaseConfig';
import { logDiagnostic } from '../../../core/diagnostics';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import { clearRoleCache, isPrimaryCloudAdmin, resolveOrbitUserRole } from '../../../core/rbac';
import type { OrbitUserRole } from '../../../core/rbac';
import { subscribePresenceAdmin, type PresenceRecord } from '../../../core/presence';
import { getCloudSyncStatus, subscribeCloudSyncStatus, signInWithEmail, signUpWithEmail, signInWithGoogleCloud, refreshAuthUser, requestPasswordReset } from '../../../core/firebaseSync';
import type { CloudSyncStatus } from '../../../core/firebaseSync';
import type { MicroAppProps } from '../../../core/types';
import {
  ADMIN_DISPLAY_NAME,
  ADMIN_EMAIL,
  type CommunityPost,
  type CommunityThread,
  type ThreadMessage,
  type CommunityRoleDoc,
  type CommunityPostType,
  type CommunityComment,
  type CommunityPostStatus,
  type CommunityShare,
  type CommunityShareComment,
  type CommunityShareKind,
  type CommunityShareMealPayload,
  type CommunityShareMediaPayload,
  type CommunityShareTripPayload,
  type CommunityShareTemplatePayload,
  type GameSuggestion,
} from './communityMeta';
import { cloneCommunityShareToProfile } from './communityClone';
import type { ShareComposerMode } from './CommunityShareModal';

export function useCommunityApp({ profile, onDataMutated }: MicroAppProps) {
  const [cloud, setCloud] = useState<CloudSyncStatus>(() => getCloudSyncStatus());
  const [section, setSection] = useState<'shares' | 'issues' | 'leaderboard' | 'threads' | 'admin' | 'roles'>('shares');
  const [shares, setShares] = useState<CommunityShare[]>([]);
  const [shareComments, setShareComments] = useState<Record<string, CommunityShareComment[]>>({});
  const [gameSuggestions, setGameSuggestions] = useState<GameSuggestion[]>([]);
  const [presenceRecords, setPresenceRecords] = useState<PresenceRecord[]>([]);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareModalMode, setShareModalMode] = useState<ShareComposerMode>('meal');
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
  const [activeCommentShareId, setActiveCommentShareId] = useState<string | null>(null);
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

  // Admin-only live subscription to /communityRoles and /presence
  useEffect(() => {
    if (!isAdmin || !isFirebaseConfigured()) {
      setRolesList([]);
      setPresenceRecords([]);
      return;
    }
    const { db } = getFirebaseInstances();
    const unsubRoles = onSnapshot(collection(db, 'communityRoles'), (snap) => {
      setRolesList(snap.docs.map((d) => d.data() as CommunityRoleDoc));
    });
    const unsubPresence = subscribePresenceAdmin(isAdmin, setPresenceRecords);
    return () => {
      unsubRoles();
      unsubPresence();
    };
  }, [isAdmin]);

  // Live subscription to /communityShares and /gameSuggestions
  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    const { db } = getFirebaseInstances();
    const unsubShares = onSnapshot(
      query(collection(db, 'communityShares'), orderBy('createdAt', 'desc')),
      (snap) => {
        setShares(
          snap.docs.map((d) => {
            const raw = d.data() as Partial<CommunityShare>;
            return {
              id: d.id,
              kind: raw.kind || 'tip',
              title: raw.title || '',
              body: raw.body || '',
              authorUid: raw.authorUid || '',
              authorName: raw.authorName || 'Orbit User',
              authorIsAdmin: Boolean(raw.authorIsAdmin),
              likerUids: Array.isArray(raw.likerUids) ? raw.likerUids : [],
              unlikerUids: Array.isArray(raw.unlikerUids) ? raw.unlikerUids : [],
              saverUids: Array.isArray(raw.saverUids) ? raw.saverUids : [],
              commentCount: Number(raw.commentCount || 0),
              mealPayload: raw.mealPayload,
              mediaPayload: raw.mediaPayload,
              tripPayload: raw.tripPayload,
              templatePayload: raw.templatePayload,
              createdAt: raw.createdAt || new Date().toISOString(),
              updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString(),
            };
          })
        );
      },
      (err) => logDiagnostic('community.sharesSnapshot', err)
    );
    const unsubGames = onSnapshot(
      query(collection(db, 'gameSuggestions'), orderBy('createdAt', 'desc')),
      (snap) => {
        setGameSuggestions(
          snap.docs.map((d) => {
            const raw = d.data() as Partial<GameSuggestion>;
            return {
              id: d.id,
              title: raw.title || '',
              category: raw.category || 'Puzzle',
              authorUid: raw.authorUid || '',
              authorName: raw.authorName || 'Orbit User',
              likerUids: Array.isArray(raw.likerUids) ? raw.likerUids : [],
              unlikerUids: Array.isArray(raw.unlikerUids) ? raw.unlikerUids : [],
              createdAt: raw.createdAt || new Date().toISOString(),
              updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString(),
            };
          })
        );
      },
      (err) => logDiagnostic('community.gameSuggestionsSnapshot', err)
    );
    return () => {
      unsubShares();
      unsubGames();
    };
  }, []);

  // On-demand single listener for /communityShares/{id}/comments (eliminates N+1 live listeners!)
  useEffect(() => {
    if (!activeCommentShareId || !isFirebaseConfigured()) return;
    const { db } = getFirebaseInstances();
    const unsub = onSnapshot(
      query(
        collection(db, 'communityShares', activeCommentShareId, 'comments'),
        orderBy('createdAt', 'asc')
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CommunityShareComment, 'id'>),
        }));
        setShareComments((prev) => ({ ...prev, [activeCommentShareId]: list }));
      },
      (err) => logDiagnostic('community.shareComments', err)
    );
    return () => unsub();
  }, [activeCommentShareId]);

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

  // Fetch /communityPosts subcollection comments only when Issues tab is open (one-shot parallel, zero N+1 persistent listeners!)
  const postIdKey = useMemo(() => posts.map((p) => p.id).join(','), [posts]);
  useEffect(() => {
    if (section !== 'issues' || !postIdKey || !isFirebaseConfigured()) return;
    let cancelled = false;
    const { db } = getFirebaseInstances();
    const ids = postIdKey.split(',').filter(Boolean);
    Promise.all(
      ids.map(async (pid) => {
        try {
          const snap = await getDocs(
            query(collection(db, 'communityPosts', pid, 'comments'), orderBy('createdAt', 'asc'))
          );
          return [
            pid,
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityComment, 'id'>) })),
          ] as const;
        } catch (err) {
          logDiagnostic('community.postComments', err);
          return null;
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      setPostComments((prev) => {
        const next = { ...prev };
        for (const e of entries) {
          if (e) next[e[0]] = e[1];
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [section, postIdKey]);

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
    const uid = cloud.user.uid;
    const prevVotes = post.upvoterUids || [];
    const hasVoted = prevVotes.includes(uid);
    const nextVotes = hasVoted ? prevVotes.filter((id) => id !== uid) : [...prevVotes, uid];
    // Optimistic UI update — instant feedback before server responds
    setPosts((curr) =>
      curr.map((p) => (p.id === post.id ? { ...p, upvoterUids: nextVotes } : p))
    );
    try {
      const { db } = getFirebaseInstances();
      await updateDoc(doc(db, 'communityPosts', post.id), {
        upvoterUids: hasVoted ? arrayRemove(uid) : arrayUnion(uid),
      });
    } catch (err) {
      setPosts((curr) =>
        curr.map((p) => (p.id === post.id ? { ...p, upvoterUids: prevVotes } : p))
      );
      setError(err instanceof Error ? err.message : 'Failed to update vote.');
    }
  };

  const handleAddComment = async (post: CommunityPost) => {
    if (!canPost || !cloud.user) return;
    const text = (commentDrafts[post.id] || '').trim();
    if (!text) return;
    const tempId = `opt_${Date.now()}`;
    const optimisticComment: CommunityComment = {
      id: tempId,
      authorUid: cloud.user.uid,
      authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile?.name || cloud.user.email?.split('@')[0] || 'User',
      isAdmin,
      isModerator: isModerator && !isAdmin,
      text: text.slice(0, 1000),
      createdAt: new Date().toISOString(),
    };
    setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
    setPostComments((prev) => ({
      ...prev,
      [post.id]: [...(prev[post.id] || []), optimisticComment],
    }));
    try {
      const { db } = getFirebaseInstances();
      const ref = await addDoc(collection(db, 'communityPosts', post.id, 'comments'), {
        authorUid: optimisticComment.authorUid,
        authorName: optimisticComment.authorName,
        isAdmin: optimisticComment.isAdmin,
        isModerator: optimisticComment.isModerator,
        text: optimisticComment.text,
        createdAt: optimisticComment.createdAt,
      });
      setPostComments((prev) => ({
        ...prev,
        [post.id]: (prev[post.id] || []).map((c) => (c.id === tempId ? { ...c, id: ref.id } : c)),
      }));
    } catch (err) {
      setPostComments((prev) => ({
        ...prev,
        [post.id]: (prev[post.id] || []).filter((c) => c.id !== tempId),
      }));
      setCommentDrafts((prev) => ({ ...prev, [post.id]: text }));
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

  // ---- Useful Shares & Game Suggestions Handlers ----
  const openShareModal = (mode: ShareComposerMode = 'meal') => {
    if (!canPost) {
      setShowAuthCard(true);
      showToast('Sign in to share with the community.');
      return;
    }
    setShareModalMode(mode);
    setShareModalOpen(true);
  };

  const handleSubmitShare = async (payload: {
    kind: CommunityShareKind;
    title: string;
    body: string;
    mealPayload?: CommunityShareMealPayload;
    mediaPayload?: CommunityShareMediaPayload;
    tripPayload?: CommunityShareTripPayload;
    templatePayload?: CommunityShareTemplatePayload;
  }) => {
    if (!canPost || !cloud.user) return;
    const { db } = getFirebaseInstances();
    const nowIso = new Date().toISOString();
    const docData: Record<string, unknown> = {
      kind: payload.kind,
      title: payload.title.slice(0, 140),
      body: payload.body.slice(0, 1200),
      authorUid: cloud.user.uid,
      authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile.name || cloud.user.displayName || 'Orbit User',
      authorIsAdmin: isAdmin,
      likerUids: [cloud.user.uid],
      unlikerUids: [],
      saverUids: [],
      commentCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    if (payload.mealPayload) docData.mealPayload = payload.mealPayload;
    if (payload.mediaPayload) docData.mediaPayload = payload.mediaPayload;
    if (payload.tripPayload) docData.tripPayload = payload.tripPayload;
    if (payload.templatePayload) docData.templatePayload = payload.templatePayload;
    await addDoc(collection(db, 'communityShares'), docData);
    setSection('shares');
    showToast('Shared with the community.');
  };

  const handleToggleShareVote = async (share: CommunityShare, dir: 'like' | 'unlike') => {
    if (!canPost || !cloud.user) {
      setShowAuthCard(true);
      showToast('Sign in to vote.');
      return;
    }
    const uid = cloud.user.uid;
    const hasLike = share.likerUids.includes(uid);
    const hasUnlike = share.unlikerUids.includes(uid);
    const prevLikes = share.likerUids;
    const prevUnlikes = share.unlikerUids;
    const nextLikes =
      dir === 'like'
        ? hasLike
          ? prevLikes.filter((id) => id !== uid)
          : [...prevLikes, uid]
        : !hasUnlike && hasLike
        ? prevLikes.filter((id) => id !== uid)
        : prevLikes;
    const nextUnlikes =
      dir === 'unlike'
        ? hasUnlike
          ? prevUnlikes.filter((id) => id !== uid)
          : [...prevUnlikes, uid]
        : !hasLike && hasUnlike
        ? prevUnlikes.filter((id) => id !== uid)
        : prevUnlikes;
    // Optimistic UI update
    setShares((curr) =>
      curr.map((s) =>
        s.id === share.id ? { ...s, likerUids: nextLikes, unlikerUids: nextUnlikes } : s
      )
    );
    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (dir === 'like') {
      updates.likerUids = hasLike ? arrayRemove(uid) : arrayUnion(uid);
      if (!hasLike && hasUnlike) updates.unlikerUids = arrayRemove(uid);
    } else {
      updates.unlikerUids = hasUnlike ? arrayRemove(uid) : arrayUnion(uid);
      if (!hasUnlike && hasLike) updates.likerUids = arrayRemove(uid);
    }
    try {
      const { db } = getFirebaseInstances();
      await updateDoc(doc(db, 'communityShares', share.id), updates);
    } catch (err) {
      setShares((curr) =>
        curr.map((s) =>
          s.id === share.id ? { ...s, likerUids: prevLikes, unlikerUids: prevUnlikes } : s
        )
      );
      showToast('Vote failed — reverted.');
      logDiagnostic('community.shareVote', err);
    }
  };

  const handleToggleShareSave = async (share: CommunityShare) => {
    if (!canPost || !cloud.user) {
      setShowAuthCard(true);
      showToast('Sign in to bookmark shares.');
      return;
    }
    const uid = cloud.user.uid;
    const saved = share.saverUids.includes(uid);
    const prevSavers = share.saverUids;
    const nextSavers = saved ? prevSavers.filter((id) => id !== uid) : [...prevSavers, uid];
    // Optimistic UI update
    setShares((curr) =>
      curr.map((s) => (s.id === share.id ? { ...s, saverUids: nextSavers } : s))
    );
    showToast(saved ? 'Removed from saved.' : 'Bookmarked.');
    try {
      const { db } = getFirebaseInstances();
      await updateDoc(doc(db, 'communityShares', share.id), {
        saverUids: saved ? arrayRemove(uid) : arrayUnion(uid),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setShares((curr) =>
        curr.map((s) => (s.id === share.id ? { ...s, saverUids: prevSavers } : s))
      );
      showToast('Bookmark failed — reverted.');
      logDiagnostic('community.shareSave', err);
    }
  };

  const handleAddShareComment = async (shareId: string, text: string) => {
    if (!canPost || !cloud.user || !text.trim()) return;
    const nowIso = new Date().toISOString();
    const tempId = `opt_${Date.now()}`;
    const commentObj: CommunityShareComment = {
      id: tempId,
      authorUid: cloud.user.uid,
      authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile.name || cloud.user.displayName || 'Orbit User',
      isAdmin,
      text: text.trim().slice(0, 800),
      createdAt: nowIso,
    };
    setShareComments((prev) => ({
      ...prev,
      [shareId]: [...(prev[shareId] || []), commentObj],
    }));
    setShares((curr) =>
      curr.map((s) =>
        s.id === shareId ? { ...s, commentCount: (s.commentCount || 0) + 1 } : s
      )
    );
    try {
      const { db } = getFirebaseInstances();
      await addDoc(collection(db, 'communityShares', shareId, 'comments'), {
        authorUid: commentObj.authorUid,
        authorName: commentObj.authorName,
        isAdmin: commentObj.isAdmin,
        text: commentObj.text,
        createdAt: commentObj.createdAt,
      });
      await updateDoc(doc(db, 'communityShares', shareId), {
        commentCount: increment(1),
        updatedAt: nowIso,
      });
    } catch (err) {
      setShareComments((prev) => ({
        ...prev,
        [shareId]: (prev[shareId] || []).filter((c) => c.id !== tempId),
      }));
      setShares((curr) =>
        curr.map((s) =>
          s.id === shareId ? { ...s, commentCount: Math.max(0, (s.commentCount || 1) - 1) } : s
        )
      );
      showToast('Comment failed — reverted.');
      logDiagnostic('community.shareCommentAdd', err);
    }
  };

  const handleCloneShare = async (share: CommunityShare) => {
    try {
      const res = await cloneCommunityShareToProfile(profile.id, share);
      onDataMutated();
      showToast(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save item.');
    }
  };

  const handleDeleteShare = async (shareId: string) => {
    if (!(await orbitConfirm({ title: 'Delete share?', message: 'Remove this community share and its comments permanently?', tone: 'danger' }))) return;
    try {
      const { db } = getFirebaseInstances();
      await cascadeDeleteSubcollection(db, 'communityShares', shareId, 'comments');
      await deleteDoc(doc(db, 'communityShares', shareId));
      showToast('Share deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete share.');
    }
  };

  const handleSubmitGame = async (gameTitle: string, category: string) => {
    if (!canPost || !cloud.user) return;
    const { db } = getFirebaseInstances();
    const nowIso = new Date().toISOString();
    await addDoc(collection(db, 'gameSuggestions'), {
      title: gameTitle.slice(0, 100),
      category: category.slice(0, 32),
      authorUid: cloud.user.uid,
      authorName: isAdmin ? ADMIN_DISPLAY_NAME : profile.name || cloud.user.displayName || 'Orbit User',
      likerUids: [cloud.user.uid],
      unlikerUids: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    setSection('leaderboard');
    showToast('Game suggestion posted!');
  };

  const handleToggleGameVote = async (game: GameSuggestion, dir: 'like' | 'unlike') => {
    if (!canPost || !cloud.user) {
      setShowAuthCard(true);
      showToast('Sign in to vote.');
      return;
    }
    const uid = cloud.user.uid;
    const hasLike = game.likerUids.includes(uid);
    const hasUnlike = game.unlikerUids.includes(uid);
    const prevLikes = game.likerUids;
    const prevUnlikes = game.unlikerUids;
    const nextLikes =
      dir === 'like'
        ? hasLike
          ? prevLikes.filter((id) => id !== uid)
          : [...prevLikes, uid]
        : !hasUnlike && hasLike
        ? prevLikes.filter((id) => id !== uid)
        : prevLikes;
    const nextUnlikes =
      dir === 'unlike'
        ? hasUnlike
          ? prevUnlikes.filter((id) => id !== uid)
          : [...prevUnlikes, uid]
        : !hasLike && hasUnlike
        ? prevUnlikes.filter((id) => id !== uid)
        : prevUnlikes;
    // Optimistic UI update
    setGameSuggestions((curr) =>
      curr.map((g) =>
        g.id === game.id ? { ...g, likerUids: nextLikes, unlikerUids: nextUnlikes } : g
      )
    );
    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (dir === 'like') {
      updates.likerUids = hasLike ? arrayRemove(uid) : arrayUnion(uid);
      if (!hasLike && hasUnlike) updates.unlikerUids = arrayRemove(uid);
    } else {
      updates.unlikerUids = hasUnlike ? arrayRemove(uid) : arrayUnion(uid);
      if (!hasUnlike && hasLike) updates.likerUids = arrayRemove(uid);
    }
    try {
      const { db } = getFirebaseInstances();
      await updateDoc(doc(db, 'gameSuggestions', game.id), updates);
    } catch (err) {
      setGameSuggestions((curr) =>
        curr.map((g) =>
          g.id === game.id ? { ...g, likerUids: prevLikes, unlikerUids: prevUnlikes } : g
        )
      );
      showToast('Vote failed — reverted.');
      logDiagnostic('community.gameVote', err);
    }
  };

  const handleDeleteGame = async (gameId: string) => {
    try {
      const { db } = getFirebaseInstances();
      await deleteDoc(doc(db, 'gameSuggestions', gameId));
      showToast('Removed suggestion.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove suggestion.');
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
    gameSuggestions,
    handleAddComment,
    handleAddShareComment,
    handleAdminUpdate,
    handleAssignModerator,
    handleCloneShare,
    handleCreatePost,
    handleCreateThread,
    handleDeleteGame,
    handleDeleteMessage,
    handleDeletePost,
    handleDeleteShare,
    handleDeleteThread,
    handleInlineAuthSubmit,
    handleInlineGoogleSignIn,
    handleInlinePasswordReset,
    handleInlineRefreshVerification,
    handleRevokeModerator,
    handleSendThreadMessage,
    handleSubmitGame,
    handleSubmitShare,
    handleToggleGameVote,
    handleToggleLockThread,
    handleToggleShareSave,
    handleToggleShareVote,
    handleToggleUpvote,
    isAdmin,
    isModerator,
    isPrimaryOwner,
    loading,
    moduleName,
    newThreadTitle,
    newThreadTopic,
    openShareModal,
    platform,
    postComments,
    postType,
    posts,
    presenceRecords,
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
    setActiveCommentShareId,
    setSeverity,
    setShareModalOpen,
    setShowAuthCard,
    setTitle,
    severity,
    shareComments,
    shareModalMode,
    shareModalOpen,
    shares,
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
