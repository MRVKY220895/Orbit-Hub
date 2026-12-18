import { doc, getDoc } from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from './firebaseConfig';
import type { CloudSyncStatus } from './firebaseSync';
import type { UserProfile } from './types';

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
    description: 'Standard Orbit user — can create threads, chat, report bugs, and upvote.',
  },
  local: {
    role: 'local',
    label: 'Local User',
    shortLabel: 'Local',
    badgeCls: 'bg-white/8 text-slate-400 border-white/15',
    description: 'Offline local workspace — sign in with Orbit Cloud to unlock synced roles & posting.',
  },
};

const cloudRoleCache = new Map<string, 'admin' | 'moderator' | 'member'>();

/**
 * True ONLY when the verified Firebase Auth account is the primary owner (vickykalam34@gmail.com).
 */
export function isPrimaryCloudAdmin(user: CloudSyncStatus['user']): boolean {
  return Boolean(user?.emailVerified && (user.email || '').trim().toLowerCase() === PERMANENT_ADMIN_EMAIL);
}

/**
 * Determines if a specific Orbit Profile has been explicitly configured/granted Admin role.
 * Newly created profiles ALWAYS have role: 'member' and NEVER inherit Admin automatically!
 */
export function isConfiguredAdminProfile(profile: UserProfile | null | undefined): boolean {
  if (!profile) return false;
  if (profile.role === 'admin') return true;
  if (profile.role === 'member' || profile.role === 'moderator') return false;
  // Legacy primary profile compatibility (before role field was added)
  if ((profile.email || '').trim().toLowerCase() === PERMANENT_ADMIN_EMAIL) return true;
  return profile.name.trim().toLowerCase() === PERMANENT_ADMIN_NAME.toLowerCase();
}

/**
 * Synchronous per-profile display role for profile lists (e.g. Switch Profile modal).
 */
export function getProfileEffectiveRole(
  profile: UserProfile,
  cloudUser: CloudSyncStatus['user'],
  cloudEmailRole?: 'admin' | 'moderator' | 'member'
): OrbitUserRole {
  if (!cloudUser || !cloudUser.email || !cloudUser.emailVerified) {
    return 'local';
  }
  const effectiveCloud =
    cloudEmailRole ||
    ((cloudUser.email || '').trim().toLowerCase() === PERMANENT_ADMIN_EMAIL ? 'admin' : 'member');

  if (effectiveCloud === 'admin') {
    if (isConfiguredAdminProfile(profile)) return 'admin';
    if (profile.role === 'moderator') return 'moderator';
    return 'member';
  }
  if (effectiveCloud === 'moderator') {
    if (profile.role === 'member') return 'member';
    return 'moderator';
  }
  return 'member';
}

/**
 * Strictly resolves RBAC role from BOTH:
 * 1) Verified Firebase Auth email + Firestore /communityRoles/{email}
 * 2) The specific active Orbit Profile's configured role
 * Newly created profiles NEVER inherit Admin access automatically!
 */
export async function resolveOrbitUserRole(
  user: CloudSyncStatus['user'],
  profile?: UserProfile | null
): Promise<OrbitUserRole> {
  if (!user || !user.email || !user.emailVerified) {
    return 'local';
  }
  const emailKey = user.email.trim().toLowerCase();
  let cloudRole: 'admin' | 'moderator' | 'member' = 'member';

  if (emailKey === PERMANENT_ADMIN_EMAIL) {
    cloudRole = 'admin';
  } else if (isFirebaseConfigured()) {
    if (cloudRoleCache.has(emailKey)) {
      cloudRole = cloudRoleCache.get(emailKey)!;
    } else {
      try {
        const { db } = getFirebaseInstances();
        const snap = await getDoc(doc(db, 'communityRoles', emailKey));
        const r = snap.exists() ? snap.data()?.role : 'member';
        cloudRole = r === 'admin' || r === 'moderator' ? r : 'member';
        cloudRoleCache.set(emailKey, cloudRole);
      } catch {
        cloudRole = 'member';
      }
    }
  }

  if (!profile) return cloudRole;
  return getProfileEffectiveRole(profile, user, cloudRole);
}

export function clearRoleCache(email?: string): void {
  if (email) cloudRoleCache.delete(email.trim().toLowerCase());
  else cloudRoleCache.clear();
}
