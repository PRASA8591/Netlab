import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  sanitizeForFirestore,
  waitForAuthenticatedUser,
} from './firebase';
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

export interface OfficeSaveContext {
  officeProjectId?: string;
  floorId?: string;
  departmentId?: string;
  workspaceType?: 'network' | 'cctv' | 'office';
  scopes?: OfficeSaveScope[];
}

const FIRESTORE_SAFE_DOC_BYTE_LIMIT = 1_000_000;
const inFlightOfficeSaves = new Map<string, Promise<VirtualOfficeProject>>();

function isValidFirestoreDocId(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed.length > 1500) return false;
  if (trimmed === '.' || trimmed === '..' || trimmed.includes('/')) return false;
  return true;
}

function measureUtf8Bytes(value: unknown): number {
  const json = JSON.stringify(value);
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(json).length;
  }
  return json.length;
}

/** Validates a sanitized payload has zero nested arrays, non-finite numbers, or functions. */
function findInvalidFirestoreValue(value: unknown, path = 'root'): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? null : `Non-finite number (${String(value)}) at ${path}`;
  }
  if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
    return `Unsupported value type (${typeof value}) at ${path}`;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const item = value[i];
      if (Array.isArray(item)) {
        return `Nested array is not supported by Firestore at ${path}[${i}]`;
      }
      const nestedErr = findInvalidFirestoreValue(item, `${path}[${i}]`);
      if (nestedErr) return nestedErr;
    }
    return null;
  }
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return null; // Preserve Firestore FieldValue / Date instances
    }
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof k === 'string' && k.includes('__')) {
        return `Reserved field name "${k}" at ${path}`;
      }
      const nestedErr = findInvalidFirestoreValue(v, `${path}.${k}`);
      if (nestedErr) return nestedErr;
    }
  }
  return null;
}

export function validateOfficeFirestorePayload(
  payload: Record<string, unknown>,
  targetPath: string
): Record<string, unknown> {
  const sanitized = sanitizeForFirestore(payload);
  const invalidReason = findInvalidFirestoreValue(sanitized);
  if (invalidReason) {
    throw Object.assign(new Error(invalidReason), {
      code: 'invalid-payload',
      path: targetPath,
    });
  }
  const bytes = measureUtf8Bytes(sanitized);
  if (bytes > FIRESTORE_SAFE_DOC_BYTE_LIMIT) {
    throw Object.assign(
      new Error(
        `Serialized size ${(bytes / 1024).toFixed(1)} KB exceeds Firestore's 1 MB document limit.`
      ),
      { code: 'document-too-large', path: targetPath }
    );
  }
  return sanitized;
}

