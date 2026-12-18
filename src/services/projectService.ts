import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { getCatalogItem } from '../models/deviceCatalog';
import {
  createDefaultPrinterConfig,
  createDefaultServerServices,
  generateId,
} from '../models/deviceFactory';
import type { CctvTopologyState } from '../types/cctv';
import type { LanguageCode } from '../types/academy';
import type {
  NetLabProject,
  NetworkDevice,
  ProjectRevision,
  ProjectShareEntry,
  ProjectType,
  TopologyState,
} from '../types/network';
import {
  classifyFirebaseError,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeForFirestore,
  timestampToMillis,
  waitForAuthenticatedUser,
} from './firebase';

const LOCAL_PROJECTS_KEY = 'prasatek_netlab_guest_projects_v1';
const AUTOSAVE_PREFIX = 'prasatek_netlab_autosave_v1_';
const CURRENT_SCHEMA_VERSION = 2;

const inFlightCloudSaves = new Map<string, Promise<NetLabProject>>();

// ---------- Backward Compatibility Normalizer ----------

export function normalizeTopology(topology: TopologyState): TopologyState {
  const devices: NetworkDevice[] = (topology.devices || []).map((d) => {
    const cat = getCatalogItem(d.type);
    const normalized: NetworkDevice = {
      ...d,
      model: d.model || cat.model,
      category: d.category || cat.category,
      powerOn: typeof d.powerOn === 'boolean' ? d.powerOn : true,
      defaultGateway: typeof d.defaultGateway === 'string' ? d.defaultGateway : '',
      staticRoutes: Array.isArray(d.staticRoutes) ? d.staticRoutes : [],
      macTable: Array.isArray(d.macTable) ? d.macTable : [],
      arpTable: Array.isArray(d.arpTable) ? d.arpTable : [],
      interfaces: (d.interfaces || []).map((iface) => ({
        ...iface,
        medium: iface.medium || 'ethernet',
        vlanMode: iface.vlanMode ?? (iface.isL3 ? undefined : 'access'),
        accessVlan: iface.accessVlan ?? (iface.isL3 ? undefined : 1),
        trunkAllowedVlans: iface.trunkAllowedVlans ?? (iface.isL3 ? undefined : [1, 10, 20, 30]),
      })),
    };

    if (normalized.type === 'server') {
      const defaults = createDefaultServerServices();
      if (!normalized.serverServices) {
        normalized.serverServices = defaults;
      } else {
        normalized.serverServices = {
          ...normalized.serverServices,
          http: {
            ...normalized.serverServices.http,
            httpsEnabled: normalized.serverServices.http.httpsEnabled ?? true,
            httpsPort: normalized.serverServices.http.httpsPort ?? 443,
          },
          fileShare: normalized.serverServices.fileShare || defaults.fileShare,
        };
      }
    }
    if (
      (normalized.type === 'printer' || normalized.type === 'network-printer') &&
      !normalized.printerConfig
    ) {
      normalized.printerConfig = createDefaultPrinterConfig();
    }
    if (
      (normalized.type === 'switch-l2' || normalized.type === 'switch-l3') &&
      !normalized.vlans
    ) {
      normalized.vlans = [
        { id: 1, name: 'default' },
        { id: 10, name: 'Engineering' },
        { id: 20, name: 'Sales' },
      ];
    }

    return normalized;
  });

  return {
    devices,
    connections: (topology.connections || []).map((c) => ({
      ...c,
      cableType: c.cableType || 'straight-through',
    })),
    groups: Array.isArray(topology.groups) ? topology.groups : [],
  };
}

export function normalizeCctvTopology(cctv?: CctvTopologyState): CctvTopologyState {
  if (!cctv) {
    return { systemMode: 'ip', devices: [], connections: [] };
  }
  return {
    systemMode: cctv.systemMode || 'ip',
    devices: Array.isArray(cctv.devices) ? cctv.devices : [],
    connections: Array.isArray(cctv.connections) ? cctv.connections : [],
  };
}

