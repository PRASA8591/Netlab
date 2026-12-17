import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { getCatalogItem } from '../models/deviceCatalog';
import {
  createDefaultPrinterConfig,
  createDefaultServerServices,
  generateId,
} from '../models/deviceFactory';
import type {
  NetLabProject,
  NetworkDevice,
  ProjectRevision,
  ProjectShareEntry,
  TopologyState,
} from '../types/network';
import { db } from './firebase';

const LOCAL_PROJECTS_KEY = 'prasatek_netlab_guest_projects_v1';
const AUTOSAVE_PREFIX = 'prasatek_netlab_autosave_v1_';
const CURRENT_SCHEMA_VERSION = 2;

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

    if (normalized.type === 'server' && !normalized.serverServices) {
      normalized.serverServices = createDefaultServerServices();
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

export function normalizeProject(project: NetLabProject): NetLabProject {
  return {
    ...project,
    topology: normalizeTopology(project.topology),
    shareAccess: project.shareAccess || 'private',
    sharedWith: Array.isArray(project.sharedWith) ? project.sharedWith : [],
    revisions: Array.isArray(project.revisions) ? project.revisions : [],
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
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
  const rev: ProjectRevision = {
    id: generateId('rev'),
    timestamp: Date.now(),
    summary,
    deviceCount: project.topology.devices.length,
    connectionCount: project.topology.connections.length,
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

export function saveAutoSaveDraft(projectId: string, topology: TopologyState): void {
  try {
    localStorage.setItem(
      `${AUTOSAVE_PREFIX}${projectId}`,
      JSON.stringify({ updatedAt: Date.now(), topology })
    );
  } catch {
    // Ignore storage quota errors during background autosave
  }
}

export function loadAutoSaveDraft(
  projectId: string
): { updatedAt: number; topology: TopologyState } | null {
  try {
    const raw = localStorage.getItem(`${AUTOSAVE_PREFIX}${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.topology) return null;
    return {
      updatedAt: parsed.updatedAt || 0,
      topology: normalizeTopology(parsed.topology),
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

export async function loadCloudProjects(uid: string): Promise<NetLabProject[]> {
  const q = query(userProjectsCol(uid), orderBy('updatedAt', 'desc'));
  const snapshot = await getDocs(q);
  const results: NetLabProject[] = [];
  snapshot.forEach((docSnap) => {
    const data = docSnap.data() as NetLabProject;
    if (data && data.id && data.topology) {
      results.push(normalizeProject({ ...data, storageType: 'cloud', ownerId: uid }));
    }
  });
  return results;
}

export async function loadSharedWithMeProjects(userEmail: string): Promise<NetLabProject[]> {
  if (!userEmail) return [];
  const q = query(
    sharedProjectsCol(),
    where('sharedWithEmails', 'array-contains', userEmail.toLowerCase())
  );
  const snapshot = await getDocs(q);
  const results: NetLabProject[] = [];
  snapshot.forEach((docSnap) => {
    const data = docSnap.data() as NetLabProject;
    if (data && data.id && data.topology) {
      results.push(normalizeProject({ ...data, storageType: 'cloud' }));
    }
  });
  return results;
}

export async function saveCloudProject(
  uid: string,
  project: NetLabProject,
  revisionSummary = 'Saved cloud topology snapshot'
): Promise<NetLabProject> {
  const normalized = normalizeProject(project);
  const updated: NetLabProject = {
    ...normalized,
    storageType: 'cloud',
    ownerId: normalized.ownerId || uid,
    updatedAt: Date.now(),
    revisions: appendRevision(normalized, revisionSummary),
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
  const ownerId = updated.ownerId || uid;
  const ref = doc(db, 'users', ownerId, 'projects', updated.id);
  await setDoc(ref, updated);

  // Sync shared mirror if sharing is active
  if (updated.shareAccess && updated.shareAccess !== 'private') {
    const sharedRef = doc(db, 'sharedProjects', updated.id);
    await setDoc(sharedRef, {
      ...updated,
      sharedWithEmails: (updated.sharedWith || []).map((s) => s.email.toLowerCase()),
    });
  }

  clearAutoSaveDraft(updated.id);
  return updated;
}

export async function updateProjectSharing(
  uid: string,
  project: NetLabProject,
  shareAccess: 'private' | 'view' | 'edit',
  sharedWith: ProjectShareEntry[]
): Promise<NetLabProject> {
  if (project.ownerId && project.ownerId !== uid) {
    throw new Error('Only the project owner can modify sharing permissions.');
  }
  const updated: NetLabProject = {
    ...project,
    shareAccess,
    sharedWith,
    updatedAt: Date.now(),
  };
  const ref = doc(db, 'users', uid, 'projects', updated.id);
  await setDoc(ref, updated);

  const sharedRef = doc(db, 'sharedProjects', updated.id);
  if (shareAccess === 'private' && sharedWith.length === 0) {
    await deleteDoc(sharedRef).catch(() => {});
  } else {
    await setDoc(sharedRef, {
      ...updated,
      sharedWithEmails: sharedWith.map((s) => s.email.toLowerCase()),
    });
  }
  return updated;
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
      if (onError) onError(err);
    }
  );
}

export async function deleteCloudProject(uid: string, projectId: string): Promise<void> {
  const ref = doc(db, 'users', uid, 'projects', projectId);
  await deleteDoc(ref);
  await deleteDoc(doc(db, 'sharedProjects', projectId)).catch(() => {});
  clearAutoSaveDraft(projectId);
}

export async function transferGuestProjectsToCloud(
  uid: string,
  ownerEmail?: string,
  projectIds?: string[]
): Promise<NetLabProject[]> {
  const guestProjects = loadGuestProjects();
  const toTransfer = projectIds
    ? guestProjects.filter((p) => projectIds.includes(p.id))
    : guestProjects;

  const transferred: NetLabProject[] = [];
  for (const proj of toTransfer) {
    const cloudCopy: NetLabProject = {
      ...proj,
      id: generateId('proj'),
      storageType: 'cloud',
      ownerId: uid,
      ownerEmail,
      updatedAt: Date.now(),
    };
    const saved = await saveCloudProject(uid, cloudCopy, 'Transferred from Guest Mode');
    transferred.push(saved);
    deleteGuestProject(proj.id);
  }
  return transferred;
}

// ---------- Project Factory ----------

export function createNewProject(
  name: string,
  description: string,
  topology: TopologyState,
  storageType: 'local' | 'cloud',
  ownerId?: string,
  ownerEmail?: string
): NetLabProject {
  const now = Date.now();
  return normalizeProject({
    id: generateId('proj'),
    name: name.trim() || 'Untitled Network',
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
        deviceCount: topology.devices.length,
        connectionCount: topology.connections.length,
      },
    ],
    createdAt: now,
    updatedAt: now,
    topology,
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
      name: project.name,
      description: project.description,
      topology: project.topology,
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
    ownerEmail
  );
}

export function formatFirestoreError(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return 'Cloud storage error occurred.';
  }
  const code = (error as { code?: string }).code || '';
  if (code === 'permission-denied') {
    return 'Firestore permission denied. Ensure Cloud Firestore security rules allow authenticated user access to /users/{uid}/projects.';
  }
  if (code === 'unavailable') {
    return 'Cloud Firestore is offline or unreachable. Changes remain auto-saved locally.';
  }
  return (error as { message?: string }).message || 'Failed to sync project with Cloud Firestore.';
}
