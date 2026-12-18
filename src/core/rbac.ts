import { doc, getDoc } from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from './firebaseConfig';
import type { CloudSyncStatus } from './firebaseSync';

export const PERMANENT_ADMIN_EMAIL = 'vickykalam34@gmail.com';
export const PERMANENT_ADMIN_NAME = 'Vignesh R';

export type OrbitUserRole = 'admin' | 'moderator' | 'member' | 'local';

export interface RoleMeta {
  role: OrbitUserRole;
  label: string;
  shortLabel: string;
  badgeCls: string;
  description: string;
}

export const ROLE_META: Record<OrbitUserRole, RoleMeta> = {
  admin: {
    role: 'admin',
    label: 'Admin',
    shortLabel: 'Admin',
    badgeCls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    description: 'Full community administration, release scheduling, and RBAC role management.',
  },
  moderator: {
    role: 'moderator',
    label: 'Moderator',
    shortLabel: 'Mod',
    badgeCls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    description: 'Can lock/delete community threads, moderate messages, and triage bug reports.',
  },
  member: {
    role: 'member',
    label: 'Member',
    shortLabel: 'Member',
    badgeCls: 'bg-slate-500/20 text-slate-300 border-slate-500/35',
    description: 'Verified Orbit Cloud member — can create threads, chat, report bugs, and upvote.',
  },
  local: {
    role: 'local',
    label: 'Local User',
    shortLabel: 'Local',
    badgeCls: 'bg-white/8 text-slate-400 border-white/15',
    description: 'Offline local workspace — sign in with Orbit Cloud to unlock synced roles & posting.',
  },
};

const modRoleCache = new Map<string, boolean>();

/**
 * Strictly resolves RBAC role from verified Firebase Auth email + Firestore /communityRoles/{email}.
 * NEVER grants Admin or Moderator based on local profile name!
 */
export async function resolveOrbitUserRole(user: CloudSyncStatus['user']): Promise<OrbitUserRole> {
  if (!user || !user.email || !user.emailVerified) {
    return 'local';
  }
  const emailKey = user.email.trim().toLowerCase();
  if (emailKey === PERMANENT_ADMIN_EMAIL) {
    return 'admin';
  }
  if (!isFirebaseConfigured()) {
    return 'member';
  }
  if (modRoleCache.has(emailKey)) {
    return modRoleCache.get(emailKey) ? 'moderator' : 'member';
  }
  try {
    const { db } = getFirebaseInstances();
    const snap = await getDoc(doc(db, 'communityRoles', emailKey));
    const isMod = snap.exists() && snap.data()?.role === 'moderator';
    modRoleCache.set(emailKey, isMod);
    return isMod ? 'moderator' : 'member';
  } catch {
    return 'member';
  }
}

export function clearRoleCache(email?: string): void {
  if (email) modRoleCache.delete(email.trim().toLowerCase());
  else modRoleCache.clear();
}