export function normalizeProject(project: NetLabProject): NetLabProject {
  const id = project.id || project.projectId || generateId('proj');
  const projectType: ProjectType = project.projectType === 'cctv' ? 'cctv' : 'network';
  const topology = normalizeTopology(
    project.topology || {
      devices: (project as unknown as { devices?: NetworkDevice[] }).devices || [],
      connections: (project as unknown as { connections?: TopologyState['connections'] }).connections || [],
      groups: [],
    }
  );
  const cctvTopology =
    projectType === 'cctv' || project.cctvTopology
      ? normalizeCctvTopology(project.cctvTopology)
      : undefined;

  return {
    ...project,
    id,
    projectId: id,
    projectType,
    createdAt: timestampToMillis(project.createdAt, Date.now()),
    updatedAt: timestampToMillis(project.updatedAt, Date.now()),
    topology,
    ...(cctvTopology ? { cctvTopology } : {}),
    simulationSettings: project.simulationSettings || {
      mode: 'realtime',
      speed: 1,
      gridSnap: true,
    },
    shareAccess: project.shareAccess || 'private',
    sharedWith: Array.isArray(project.sharedWith) ? project.sharedWith : [],
    revisions: Array.isArray(project.revisions) ? project.revisions : [],
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
}

/**
 * Builds the sanitized Firestore document payload with all required schema fields
 * and serverTimestamp() handling. No undefined properties are retained.
 */
export function buildCloudProjectDocument(
  uid: string,
  project: NetLabProject,
  revisionSummary = 'Saved cloud topology snapshot',
  isNewDocument = false
): {
  clientSnapshot: NetLabProject;
  firestorePayload: Record<string, unknown>;
} {
  const normalized = normalizeProject(project);
  const now = Date.now();
  const ownerId = normalized.ownerId || uid;
  const revisions = appendRevision(normalized, revisionSummary);

  const clientSnapshot: NetLabProject = {
    ...normalized,
    projectId: normalized.id,
    storageType: 'cloud',
    ownerId,
    updatedAt: now,
    revisions,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };

  const firestorePayload = sanitizeForFirestore({
    ...clientSnapshot,
    projectId: clientSnapshot.id,
    devices: clientSnapshot.topology.devices,
    connections: clientSnapshot.topology.connections,
    createdAt: isNewDocument ? serverTimestamp() : clientSnapshot.createdAt,
    updatedAt: serverTimestamp(),
  });

  return { clientSnapshot, firestorePayload };
}

// ---------- Local Guest Storage & Auto-Save ----------

export function loadGuestProjects(): NetLabProject[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
      .map(normalizeProject)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

function writeGuestProjects(projects: NetLabProject[]): void {
  localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(projects));
}

function appendRevision(project: NetLabProject, summary: string): ProjectRevision[] {
  const isCctv = project.projectType === 'cctv' && project.cctvTopology;
  const rev: ProjectRevision = {
    id: generateId('rev'),
    timestamp: Date.now(),
    summary,
    deviceCount: isCctv
      ? project.cctvTopology!.devices.length
      : project.topology.devices.length,
    connectionCount: isCctv
      ? project.cctvTopology!.connections.length
      : project.topology.connections.length,
  };
  return [rev, ...(project.revisions || [])].slice(0, 20);
}

export function saveGuestProject(
  project: NetLabProject,
  revisionSummary = 'Saved topology snapshot'
): NetLabProject {
  const projects = loadGuestProjects();
  const normalized = normalizeProject(project);
  const updated: NetLabProject = {
    ...normalized,
    projectId: normalized.id,
    storageType: 'local',
    updatedAt: Date.now(),
    revisions: appendRevision(normalized, revisionSummary),
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
  const idx = projects.findIndex((p) => p.id === updated.id);
  if (idx >= 0) {
    projects[idx] = updated;
  } else {
    projects.unshift(updated);
  }
  writeGuestProjects(projects);
  return updated;
}

export function deleteGuestProject(projectId: string): void {
  const projects = loadGuestProjects().filter((p) => p.id !== projectId);
  writeGuestProjects(projects);
  clearAutoSaveDraft(projectId);
}

export function saveAutoSaveDraft(
  projectId: string,
  topology: TopologyState,
  cctvTopology?: CctvTopologyState
): void {
  try {
    localStorage.setItem(
      `${AUTOSAVE_PREFIX}${projectId}`,
      JSON.stringify({ updatedAt: Date.now(), topology, cctvTopology })
    );
  } catch {
    // Ignore storage quota errors during background autosave
  }
}

export function loadAutoSaveDraft(
  projectId: string
): { updatedAt: number; topology: TopologyState; cctvTopology?: CctvTopologyState } | null {
  try {
    const raw = localStorage.getItem(`${AUTOSAVE_PREFIX}${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.topology) return null;
    return {
      updatedAt: parsed.updatedAt || 0,
      topology: normalizeTopology(parsed.topology),
      cctvTopology: parsed.cctvTopology
        ? normalizeCctvTopology(parsed.cctvTopology)
        : undefined,
    };
  } catch {
    return null;
  }
}

export function clearAutoSaveDraft(projectId: string): void {
  try {
    localStorage.removeItem(`${AUTOSAVE_PREFIX}${projectId}`);
  } catch {
    // Ignore
  }
}

// ---------- Cloud Firestore Storage & Collaboration ----------

function userProjectsCol(uid: string) {
  return collection(db, 'users', uid, 'projects');
}

function sharedProjectsCol() {
  return collection(db, 'sharedProjects');
}

async function syncUserProjectCount(uid: string): Promise<void> {
  try {
    const snap = await getDocs(userProjectsCol(uid));
    await setDoc(
      doc(db, 'users', uid),
      sanitizeForFirestore({
        uid,
        projectCount: snap.size,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
  } catch {
    // Non-fatal metadata update
  }
}

export interface GuestMigrationItemStatus {
  localProjectId: string;
  projectName: string;
  status: 'pending' | 'uploading' | 'verifying' | 'migrated' | 'failed';
  cloudProjectId?: string;
  error?: string;
}

export interface GuestMigrationBatchResult {
  migrated: NetLabProject[];
  failed: Array<{ localProjectId: string; projectName: string; error: string }>;
}

export async function loadCloudProjects(uid: string): Promise<NetLabProject[]> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}/projects`;
  try {
    const q = query(userProjectsCol(uid), orderBy('updatedAt', 'desc'));
    const snapshot = await getDocs(q);
    const results: NetLabProject[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as NetLabProject;
      if (data && (data.id || data.projectId || docSnap.id)) {
        results.push(
          normalizeProject({
            ...data,
            id: data.id || data.projectId || docSnap.id,
            storageType: 'cloud',
            ownerId: data.ownerId || uid,
          })
        );
      }
    });
    results.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return results;
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadCloudProjectById(
  uid: string,
  projectId: string
): Promise<NetLabProject | null> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}/projects/${projectId}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'projects', projectId));
    if (!snap.exists()) return null;
    const data = snap.data() as NetLabProject;
    return normalizeProject({
      ...data,
      id: data.id || snap.id,
      storageType: 'cloud',
      ownerId: data.ownerId || uid,
    });
  } catch (err) {
    throw handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function loadSharedWithMeProjects(userEmail: string): Promise<NetLabProject[]> {
  if (!userEmail) return [];
  await waitForAuthenticatedUser();
  try {
    const q = query(
      sharedProjectsCol(),
      where('sharedWithEmails', 'array-contains', userEmail.toLowerCase())
    );
    const snapshot = await getDocs(q);
    const results: NetLabProject[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as NetLabProject;
      if (data && (data.id || docSnap.id) && data.topology) {
        results.push(normalizeProject({ ...data, storageType: 'cloud' }));
      }
    });
    return results;
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, 'sharedProjects');
  }
}

