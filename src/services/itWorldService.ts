import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, sanitizeForFirestore } from './firebase';
import type {
  CareerJobProgress,
  ChallengeCompletionRecord,
  OfficeSaveScope,
  PublicLeaderboardEntry,
  VirtualOfficeProject,
} from '../types/itWorld';

const LS_OFFICE_KEY = 'prasatek_netlab_office_projects_v1';
const LS_OFFICE_RECOVERY_PREFIX = 'prasatek_netlab_office_recovery_v1_';
const LS_CHALLENGE_KEY = 'prasatek_netlab_challenges_v1';
const LS_CAREER_KEY = 'prasatek_netlab_career_v1';

export interface OfficeRecoveryDraft {
  projectId: string;
  project: VirtualOfficeProject;
  pendingScopes: OfficeSaveScope[];
  savedAt: number;
}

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
  clearOfficeRecoveryDraft(projectId);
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

export function mergeOfficeScopes(a: OfficeSaveScope[], b: OfficeSaveScope[]): OfficeSaveScope[] {
  const set = new Set<OfficeSaveScope>([...a, ...b]);
  if (set.has('full')) return ['full'];
  return Array.from(set);
}

/** Merges only the changed component scopes from incoming into base (never overwrites unrelated scopes). */
export function applyOfficeScopePatch(
  base: VirtualOfficeProject,
  incoming: VirtualOfficeProject,
  scopes: OfficeSaveScope[]
): VirtualOfficeProject {
  if (scopes.includes('full')) return incoming;
  let next: VirtualOfficeProject = { ...base };
  for (const sc of scopes) {
    if (sc === 'network') {
      next = { ...next, networkTopology: incoming.networkTopology };
    } else if (sc === 'cctv') {
      next = { ...next, cctvTopology: incoming.cctvTopology };
    } else if (sc === 'layout') {
      next = {
        ...next,
        floors: incoming.floors,
        serverRoom: incoming.serverRoom,
        rooms: incoming.rooms,
        equipment: incoming.equipment,
        pixelsPerMeter: incoming.pixelsPerMeter,
      };
    } else if (sc === 'equipment') {
      next = {
        ...next,
        equipment: incoming.equipment,
      };
    } else if (sc === 'metadata') {
      next = {
        ...next,
        name: incoming.name,
        description: incoming.description,
        infrastructureMode: incoming.infrastructureMode,
        cctvArchitecture: incoming.cctvArchitecture,
        vlanPlan: incoming.vlanPlan,
      };
    }
  }
  return next;
}

export function saveOfficeRecoveryDraft(
  project: VirtualOfficeProject,
  pendingScopes: OfficeSaveScope[]
): void {
  try {
    const existing = loadOfficeRecoveryDraft(project.id);
    const mergedScopes = existing
      ? mergeOfficeScopes(existing.pendingScopes, pendingScopes)
      : mergeOfficeScopes([], pendingScopes);
    const draft: OfficeRecoveryDraft = {
      projectId: project.id,
      project,
      pendingScopes: mergedScopes,
      savedAt: Date.now(),
    };
    localStorage.setItem(`${LS_OFFICE_RECOVERY_PREFIX}${project.id}`, JSON.stringify(draft));
  } catch {
    // Ignore storage quota warning
  }
}

