import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
  deleteDoc,
} from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from './firebaseConfig';
import { getCloudSyncStatus } from './firebaseSync';
import { logDiagnostic } from './diagnostics';

export type ArcadeGameId = 'snake' | 'tetris' | '2048' | 'memory';

export interface LeaderboardEntry {
  id: string;
  uid: string;
  displayName: string;
  gameId: ArcadeGameId;
  score: number;
  updatedAt: string;
}

export const ARCADE_GAME_LABELS: Record<ArcadeGameId, string> = {
  snake: 'Snake Xenzia',
  tetris: 'Tetris',
  '2048': '2048',
  memory: 'Memory Match',
};

const COLLECTION_NAME = 'arcadeLeaderboard';
const MAX_SCORE = 250_000;

/**
 * Publishes or updates the signed-in user's personal best on the Global Arcade Leaderboard.
 * Enforces 1 document per (gameId, uid) matching Firestore rules.
 */
export async function submitArcadeHighScore(
  gameId: ArcadeGameId,
  rawScore: number,
  profileName: string
): Promise<{ ok: boolean; reason?: string }> {
  const score = Math.floor(Number(rawScore));
  if (!Number.isFinite(score) || score < 10 || score > MAX_SCORE) {
    return { ok: false, reason: 'Score out of valid range.' };
  }
  if (!isFirebaseConfigured()) {
    return { ok: false, reason: 'Cloud not configured.' };
  }
  const cloud = getCloudSyncStatus();
  if (!cloud.user || !cloud.user.emailVerified) {
    return { ok: false, reason: 'Sign in with a verified email to publish globally.' };
  }

  try {
    const { db } = getFirebaseInstances();
    const uid = cloud.user.uid;
    const entryId = `${gameId}_${uid}`;
    const displayName = (profileName || cloud.user.displayName || cloud.user.email?.split('@')[0] || 'Player')
      .trim()
      .slice(0, 40);

    await setDoc(doc(db, COLLECTION_NAME, entryId), {
      uid,
      displayName,
      gameId,
      score,
      updatedAt: new Date().toISOString(),
    });
    return { ok: true };
  } catch (err) {
    logDiagnostic('arcadeLeaderboard.submit', err);
    return { ok: false, reason: err instanceof Error ? err.message : 'Upload failed.' };
  }
}

/**
 * Loads top 100 global leaderboard rows using server-side composite index (gameId + score DESC),
 * gracefully falling back to client sort if an index is still building in a fresh Firebase project.
 */
export async function fetchArcadeLeaderboard(
  gameId?: ArcadeGameId
): Promise<LeaderboardEntry[]> {
  if (!isFirebaseConfigured()) return [];
  try {
    const { db } = getFirebaseInstances();
    const ref = collection(db, COLLECTION_NAME);
    let snap;
    try {
      snap = gameId
        ? await getDocs(query(ref, where('gameId', '==', gameId), orderBy('score', 'desc'), limit(100)))
        : await getDocs(query(ref, orderBy('score', 'desc'), limit(100)));
    } catch {
      snap = gameId
        ? await getDocs(query(ref, where('gameId', '==', gameId)))
        : await getDocs(ref);
    }

    const rows: LeaderboardEntry[] = [];
    snap.forEach((d) => {
      const data = d.data() as Partial<LeaderboardEntry>;
      if (
        typeof data.uid === 'string' &&
        typeof data.displayName === 'string' &&
        typeof data.score === 'number' &&
        (data.gameId === 'snake' || data.gameId === 'tetris' || data.gameId === '2048' || data.gameId === 'memory')
      ) {
        rows.push({
          id: d.id,
          uid: data.uid,
          displayName: data.displayName,
          gameId: data.gameId,
          score: data.score,
          updatedAt: data.updatedAt || '',
        });
      }
    });
    return rows.sort((a, b) => b.score - a.score).slice(0, 100);
  } catch (err) {
    logDiagnostic('arcadeLeaderboard.fetch', err);
    return [];
  }
}

export async function deleteLeaderboardEntry(entryId: string): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const { db } = getFirebaseInstances();
  await deleteDoc(doc(db, COLLECTION_NAME, entryId));
}