export async function saveCloudProject(
  uid: string,
  project: NetLabProject,
  revisionSummary = 'Saved cloud topology snapshot',
  isNewDocument = false
): Promise<NetLabProject> {
  const authed = await waitForAuthenticatedUser(project.ownerId || uid);
  const effectiveUid = project.ownerId || authed.uid;
  const projectKey = `${effectiveUid}:${project.id}`;
  // Serialize overlapping saves for the same project document
  const previous = inFlightCloudSaves.get(projectKey);
  const executeSave = async (): Promise<NetLabProject> => {
    const { clientSnapshot, firestorePayload } = buildCloudProjectDocument(
      effectiveUid,
      project,
      revisionSummary,
      isNewDocument
    );
    const ownerId = clientSnapshot.ownerId || effectiveUid;
    const path = `users/${ownerId}/projects/${clientSnapshot.id}`;
    const ref = doc(db, 'users', ownerId, 'projects', clientSnapshot.id);

    try {
      await setDoc(ref, firestorePayload, { merge: true });

      if (clientSnapshot.shareAccess && clientSnapshot.shareAccess !== 'private') {
        const sharedRef = doc(db, 'sharedProjects', clientSnapshot.id);
        await setDoc(
          sharedRef,
          sanitizeForFirestore({
            ...firestorePayload,
            sharedWithEmails: (clientSnapshot.sharedWith || []).map((s) =>
              s.email.toLowerCase()
            ),
          }),
          { merge: true }
        ).catch(() => {
          // Do not fail primary owner save if collaboration mirror is restricted
        });
      }

      clearAutoSaveDraft(clientSnapshot.id);
      if (ownerId === authed.uid) {
        syncUserProjectCount(ownerId).catch(() => {});
      }
      return clientSnapshot;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const chainedPromise = previous
    ? previous.catch(() => undefined).then(executeSave)
    : executeSave();

  inFlightCloudSaves.set(projectKey, chainedPromise);
  try {
    return await chainedPromise;
  } finally {
    if (inFlightCloudSaves.get(projectKey) === chainedPromise) {
      inFlightCloudSaves.delete(projectKey);
    }
  }
}

export async function updateProjectSharing(
  uid: string,
  project: NetLabProject,
  shareAccess: 'private' | 'view' | 'edit',
  sharedWith: ProjectShareEntry[]
): Promise<NetLabProject> {
  await waitForAuthenticatedUser(uid);
  if (project.ownerId && project.ownerId !== uid) {
    throw new Error('Only the project owner can modify sharing permissions.');
  }
  const updated: NetLabProject = {
    ...normalizeProject(project),
    shareAccess,
    sharedWith,
    updatedAt: Date.now(),
  };
  const path = `users/${uid}/projects/${updated.id}`;
  try {
    const ref = doc(db, 'users', uid, 'projects', updated.id);
    await setDoc(
      ref,
      sanitizeForFirestore({
        ...updated,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );

    const sharedRef = doc(db, 'sharedProjects', updated.id);
    if (shareAccess === 'private' && sharedWith.length === 0) {
      await deleteDoc(sharedRef).catch(() => {});
    } else {
      await setDoc(
        sharedRef,
        sanitizeForFirestore({
          ...updated,
          updatedAt: serverTimestamp(),
          sharedWithEmails: sharedWith.map((s) => s.email.toLowerCase()),
        }),
        { merge: true }
      );
    }
    return updated;
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeToSharedProject(
  projectId: string,
  onUpdate: (project: NetLabProject) => void,
  onError?: (err: Error) => void
): () => void {
  const ref = doc(db, 'sharedProjects', projectId);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onUpdate(normalizeProject(snap.data() as NetLabProject));
      }
    },
    (err) => {
      if (onError) onError(handleFirestoreError(err, OperationType.GET, `sharedProjects/${projectId}`));
    }
  );
}

export async function deleteCloudProject(uid: string, projectId: string): Promise<void> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}/projects/${projectId}`;
  try {
    const ref = doc(db, 'users', uid, 'projects', projectId);
    await deleteDoc(ref);
    await deleteDoc(doc(db, 'sharedProjects', projectId)).catch(() => {});
    clearAutoSaveDraft(projectId);
    syncUserProjectCount(uid).catch(() => {});
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Computes a deterministic cloud project ID for a local guest project so retries
 * never create duplicate cloud documents in Firestore.
 */
export function getDeterministicMigratedId(localProjectId: string): string {
  const safe = localProjectId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return safe.startsWith('mig_') ? safe : `mig_${safe}`;
}

export async function transferGuestProjectsToCloud(
  uid: string,
  ownerEmail?: string,
  projectIds?: string[],
  onProgress?: (item: GuestMigrationItemStatus) => void,
  lang: LanguageCode = 'en'
): Promise<GuestMigrationBatchResult> {
  await waitForAuthenticatedUser(uid);
  const guestProjects = loadGuestProjects();
  const toTransfer = projectIds
    ? guestProjects.filter((p) => projectIds.includes(p.id))
    : guestProjects;

  const existingCloud = await loadCloudProjects(uid).catch(() => [] as NetLabProject[]);
  const existingById = new Map(existingCloud.map((p) => [p.id, p]));

  const migrated: NetLabProject[] = [];
  const failed: Array<{ localProjectId: string; projectName: string; error: string }> = [];

  for (const proj of toTransfer) {
    const deterministicId = getDeterministicMigratedId(proj.id);

    onProgress?.({
      localProjectId: proj.id,
      projectName: proj.name,
      status: 'uploading',
      cloudProjectId: deterministicId,
    });

    try {
      // Prevent duplicates: if this exact deterministic cloud ID already exists, verify & reuse it
      if (existingById.has(deterministicId)) {
        const existing = existingById.get(deterministicId)!;
        onProgress?.({
          localProjectId: proj.id,
          projectName: proj.name,
          status: 'migrated',
          cloudProjectId: existing.id,
        });
        migrated.push(existing);
        deleteGuestProject(proj.id);
        continue;
      }

      const cloudCopy: NetLabProject = {
        ...proj,
        id: deterministicId,
        projectId: deterministicId,
        storageType: 'cloud',
        ownerId: uid,
        ownerEmail: ownerEmail || undefined,
        updatedAt: Date.now(),
      };

      const saved = await saveCloudProject(uid, cloudCopy, 'Transferred from Guest Mode', true);

      // Verify uploaded document exists on Firestore server before removing local copy
      onProgress?.({
        localProjectId: proj.id,
        projectName: proj.name,
        status: 'verifying',
        cloudProjectId: saved.id,
      });

      const cloudRef = doc(db, 'users', uid, 'projects', saved.id);
      let verifiedExists = false;
      try {
        const serverSnap = await getDocFromServer(cloudRef);
        verifiedExists = serverSnap.exists();
      } catch {
        const cachedSnap = await getDoc(cloudRef);
        verifiedExists = cachedSnap.exists();
      }

      if (!verifiedExists) {
        throw new Error(
          lang === 'si'
            ? 'Cloud Firestore තුළ ලේඛනය සත්‍යාපනය කිරීම අසාර්ථක විය.'
            : 'Cloud upload could not be verified on Firestore server. Local copy preserved.'
        );
      }

      // Only delete local guest copy AFTER verified cloud persistence
      deleteGuestProject(proj.id);
      migrated.push(saved);

      onProgress?.({
        localProjectId: proj.id,
        projectName: proj.name,
        status: 'migrated',
        cloudProjectId: saved.id,
      });
    } catch (err) {
      const msg = classifyFirebaseError(err, lang, `users/${uid}/projects/${deterministicId}`);
      failed.push({
        localProjectId: proj.id,
        projectName: proj.name,
        error: msg,
      });
      onProgress?.({
        localProjectId: proj.id,
        projectName: proj.name,
        status: 'failed',
        cloudProjectId: deterministicId,
        error: msg,
      });
    }
  }

  if (migrated.length > 0) {
    await syncUserProjectCount(uid).catch(() => {});
  }

  return { migrated, failed };
}

// ---------- Project Factory ----------

export function createNewProject(
  name: string,
  description: string,
  topology: TopologyState,
  storageType: 'local' | 'cloud',
  ownerId?: string,
  ownerEmail?: string,
  projectType: ProjectType = 'network',
  cctvTopology?: CctvTopologyState
): NetLabProject {
  const now = Date.now();
  const id = generateId('proj');
  const devCount =
    projectType === 'cctv' && cctvTopology ? cctvTopology.devices.length : topology.devices.length;
  const connCount =
    projectType === 'cctv' && cctvTopology
      ? cctvTopology.connections.length
      : topology.connections.length;

  return normalizeProject({
    id,
    projectId: id,
    projectType,
    name: name.trim() || (projectType === 'cctv' ? 'Untitled CCTV System' : 'Untitled Network'),
    description: description.trim(),
    storageType,
    ownerId,
    ownerEmail,
    shareAccess: 'private',
    sharedWith: [],
    revisions: [
      {
        id: generateId('rev'),
        timestamp: now,
        summary: 'Project created',
        deviceCount: devCount,
        connectionCount: connCount,
      },
    ],
    createdAt: now,
    updatedAt: now,
    topology,
    ...(cctvTopology ? { cctvTopology } : {}),
    simulationSettings: {
      mode: 'realtime',
      speed: 1,
      gridSnap: true,
    },
    schemaVersion: CURRENT_SCHEMA_VERSION,
  });
}

// ---------- JSON, SVG & PNG Export ----------

export function exportProjectToJson(project: NetLabProject): void {
  const payload = {
    application: 'PrasaTek NetLab',
    vendor: 'PrasaTek System Solutions',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    project: {
      projectType: project.projectType || 'network',
      name: project.name,
      description: project.description,
      topology: project.topology,
      ...(project.cctvTopology ? { cctvTopology: project.cctvTopology } : {}),
      simulationSettings: project.simulationSettings,
    },
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  triggerDownload(blob, `${sanitizeFilename(project.name)}.netlab.json`);
}

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'netlab-project'
  );
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildTopologySvgString(project: NetLabProject): string {
  if (project.projectType === 'cctv' && project.cctvTopology) {
    const { devices, connections } = project.cctvTopology;
    const nodeW = 132;
    const nodeH = 88;
    let minX = 0;
    let minY = 0;
    let maxX = 920;
    let maxY = 580;

    if (devices.length > 0) {
      minX = Math.min(...devices.map((d) => d.x)) - 60;
      minY = Math.min(...devices.map((d) => d.y)) - 60;
      maxX = Math.max(...devices.map((d) => d.x + nodeW)) + 60;
      maxY = Math.max(...devices.map((d) => d.y + nodeH)) + 60;
    }

    const width = Math.max(420, maxX - minX);
    const height = Math.max(320, maxY - minY);
    const lines: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}">`,
      `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#090D16" />`,
      `<text x="${minX + 18}" y="${minY + 26}" fill="#38BDF8" font-family="sans-serif" font-size="13" font-weight="600">${escapeXml(
        project.name
      )} — PrasaTek NetLab CCTV Lab</text>`,
    ];

    for (const conn of connections) {
      const s = devices.find((d) => d.id === conn.sourceDeviceId);
      const t = devices.find((d) => d.id === conn.targetDeviceId);
      if (!s || !t) continue;
      const stroke =
        conn.cableType === 'bnc'
          ? '#F59E0B'
          : conn.cableType === 'ethernet-poe'
          ? '#06B6D4'
          : conn.cableType === 'hdmi-vga'
          ? '#A855F7'
          : conn.cableType === 'sata-storage'
          ? '#F97316'
          : '#10B981';
      lines.push(
        `<line x1="${s.x + nodeW / 2}" y1="${s.y + nodeH / 2}" x2="${t.x + nodeW / 2}" y2="${t.y + nodeH / 2}" stroke="${stroke}" stroke-width="2.4" />`
      );
    }

    for (const d of devices) {
      const sub =
        d.cameraConfig?.ipAddress ||
        d.recorderConfig?.ipAddress ||
        d.routerConfig?.lanIp ||
        d.model;
      lines.push(
        `<rect x="${d.x}" y="${d.y}" width="${nodeW}" height="${nodeH}" rx="10" fill="#111827" stroke="#334155" stroke-width="1.5" />`,
        `<text x="${d.x + nodeW / 2}" y="${d.y + 38}" text-anchor="middle" fill="#F1F5F9" font-family="sans-serif" font-size="12" font-weight="600">${escapeXml(
          d.name
        )}</text>`,
        `<text x="${d.x + nodeW / 2}" y="${d.y + 58}" text-anchor="middle" fill="#22D3EE" font-family="monospace" font-size="10">${escapeXml(
          sub
        )}</text>`
      );
    }

    lines.push('</svg>');
    return lines.join('\n');
  }

  const { devices, connections } = project.topology;
  const nodeW = 116;
  const nodeH = 78;

  let minX = 0;
  let minY = 0;
  let maxX = 900;
  let maxY = 560;

  if (devices.length > 0) {
    minX = Math.min(...devices.map((d) => d.x)) - 60;
    minY = Math.min(...devices.map((d) => d.y)) - 60;
    maxX = Math.max(...devices.map((d) => d.x + nodeW)) + 60;
    maxY = Math.max(...devices.map((d) => d.y + nodeH)) + 60;
  }

  const width = Math.max(400, maxX - minX);
  const height = Math.max(300, maxY - minY);

  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}">`,
    `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#090D16" />`,
    `<text x="${minX + 18}" y="${minY + 26}" fill="#94A3B8" font-family="sans-serif" font-size="13" font-weight="600">${escapeXml(
      project.name
    )} — PrasaTek NetLab</text>`,
  ];

  for (const conn of connections) {
    const s = devices.find((d) => d.id === conn.sourceDeviceId);
    const t = devices.find((d) => d.id === conn.targetDeviceId);
    if (!s || !t) continue;
    const x1 = s.x + nodeW / 2;
    const y1 = s.y + nodeH / 2;
    const x2 = t.x + nodeW / 2;
    const y2 = t.y + nodeH / 2;
    const stroke =
      conn.cableType === 'fiber'
        ? '#F59E0B'
        : conn.cableType === 'serial'
        ? '#EF4444'
        : conn.cableType === 'wireless'
        ? '#38BDF8'
        : '#10B981';
    const dash = conn.cableType === 'wireless' || conn.cableType === 'crossover' ? 'stroke-dasharray="6 4"' : '';
    lines.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="2.2" ${dash} />`
    );
  }

  for (const d of devices) {
    const primaryIp = d.interfaces.find((i) => i.isL3 && i.ipAddress)?.ipAddress || d.model;
    lines.push(
      `<rect x="${d.x}" y="${d.y}" width="${nodeW}" height="${nodeH}" rx="10" fill="#111827" stroke="#334155" stroke-width="1.5" />`,
      `<text x="${d.x + nodeW / 2}" y="${d.y + 34}" text-anchor="middle" fill="#F1F5F9" font-family="sans-serif" font-size="12" font-weight="600">${escapeXml(
        d.name
      )}</text>`,
      `<text x="${d.x + nodeW / 2}" y="${d.y + 54}" text-anchor="middle" fill="#38BDF8" font-family="monospace" font-size="10">${escapeXml(
        primaryIp
      )}</text>`
    );
  }

  lines.push('</svg>');
  return lines.join('\n');
}

export function exportTopologyAsSvg(project: NetLabProject): void {
  const svgStr = buildTopologySvgString(project);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(project.name)}.svg`);
}