function makeOfficeError(code: string, message: string): Error {
  return Object.assign(new Error(message), { code });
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
      next = { ...next, networkTopology: incoming.networkTopology, crossSystemLinks: incoming.crossSystemLinks ?? next.crossSystemLinks ?? [] };
    } else if (sc === 'cctv') {
      next = { ...next, cctvTopology: incoming.cctvTopology, crossSystemLinks: incoming.crossSystemLinks ?? next.crossSystemLinks ?? [] };
    } else if (sc === 'connections') {
      next = {
        ...next,
        networkTopology: incoming.networkTopology,
        cctvTopology: incoming.cctvTopology,
        crossSystemLinks: incoming.crossSystemLinks ?? [],
        structuralLinks: incoming.structuralLinks ?? next.structuralLinks ?? [],
      };
    } else if (sc === 'layout') {
      next = {
        ...next,
        floors: incoming.floors,
        serverRoom: incoming.serverRoom,
        rooms: incoming.rooms,
        equipment: incoming.equipment,
        pixelsPerMeter: incoming.pixelsPerMeter,
        structuralLinks: incoming.structuralLinks ?? next.structuralLinks ?? [],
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
  project: VirtualOfficeProject,
  context?: OfficeSaveContext
): Promise<VirtualOfficeProject> {
  return saveCloudOfficeProjectComponent(uid, project, ['full'], context);
}

/**
 * Saves ONLY the specified component scopes to Firestore using updateDoc when the document
 * already exists (so saving CCTV never overwrites Network, saving Layout never overwrites
 * device configs, and stale drafts cannot silently overwrite a newer cloud version).
 * Serializes concurrent writes per user/project and validates auth, IDs, payload & size.
 */
export async function saveCloudOfficeProjectComponent(
  uid: string,
  project: VirtualOfficeProject,
  scopes: OfficeSaveScope[] = ['full'],
  context?: OfficeSaveContext
): Promise<VirtualOfficeProject> {
  if (!isValidFirestoreDocId(project?.id)) {
    const err = makeOfficeError(
      'invalid-context',
      `Invalid office project ID "${String(project?.id || '')}".`
    );
    throw handleFirestoreError(err, OperationType.WRITE, `users/${uid}/officeProjects/${String(project?.id || '')}`, 'en', {
      operation: 'validateContext',
      officeProjectId: project?.id,
      floorId: context?.floorId,
      departmentId: context?.departmentId,
      workspaceType: context?.workspaceType || 'office',
      scopes,
    });
  }

  const safeName = typeof project.name === 'string' ? project.name.trim() : '';
  if (!safeName || safeName.length > 200) {
    const err = makeOfficeError(
      'invalid-payload',
      safeName
        ? `Project name must be 200 characters or fewer (got ${safeName.length}).`
        : 'Project name cannot be empty.'
    );
    throw handleFirestoreError(err, OperationType.WRITE, `users/${uid}/officeProjects/${project.id}`, 'en', {
      operation: 'validateMetadata',
      officeProjectId: project.id,
      floorId: context?.floorId,
      departmentId: context?.departmentId,
      workspaceType: context?.workspaceType || 'office',
      scopes,
    });
  }

  const saveKey = `${uid}:${project.id}`;
  const docPath = `users/${uid}/officeProjects/${project.id}`;
  const diagContext = {
    officeProjectId: context?.officeProjectId || project.id,
    floorId: context?.floorId,
    departmentId: context?.departmentId,
    workspaceType: context?.workspaceType || 'office',
    scopes,
  };

  const previous = inFlightOfficeSaves.get(saveKey);
  const executeSave = async (): Promise<VirtualOfficeProject> => {
    let failedOperation: 'authCheck' | 'getDoc' | 'validatePayload' | 'setDoc' | 'updateDoc' | 'getDocFromServer' =
      'authCheck';
    try {
      await waitForAuthenticatedUser(uid);

      const now = Date.now();
      const ref = doc(db, 'users', uid, 'officeProjects', project.id);

      failedOperation = 'getDoc';
      const snap = await getDoc(ref);
      const existingData = snap.exists() ? (snap.data() as VirtualOfficeProject) : null;

      if (existingData?.ownerId && existingData.ownerId !== uid) {
        throw makeOfficeError(
          'permission-denied',
          `Document owner mismatch (expected ${uid}, found ${existingData.ownerId}).`
        );
      }

      const remoteVersion = typeof existingData?.version === 'number' ? existingData.version : 0;
      const localVersion = typeof project.version === 'number' ? project.version : 0;

      // Build safe full document fallback in case the document does not yet exist on the server
      const buildFullDoc = (baseProj: VirtualOfficeProject, version: number): VirtualOfficeProject => ({
        ...baseProj,
        id: project.id,
        name: (baseProj.name || safeName).trim().slice(0, 200) || safeName,
        ownerId: uid,
        storageType: 'cloud',
        version,
        lastSavedAt: now,
        updatedAt: now,
      });

      const buildScopedPatch = (
        baseProj: VirtualOfficeProject,
        version: number
      ): Record<string, unknown> => {
        const patch: Record<string, unknown> = {
          ownerId: uid,
          id: project.id,
          name: (baseProj.name || safeName).trim().slice(0, 200) || safeName,
          storageType: 'cloud',
          version,
          lastSavedAt: now,
          updatedAt: now,
        };
        if (scopes.includes('network')) {
          patch.networkTopology = baseProj.networkTopology;
          patch.crossSystemLinks = baseProj.crossSystemLinks ?? [];
        }
        if (scopes.includes('cctv')) {
          patch.cctvTopology = baseProj.cctvTopology;
          patch.crossSystemLinks = baseProj.crossSystemLinks ?? [];
        }
        if (scopes.includes('connections')) {
          patch.networkTopology = baseProj.networkTopology;
          patch.cctvTopology = baseProj.cctvTopology;
          patch.crossSystemLinks = baseProj.crossSystemLinks ?? [];
          patch.structuralLinks = baseProj.structuralLinks ?? [];
        }
        if (scopes.includes('layout')) {
          patch.floors = baseProj.floors;
          patch.serverRoom = baseProj.serverRoom;
          patch.rooms = baseProj.rooms;
          patch.equipment = baseProj.equipment;
          patch.pixelsPerMeter = baseProj.pixelsPerMeter;
          patch.structuralLinks = baseProj.structuralLinks ?? [];
        } else if (scopes.includes('equipment')) {
          patch.equipment = baseProj.equipment;
        }
        if (scopes.includes('metadata')) {
          patch.description = baseProj.description;
          patch.infrastructureMode = baseProj.infrastructureMode;
          patch.cctvArchitecture = baseProj.cctvArchitecture;
          patch.vlanPlan = baseProj.vlanPlan;
        }
        return patch;
      };

      // Guard against stale overwrites when another tab/device saved a newer revision
      const isStaleRemoteMerge = Boolean(
        existingData && !scopes.includes('full') && remoteVersion > localVersion
      );
      const nextVersion = isStaleRemoteMerge
        ? remoteVersion + 1
        : Math.max(remoteVersion, localVersion) + 1;
      const targetDoc = isStaleRemoteMerge
        ? buildFullDoc(applyOfficeScopePatch(existingData!, project, scopes), nextVersion)
        : buildFullDoc(project, nextVersion);

      if (!existingData || scopes.includes('full')) {
        failedOperation = 'validatePayload';
        const cleanFull = validateOfficeFirestorePayload(
          targetDoc as unknown as Record<string, unknown>,
          docPath
        );
        failedOperation = 'setDoc';
        await setDoc(ref, cleanFull, { merge: true });
        return targetDoc;
      }

      failedOperation = 'validatePayload';
      const cleanPatch = validateOfficeFirestorePayload(
        buildScopedPatch(targetDoc, nextVersion),
        docPath
      );

      failedOperation = 'updateDoc';
      try {
        await updateDoc(ref, cleanPatch);
      } catch (updateErr) {
        const updateCode = ((updateErr as { code?: string })?.code || '').toLowerCase();
        // If local cache reported exists() but document is absent on server, create full doc safely
        if (updateCode === 'not-found') {
          failedOperation = 'getDocFromServer';
          const serverSnap = await getDocFromServer(ref).catch(() => null);
          if (!serverSnap || !serverSnap.exists()) {
            failedOperation = 'validatePayload';
            const cleanFull = validateOfficeFirestorePayload(
              targetDoc as unknown as Record<string, unknown>,
              docPath
            );
            failedOperation = 'setDoc';
            await setDoc(ref, cleanFull, { merge: true });
          } else {
            throw updateErr;
          }
        } else {
          throw updateErr;
        }
      }
      return targetDoc;
    } catch (err) {
      const opName: string = failedOperation;
      const opType =
        opName === 'getDoc' || opName === 'getDocFromServer'
          ? OperationType.GET
          : opName === 'updateDoc'
          ? OperationType.UPDATE
          : OperationType.WRITE;
      throw handleFirestoreError(err, opType, docPath, 'en', {
        ...diagContext,
        operation: opName,
      });
    }
  };

  const chainedPromise = previous
    ? previous.catch(() => undefined).then(executeSave)
    : executeSave();

  inFlightOfficeSaves.set(saveKey, chainedPromise);
  try {
    return await chainedPromise;
  } finally {
    if (inFlightOfficeSaves.get(saveKey) === chainedPromise) {
      inFlightOfficeSaves.delete(saveKey);
    }
  }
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