export function loadOfficeRecoveryDraft(projectId: string): OfficeRecoveryDraft | null {
  try {
    const raw = localStorage.getItem(`${LS_OFFICE_RECOVERY_PREFIX}${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfficeRecoveryDraft;
    if (!parsed || !parsed.project || parsed.project.id !== projectId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearOfficeRecoveryDraft(projectId: string): void {
  try {
    localStorage.removeItem(`${LS_OFFICE_RECOVERY_PREFIX}${projectId}`);
  } catch {
    // Ignore storage error
  }
}

export function saveGuestOfficeProjectComponent(
  project: VirtualOfficeProject,
  scopes: OfficeSaveScope[] = ['full']
): VirtualOfficeProject {
  const now = Date.now();
  const all = loadGuestOfficeProjects();
  const existing = all.find((p) => p.id === project.id);
  const base = existing ? applyOfficeScopePatch(existing, project, scopes) : project;
  const nextVersion = Math.max(existing?.version || 0, project.version || 0) + 1;
  const updated: VirtualOfficeProject = {
    ...base,
    storageType: 'local',
    version: nextVersion,
    lastSavedAt: now,
    updatedAt: now,
  };
  const next = [updated, ...all.filter((p) => p.id !== updated.id)];
  try {
    localStorage.setItem(LS_OFFICE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota warning
  }
  return updated;
}

export async function saveCloudOfficeProject(
  uid: string,
  project: VirtualOfficeProject
): Promise<VirtualOfficeProject> {
  return saveCloudOfficeProjectComponent(uid, project, ['full']);
}

/**
 * Saves ONLY the specified component scopes to Firestore using updateDoc when the document
 * already exists (so saving CCTV never overwrites Network, saving Layout never overwrites
 * device configs, and stale drafts cannot silently overwrite a newer cloud version).
 */
export async function saveCloudOfficeProjectComponent(
  uid: string,
  project: VirtualOfficeProject,
  scopes: OfficeSaveScope[] = ['full']
): Promise<VirtualOfficeProject> {
  const now = Date.now();
  const ref = doc(db, 'users', uid, 'officeProjects', project.id);
  const snap = await getDoc(ref);
  const existingData = snap.exists() ? (snap.data() as VirtualOfficeProject) : null;

  // Guard against stale overwrites when another tab/device saved a newer revision
  const remoteVersion = typeof existingData?.version === 'number' ? existingData.version : 0;
  const localVersion = typeof project.version === 'number' ? project.version : 0;
  if (existingData && !scopes.includes('full') && remoteVersion > localVersion) {
    // Merge ONLY our changed scopes onto the newer remote snapshot instead of overwriting unrelated scopes
    const merged = applyOfficeScopePatch(existingData, project, scopes);
    const nextVersion = remoteVersion + 1;
    const patchPayload: Record<string, unknown> = {
      ownerId: uid,
      id: project.id,
      name: merged.name,
      storageType: 'cloud',
      version: nextVersion,
      lastSavedAt: now,
      updatedAt: now,
    };
    if (scopes.includes('network')) patchPayload.networkTopology = merged.networkTopology;
    if (scopes.includes('cctv')) patchPayload.cctvTopology = merged.cctvTopology;
    if (scopes.includes('layout')) {
      patchPayload.floors = merged.floors;
      patchPayload.serverRoom = merged.serverRoom;
      patchPayload.rooms = merged.rooms;
      patchPayload.equipment = merged.equipment;
      patchPayload.pixelsPerMeter = merged.pixelsPerMeter;
    } else if (scopes.includes('equipment')) {
      patchPayload.equipment = merged.equipment;
    }
    if (scopes.includes('metadata')) {
      patchPayload.name = merged.name;
      patchPayload.description = merged.description;
      patchPayload.infrastructureMode = merged.infrastructureMode;
      patchPayload.cctvArchitecture = merged.cctvArchitecture;
      patchPayload.vlanPlan = merged.vlanPlan;
    }
    await updateDoc(ref, sanitizeForFirestore(patchPayload));
    return {
      ...merged,
      ownerId: uid,
      storageType: 'cloud',
      version: nextVersion,
      lastSavedAt: now,
      updatedAt: now,
    };
  }

  const nextVersion = Math.max(remoteVersion, localVersion) + 1;
  const updated: VirtualOfficeProject = {
    ...project,
    ownerId: uid,
    storageType: 'cloud',
    version: nextVersion,
    lastSavedAt: now,
    updatedAt: now,
  };

  if (!existingData || scopes.includes('full')) {
    await setDoc(ref, sanitizeForFirestore(updated), { merge: true });
    return updated;
  }

  const patchPayload: Record<string, unknown> = {
    ownerId: uid,
    id: updated.id,
    name: updated.name,
    storageType: 'cloud',
    version: nextVersion,
    lastSavedAt: now,
    updatedAt: now,
  };
  if (scopes.includes('network')) patchPayload.networkTopology = updated.networkTopology;
  if (scopes.includes('cctv')) patchPayload.cctvTopology = updated.cctvTopology;
  if (scopes.includes('layout')) {
    patchPayload.floors = updated.floors;
    patchPayload.serverRoom = updated.serverRoom;
    patchPayload.rooms = updated.rooms;
    patchPayload.equipment = updated.equipment;
    patchPayload.pixelsPerMeter = updated.pixelsPerMeter;
  } else if (scopes.includes('equipment')) {
    patchPayload.equipment = updated.equipment;
  }
  if (scopes.includes('metadata')) {
    patchPayload.description = updated.description;
    patchPayload.infrastructureMode = updated.infrastructureMode;
    patchPayload.cctvArchitecture = updated.cctvArchitecture;
    patchPayload.vlanPlan = updated.vlanPlan;
  }
  await updateDoc(ref, sanitizeForFirestore(patchPayload));
  return updated;
}

export async function deleteCloudOfficeProject(uid: string, projectId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'officeProjects', projectId));
  clearOfficeRecoveryDraft(projectId);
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