export async function exportTopologyAsPng(project: NetLabProject): Promise<void> {
  const svgStr = buildTopologySvgString(project);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) {
          reject(new Error('Failed to render PNG'));
          return;
        }
        triggerDownload(pngBlob, `${sanitizeFilename(project.name)}.png`);
        resolve();
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize SVG topology'));
    };
    img.src = url;
  });
}

export function parseImportedProjectJson(
  rawText: string,
  storageType: 'local' | 'cloud',
  ownerId?: string,
  ownerEmail?: string
): NetLabProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file. Please select a valid PrasaTek NetLab export.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Project file structure is invalid.');
  }

  const obj = parsed as Record<string, unknown>;
  const candidate =
    obj.project && typeof obj.project === 'object'
      ? (obj.project as Record<string, unknown>)
      : obj;

  const importedType: ProjectType = candidate.projectType === 'cctv' ? 'cctv' : 'network';
  const importedCctv = candidate.cctvTopology as CctvTopologyState | undefined;

  if (importedType === 'cctv' && importedCctv && Array.isArray(importedCctv.devices)) {
    const name =
      typeof candidate.name === 'string' && candidate.name.trim()
        ? `${candidate.name.trim()} (Imported)`
        : 'Imported CCTV Topology';
    const description =
      typeof candidate.description === 'string' ? candidate.description : '';
    return createNewProject(
      name,
      description,
      { devices: [], connections: [], groups: [] },
      storageType,
      ownerId,
      ownerEmail,
      'cctv',
      normalizeCctvTopology(importedCctv)
    );
  }

  const topology = candidate.topology as TopologyState | undefined;
  if (
    !topology ||
    !Array.isArray(topology.devices) ||
    !Array.isArray(topology.connections)
  ) {
    throw new Error('Missing or invalid network topology data (devices/connections).');
  }

  const validDevices = topology.devices.filter(
    (d) =>
      d &&
      typeof d.id === 'string' &&
      typeof d.type === 'string' &&
      typeof d.name === 'string' &&
      typeof d.x === 'number' &&
      typeof d.y === 'number' &&
      Array.isArray(d.interfaces)
  );
  const validDeviceIds = new Set(validDevices.map((d) => d.id));
  const validConnections = topology.connections.filter(
    (c) =>
      c &&
      typeof c.id === 'string' &&
      validDeviceIds.has(c.sourceDeviceId) &&
      validDeviceIds.has(c.targetDeviceId)
  );

  const name =
    typeof candidate.name === 'string' && candidate.name.trim()
      ? `${candidate.name.trim()} (Imported)`
      : 'Imported Topology';
  const description =
    typeof candidate.description === 'string' ? candidate.description : '';

  return createNewProject(
    name,
    description,
    normalizeTopology({
      devices: validDevices,
      connections: validConnections,
      groups: Array.isArray(topology.groups) ? topology.groups : [],
    }),
    storageType,
    ownerId,
    ownerEmail,
    'network'
  );
}

export function formatFirestoreError(error: unknown, lang: LanguageCode = 'en'): string {
  return classifyFirebaseError(error, lang);
}
