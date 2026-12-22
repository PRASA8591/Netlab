import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { db, sanitizeForFirestore } from './firebase';
import type {
  CareerJobProgress,
  ChallengeCompletionRecord,
  PublicLeaderboardEntry,
  VirtualOfficeProject,
} from '../types/itWorld';

const LS_OFFICE_KEY = 'prasatek_netlab_office_projects_v1';
const LS_CHALLENGE_KEY = 'prasatek_netlab_challenges_v1';
const LS_CAREER_KEY = 'prasatek_netlab_career_v1';

// ─── Virtual IT Office Persistence ───────────────────────────────

export function loadGuestOfficeProjects(): VirtualOfficeProject[] {
  try {
    const raw = localStorage.getItem(LS_OFFICE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestOfficeProject(project: VirtualOfficeProject): VirtualOfficeProject {
  const updated: VirtualOfficeProject = {
    ...project,
    storageType: 'local',
    updatedAt: Date.now(),
  };
  const all = loadGuestOfficeProjects().filter((p) => p.id !== updated.id);
  const next = [updated, ...all];
  try {
    localStorage.setItem(LS_OFFICE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota warning
  }
  return updated;
}

export function deleteGuestOfficeProject(projectId: string): void {
  const next = loadGuestOfficeProjects().filter((p) => p.id !== projectId);
  try {
    localStorage.setItem(LS_OFFICE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
}

export async function loadCloudOfficeProjects(uid: string): Promise<VirtualOfficeProject[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'officeProjects'));
  const items: VirtualOfficeProject[] = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data() as VirtualOfficeProject;
    if (d && d.id) items.push(d);
  });
  return items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function saveCloudOfficeProject(
  uid: string,
  project: VirtualOfficeProject
): Promise<VirtualOfficeProject> {
  const updated: VirtualOfficeProject = {
    ...project,
    ownerId: uid,
    storageType: 'cloud',
    updatedAt: Date.now(),
  };
  const clean = sanitizeForFirestore(updated);
  await setDoc(doc(db, 'users', uid, 'officeProjects', updated.id), clean, { merge: true });
  return updated;
}

export async function deleteCloudOfficeProject(uid: string, projectId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'officeProjects', projectId));
}

// ─── Network Challenge Progress Persistence ──────────────────────

export function loadGuestChallengeResults(): Record<string, ChallengeCompletionRecord> {
  try {
    const raw = localStorage.getItem(LS_CHALLENGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ChallengeCompletionRecord>) : {};
  } catch {
    return {};
  }
}

export function saveGuestChallengeResult(record: ChallengeCompletionRecord): void {
  const all = loadGuestChallengeResults();
  const prev = all[record.challengeId];
  all[record.challengeId] = {
    ...record,
    completed: Boolean(prev?.completed || record.completed),
    score: Math.max(prev?.score || 0, record.score),
    attempts: (prev?.attempts || 0) + 1,
  };
  try {
    localStorage.setItem(LS_CHALLENGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage error
  }
}

export async function loadCloudChallengeResults(
  uid: string
): Promise<Record<string, ChallengeCompletionRecord>> {
  const snap = await getDocs(collection(db, 'users', uid, 'challengeResults'));
  const map: Record<string, ChallengeCompletionRecord> = {};
  snap.forEach((docSnap) => {
    const d = docSnap.data() as ChallengeCompletionRecord;
    if (d && d.challengeId) map[d.challengeId] = d;
  });
  return map;
}

export async function saveCloudChallengeResult(
  uid: string,
  record: ChallengeCompletionRecord
): Promise<void> {
  await setDoc(
    doc(db, 'users', uid, 'challengeResults', record.challengeId),
    sanitizeForFirestore(record),
    { merge: true }
  );
}

// ─── Career Mode Job Progress Persistence ────────────────────────

export function loadGuestCareerProgress(): Record<string, CareerJobProgress> {
  try {
    const raw = localStorage.getItem(LS_CAREER_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CareerJobProgress>) : {};
  } catch {
    return {};
  }
}

export function saveGuestCareerProgress(record: CareerJobProgress): void {
  const all = loadGuestCareerProgress();
  const prev = all[record.jobId];
  all[record.jobId] = {
    ...record,
    status: prev?.status === 'completed' ? 'completed' : record.status,
    xpEarned: Math.max(prev?.xpEarned || 0, record.xpEarned),
  };
  try {
    localStorage.setItem(LS_CAREER_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage error
  }
}

export async function loadCloudCareerProgress(
  uid: string
): Promise<Record<string, CareerJobProgress>> {
  const snap = await getDocs(collection(db, 'users', uid, 'careerJobs'));
  const map: Record<string, CareerJobProgress> = {};
  snap.forEach((docSnap) => {
    const d = docSnap.data() as CareerJobProgress;
    if (d && d.jobId) map[d.jobId] = d;
  });
  return map;
}

export async function saveCloudCareerProgress(
  uid: string,
  record: CareerJobProgress
): Promise<void> {
  await setDoc(
    doc(db, 'users', uid, 'careerJobs', record.jobId),
    sanitizeForFirestore(record),
    { merge: true }
  );
}

// ─── Opt-In Public Leaderboard (PII-free) ────────────────────────

export async function publishLeaderboardEntry(entry: PublicLeaderboardEntry): Promise<void> {
  const safe: PublicLeaderboardEntry = {
    uid: entry.uid,
    displayName: entry.displayName.slice(0, 80) || 'NetLab Student',
    totalXp: Math.max(0, Math.round(entry.totalXp)),
    weeklyXp: Math.max(0, Math.round(entry.weeklyXp)),
    completedLessons: Math.max(0, entry.completedLessons),
    completedChallenges: Math.max(0, entry.completedChallenges),
    completedJobs: Math.max(0, entry.completedJobs),
    streakDays: Math.max(0, entry.streakDays),
    badgeCount: Math.max(0, entry.badgeCount),
    updatedAt: Date.now(),
  };
  await setDoc(doc(db, 'publicLeaderboard', entry.uid), sanitizeForFirestore(safe), {
    merge: true,
  });
}

export async function loadLeaderboard(
  mode: 'global' | 'weekly' = 'global',
  maxItems = 25
): Promise<PublicLeaderboardEntry[]> {
  const orderField = mode === 'weekly' ? 'weeklyXp' : 'totalXp';
  const q = query(
    collection(db, 'publicLeaderboard'),
    orderBy(orderField, 'desc'),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  const rows: PublicLeaderboardEntry[] = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data() as PublicLeaderboardEntry;
    if (d && d.uid) rows.push(d);
  });
  return rows;
}
