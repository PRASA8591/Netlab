import { evaluateCctvSystem, validateCctvConnection } from './cctvEngine';
import { isSameSubnet, isValidIPv4, isValidSubnetMask } from './ipUtils';
import { evaluateConnectionStatus, simulatePing, validateCableConnection } from './simulationEngine';
import { createCctvDevice } from '../models/cctvCatalog';
import { createDevice } from '../models/deviceFactory';
import type { CctvCableType, CctvDevice, CctvDeviceType, CctvTopologyState } from '../types/cctv';
import type {
  CableType,
  DeviceType,
  NetworkDevice,
  TopologyState,
} from '../types/network';
import type {
  OfficeBuildingStats,
  OfficeCableScheduleRow,
  OfficeCctvArchitecture,
  OfficeDepartment,
  OfficeEquipmentKind,
  OfficeEquipmentPlacement,
  OfficeFloor,
  OfficeInfraDeviceType,
  OfficeInfrastructureMode,
  OfficeMeasurementUnit,
  OfficePlacementScope,
  OfficeRoom,
  OfficeRoomType,
  OfficeServerRoom,
  OfficeSimulatorContext,
  OfficeValidationIssue,
  OfficeWall,
  OfficeWallOpening,
  VirtualOfficeProject,
} from '../types/itWorld';

/** Canonical scale for shared department Layout, Network & CCTV coordinate space (40px = 1m, 20px snap = 0.5m) */
export const DEPT_PIXELS_PER_METER = 40;
export const DEFAULT_DEPT_WIDTH_METERS = 20;
export const DEFAULT_DEPT_HEIGHT_METERS = 15;
export const METERS_TO_FEET = 3.28084;

export function formatDeptMeasure(meters: number, unit: OfficeMeasurementUnit = 'm'): string {
  if (unit === 'ft') return `${(meters * METERS_TO_FEET).toFixed(1)} ft`;
  return `${Number.isInteger(meters) ? meters : meters.toFixed(1)} m`;
}

export function formatDeptArea(widthMeters: number, heightMeters: number, unit: OfficeMeasurementUnit = 'm'): string {
  const areaSqM = widthMeters * heightMeters;
  if (unit === 'ft') return `${Math.round(areaSqM * METERS_TO_FEET * METERS_TO_FEET)} ft²`;
  return `${Math.round(areaSqM)} m²`;
}

export function getDepartmentBoundaryPx(
  dept?: Pick<OfficeDepartment, 'widthMeters' | 'heightMeters' | 'measurementUnit'>,
  ppm = DEPT_PIXELS_PER_METER
): {
  widthMeters: number;
  heightMeters: number;
  widthPx: number;
  heightPx: number;
  unit: OfficeMeasurementUnit;
  ppm: number;
} {
  const widthMeters = Math.max(4, Math.min(120, dept?.widthMeters ?? DEFAULT_DEPT_WIDTH_METERS));
  const heightMeters = Math.max(4, Math.min(100, dept?.heightMeters ?? DEFAULT_DEPT_HEIGHT_METERS));
  const unit: OfficeMeasurementUnit = dept?.measurementUnit === 'ft' ? 'ft' : 'm';
  return {
    widthMeters,
    heightMeters,
    widthPx: Math.round(widthMeters * ppm),
    heightPx: Math.round(heightMeters * ppm),
    unit,
    ppm,
  };
}

export interface DepartmentOutOfBoundsReport {
  rooms: OfficeRoom[];
  walls: OfficeWall[];
  devices: OfficeEquipmentPlacement[];
  totalCount: number;
}

/** Detects rooms, walls, or equipment placed outside a department's configured physical boundary (never deletes them) */
export function findOutOfBoundsObjects(
  dept: OfficeDepartment,
  equipment: OfficeEquipmentPlacement[],
  ppm = DEPT_PIXELS_PER_METER
): DepartmentOutOfBoundsReport {
  const { widthPx, heightPx } = getDepartmentBoundaryPx(dept, ppm);
  const tol = 2;
  const rooms = (dept.rooms || []).filter(
    (rm) => rm.x < -tol || rm.y < -tol || rm.x + rm.width > widthPx + tol || rm.y + rm.height > heightPx + tol
  );
  const walls = (dept.walls || []).filter(
    (w) =>
      w.x1 < -tol ||
      w.y1 < -tol ||
      w.x2 < -tol ||
      w.y2 < -tol ||
      w.x1 > widthPx + tol ||
      w.y1 > heightPx + tol ||
      w.x2 > widthPx + tol ||
      w.y2 > heightPx + tol
  );
  const devices = equipment.filter(
    (e) =>
      e.scope === 'department' &&
      e.departmentId === dept.id &&
      (e.x < -tol || e.y < -tol || e.x > widthPx + tol || e.y > heightPx + tol)
  );
  return {
    rooms,
    walls,
    devices,
    totalCount: rooms.length + walls.length + devices.length,
  };
}

/** Updates a department's shared physical dimensions without silently deleting any rooms, walls, or devices */
export function updateDepartmentDimensions(
  project: VirtualOfficeProject,
  deptId: string,
  patch: {
    widthMeters?: number;
    heightMeters?: number;
    measurementUnit?: OfficeMeasurementUnit;
  }
): { project: VirtualOfficeProject; outOfBounds: DepartmentOutOfBoundsReport | null } {
  const norm = normalizeOfficeProject(project);
  let updatedDept: OfficeDepartment | null = null;
  const nextFloors = (norm.floors || []).map((fl) => ({
    ...fl,
    departments: fl.departments.map((d) => {
      if (d.id !== deptId) return d;
      const next: OfficeDepartment = {
        ...d,
        widthMeters:
          typeof patch.widthMeters === 'number'
            ? Math.max(4, Math.min(120, Number(patch.widthMeters.toFixed(1))))
            : d.widthMeters ?? DEFAULT_DEPT_WIDTH_METERS,
        heightMeters:
          typeof patch.heightMeters === 'number'
            ? Math.max(4, Math.min(100, Number(patch.heightMeters.toFixed(1))))
            : d.heightMeters ?? DEFAULT_DEPT_HEIGHT_METERS,
        measurementUnit: patch.measurementUnit ?? d.measurementUnit ?? 'm',
        walls: Array.isArray(d.walls) ? d.walls : [],
      };
      updatedDept = next;
      return next;
    }),
  }));

  const nextProject: VirtualOfficeProject = {
    ...norm,
    floors: nextFloors,
    updatedAt: Date.now(),
  };
  return {
    project: nextProject,
    outOfBounds: updatedDept ? findOutOfBoundsObjects(updatedDept, norm.equipment) : null,
  };
}

/** Wall CRUD helpers (all immutable, shared across Layout, Network & CCTV) */
export function addWallToDepartment(
  project: VirtualOfficeProject,
  deptId: string,
  wall: Omit<OfficeWall, 'id' | 'openings'> & { openings?: OfficeWallOpening[] }
): { project: VirtualOfficeProject; wall: OfficeWall } {
  const newWall: OfficeWall = {
    ...wall,
    id: uid('wall'),
    openings: wall.openings || [],
  };
  const nextFloors = (project.floors || []).map((fl) => ({
    ...fl,
    departments: fl.departments.map((d) =>
      d.id === deptId ? { ...d, walls: [...(d.walls || []), newWall] } : d
    ),
  }));
  return {
    project: { ...project, floors: nextFloors, updatedAt: Date.now() },
    wall: newWall,
  };
}

export function updateWallInDepartment(
  project: VirtualOfficeProject,
  deptId: string,
  wallId: string,
  patch: Partial<OfficeWall>
): VirtualOfficeProject {
  return {
    ...project,
    floors: (project.floors || []).map((fl) => ({
      ...fl,
      departments: fl.departments.map((d) =>
        d.id === deptId
          ? {
              ...d,
              walls: (d.walls || []).map((w) => (w.id === wallId ? { ...w, ...patch } : w)),
            }
          : d
      ),
    })),
    updatedAt: Date.now(),
  };
}

export function removeWallFromDepartment(
  project: VirtualOfficeProject,
  deptId: string,
  wallId: string
): VirtualOfficeProject {
  return {
    ...project,
    floors: (project.floors || []).map((fl) => ({
      ...fl,
      departments: fl.departments.map((d) =>
        d.id === deptId
          ? { ...d, walls: (d.walls || []).filter((w) => w.id !== wallId) }
          : d
      ),
    })),
    updatedAt: Date.now(),
  };
}

export function addOpeningToWall(
  project: VirtualOfficeProject,
  deptId: string,
  wallId: string,
  opening: Omit<OfficeWallOpening, 'id'>
): VirtualOfficeProject {
  const newOpening: OfficeWallOpening = { ...opening, id: uid('wop') };
  return {
    ...project,
    floors: (project.floors || []).map((fl) => ({
      ...fl,
      departments: fl.departments.map((d) =>
        d.id === deptId
          ? {
              ...d,
              walls: (d.walls || []).map((w) =>
                w.id === wallId ? { ...w, openings: [...w.openings, newOpening] } : w
              ),
            }
          : d
      ),
    })),
    updatedAt: Date.now(),
  };
}

export function removeOpeningFromWall(
  project: VirtualOfficeProject,
  deptId: string,
  wallId: string,
  openingId: string
): VirtualOfficeProject {
  return {
    ...project,
    floors: (project.floors || []).map((fl) => ({
      ...fl,
      departments: fl.departments.map((d) =>
        d.id === deptId
          ? {
              ...d,
              walls: (d.walls || []).map((w) =>
                w.id === wallId
                  ? { ...w, openings: w.openings.filter((o) => o.id !== openingId) }
                  : w
              ),
            }
          : d
      ),
    })),
    updatedAt: Date.now(),
  };
}

export const NETWORK_NODE_HALF_W = 56;
export const NETWORK_NODE_HALF_H = 38;
export const CCTV_NODE_HALF_W = 66;
export const CCTV_NODE_HALF_H = 44;

/**
 * Validates that an Office integration context maps to a real floor and department inside
 * the active VirtualOfficeProject. Returns null for invalid/missing/standalone contexts so
 * standalone simulators never display a floor plan.
 */
export function buildValidatedOfficeSimulatorContext(
  officeProject: VirtualOfficeProject | null | undefined,
  floorId: string | undefined,
  departmentId: string | undefined,
  workspaceType: 'network' | 'cctv'
): OfficeSimulatorContext | null {
  if (!officeProject || !floorId || !departmentId) return null;
  const norm = normalizeOfficeProject(officeProject);
  const floor = (norm.floors || []).find((f) => f.id === floorId);
  if (!floor) return null;
  const department = floor.departments.find((d) => d.id === departmentId);
  if (!department) return null;

  return {
    officeProjectId: norm.id,
    officeProjectName: norm.name,
    floorId: floor.id,
    floorName: floor.name,
    departmentId: department.id,
    departmentName: department.name,
    departmentCode: department.code,
    vlanId: department.vlanId,
    subnet: department.subnet,
    gateway: department.gateway,
    workspaceType,
    department: deepClone(department),
    pixelsPerMeter: DEPT_PIXELS_PER_METER,
  };
}

/**
 * Extracts ONLY the network devices and internal links belonging to one department, aligning
 * each TopologyCanvas node center directly onto its shared OfficeDepartmentCanvas (eq.x, eq.y) coordinate.
 */
export function extractDepartmentNetworkTopology(
  officeProject: VirtualOfficeProject,
  departmentId: string,
  nodeHalfW = NETWORK_NODE_HALF_W,
  nodeHalfH = NETWORK_NODE_HALF_H
): TopologyState {
  const norm = normalizeOfficeProject(officeProject);
  const deptEq = norm.equipment.filter(
    (e) =>
      e.kind === 'network' &&
      e.scope === 'department' &&
      e.departmentId === departmentId &&
      Boolean(e.deviceRefId)
  );
  const eqByRef = new Map<string, OfficeEquipmentPlacement>();
  for (const eq of deptEq) {
    if (eq.deviceRefId) eqByRef.set(eq.deviceRefId, eq);
  }
  const devices = norm.networkTopology.devices
    .filter((d) => eqByRef.has(d.id))
    .map((d) => {
      const eq = eqByRef.get(d.id)!;
      return {
        ...deepClone(d),
        x: Math.round(eq.x - nodeHalfW),
        y: Math.round(eq.y - nodeHalfH),
      };
    });
  const idSet = new Set(devices.map((d) => d.id));
  const connections = norm.networkTopology.connections
    .filter((c) => idSet.has(c.sourceDeviceId) && idSet.has(c.targetDeviceId))
    .map((c) => deepClone(c));
  const groups = (norm.networkTopology.groups || [])
    .filter((g) => devices.some((d) => d.groupId === g.id))
    .map((g) => deepClone(g));
  return { devices, connections, groups };
}

/**
 * Safely merges edits made inside the integrated department Network Simulator back into the
 * parent VirtualOfficeProject:
 *  - Updates/adds/deletes ONLY network devices belonging to `departmentId`.
 *  - Keeps equipment placements (center coords) in sync with Layout & CCTV views.
 *  - Never touches floors, rooms, walls, CCTV topology, server room, or other departments!
 */
export function mergeDepartmentNetworkIntoOffice(
  officeProject: VirtualOfficeProject,
  floorId: string,
  departmentId: string,
  nextDeptTopology: TopologyState,
  nodeHalfW = NETWORK_NODE_HALF_W,
  nodeHalfH = NETWORK_NODE_HALF_H
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(officeProject);
  const floor = (norm.floors || []).find((f) => f.id === floorId);
  const dept = floor?.departments.find((d) => d.id === departmentId);

  const prevDeptPlacements = norm.equipment.filter(
    (e) =>
      e.kind === 'network' &&
      e.scope === 'department' &&
      e.departmentId === departmentId &&
      Boolean(e.deviceRefId)
  );
  const prevDeptIds = new Set(prevDeptPlacements.map((e) => e.deviceRefId!));
  const prevPlacementByRef = new Map<string, OfficeEquipmentPlacement>();
  for (const p of prevDeptPlacements) {
    if (p.deviceRefId) prevPlacementByRef.set(p.deviceRefId, p);
  }

  const incomingIds = new Set(nextDeptTopology.devices.map((d) => d.id));
  const removedIds = new Set<string>();
  prevDeptIds.forEach((id) => {
    if (!incomingIds.has(id)) removedIds.add(id);
  });

  // Preserve all devices owned by other departments, floors, or server room
  const otherDevices = norm.networkTopology.devices.filter(
    (d) => !prevDeptIds.has(d.id) && !incomingIds.has(d.id)
  );
  const mergedDevices = [
    ...otherDevices,
    ...nextDeptTopology.devices.map((d) => deepClone(d)),
  ];

  // Preserve external/uplink & other-department connections; replace only links strictly inside this dept
  const preservedConns = norm.networkTopology.connections.filter((c) => {
    if (removedIds.has(c.sourceDeviceId) || removedIds.has(c.targetDeviceId)) return false;
    const srcInside = incomingIds.has(c.sourceDeviceId) || prevDeptIds.has(c.sourceDeviceId);
    const dstInside = incomingIds.has(c.targetDeviceId) || prevDeptIds.has(c.targetDeviceId);
    return !(srcInside && dstInside);
  });
  const mergedConnections = [
    ...preservedConns,
    ...nextDeptTopology.connections
      .filter((c) => incomingIds.has(c.sourceDeviceId) && incomingIds.has(c.targetDeviceId))
      .map((c) => deepClone(c)),
  ];

  // Merge groups preserving groups belonging to other departments
  const deptGroupIds = new Set(
    (nextDeptTopology.groups || []).map((g) => g.id)
  );
  const otherGroups = (norm.networkTopology.groups || []).filter(
    (g) => !deptGroupIds.has(g.id) && otherDevices.some((d) => d.groupId === g.id)
  );
  const mergedGroups = [
    ...otherGroups,
    ...(nextDeptTopology.groups || []).map((g) => deepClone(g)),
  ];

  // Sync equipment[] placements for this department's network devices (never touch CCTV/infra/other depts)
  const keptEquipment = norm.equipment.filter(
    (e) => !(e.kind === 'network' && e.scope === 'department' && e.departmentId === departmentId)
  );
  const updatedDeptEquipment: OfficeEquipmentPlacement[] = nextDeptTopology.devices.map((d) => {
    const existing = prevPlacementByRef.get(d.id);
    const cx = Math.round(d.x + nodeHalfW);
    const cy = Math.round(d.y + nodeHalfH);
    if (existing) {
      return {
        ...existing,
        label: d.name,
        deviceType: d.type,
        x: cx,
        y: cy,
      };
    }
    return {
      id: uid('eq'),
      kind: 'network',
      deviceRefId: d.id,
      label: d.name,
      deviceType: d.type,
      scope: 'department',
      floorId,
      departmentId,
      x: cx,
      y: cy,
      rotationDeg: 0,
      vlanId: dept?.vlanId,
    };
  });

  return {
    ...norm,
    equipment: [...keptEquipment, ...updatedDeptEquipment],
    networkTopology: {
      devices: mergedDevices,
      connections: mergedConnections,
      groups: mergedGroups,
    },
    updatedAt: Date.now(),
  };
}

/**
 * Extracts ONLY the CCTV devices and internal links belonging to one department, aligning
 * node centers and hydrating camera FOV / direction / range from OfficeEquipmentPlacement.
 */
export function extractDepartmentCctvTopology(
  officeProject: VirtualOfficeProject,
  departmentId: string,
  nodeHalfW = CCTV_NODE_HALF_W,
  nodeHalfH = CCTV_NODE_HALF_H
): CctvTopologyState {
  const norm = normalizeOfficeProject(officeProject);
  const deptEq = norm.equipment.filter(
    (e) =>
      e.kind === 'cctv' &&
      e.scope === 'department' &&
      e.departmentId === departmentId &&
      Boolean(e.deviceRefId)
  );
  const eqByRef = new Map<string, OfficeEquipmentPlacement>();
  for (const eq of deptEq) {
    if (eq.deviceRefId) eqByRef.set(eq.deviceRefId, eq);
  }
  const devices = norm.cctvTopology.devices
    .filter((d) => eqByRef.has(d.id))
    .map((d) => {
      const eq = eqByRef.get(d.id)!;
      const cloned = deepClone(d);
      cloned.x = Math.round(eq.x - nodeHalfW);
      cloned.y = Math.round(eq.y - nodeHalfH);
      if (cloned.cameraConfig) {
        cloned.cameraConfig.viewAngleDeg =
          eq.cameraAngleDeg ?? cloned.cameraConfig.viewAngleDeg ?? eq.rotationDeg ?? 35;
        cloned.cameraConfig.fovDeg =
          eq.fovDeg ?? cloned.cameraConfig.fovDeg ?? (cloned.type === 'ptz-camera' ? 95 : 82);
        cloned.cameraConfig.viewDistanceM =
          eq.rangeMeters ??
          cloned.cameraConfig.viewDistanceM ??
          (cloned.type === 'outdoor-camera' || cloned.type === 'ptz-camera' ? 18 : 11);
      }
      return cloned;
    });
  const idSet = new Set(devices.map((d) => d.id));
  const connections = norm.cctvTopology.connections
    .filter((c) => idSet.has(c.sourceDeviceId) && idSet.has(c.targetDeviceId))
    .map((c) => deepClone(c));
  return {
    systemMode: norm.cctvTopology.systemMode,
    devices,
    connections,
  };
}

/**
 * Safely merges edits made inside the integrated department CCTV Lab back into the parent
 * VirtualOfficeProject (updating coordinates, camera angle/FOV/range, and department CCTV links
 * without touching Network topology, physical layout, or any other department).
 */
export function mergeDepartmentCctvIntoOffice(
  officeProject: VirtualOfficeProject,
  floorId: string,
  departmentId: string,
  nextDeptCctv: CctvTopologyState,
  nodeHalfW = CCTV_NODE_HALF_W,
  nodeHalfH = CCTV_NODE_HALF_H
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(officeProject);
  const floor = (norm.floors || []).find((f) => f.id === floorId);
  const dept = floor?.departments.find((d) => d.id === departmentId);

  const prevDeptPlacements = norm.equipment.filter(
    (e) =>
      e.kind === 'cctv' &&
      e.scope === 'department' &&
      e.departmentId === departmentId &&
      Boolean(e.deviceRefId)
  );
  const prevDeptIds = new Set(prevDeptPlacements.map((e) => e.deviceRefId!));
  const prevPlacementByRef = new Map<string, OfficeEquipmentPlacement>();
  for (const p of prevDeptPlacements) {
    if (p.deviceRefId) prevPlacementByRef.set(p.deviceRefId, p);
  }

  const incomingIds = new Set(nextDeptCctv.devices.map((d) => d.id));
  const removedIds = new Set<string>();
  prevDeptIds.forEach((id) => {
    if (!incomingIds.has(id)) removedIds.add(id);
  });

  const otherDevices = norm.cctvTopology.devices
    .filter((d) => !prevDeptIds.has(d.id) && !incomingIds.has(d.id))
    .map((d) => {
      if (d.recorderConfig && removedIds.size > 0) {
        return {
          ...d,
          recorderConfig: {
            ...d.recorderConfig,
            registeredCameraIds: d.recorderConfig.registeredCameraIds.filter(
              (cid) => !removedIds.has(cid)
            ),
          },
        };
      }
      return d;
    });

  const mergedDevices = [
    ...otherDevices,
    ...nextDeptCctv.devices.map((d) => deepClone(d)),
  ];

  const preservedConns = norm.cctvTopology.connections.filter((c) => {
    if (removedIds.has(c.sourceDeviceId) || removedIds.has(c.targetDeviceId)) return false;
    const srcInside = incomingIds.has(c.sourceDeviceId) || prevDeptIds.has(c.sourceDeviceId);
    const dstInside = incomingIds.has(c.targetDeviceId) || prevDeptIds.has(c.targetDeviceId);
    return !(srcInside && dstInside);
  });

  const mergedConnections = [
    ...preservedConns,
    ...nextDeptCctv.connections
      .filter((c) => incomingIds.has(c.sourceDeviceId) && incomingIds.has(c.targetDeviceId))
      .map((c) => deepClone(c)),
  ];

  const keptEquipment = norm.equipment.filter(
    (e) => !(e.kind === 'cctv' && e.scope === 'department' && e.departmentId === departmentId)
  );
  const updatedDeptEquipment: OfficeEquipmentPlacement[] = nextDeptCctv.devices.map((d) => {
    const existing = prevPlacementByRef.get(d.id);
    const cx = Math.round(d.x + nodeHalfW);
    const cy = Math.round(d.y + nodeHalfH);
    const isCam = d.category === 'cameras';
    const camAngle = isCam
      ? d.cameraConfig?.viewAngleDeg ?? existing?.cameraAngleDeg ?? 35
      : undefined;
    const camFov = isCam
      ? d.cameraConfig?.fovDeg ?? existing?.fovDeg ?? (d.type === 'ptz-camera' ? 95 : 82)
      : undefined;
    const camRange = isCam
      ? d.cameraConfig?.viewDistanceM ??
        existing?.rangeMeters ??
        (d.type === 'outdoor-camera' || d.type === 'ptz-camera' ? 18 : 11)
      : undefined;
    if (existing) {
      return {
        ...existing,
        label: d.name,
        deviceType: d.type,
        x: cx,
        y: cy,
        ...(isCam
          ? {
              cameraAngleDeg: camAngle,
              fovDeg: camFov,
              rangeMeters: camRange,
            }
          : {}),
      };
    }
    return {
      id: uid('eq'),
      kind: 'cctv',
      deviceRefId: d.id,
      label: d.name,
      deviceType: d.type,
      scope: 'department',
      floorId,
      departmentId,
      x: cx,
      y: cy,
      rotationDeg: 0,
      vlanId: dept?.cctvVlanId ?? 50,
      ...(isCam
        ? {
            cameraAngleDeg: camAngle,
            fovDeg: camFov,
            rangeMeters: camRange,
          }
        : {}),
    };
  });

  return {
    ...norm,
    equipment: [...keptEquipment, ...updatedDeptEquipment],
    cctvTopology: {
      systemMode: nextDeptCctv.systemMode || norm.cctvTopology.systemMode,
      devices: mergedDevices,
      connections: mergedConnections,
    },
    updatedAt: Date.now(),
  };
}

const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val));
}

export const FLOOR_COLORS = [
  '#0ea5e9',
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
];

export const DEPT_TEMPLATES: Array<{
  type: OfficeRoomType;
  label: string;
  code: string;
  color: string;
  defaultVlan: number;
}> = [
  { type: 'reception', label: 'Reception Department', code: 'REC', color: '#0ea5e9', defaultVlan: 10 },
  { type: 'cctv-control', label: 'Security Department', code: 'SEC', color: '#14b8a6', defaultVlan: 50 },
  { type: 'custom', label: 'Customer Service Dept', code: 'CSD', color: '#06b6d4', defaultVlan: 12 },
  { type: 'accounts', label: 'Accounts Department', code: 'ACC', color: '#6366f1', defaultVlan: 20 },
  { type: 'hr', label: 'HR Department', code: 'HRD', color: '#8b5cf6', defaultVlan: 22 },
  { type: 'manager', label: 'Management Department', code: 'MGT', color: '#f59e0b', defaultVlan: 24 },
  { type: 'it', label: 'IT Department', code: 'ITD', color: '#0284c7', defaultVlan: 30 },
  { type: 'custom', label: 'Development Department', code: 'DEV', color: '#10b981', defaultVlan: 32 },
  { type: 'meeting', label: 'Meeting Department', code: 'MTG', color: '#22c55e', defaultVlan: 34 },
  { type: 'warehouse', label: 'Warehouse Office Dept', code: 'WHO', color: '#64748b', defaultVlan: 40 },
  { type: 'custom', label: 'Operations Department', code: 'OPS', color: '#ea580c', defaultVlan: 42 },
];

export const BUILDING_NETWORK_PALETTE: Array<{
  kind: 'network';
  type: DeviceType;
  label: string;
  short: string;
}> = [
  { kind: 'network', type: 'pc', label: 'Desktop PC', short: 'PC' },
  { kind: 'network', type: 'laptop', label: 'Laptop', short: 'LAP' },
  { kind: 'network', type: 'network-printer', label: 'Network Printer', short: 'PRT' },
  { kind: 'network', type: 'ip-phone', label: 'IP Phone', short: 'VOIP' },
  { kind: 'network', type: 'switch-l2', label: 'Access Switch (L2)', short: 'SW2' },
  { kind: 'network', type: 'switch-l3', label: 'Dist/Core Switch (L3)', short: 'SW3' },
  { kind: 'network', type: 'router', label: 'Router', short: 'RTR' },
  { kind: 'network', type: 'firewall', label: 'Firewall', short: 'FW' },
  { kind: 'network', type: 'access-point', label: 'Wireless AP', short: 'AP' },
  { kind: 'network', type: 'server', label: 'Server', short: 'SRV' },
];

export const BUILDING_CCTV_PALETTE: Array<{
  kind: 'cctv';
  type: CctvDeviceType;
  label: string;
  short: string;
}> = [
  { kind: 'cctv', type: 'ip-dome', label: 'IP Dome Camera', short: 'DOM' },
  { kind: 'cctv', type: 'ip-bullet', label: 'IP Bullet Camera', short: 'BUL' },
  { kind: 'cctv', type: 'ptz-camera', label: 'PTZ Camera', short: 'PTZ' },
  { kind: 'cctv', type: 'indoor-camera', label: 'Indoor Camera', short: 'IND' },
  { kind: 'cctv', type: 'outdoor-camera', label: 'Outdoor Camera', short: 'OUT' },
  { kind: 'cctv', type: 'poe-switch', label: 'PoE Switch', short: 'PoE' },
  { kind: 'cctv', type: 'nvr', label: 'NVR Recorder', short: 'NVR' },
  { kind: 'cctv', type: 'dvr', label: 'DVR Recorder', short: 'DVR' },
  { kind: 'cctv', type: 'hdd-storage', label: 'HDD Storage', short: 'HDD' },
  { kind: 'cctv', type: 'cctv-monitor', label: 'CCTV Monitor', short: 'MON' },
];

export const BUILDING_INFRA_PALETTE: Array<{
  kind: 'infra';
  type: OfficeInfraDeviceType;
  label: string;
  short: string;
}> = [
  { kind: 'infra', type: 'network-rack', label: 'Network Rack', short: 'RCK' },
  { kind: 'infra', type: 'network-cabinet', label: 'Network Cabinet', short: 'CAB' },
  { kind: 'infra', type: 'patch-panel', label: 'Patch Panel', short: 'PPL' },
  { kind: 'infra', type: 'fiber-termination-box', label: 'Fiber Term Box', short: 'FTB' },
  { kind: 'infra', type: 'ups', label: 'UPS Backup', short: 'UPS' },
  { kind: 'infra', type: 'network-outlet', label: 'Ethernet Outlet', short: 'ETH' },
  { kind: 'infra', type: 'fiber-outlet', label: 'Fiber Outlet', short: 'FIB' },
  { kind: 'infra', type: 'storage-array', label: 'SAN/NAS Array', short: 'NAS' },
  { kind: 'infra', type: 'control-workstation', label: 'Control Workstation', short: 'CTL' },
];

export interface OfficeLibraryPaletteItem {
  id: string;
  kind: OfficeEquipmentKind;
  type: DeviceType | CctvDeviceType | OfficeInfraDeviceType;
  label: string;
  short: string;
  category:
    | 'end-user'
    | 'network'
    | 'server'
    | 'infra'
    | 'cameras'
    | 'recording'
    | 'cctv-net'
    | 'cctv-other';
  defaultLabel?: string;
}

export const OFFICE_DEVICE_LIBRARY: OfficeLibraryPaletteItem[] = [
  // End-user devices
  { id: 'eu-pc', kind: 'network', type: 'pc', label: 'Desktop PC', short: 'PC', category: 'end-user' },
  { id: 'eu-lap', kind: 'network', type: 'laptop', label: 'Laptop', short: 'LAP', category: 'end-user' },
  { id: 'eu-ws', kind: 'network', type: 'pc', label: 'Workstation', short: 'WS', category: 'end-user', defaultLabel: 'WS' },
  { id: 'eu-prt', kind: 'network', type: 'network-printer', label: 'Network Printer', short: 'PRT', category: 'end-user' },
  { id: 'eu-voip', kind: 'network', type: 'ip-phone', label: 'IP Phone', short: 'VOIP', category: 'end-user' },
  // Network devices
  { id: 'net-sw2', kind: 'network', type: 'switch-l2', label: 'Managed Switch (L2)', short: 'SW2', category: 'network' },
  { id: 'net-swu', kind: 'network', type: 'switch-l2', label: 'Unmanaged Switch', short: 'SW', category: 'network', defaultLabel: 'UNM-SW' },
  { id: 'net-sw3', kind: 'network', type: 'switch-l3', label: 'Layer 3 Core/Dist SW', short: 'SW3', category: 'network' },
  { id: 'net-rtr', kind: 'network', type: 'router', label: 'Router', short: 'RTR', category: 'network' },
  { id: 'net-wrtr', kind: 'network', type: 'wireless-router', label: 'Wireless Router', short: 'WRT', category: 'network' },
  { id: 'net-fw', kind: 'network', type: 'firewall', label: 'Firewall', short: 'FW', category: 'network' },
  { id: 'net-ap', kind: 'network', type: 'access-point', label: 'Wireless AP', short: 'AP', category: 'network' },
  { id: 'net-brg', kind: 'network', type: 'bridge', label: 'Network Bridge', short: 'BRG', category: 'network' },
  { id: 'net-mod', kind: 'network', type: 'modem', label: 'Broadband Modem', short: 'MOD', category: 'network' },
  // Server equipment (real PT-SRV-E500 instances with role labels)
  { id: 'srv-web', kind: 'network', type: 'server', label: 'Web Server (HTTP/S)', short: 'WEB', category: 'server', defaultLabel: 'WEB-SRV' },
  { id: 'srv-file', kind: 'network', type: 'server', label: 'File Server (SMB/FTP)', short: 'FILE', category: 'server', defaultLabel: 'FILE-SRV' },
  { id: 'srv-dhcp', kind: 'network', type: 'server', label: 'DHCP Server', short: 'DHCP', category: 'server', defaultLabel: 'DHCP-SRV' },
  { id: 'srv-dns', kind: 'network', type: 'server', label: 'DNS Server', short: 'DNS', category: 'server', defaultLabel: 'DNS-SRV' },
  { id: 'srv-db', kind: 'network', type: 'server', label: 'Database Server', short: 'DB', category: 'server', defaultLabel: 'DB-SRV' },
  { id: 'srv-app', kind: 'network', type: 'server', label: 'Application Server', short: 'APP', category: 'server', defaultLabel: 'APP-SRV' },
  { id: 'srv-dc', kind: 'network', type: 'server', label: 'Domain Controller', short: 'DC', category: 'server', defaultLabel: 'DC-SRV' },
  { id: 'srv-sto', kind: 'network', type: 'server', label: 'Storage Server', short: 'STO', category: 'server', defaultLabel: 'STO-SRV' },
  // Infrastructure
  { id: 'inf-rck', kind: 'infra', type: 'network-rack', label: 'Network Rack', short: 'RCK', category: 'infra' },
  { id: 'inf-cab', kind: 'infra', type: 'network-cabinet', label: 'Network Cabinet', short: 'CAB', category: 'infra' },
  { id: 'inf-ppl', kind: 'infra', type: 'patch-panel', label: 'Patch Panel', short: 'PPL', category: 'infra' },
  { id: 'inf-ftb', kind: 'infra', type: 'fiber-termination-box', label: 'Fiber Term Box', short: 'FTB', category: 'infra' },
  { id: 'inf-ups', kind: 'infra', type: 'ups', label: 'UPS Backup', short: 'UPS', category: 'infra' },
  { id: 'inf-eth', kind: 'infra', type: 'network-outlet', label: 'Ethernet Outlet', short: 'ETH', category: 'infra' },
  { id: 'inf-fib', kind: 'infra', type: 'fiber-outlet', label: 'Fiber Outlet', short: 'FIB', category: 'infra' },
  { id: 'inf-nas', kind: 'infra', type: 'storage-array', label: 'SAN/NAS Array', short: 'NAS', category: 'infra' },
  // CCTV Cameras
  { id: 'cam-dom', kind: 'cctv', type: 'ip-dome', label: 'IP Dome Camera', short: 'DOM', category: 'cameras' },
  { id: 'cam-bul', kind: 'cctv', type: 'ip-bullet', label: 'IP Bullet Camera', short: 'BUL', category: 'cameras' },
  { id: 'cam-tur', kind: 'cctv', type: 'ip-dome', label: 'Turret Camera', short: 'TUR', category: 'cameras', defaultLabel: 'TUR-CAM' },
  { id: 'cam-ptz', kind: 'cctv', type: 'ptz-camera', label: 'PTZ Camera', short: 'PTZ', category: 'cameras' },
  { id: 'cam-ind', kind: 'cctv', type: 'indoor-camera', label: 'Indoor Camera', short: 'IND', category: 'cameras' },
  { id: 'cam-out', kind: 'cctv', type: 'outdoor-camera', label: 'Outdoor Camera', short: 'OUT', category: 'cameras' },
  // CCTV Recording
  { id: 'rec-nvr', kind: 'cctv', type: 'nvr', label: 'NVR Recorder', short: 'NVR', category: 'recording' },
  { id: 'rec-dvr', kind: 'cctv', type: 'dvr', label: 'DVR Recorder', short: 'DVR', category: 'recording' },
  { id: 'rec-hyb', kind: 'cctv', type: 'hybrid-dvr', label: 'Hybrid XVR/DVR', short: 'XVR', category: 'recording' },
  { id: 'rec-hdd', kind: 'cctv', type: 'hdd-storage', label: 'HDD Storage', short: 'HDD', category: 'recording' },
  // CCTV Network
  { id: 'cnet-poe', kind: 'cctv', type: 'poe-switch', label: 'PoE Switch', short: 'PoE', category: 'cctv-net' },
  { id: 'cnet-sw', kind: 'cctv', type: 'ethernet-switch', label: 'CCTV Eth Switch', short: 'SW', category: 'cctv-net' },
  { id: 'cnet-rtr', kind: 'cctv', type: 'cctv-router', label: 'CCTV Router', short: 'RTR', category: 'cctv-net' },
  // CCTV Other
  { id: 'coth-mon', kind: 'cctv', type: 'cctv-monitor', label: 'CCTV Monitor', short: 'MON', category: 'cctv-other' },
  { id: 'coth-ws', kind: 'infra', type: 'control-workstation', label: 'Control Workstation', short: 'CTL', category: 'cctv-other' },
  { id: 'coth-rck', kind: 'infra', type: 'network-rack', label: 'CCTV Rack', short: 'RCK', category: 'cctv-other', defaultLabel: 'CCTV-RCK' },
  { id: 'coth-ups', kind: 'infra', type: 'ups', label: 'CCTV UPS', short: 'UPS', category: 'cctv-other', defaultLabel: 'CCTV-UPS' },
];

function makeDeptRoom(
  id: string,
  name: string,
  roomType: OfficeRoomType,
  floorId: string,
  departmentId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string
): OfficeRoom {
  return {
    id,
    name,
    roomType,
    floorId,
    departmentId,
    x,
    y,
    width,
    height,
    color,
    openings: [{ id: uid('op'), kind: 'door', wall: 'bottom', offsetRatio: 0.5, widthPx: 42 }],
  };
}

/**
 * Finds the first free Ethernet/Fiber/Wireless interface on a NetworkDevice.
 */
export function findAvailableNetworkInterface(
  dev: NetworkDevice,
  existing: TopologyState['connections'],
  preferredMedia: Array<'fiber' | 'ethernet' | 'wireless'> = ['ethernet', 'fiber', 'wireless']
) {
  const occupied = new Set<string>();
  for (const c of existing) {
    if (c.sourceDeviceId === dev.id) occupied.add(c.sourceInterfaceId);
    if (c.targetDeviceId === dev.id) occupied.add(c.targetInterfaceId);
  }
  for (const m of preferredMedia) {
    const found = dev.interfaces.find((i) => i.medium === m && !occupied.has(i.id));
    if (found) return found;
  }
  return dev.interfaces.find((i) => !occupied.has(i.id)) || null;
}

/**
 * Finds the first free CCTV port matching medium preference.
 */
export function findAvailableCctvPort(
  dev: CctvDevice,
  existing: CctvTopologyState['connections'],
  preferredMedia: Array<'ethernet-poe' | 'ethernet' | 'sata' | 'hdmi-vga' | 'bnc'> = [
    'ethernet-poe',
    'ethernet',
    'sata',
    'hdmi-vga',
    'bnc',
  ]
) {
  const occupied = new Set<string>();
  for (const c of existing) {
    if (c.sourceDeviceId === dev.id) occupied.add(c.sourcePortId);
    if (c.targetDeviceId === dev.id) occupied.add(c.targetPortId);
  }
  for (const m of preferredMedia) {
    const found = dev.ports.find((p) => p.medium === m && !occupied.has(p.id));
    if (found) return found;
  }
  return dev.ports.find((p) => !occupied.has(p.id)) || null;
}

/** Helper to safely add a real NetworkDevice + placement inside any scope */
export function addBuildingDevice(
  project: VirtualOfficeProject,
  opts: {
    kind: OfficeEquipmentKind;
    deviceType: DeviceType | CctvDeviceType | OfficeInfraDeviceType;
    scope: OfficePlacementScope;
    floorId?: string;
    departmentId?: string;
    x: number;
    y: number;
    label?: string;
    ipAddress?: string;
    vlanId?: number;
  }
): { project: VirtualOfficeProject; placement: OfficeEquipmentPlacement } {
  const norm = normalizeOfficeProject(project);
  const netDevices = [...norm.networkTopology.devices];
  const cctvDevices = [...norm.cctvTopology.devices];
  const equipment = [...norm.equipment];

  let floorId = opts.floorId;
  let departmentId = opts.departmentId;
  let vlanId = opts.vlanId;
  let defaultGateway = '';
  let dnsServer = '';
  let deptPrefix = opts.scope === 'server-room' ? 'SR' : 'FL';

  if (opts.scope === 'department' && departmentId) {
    for (const fl of norm.floors || []) {
      const dept = fl.departments.find((d) => d.id === departmentId);
      if (dept) {
        floorId = fl.id;
        vlanId = vlanId ?? dept.vlanId;
        defaultGateway = dept.gateway;
        dnsServer = dept.dnsServer || '';
        deptPrefix = dept.code;
        break;
      }
    }
  } else if (opts.scope === 'server-room') {
    floorId = norm.serverRoom?.floorId || norm.floors?.[0]?.id;
    departmentId = undefined;
    vlanId = vlanId ?? 99;
  } else {
    departmentId = undefined;
    vlanId = vlanId ?? 99;
  }

  let deviceRefId: string | undefined;
  let finalLabel = opts.label || '';
  let placementExtra: Partial<OfficeEquipmentPlacement> = {};

  if (opts.kind === 'network') {
    const dt = opts.deviceType as DeviceType;
    const dev = createDevice(dt, Math.round(opts.x), Math.round(opts.y), netDevices);
    const sameCount = equipment.filter(
      (e) => e.scope === opts.scope && e.departmentId === departmentId && e.deviceType === dt
    ).length;
    finalLabel = finalLabel || `${deptPrefix}-${dt.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${sameCount + 1}`;
    dev.name = finalLabel;
    if (defaultGateway && ['pc', 'laptop', 'printer', 'network-printer', 'server', 'ip-phone'].includes(dt)) {
      dev.defaultGateway = defaultGateway;
    }
    if (dnsServer && ['pc', 'laptop', 'server'].includes(dt)) {
      dev.dnsServer = dnsServer;
    }
    if (opts.ipAddress && dev.interfaces[0]) {
      dev.interfaces[0].ipAddress = opts.ipAddress;
      dev.interfaces[0].subnetMask = '255.255.255.0';
    }
    if (vlanId && (dt === 'switch-l2' || dt === 'switch-l3')) {
      if (!dev.vlans) dev.vlans = [];
      if (!dev.vlans.some((v) => v.id === vlanId)) {
        dev.vlans.push({ id: vlanId, name: `${deptPrefix}-VLAN` });
      }
      if (opts.scope === 'department') {
        for (const iface of dev.interfaces) {
          if (!iface.isL3 && iface.vlanMode !== 'trunk') {
            iface.accessVlan = vlanId;
          }
        }
      }
    } else if (vlanId && dev.interfaces[0] && !dev.interfaces[0].isL3) {
      dev.interfaces[0].accessVlan = vlanId;
    }
    netDevices.push(dev);
    deviceRefId = dev.id;
  } else if (opts.kind === 'cctv') {
    const ct = opts.deviceType as CctvDeviceType;
    const dev = createCctvDevice(ct, Math.round(opts.x), Math.round(opts.y), cctvDevices);
    const sameCount = equipment.filter(
      (e) => e.scope === opts.scope && e.departmentId === departmentId && e.deviceType === ct
    ).length;
    const isCam = dev.category === 'cameras';
    finalLabel = finalLabel || `${deptPrefix}-${isCam ? 'CAM' : ct.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${sameCount + 1}`;
    dev.name = finalLabel;
    if (dev.cameraConfig && opts.ipAddress) {
      dev.cameraConfig.ipAddress = opts.ipAddress;
    }
    if (dev.recorderConfig && opts.ipAddress) {
      dev.recorderConfig.ipAddress = opts.ipAddress;
    }
    if (isCam) {
      placementExtra = {
        cameraAngleDeg: 35,
        fovDeg: ct === 'ptz-camera' ? 95 : 82,
        rangeMeters: ct === 'outdoor-camera' || ct === 'ptz-camera' ? 18 : 11,
      };
    }
    cctvDevices.push(dev);
    deviceRefId = dev.id;
  } else {
    const it = opts.deviceType as OfficeInfraDeviceType;
    const sameCount = equipment.filter(
      (e) => e.scope === opts.scope && e.departmentId === departmentId && e.deviceType === it
    ).length;
    finalLabel = finalLabel || `${deptPrefix}-${it.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${sameCount + 1}`;
  }

  const placement: OfficeEquipmentPlacement = {
    id: uid('eq'),
    kind: opts.kind,
    deviceRefId,
    label: finalLabel,
    deviceType: opts.deviceType,
    scope: opts.scope,
    floorId,
    departmentId,
    x: Math.round(opts.x),
    y: Math.round(opts.y),
    rotationDeg: 0,
    vlanId,
    ...placementExtra,
  };
  equipment.push(placement);

  return {
    project: {
      ...norm,
      equipment,
      networkTopology: { ...norm.networkTopology, devices: netDevices },
      cctvTopology: { ...norm.cctvTopology, devices: cctvDevices },
      updatedAt: Date.now(),
    },
    placement,
  };
}

/** Removes a placement and its linked real NetworkDevice/CctvDevice + attached cables cleanly */
export function removeBuildingDevice(
  project: VirtualOfficeProject,
  placementId: string
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(project);
  const target = norm.equipment.find((e) => e.id === placementId);
  if (!target) return norm;

  const equipment = norm.equipment.filter((e) => e.id !== placementId);
  let netDevices = norm.networkTopology.devices;
  let netConns = norm.networkTopology.connections;
  let cctvDevices = norm.cctvTopology.devices;
  let cctvConns = norm.cctvTopology.connections;

  if (target.kind === 'network' && target.deviceRefId) {
    netDevices = netDevices.filter((d) => d.id !== target.deviceRefId);
    netConns = netConns.filter(
      (c) => c.sourceDeviceId !== target.deviceRefId && c.targetDeviceId !== target.deviceRefId
    );
  }
  if (target.kind === 'cctv' && target.deviceRefId) {
    cctvDevices = cctvDevices.filter((d) => d.id !== target.deviceRefId);
    cctvConns = cctvConns.filter(
      (c) => c.sourceDeviceId !== target.deviceRefId && c.targetDeviceId !== target.deviceRefId
    );
    cctvDevices = cctvDevices.map((d) =>
      d.recorderConfig
        ? {
            ...d,
            recorderConfig: {
              ...d.recorderConfig,
              registeredCameraIds: d.recorderConfig.registeredCameraIds.filter(
                (id) => id !== target.deviceRefId
              ),
            },
          }
        : d
    );
  }

  const crossSystemLinks = (norm.crossSystemLinks || []).filter((lk) => {
    if (!target.deviceRefId) return true;
    const hitSrc = lk.sourceKind === target.kind && lk.sourceDeviceId === target.deviceRefId;
    const hitDst = lk.targetKind === target.kind && lk.targetDeviceId === target.deviceRefId;
    return !hitSrc && !hitDst;
  });

  return {
    ...norm,
    equipment,
    networkTopology: { ...norm.networkTopology, devices: netDevices, connections: netConns },
    cctvTopology: { ...norm.cctvTopology, devices: cctvDevices, connections: cctvConns },
    crossSystemLinks,
    updatedAt: Date.now(),
  };
}

/** Validates and connects two real NetworkDevices inside the office building */
export function connectNetworkDevicesInOffice(
  project: VirtualOfficeProject,
  srcDeviceId: string,
  dstDeviceId: string,
  cableType: CableType = 'straight-through',
  srcInterfaceId?: string,
  dstInterfaceId?: string
): { ok: boolean; reason?: string; project: VirtualOfficeProject } {
  const norm = normalizeOfficeProject(project);
  const src = norm.networkTopology.devices.find((d) => d.id === srcDeviceId);
  const dst = norm.networkTopology.devices.find((d) => d.id === dstDeviceId);
  if (!src || !dst) return { ok: false, reason: 'One or both network devices were not found.', project: norm };

  const preferred: Array<'fiber' | 'ethernet' | 'wireless'> =
    cableType === 'fiber'
      ? ['fiber']
      : cableType === 'wireless'
      ? ['wireless']
      : ['ethernet', 'fiber'];

  const sIf = srcInterfaceId
    ? src.interfaces.find((i) => i.id === srcInterfaceId)
    : findAvailableNetworkInterface(src, norm.networkTopology.connections, preferred);
  const dIf = dstInterfaceId
    ? dst.interfaces.find((i) => i.id === dstInterfaceId)
    : findAvailableNetworkInterface(dst, norm.networkTopology.connections, preferred);

  if (!sIf) return { ok: false, reason: `No free compatible interface available on ${src.name}.`, project: norm };
  if (!dIf) return { ok: false, reason: `No free compatible interface available on ${dst.name}.`, project: norm };

  const check = validateCableConnection(
    src,
    sIf,
    dst,
    dIf,
    cableType,
    norm.networkTopology.connections
  );
  if (!check.valid) return { ok: false, reason: check.reason, project: norm };

  const nextConns = [
    ...norm.networkTopology.connections,
    {
      id: uid('nc'),
      sourceDeviceId: src.id,
      sourceInterfaceId: sIf.id,
      targetDeviceId: dst.id,
      targetInterfaceId: dIf.id,
      cableType,
    },
  ];

  return {
    ok: true,
    project: {
      ...norm,
      networkTopology: { ...norm.networkTopology, connections: nextConns },
      updatedAt: Date.now(),
    },
  };
}

/** Validates and connects two real CCTV devices inside the office building */
export function connectCctvDevicesInOffice(
  project: VirtualOfficeProject,
  srcDeviceId: string,
  dstDeviceId: string,
  cableType: CctvCableType = 'ethernet-poe',
  srcPortId?: string,
  dstPortId?: string
): { ok: boolean; reason?: string; project: VirtualOfficeProject } {
  const norm = normalizeOfficeProject(project);
  const src = norm.cctvTopology.devices.find((d) => d.id === srcDeviceId);
  const dst = norm.cctvTopology.devices.find((d) => d.id === dstDeviceId);
  if (!src || !dst) return { ok: false, reason: 'One or both CCTV devices were not found.', project: norm };

  const preferred: Array<'ethernet-poe' | 'ethernet' | 'sata' | 'hdmi-vga' | 'bnc'> =
    cableType === 'sata-storage'
      ? ['sata']
      : cableType === 'hdmi-vga'
      ? ['hdmi-vga']
      : cableType === 'bnc'
      ? ['bnc']
      : cableType === 'ethernet-poe'
      ? ['ethernet-poe', 'ethernet']
      : ['ethernet', 'ethernet-poe'];

  const sP = srcPortId
    ? src.ports.find((p) => p.id === srcPortId)
    : findAvailableCctvPort(src, norm.cctvTopology.connections, preferred);
  const dP = dstPortId
    ? dst.ports.find((p) => p.id === dstPortId)
    : findAvailableCctvPort(dst, norm.cctvTopology.connections, preferred);

  if (!sP) return { ok: false, reason: `No free compatible port on ${src.name}.`, project: norm };
  if (!dP) return { ok: false, reason: `No free compatible port on ${dst.name}.`, project: norm };

  const check = validateCctvConnection(
    src,
    sP,
    dst,
    dP,
    cableType,
    norm.cctvTopology.connections
  );
  if (!check.valid) return { ok: false, reason: check.reason, project: norm };

  const nextConns = [
    ...norm.cctvTopology.connections,
    {
      id: uid('cc'),
      sourceDeviceId: src.id,
      sourcePortId: sP.id,
      targetDeviceId: dst.id,
      targetPortId: dP.id,
      cableType,
    },
  ];

  // Auto-register camera on NVR if directly connected
  let nextDevices = norm.cctvTopology.devices;
  const cam = src.category === 'cameras' ? src : dst.category === 'cameras' ? dst : null;
  const rec = src.category === 'recorders' ? src : dst.category === 'recorders' ? dst : null;
  if (cam && rec && rec.recorderConfig && !rec.recorderConfig.registeredCameraIds.includes(cam.id)) {
    nextDevices = nextDevices.map((d) =>
      d.id === rec.id && d.recorderConfig
        ? {
            ...d,
            recorderConfig: {
              ...d.recorderConfig,
              registeredCameraIds: [...d.recorderConfig.registeredCameraIds, cam.id],
            },
          }
        : d
    );
  }

  return {
    ok: true,
    project: {
      ...norm,
      cctvTopology: { ...norm.cctvTopology, devices: nextDevices, connections: nextConns },
      updatedAt: Date.now(),
    },
  };
}

/**
 * Safely migrates legacy single-floor VirtualOfficeProject documents into v2 multi-floor schema
 * without dropping a single room, device, placement, or connection.
 */
export function normalizeOfficeProject(raw: VirtualOfficeProject): VirtualOfficeProject {
  const crossSystemLinks = Array.isArray(raw.crossSystemLinks) ? raw.crossSystemLinks : [];
  const structuralLinks = Array.isArray(raw.structuralLinks) ? raw.structuralLinks : [];
  if (raw.floors && raw.floors.length > 0 && raw.serverRoom) {
    return {
      ...raw,
      schemaVersion: 2,
      infrastructureMode: raw.infrastructureMode || 'centralized',
      cctvArchitecture: raw.cctvArchitecture || 'centralized',
      version: typeof raw.version === 'number' ? raw.version : 1,
      crossSystemLinks,
      structuralLinks,
      floors: raw.floors.map((fl) => ({
        ...fl,
        departments: (fl.departments || []).map((d) => {
          const maxRoomX = Math.max(0, ...(d.rooms || []).map((r) => r.x + r.width));
          const maxRoomY = Math.max(0, ...(d.rooms || []).map((r) => r.y + r.height));
          const defaultW = Math.max(
            DEFAULT_DEPT_WIDTH_METERS,
            Math.ceil((maxRoomX + 20) / DEPT_PIXELS_PER_METER)
          );
          const defaultH = Math.max(
            DEFAULT_DEPT_HEIGHT_METERS,
            Math.ceil((maxRoomY + 20) / DEPT_PIXELS_PER_METER)
          );
          return {
            ...d,
            widthMeters: d.widthMeters ?? defaultW,
            heightMeters: d.heightMeters ?? defaultH,
            measurementUnit: d.measurementUnit === 'ft' ? 'ft' : 'm',
            walls: Array.isArray(d.walls) ? d.walls : [],
          };
        }),
      })),
    };
  }

  const floorId = 'fl-ground';
  const serverRoomId = 'sr-central';
  const legacyRooms = raw.rooms || [];

  const departments: OfficeDepartment[] = [];
  const serverRooms: OfficeRoom[] = [];
  const roomToDept = new Map<string, string>();

  legacyRooms.forEach((rm, idx) => {
    if (rm.roomType === 'server-room') {
      serverRooms.push({ ...rm, floorId, departmentId: undefined });
    } else {
      const deptId = `dept_${rm.id}`;
      roomToDept.set(rm.id, deptId);
      const vlanId = rm.roomType === 'cctv-control' ? 50 : 10 + idx * 2;
      departments.push({
        id: deptId,
        floorId,
        name: rm.name,
        code: rm.name.slice(0, 3).toUpperCase(),
        type: rm.roomType,
        color: rm.color || '#0ea5e9',
        order: idx,
        zoneX: rm.x,
        zoneY: rm.y,
        zoneWidth: rm.width,
        zoneHeight: rm.height,
        vlanId,
        subnet: `192.168.${vlanId}.0/24`,
        gateway: `192.168.${vlanId}.1`,
        dnsServer: '192.168.20.10',
        cctvVlanId: 50,
        cctvArchitecture: 'centralized',
        rooms: [
          {
            ...rm,
            floorId,
            departmentId: deptId,
            x: 40,
            y: 40,
            width: Math.max(260, rm.width * 2),
            height: Math.max(180, rm.height * 1.8),
          },
        ],
      });
    }
  });

  if (departments.length === 0) {
    const defId = 'dept_general';
    departments.push({
      id: defId,
      floorId,
      name: 'General Office',
      code: 'GEN',
      type: 'reception',
      color: '#0ea5e9',
      order: 0,
      zoneX: 40,
      zoneY: 40,
      zoneWidth: 260,
      zoneHeight: 160,
      vlanId: 10,
      subnet: '192.168.10.0/24',
      gateway: '192.168.10.1',
      dnsServer: '192.168.20.10',
      cctvVlanId: 50,
      cctvArchitecture: 'centralized',
      rooms: [makeDeptRoom('rm_gen_1', 'Main Workspace', 'reception', floorId, defId, 50, 50, 480, 300, '#0ea5e9')],
    });
  }

  const migratedEquipment: OfficeEquipmentPlacement[] = (raw.equipment || []).map((eq) => {
    if (eq.scope) return eq;
    const mappedDept = eq.roomId ? roomToDept.get(eq.roomId) : undefined;
    if (mappedDept) {
      return { ...eq, scope: 'department', floorId, departmentId: mappedDept };
    }
    const isServerRoomDevice =
      eq.roomId === 'rm-server' ||
      ['router', 'switch-l3', 'firewall', 'server'].includes(eq.deviceType as string);
    return {
      ...eq,
      scope: isServerRoomDevice ? 'server-room' : 'floor',
      floorId,
      departmentId: undefined,
    };
  });

  return {
    ...raw,
    schemaVersion: 2,
    infrastructureMode: raw.infrastructureMode || 'centralized',
    cctvArchitecture: raw.cctvArchitecture || 'centralized',
    floors: [
      {
        id: floorId,
        floorNumber: 0,
        name: 'Ground Floor',
        color: FLOOR_COLORS[0],
        order: 0,
        idfRoomName: 'GF IDF Closet',
        departments,
      },
    ],
    serverRoom: {
      id: serverRoomId,
      name: 'Central Server Room',
      floorId,
      description: 'Building core network, security, servers, storage & centralized NVR.',
      infrastructureMode: raw.infrastructureMode || 'centralized',
      cctvArchitecture: raw.cctvArchitecture || 'centralized',
      rooms:
        serverRooms.length > 0
          ? serverRooms
          : [makeDeptRoom('rm_sr_core', 'Core Rack Zone', 'server-room', floorId, '', 40, 40, 620, 360, '#ef4444')],
    },
    equipment: migratedEquipment,
  };
}

/** Creates a blank multi-floor building project ready for custom design */
export function createBlankBuildingProject(name = 'New Virtual IT Building'): VirtualOfficeProject {
  const floorId = uid('fl');
  return {
    id: uid('office'),
    name,
    description: 'Custom multi-floor & department-based virtual IT building.',
    storageType: 'local',
    schemaVersion: 2,
    pixelsPerMeter: 20,
    infrastructureMode: 'centralized',
    cctvArchitecture: 'centralized',
    floors: [
      {
        id: floorId,
        floorNumber: 0,
        name: 'Ground Floor',
        color: FLOOR_COLORS[0],
        order: 0,
        idfRoomName: 'GF IDF Closet',
        departments: [],
      },
    ],
    serverRoom: {
      id: uid('sr'),
      name: 'Central Server Room',
      floorId,
      description: 'Core switching, routing, firewall, servers, storage & central NVR.',
      infrastructureMode: 'centralized',
      cctvArchitecture: 'centralized',
      rooms: [
        makeDeptRoom(uid('rm'), 'Server & Core Rack Zone', 'server-room', floorId, '', 50, 50, 640, 360, '#ef4444'),
      ],
    },
    rooms: [],
    equipment: [],
    networkTopology: { devices: [], connections: [], groups: [] },
    cctvTopology: { systemMode: 'ip', devices: [], connections: [] },
    crossSystemLinks: [],
    structuralLinks: [],
    vlanPlan: [
      { id: 10, name: 'General Office', subnet: '192.168.10.0/24', gateway: '192.168.10.1', purpose: 'office' },
      { id: 50, name: 'IP CCTV', subnet: '192.168.50.0/24', gateway: '192.168.50.1', purpose: 'cctv' },
      { id: 99, name: 'Management', subnet: '192.168.99.0/24', gateway: '192.168.99.1', purpose: 'mgmt' },
    ],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

/**
 * Creates a complete, realistic 4-floor corporate office building matching the requested structure:
 * - Ground Floor: Reception, Security, Customer Service
 * - First Floor: Accounts, HR, Management
 * - Second Floor: IT, Development, Meeting Room
 * - Third Floor: Warehouse Office, Operations
 * + Dedicated Central Server Room with Core L3, Router, Firewall, Server, Rack, UPS, Central NVR & RAID HDD.
 */
export function createFourFloorStarterProject(): VirtualOfficeProject {
  const fl0 = 'fl-0';
  const fl1 = 'fl-1';
  const fl2 = 'fl-2';
  const fl3 = 'fl-3';

  const makeDept = (
    id: string,
    floorId: string,
    name: string,
    code: string,
    type: OfficeRoomType,
    color: string,
    order: number,
    zoneX: number,
    zoneY: number,
    vlanId: number
  ): OfficeDepartment => ({
    id,
    floorId,
    name,
    code,
    type,
    color,
    order,
    zoneX,
    zoneY,
    zoneWidth: 260,
    zoneHeight: 190,
    widthMeters: 22,
    heightMeters: 15,
    measurementUnit: 'm',
    walls: [
      {
        id: `wall_${id}_div`,
        x1: 610,
        y1: 0,
        x2: 610,
        y2: 240,
        thicknessMeters: 0.15,
        kind: 'partition',
        label: 'Patch Wall',
        openings: [{ id: `wop_${id}_d`, kind: 'door', offsetRatio: 0.55, widthMeters: 1.0 }],
      },
    ],
    vlanId,
    subnet: `192.168.${vlanId}.0/24`,
    gateway: `192.168.${vlanId}.1`,
    dnsServer: '192.168.99.10',
    cctvVlanId: 50,
    cctvArchitecture: 'centralized',
    rooms: [
      makeDeptRoom(
        `rm_${id}_main`,
        `${name} Workspace`,
        type,
        floorId,
        id,
        40,
        40,
        560,
        320,
        color
      ),
      makeDeptRoom(
        `rm_${id}_idf`,
        `${code} Patch Zone`,
        'custom',
        floorId,
        id,
        620,
        40,
        210,
        180,
        '#475569'
      ),
    ],
  });

  const floors: OfficeFloor[] = [
    {
      id: fl0,
      floorNumber: 0,
      name: 'Ground Floor',
      color: '#0ea5e9',
      order: 0,
      idfRoomName: 'GF IDF Closet',
      departments: [
        makeDept('d-rec', fl0, 'Reception Department', 'REC', 'reception', '#0ea5e9', 0, 30, 60, 10),
        makeDept('d-sec', fl0, 'Security Department', 'SEC', 'cctv-control', '#14b8a6', 1, 310, 60, 11),
        makeDept('d-csd', fl0, 'Customer Service Dept', 'CSD', 'custom', '#06b6d4', 2, 590, 60, 12),
      ],
    },
    {
      id: fl1,
      floorNumber: 1,
      name: 'First Floor',
      color: '#6366f1',
      order: 1,
      idfRoomName: '1F IDF Closet',
      departments: [
        makeDept('d-acc', fl1, 'Accounts Department', 'ACC', 'accounts', '#6366f1', 0, 30, 60, 20),
        makeDept('d-hrd', fl1, 'HR Department', 'HRD', 'hr', '#8b5cf6', 1, 310, 60, 22),
        makeDept('d-mgt', fl1, 'Management Department', 'MGT', 'manager', '#f59e0b', 2, 590, 60, 24),
      ],
    },
    {
      id: fl2,
      floorNumber: 2,
      name: 'Second Floor',
      color: '#10b981',
      order: 2,
      idfRoomName: '2F IDF Closet',
      departments: [
        makeDept('d-itd', fl2, 'IT Department', 'ITD', 'it', '#0284c7', 0, 30, 60, 30),
        makeDept('d-dev', fl2, 'Development Department', 'DEV', 'custom', '#10b981', 1, 310, 60, 32),
        makeDept('d-mtg', fl2, 'Meeting Department', 'MTG', 'meeting', '#22c55e', 2, 590, 60, 34),
      ],
    },
    {
      id: fl3,
      floorNumber: 3,
      name: 'Third Floor',
      color: '#f59e0b',
      order: 3,
      idfRoomName: '3F IDF Closet',
      departments: [
        makeDept('d-who', fl3, 'Warehouse Office Dept', 'WHO', 'warehouse', '#64748b', 0, 30, 60, 40),
        makeDept('d-ops', fl3, 'Operations Department', 'OPS', 'custom', '#ea580c', 1, 330, 60, 42),
      ],
    },
  ];

  const allDepts = floors.flatMap((f) => f.departments);

  let proj: VirtualOfficeProject = {
    id: `office_corp_${Date.now().toString(36)}`,
    name: 'PrasaTek Corporate Office',
    description: '4-floor enterprise office with independent department LAN/CCTV workspaces connected to a central server room.',
    storageType: 'local',
    schemaVersion: 2,
    pixelsPerMeter: 20,
    infrastructureMode: 'centralized',
    cctvArchitecture: 'centralized',
    floors,
    serverRoom: {
      id: 'sr-main',
      name: 'Central Server Room',
      floorId: fl0,
      description: 'Core L3 switching, Perimeter Firewall, Edge Router, AD/DNS/DHCP Server, Central NVR & UPS.',
      infrastructureMode: 'centralized',
      cctvArchitecture: 'centralized',
      rooms: [
        makeDeptRoom('rm-sr-net', 'Core Network Rack Zone', 'server-room', fl0, '', 40, 40, 400, 340, '#ef4444'),
        makeDeptRoom('rm-sr-cctv', 'Central CCTV / NVR Rack', 'cctv-control', fl0, '', 460, 40, 360, 340, '#14b8a6'),
      ],
    },
    rooms: [],
    equipment: [],
    networkTopology: { devices: [], connections: [], groups: [] },
    cctvTopology: { systemMode: 'ip', devices: [], connections: [] },
    vlanPlan: [
      ...allDepts.map((d) => ({
        id: d.vlanId,
        name: d.name,
        subnet: d.subnet,
        gateway: d.gateway,
        purpose: 'office' as const,
        departmentId: d.id,
      })),
      { id: 50, name: 'Building IP CCTV', subnet: '192.168.50.0/24', gateway: '192.168.50.1', purpose: 'cctv' },
      { id: 99, name: 'Core Management', subnet: '192.168.99.0/24', gateway: '192.168.99.1', purpose: 'mgmt' },
    ],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  // Populate Central Server Room
  const rtr = addBuildingDevice(proj, { kind: 'network', deviceType: 'router', scope: 'server-room', x: 120, y: 120, label: 'HQ-Edge-Router', ipAddress: '192.168.99.1' });
  proj = rtr.project;
  const fw = addBuildingDevice(proj, { kind: 'network', deviceType: 'firewall', scope: 'server-room', x: 220, y: 120, label: 'HQ-Firewall', ipAddress: '192.168.99.2' });
  proj = fw.project;
  const core = addBuildingDevice(proj, { kind: 'network', deviceType: 'switch-l3', scope: 'server-room', x: 320, y: 120, label: 'HQ-Core-SW-L3', vlanId: 99 });
  proj = core.project;
  const srv = addBuildingDevice(proj, { kind: 'network', deviceType: 'server', scope: 'server-room', x: 160, y: 240, label: 'HQ-DC-DNS-DHCP', ipAddress: '192.168.99.10' });
  proj = srv.project;
  proj = addBuildingDevice(proj, { kind: 'infra', deviceType: 'network-rack', scope: 'server-room', x: 280, y: 240, label: 'RACK-42U-A' }).project;
  proj = addBuildingDevice(proj, { kind: 'infra', deviceType: 'ups', scope: 'server-room', x: 370, y: 240, label: 'UPS-10kVA' }).project;

  const centralPoe = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'poe-switch', scope: 'server-room', x: 540, y: 130, label: 'HQ-CCTV-Core-PoE' });
  proj = centralPoe.project;
  const centralNvr = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'nvr', scope: 'server-room', x: 660, y: 130, label: 'HQ-Central-NVR-32', ipAddress: '192.168.50.10' });
  proj = centralNvr.project;
  const hdd = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'hdd-storage', scope: 'server-room', x: 600, y: 250, label: 'RAID-HDD-16TB' });
  proj = hdd.project;
  const mon = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'cctv-monitor', scope: 'server-room', x: 730, y: 250, label: 'SOC-Monitor' });
  proj = mon.project;

  // Format central HDD & link server room core
  proj.cctvTopology.devices = proj.cctvTopology.devices.map((d) => {
    if (d.id === hdd.placement.deviceRefId && d.storageConfig) {
      return { ...d, storageConfig: { ...d.storageConfig, capacityTb: 16, formatted: true, raidMode: 'raid1' } };
    }
    if (d.id === centralNvr.placement.deviceRefId && d.recorderConfig) {
      return { ...d, recorderConfig: { ...d.recorderConfig, channels: 32, hddFormatted: true, builtInHddTb: 16 } };
    }
    return d;
  });

  if (rtr.placement.deviceRefId && fw.placement.deviceRefId) {
    proj = connectNetworkDevicesInOffice(proj, rtr.placement.deviceRefId, fw.placement.deviceRefId, 'straight-through').project;
  }
  if (fw.placement.deviceRefId && core.placement.deviceRefId) {
    proj = connectNetworkDevicesInOffice(proj, fw.placement.deviceRefId, core.placement.deviceRefId, 'straight-through').project;
  }
  if (core.placement.deviceRefId && srv.placement.deviceRefId) {
    proj = connectNetworkDevicesInOffice(proj, core.placement.deviceRefId, srv.placement.deviceRefId, 'straight-through').project;
  }
  if (centralPoe.placement.deviceRefId && centralNvr.placement.deviceRefId) {
    proj = connectCctvDevicesInOffice(proj, centralPoe.placement.deviceRefId, centralNvr.placement.deviceRefId, 'ethernet').project;
  }
  if (hdd.placement.deviceRefId && centralNvr.placement.deviceRefId) {
    proj = connectCctvDevicesInOffice(proj, hdd.placement.deviceRefId, centralNvr.placement.deviceRefId, 'sata-storage').project;
  }
  if (mon.placement.deviceRefId && centralNvr.placement.deviceRefId) {
    proj = connectCctvDevicesInOffice(proj, mon.placement.deviceRefId, centralNvr.placement.deviceRefId, 'hdmi-vga').project;
  }

  // Add Floor Distribution Switches and link to Central Core Switch
  const floorDistMap = new Map<string, string>();
  const floorPoeMap = new Map<string, string>();

  floors.forEach((fl, fi) => {
    const dsw = addBuildingDevice(proj, {
      kind: 'network',
      deviceType: 'switch-l3',
      scope: 'floor',
      floorId: fl.id,
      x: 420,
      y: 330,
      label: `FL${fl.floorNumber}-DIST-SW`,
      vlanId: 99,
    });
    proj = dsw.project;
    if (dsw.placement.deviceRefId) {
      floorDistMap.set(fl.id, dsw.placement.deviceRefId);
      if (core.placement.deviceRefId) {
        proj = connectNetworkDevicesInOffice(
          proj,
          core.placement.deviceRefId,
          dsw.placement.deviceRefId,
          'straight-through'
        ).project;
      }
    }

    const fPoe = addBuildingDevice(proj, {
      kind: 'cctv',
      deviceType: 'poe-switch',
      scope: 'floor',
      floorId: fl.id,
      x: 560,
      y: 330,
      label: `FL${fl.floorNumber}-CCTV-PoE`,
    });
    proj = fPoe.project;
    if (fPoe.placement.deviceRefId) {
      floorPoeMap.set(fl.id, fPoe.placement.deviceRefId);
      if (centralPoe.placement.deviceRefId && fi > 0) {
        proj = connectCctvDevicesInOffice(
          proj,
          fPoe.placement.deviceRefId,
          centralPoe.placement.deviceRefId,
          'ethernet'
        ).project;
      } else if (centralNvr.placement.deviceRefId && fi === 0) {
        proj = connectCctvDevicesInOffice(
          proj,
          fPoe.placement.deviceRefId,
          centralPoe.placement.deviceRefId || centralNvr.placement.deviceRefId,
          'ethernet'
        ).project;
      }
    }
  });

  // Populate realistic starter infrastructure inside key departments (Accounts, HR, Reception, Security, IT)
  let camIpCursor = 101;
  const seedDepartment = (
    dept: OfficeDepartment,
    pcCount: number,
    withPrinter: boolean,
    withAp: boolean,
    camCount: number
  ) => {
    const swRes = addBuildingDevice(proj, {
      kind: 'network',
      deviceType: 'switch-l2',
      scope: 'department',
      floorId: dept.floorId,
      departmentId: dept.id,
      x: 700,
      y: 120,
      label: `${dept.code}-ACC-SW`,
      vlanId: dept.vlanId,
    });
    proj = swRes.project;
    const swId = swRes.placement.deviceRefId!;

    // Uplink dept access switch -> floor distribution switch
    const floorSwId = floorDistMap.get(dept.floorId);
    if (floorSwId) {
      proj = connectNetworkDevicesInOffice(proj, swId, floorSwId, 'straight-through').project;
    }

    for (let i = 0; i < pcCount; i += 1) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const pc = addBuildingDevice(proj, {
        kind: 'network',
        deviceType: 'pc',
        scope: 'department',
        floorId: dept.floorId,
        departmentId: dept.id,
        x: 110 + col * 120,
        y: 120 + row * 95,
        label: `${dept.code}-PC${i + 1}`,
        ipAddress: `192.168.${dept.vlanId}.${10 + i}`,
        vlanId: dept.vlanId,
      });
      proj = pc.project;
      if (pc.placement.deviceRefId) {
        proj = connectNetworkDevicesInOffice(proj, pc.placement.deviceRefId, swId, 'straight-through').project;
      }
    }

    if (withPrinter) {
      const prt = addBuildingDevice(proj, {
        kind: 'network',
        deviceType: 'network-printer',
        scope: 'department',
        floorId: dept.floorId,
        departmentId: dept.id,
        x: 520,
        y: 125,
        label: `${dept.code}-Printer`,
        ipAddress: `192.168.${dept.vlanId}.50`,
        vlanId: dept.vlanId,
      });
      proj = prt.project;
      if (prt.placement.deviceRefId) {
        proj = connectNetworkDevicesInOffice(proj, prt.placement.deviceRefId, swId, 'straight-through').project;
      }
    }

    if (withAp) {
      const ap = addBuildingDevice(proj, {
        kind: 'network',
        deviceType: 'access-point',
        scope: 'department',
        floorId: dept.floorId,
        departmentId: dept.id,
        x: 520,
        y: 260,
        label: `${dept.code}-WiFi-AP`,
        vlanId: dept.vlanId,
      });
      proj = ap.project;
      if (ap.placement.deviceRefId) {
        proj = connectNetworkDevicesInOffice(proj, ap.placement.deviceRefId, swId, 'straight-through').project;
      }
    }

    const fPoeId = floorPoeMap.get(dept.floorId);
    for (let c = 0; c < camCount; c += 1) {
      const cam = addBuildingDevice(proj, {
        kind: 'cctv',
        deviceType: c % 2 === 0 ? 'ip-dome' : 'ip-bullet',
        scope: 'department',
        floorId: dept.floorId,
        departmentId: dept.id,
        x: c === 0 ? 75 : 550,
        y: c === 0 ? 75 : 325,
        label: `${dept.code}-CAM${c + 1}`,
        ipAddress: `192.168.50.${camIpCursor++}`,
      });
      proj = cam.project;
      // Set nice inward-facing coverage angles
      proj.equipment = proj.equipment.map((e) =>
        e.id === cam.placement.id
          ? {
              ...e,
              cameraAngleDeg: c === 0 ? 32 : 210,
              fovDeg: 85,
              rangeMeters: 12,
            }
          : e
      );
      if (cam.placement.deviceRefId && fPoeId) {
        proj = connectCctvDevicesInOffice(proj, cam.placement.deviceRefId, fPoeId, 'ethernet-poe').project;
      }
      if (cam.placement.deviceRefId && centralNvr.placement.deviceRefId) {
        proj.cctvTopology.devices = proj.cctvTopology.devices.map((d) =>
          d.id === centralNvr.placement.deviceRefId &&
          d.recorderConfig &&
          !d.recorderConfig.registeredCameraIds.includes(cam.placement.deviceRefId!)
            ? {
                ...d,
                recorderConfig: {
                  ...d.recorderConfig,
                  registeredCameraIds: [...d.recorderConfig.registeredCameraIds, cam.placement.deviceRefId!],
                },
              }
            : d
        );
      }
    }
  };

  const deptById = new Map(allDepts.map((d) => [d.id, d]));
  if (deptById.has('d-rec')) seedDepartment(deptById.get('d-rec')!, 2, true, true, 1);
  if (deptById.has('d-sec')) seedDepartment(deptById.get('d-sec')!, 2, false, false, 2);
  if (deptById.has('d-acc')) seedDepartment(deptById.get('d-acc')!, 4, true, true, 2);
  if (deptById.has('d-hrd')) seedDepartment(deptById.get('d-hrd')!, 2, true, false, 1);
  if (deptById.has('d-itd')) seedDepartment(deptById.get('d-itd')!, 3, true, true, 1);
  if (deptById.has('d-who')) seedDepartment(deptById.get('d-who')!, 2, false, false, 2);

  return proj;
}

// ─── Floor & Department CRUD Operations ──────────────────────────────────────────

export function addFloorToBuilding(
  project: VirtualOfficeProject,
  name: string,
  floorNumber?: number
): { project: VirtualOfficeProject; floor: OfficeFloor } {
  const norm = normalizeOfficeProject(project);
  const floors = norm.floors || [];
  const nextNum = floorNumber ?? (floors.length > 0 ? Math.max(...floors.map((f) => f.floorNumber)) + 1 : 0);
  const floor: OfficeFloor = {
    id: uid('fl'),
    floorNumber: nextNum,
    name: name.trim() || `Floor ${nextNum}`,
    color: FLOOR_COLORS[floors.length % FLOOR_COLORS.length],
    order: floors.length,
    idfRoomName: `FL${nextNum} IDF Closet`,
    departments: [],
  };
  return {
    project: { ...norm, floors: [...floors, floor], updatedAt: Date.now() },
    floor,
  };
}

export function reorderFloorInBuilding(
  project: VirtualOfficeProject,
  floorId: string,
  direction: 'up' | 'down'
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(project);
  const floors = [...(norm.floors || [])];
  const idx = floors.findIndex((f) => f.id === floorId);
  if (idx < 0) return norm;
  const target = direction === 'up' ? idx - 1 : idx + 1;
  if (target < 0 || target >= floors.length) return norm;
  const [moved] = floors.splice(idx, 1);
  floors.splice(target, 0, moved);
  return {
    ...norm,
    floors: floors.map((f, i) => ({ ...f, order: i })),
    updatedAt: Date.now(),
  };
}

export function duplicateFloorInBuilding(
  project: VirtualOfficeProject,
  floorId: string
): { project: VirtualOfficeProject; floor: OfficeFloor | null } {
  const norm = normalizeOfficeProject(project);
  const source = (norm.floors || []).find((f) => f.id === floorId);
  if (!source) return { project: norm, floor: null };

  const newNum = Math.max(...(norm.floors || []).map((f) => f.floorNumber)) + 1;
  const newFloorId = uid('fl');
  const clonedFloor: OfficeFloor = {
    ...deepClone(source),
    id: newFloorId,
    floorNumber: newNum,
    name: `${source.name} (Copy)`,
    order: (norm.floors || []).length,
    idfRoomName: `FL${newNum} IDF Closet`,
    departments: [],
  };

  let nextProj: VirtualOfficeProject = {
    ...norm,
    floors: [...(norm.floors || []), clonedFloor],
  };

  for (const dept of source.departments) {
    const dup = duplicateDepartmentIntoFloor(nextProj, source.id, dept.id, newFloorId, dept.name);
    nextProj = dup.project;
  }

  return {
    project: nextProj,
    floor: (nextProj.floors || []).find((f) => f.id === newFloorId) || null,
  };
}

export function removeFloorFromBuilding(
  project: VirtualOfficeProject,
  floorId: string
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(project);
  const toRemove = norm.equipment.filter((e) => e.floorId === floorId && e.scope !== 'server-room');
  let next = norm;
  for (const eq of toRemove) {
    next = removeBuildingDevice(next, eq.id);
  }
  const floors = (next.floors || []).filter((f) => f.id !== floorId).map((f, i) => ({ ...f, order: i }));
  return {
    ...next,
    floors,
    structuralLinks: (next.structuralLinks || []).filter(
      (lk) => lk.sourceFloorId !== floorId && lk.targetFloorId !== floorId
    ),
    vlanPlan: next.vlanPlan.filter(
      (v) => !v.departmentId || floors.some((f) => f.departments.some((d) => d.id === v.departmentId))
    ),
    updatedAt: Date.now(),
  };
}

export function addDepartmentToFloor(
  project: VirtualOfficeProject,
  floorId: string,
  opts: {
    name: string;
    code?: string;
    type?: OfficeRoomType;
    vlanId?: number;
    color?: string;
    widthMeters?: number;
    heightMeters?: number;
    measurementUnit?: OfficeMeasurementUnit;
  }
): { project: VirtualOfficeProject; department: OfficeDepartment | null } {
  const norm = normalizeOfficeProject(project);
  const floor = (norm.floors || []).find((f) => f.id === floorId);
  if (!floor) return { project: norm, department: null };

  const allDepts = (norm.floors || []).flatMap((f) => f.departments);
  const usedVlans = new Set([...allDepts.map((d) => d.vlanId), ...norm.vlanPlan.map((v) => v.id)]);
  let nextVlan = opts.vlanId ?? 10;
  if (!opts.vlanId) {
    while (usedVlans.has(nextVlan) || nextVlan === 50 || nextVlan === 99) {
      nextVlan += 2;
    }
  }

  const deptId = uid('dept');
  const col = floor.departments.length % 3;
  const row = Math.floor(floor.departments.length / 3);
  const cleanName = opts.name.trim() || 'New Department';
  const code = (opts.code || cleanName.replace(/[^A-Za-z0-9]/g, '').slice(0, 3) || 'DPT').toUpperCase();
  const color = opts.color || FLOOR_COLORS[(allDepts.length + 1) % FLOOR_COLORS.length];
  const widthMeters = Math.max(4, Math.min(120, opts.widthMeters ?? DEFAULT_DEPT_WIDTH_METERS));
  const heightMeters = Math.max(4, Math.min(100, opts.heightMeters ?? DEFAULT_DEPT_HEIGHT_METERS));
  const roomW = Math.min(560, Math.max(120, widthMeters * DEPT_PIXELS_PER_METER - 80));
  const roomH = Math.min(320, Math.max(100, heightMeters * DEPT_PIXELS_PER_METER - 80));

  const dept: OfficeDepartment = {
    id: deptId,
    floorId,
    name: cleanName,
    code,
    type: opts.type || 'custom',
    color,
    order: floor.departments.length,
    zoneX: 30 + col * 280,
    zoneY: 60 + row * 210,
    zoneWidth: 260,
    zoneHeight: 190,
    widthMeters,
    heightMeters,
    measurementUnit: opts.measurementUnit === 'ft' ? 'ft' : 'm',
    walls: [],
    vlanId: nextVlan,
    subnet: `192.168.${nextVlan}.0/24`,
    gateway: `192.168.${nextVlan}.1`,
    dnsServer: '192.168.99.10',
    cctvVlanId: 50,
    cctvArchitecture: 'centralized',
    rooms: [
      makeDeptRoom(uid('rm'), `${cleanName} Workspace`, opts.type || 'custom', floorId, deptId, 40, 40, roomW, roomH, color),
    ],
  };

  return {
    project: {
      ...norm,
      floors: (norm.floors || []).map((f) =>
        f.id === floorId ? { ...f, departments: [...f.departments, dept] } : f
      ),
      vlanPlan: [
        ...norm.vlanPlan,
        { id: nextVlan, name: cleanName, subnet: dept.subnet, gateway: dept.gateway, purpose: 'office', departmentId: deptId },
      ],
      updatedAt: Date.now(),
    },
    department: dept,
  };
}

function duplicateDepartmentIntoFloor(
  project: VirtualOfficeProject,
  sourceFloorId: string,
  sourceDeptId: string,
  targetFloorId: string,
  overrideName?: string
): { project: VirtualOfficeProject; department: OfficeDepartment | null } {
  const norm = normalizeOfficeProject(project);
  const srcFloor = (norm.floors || []).find((f) => f.id === sourceFloorId);
  const tgtFloor = (norm.floors || []).find((f) => f.id === targetFloorId);
  const srcDept = srcFloor?.departments.find((d) => d.id === sourceDeptId);
  if (!srcDept || !tgtFloor) return { project: norm, department: null };

  const allDepts = (norm.floors || []).flatMap((f) => f.departments);
  const usedVlans = new Set([...allDepts.map((d) => d.vlanId), ...norm.vlanPlan.map((v) => v.id)]);
  let nextVlan = srcDept.vlanId + 2;
  while (usedVlans.has(nextVlan) || nextVlan === 50 || nextVlan === 99) nextVlan += 2;

  const newDeptId = uid('dept');
  const col = tgtFloor.departments.length % 3;
  const row = Math.floor(tgtFloor.departments.length / 3);
  const newDept: OfficeDepartment = {
    ...deepClone(srcDept),
    id: newDeptId,
    floorId: targetFloorId,
    name: overrideName || `${srcDept.name} (Copy)`,
    order: tgtFloor.departments.length,
    zoneX: 30 + col * 280,
    zoneY: 60 + row * 210,
    vlanId: nextVlan,
    subnet: `192.168.${nextVlan}.0/24`,
    gateway: `192.168.${nextVlan}.1`,
    rooms: srcDept.rooms.map((r) => ({ ...deepClone(r), id: uid('rm'), floorId: targetFloorId, departmentId: newDeptId })),
  };

  let nextProj: VirtualOfficeProject = {
    ...norm,
    floors: (norm.floors || []).map((f) =>
      f.id === targetFloorId ? { ...f, departments: [...f.departments, newDept] } : f
    ),
    vlanPlan: [
      ...norm.vlanPlan,
      { id: nextVlan, name: newDept.name, subnet: newDept.subnet, gateway: newDept.gateway, purpose: 'office', departmentId: newDeptId },
    ],
  };

  // Clone every equipment item & internal link inside this department independently
  const srcEq = norm.equipment.filter((e) => e.scope === 'department' && e.departmentId === sourceDeptId);
  const netRefMap = new Map<string, string>();
  const cctvRefMap = new Map<string, string>();

  for (const eq of srcEq) {
    const added = addBuildingDevice(nextProj, {
      kind: eq.kind,
      deviceType: eq.deviceType,
      scope: 'department',
      floorId: targetFloorId,
      departmentId: newDeptId,
      x: eq.x,
      y: eq.y,
      label: `${eq.label}-C`,
      vlanId: nextVlan,
    });
    nextProj = added.project;
    if (eq.kind === 'network' && eq.deviceRefId && added.placement.deviceRefId) {
      netRefMap.set(eq.deviceRefId, added.placement.deviceRefId);
    }
    if (eq.kind === 'cctv' && eq.deviceRefId && added.placement.deviceRefId) {
      cctvRefMap.set(eq.deviceRefId, added.placement.deviceRefId);
      nextProj.equipment = nextProj.equipment.map((x) =>
        x.id === added.placement.id
          ? {
              ...x,
              cameraAngleDeg: eq.cameraAngleDeg,
              fovDeg: eq.fovDeg,
              rangeMeters: eq.rangeMeters,
            }
          : x
      );
    }
  }

  for (const c of norm.networkTopology.connections) {
    const s = netRefMap.get(c.sourceDeviceId);
    const t = netRefMap.get(c.targetDeviceId);
    if (s && t) {
      nextProj = connectNetworkDevicesInOffice(nextProj, s, t, c.cableType).project;
    }
  }
  for (const c of norm.cctvTopology.connections) {
    const s = cctvRefMap.get(c.sourceDeviceId);
    const t = cctvRefMap.get(c.targetDeviceId);
    if (s && t) {
      nextProj = connectCctvDevicesInOffice(nextProj, s, t, c.cableType).project;
    }
  }

  return { project: nextProj, department: newDept };
}

export function duplicateDepartmentInBuilding(
  project: VirtualOfficeProject,
  floorId: string,
  departmentId: string
): { project: VirtualOfficeProject; department: OfficeDepartment | null } {
  return duplicateDepartmentIntoFloor(project, floorId, departmentId, floorId);
}

export function moveDepartmentBetweenFloors(
  project: VirtualOfficeProject,
  sourceFloorId: string,
  departmentId: string,
  targetFloorId: string
): VirtualOfficeProject {
  if (sourceFloorId === targetFloorId) return project;
  const norm = normalizeOfficeProject(project);
  const srcFloor = (norm.floors || []).find((f) => f.id === sourceFloorId);
  const tgtFloor = (norm.floors || []).find((f) => f.id === targetFloorId);
  const dept = srcFloor?.departments.find((d) => d.id === departmentId);
  if (!srcFloor || !tgtFloor || !dept) return norm;

  const movedDept: OfficeDepartment = {
    ...dept,
    floorId: targetFloorId,
    order: tgtFloor.departments.length,
    rooms: dept.rooms.map((r) => ({ ...r, floorId: targetFloorId })),
  };

  return {
    ...norm,
    floors: (norm.floors || []).map((f) => {
      if (f.id === sourceFloorId) {
        return { ...f, departments: f.departments.filter((d) => d.id !== departmentId) };
      }
      if (f.id === targetFloorId) {
        return { ...f, departments: [...f.departments, movedDept] };
      }
      return f;
    }),
    equipment: norm.equipment.map((eq) =>
      eq.scope === 'department' && eq.departmentId === departmentId
        ? { ...eq, floorId: targetFloorId }
        : eq
    ),
    updatedAt: Date.now(),
  };
}

export function runOfficePingTest(
  project: VirtualOfficeProject,
  sourceDeviceId: string,
  targetIp: string
) {
  return simulatePing(
    sourceDeviceId,
    targetIp,
    project.networkTopology.devices,
    project.networkTopology.connections
  );
}

export function removeDepartmentFromBuilding(
  project: VirtualOfficeProject,
  floorId: string,
  departmentId: string
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(project);
  const toRemove = norm.equipment.filter((e) => e.scope === 'department' && e.departmentId === departmentId);
  let next = norm;
  for (const eq of toRemove) {
    next = removeBuildingDevice(next, eq.id);
  }
  return {
    ...next,
    floors: (next.floors || []).map((f) =>
      f.id === floorId
        ? { ...f, departments: f.departments.filter((d) => d.id !== departmentId) }
        : f
    ),
    structuralLinks: (next.structuralLinks || []).filter(
      (lk) => lk.sourceDepartmentId !== departmentId && lk.targetDepartmentId !== departmentId
    ),
    vlanPlan: next.vlanPlan.filter((v) => v.departmentId !== departmentId),
    updatedAt: Date.now(),
  };
}

// ─── Scope Lookup Helpers ────────────────────────────────────────────────────────

export function findDepartmentById(project: VirtualOfficeProject, departmentId?: string) {
  if (!departmentId) return null;
  for (const fl of project.floors || []) {
    const dept = fl.departments.find((d) => d.id === departmentId);
    if (dept) return { floor: fl, department: dept };
  }
  return null;
}

export function getPlacementScopeLabel(
  project: VirtualOfficeProject,
  eq?: OfficeEquipmentPlacement
): string {
  if (!eq) return 'Building';
  if (eq.scope === 'server-room') return project.serverRoom?.name || 'Central Server Room';
  if (eq.scope === 'floor') {
    const fl = (project.floors || []).find((f) => f.id === eq.floorId);
    return fl ? `${fl.name} IDF` : 'Floor Distribution';
  }
  const match = findDepartmentById(project, eq.departmentId);
  return match ? `${match.floor.name} → ${match.department.name}` : 'Department';
}

export function getScopedEquipment(
  project: VirtualOfficeProject,
  scope: { type: 'building' | 'floor' | 'department' | 'server-room'; floorId?: string; departmentId?: string }
): OfficeEquipmentPlacement[] {
  const norm = normalizeOfficeProject(project);
  if (scope.type === 'building') return norm.equipment;
  if (scope.type === 'server-room') return norm.equipment.filter((e) => e.scope === 'server-room');
  if (scope.type === 'floor') {
    return norm.equipment.filter((e) => e.floorId === scope.floorId && e.scope !== 'server-room');
  }
  return norm.equipment.filter(
    (e) => e.scope === 'department' && e.departmentId === scope.departmentId
  );
}

// ─── Hierarchical Validation Engine ──────────────────────────────────────────────

export function validateOfficeBuilding(project: VirtualOfficeProject): OfficeValidationIssue[] {
  const norm = normalizeOfficeProject(project);
  const issues: OfficeValidationIssue[] = [];
  const eqByNetId = new Map<string, OfficeEquipmentPlacement>();
  const eqByCctvId = new Map<string, OfficeEquipmentPlacement>();

  norm.equipment.forEach((eq) => {
    if (eq.kind === 'network' && eq.deviceRefId) eqByNetId.set(eq.deviceRefId, eq);
    if (eq.kind === 'cctv' && eq.deviceRefId) eqByCctvId.set(eq.deviceRefId, eq);
  });

  // 1. Duplicate IP & invalid IPv4/Mask checks across BOTH Network & CCTV
  const ipOwners = new Map<string, Array<{ name: string; floorId?: string; departmentId?: string; refId: string; system: 'network' | 'cctv' }>>();

  for (const dev of norm.networkTopology.devices) {
    const eq = eqByNetId.get(dev.id);
    const deptMatch = eq?.departmentId ? findDepartmentById(norm, eq.departmentId) : null;

    for (const iface of dev.interfaces) {
      if (!iface.ipAddress) continue;
      if (!isValidIPv4(iface.ipAddress)) {
        issues.push({
          id: `ip-inv-${dev.id}-${iface.id}`,
          severity: 'critical',
          system: 'ip',
          title: `Invalid IPv4 on ${dev.name}`,
          message: `Interface ${iface.name} has invalid IPv4 "${iface.ipAddress}".`,
          suggestion: 'Enter a valid IPv4 address such as 192.168.20.10.',
          floorId: eq?.floorId,
          departmentId: eq?.departmentId,
          deviceRefId: dev.id,
        });
        continue;
      }
      if (iface.subnetMask && !isValidSubnetMask(iface.subnetMask)) {
        issues.push({
          id: `mask-inv-${dev.id}-${iface.id}`,
          severity: 'critical',
          system: 'ip',
          title: `Invalid Subnet Mask on ${dev.name}`,
          message: `Interface ${iface.name} uses invalid subnet mask "${iface.subnetMask}".`,
          suggestion: 'Use a contiguous mask like 255.255.255.0 (/24).',
          floorId: eq?.floorId,
          departmentId: eq?.departmentId,
          deviceRefId: dev.id,
        });
      }
      const list = ipOwners.get(iface.ipAddress) || [];
      list.push({ name: `${dev.name} (${iface.name})`, floorId: eq?.floorId, departmentId: eq?.departmentId, refId: dev.id, system: 'network' });
      ipOwners.set(iface.ipAddress, list);

      // Subnet vs Department Gateway check
      if (deptMatch && ['pc', 'laptop', 'printer', 'network-printer', 'ip-phone'].includes(dev.type)) {
        if (dev.defaultGateway && isValidIPv4(dev.defaultGateway) && !isSameSubnet(iface.ipAddress, iface.subnetMask || '255.255.255.0', dev.defaultGateway)) {
          issues.push({
            id: `gw-mismatch-${dev.id}`,
            severity: 'warning',
            system: 'ip',
            title: `Gateway Subnet Mismatch on ${dev.name}`,
            message: `IP ${iface.ipAddress} is not in the same subnet as gateway ${dev.defaultGateway}.`,
            suggestion: `Set the gateway to an address inside ${deptMatch.department.subnet}.`,
            floorId: eq?.floorId,
            departmentId: eq?.departmentId,
            deviceRefId: dev.id,
          });
        }
      }
    }

    // Check disconnected devices (including cross-system bridge links)
    const connected =
      norm.networkTopology.connections.some(
        (c) => c.sourceDeviceId === dev.id || c.targetDeviceId === dev.id
      ) ||
      (norm.crossSystemLinks || []).some(
        (lk) =>
          (lk.sourceKind === 'network' && lk.sourceDeviceId === dev.id) ||
          (lk.targetKind === 'network' && lk.targetDeviceId === dev.id)
      );
    if (!connected) {
      issues.push({
        id: `disc-net-${dev.id}`,
        severity: 'warning',
        system: 'network',
        title: `Disconnected Device: ${dev.name}`,
        message: `${dev.name} (${dev.type}) has no active network cable attached.`,
        suggestion: `Connect ${dev.name} to a department access switch or floor distribution switch.`,
        floorId: eq?.floorId,
        departmentId: eq?.departmentId,
        deviceRefId: dev.id,
      });
    }

    // Invalid VLAN check (outside 1-4094)
    if (eq?.vlanId !== undefined && (eq.vlanId < 1 || eq.vlanId > 4094)) {
      issues.push({
        id: `vlan-inv-${dev.id}`,
        severity: 'critical',
        system: 'vlan',
        title: `Invalid VLAN ID on ${dev.name}`,
        message: `Assigned VLAN ${eq.vlanId} is outside IEEE 802.1Q range (1–4094).`,
        suggestion: 'Choose a valid VLAN ID between 1 and 4094.',
        floorId: eq?.floorId,
        departmentId: eq?.departmentId,
        deviceRefId: dev.id,
      });
    }
  }

  for (const cdev of norm.cctvTopology.devices) {
    const eq = eqByCctvId.get(cdev.id);
    const ip = cdev.cameraConfig?.signalType === 'ip' ? cdev.cameraConfig.ipAddress : cdev.recorderConfig?.ipAddress;
    if (ip) {
      if (!isValidIPv4(ip)) {
        issues.push({
          id: `cctv-ip-inv-${cdev.id}`,
          severity: 'critical',
          system: 'ip',
          title: `Invalid IPv4 on ${cdev.name}`,
          message: `CCTV device has invalid IPv4 address "${ip}".`,
          suggestion: 'Assign a valid static IPv4 on the CCTV subnet (e.g. 192.168.50.x).',
          floorId: eq?.floorId,
          departmentId: eq?.departmentId,
          deviceRefId: cdev.id,
        });
      } else {
        const list = ipOwners.get(ip) || [];
        list.push({ name: cdev.name, floorId: eq?.floorId, departmentId: eq?.departmentId, refId: cdev.id, system: 'cctv' });
        ipOwners.set(ip, list);
      }
    }
  }

  ipOwners.forEach((owners, ip) => {
    if (owners.length > 1) {
      issues.push({
        id: `dup-ip-${ip}`,
        severity: 'critical',
        system: 'ip',
        title: `Duplicate IP Address: ${ip}`,
        message: `IP ${ip} is assigned to multiple devices: ${owners.map((o) => o.name).join(', ')}.`,
        suggestion: 'Assign a unique IPv4 address to each device to prevent ARP conflicts.',
        floorId: owners[0].floorId,
        departmentId: owners[0].departmentId,
        deviceRefId: owners[0].refId,
      });
    }
  });

  // 2. Department Uplink Validation (when NOT independent mode)
  if ((norm.infrastructureMode || 'centralized') !== 'independent') {
    for (const fl of norm.floors || []) {
      const floorEq = norm.equipment.filter((e) => e.floorId === fl.id && e.scope === 'floor' && e.kind === 'network');
      const srEqIds = new Set(
        norm.equipment.filter((e) => e.scope === 'server-room' && e.kind === 'network' && e.deviceRefId).map((e) => e.deviceRefId!)
      );
      if (floorEq.length > 0 && srEqIds.size > 0) {
        const floorNetIds = new Set(floorEq.map((e) => e.deviceRefId!).filter(Boolean));
        const hasFloorToCore = norm.networkTopology.connections.some(
          (c) =>
            (floorNetIds.has(c.sourceDeviceId) && srEqIds.has(c.targetDeviceId)) ||
            (floorNetIds.has(c.targetDeviceId) && srEqIds.has(c.sourceDeviceId))
        );
        if (!hasFloorToCore) {
          issues.push({
            id: `uplink-floor-${fl.id}`,
            severity: 'warning',
            system: 'uplink',
            title: `Missing Backbone Uplink: ${fl.name}`,
            message: `${fl.name} distribution switch is not connected to the Central Server Room.`,
            suggestion: 'Open the Topology tab and connect the floor distribution switch to HQ-Core-SW-L3.',
            floorId: fl.id,
          });
        }
      }

      for (const dept of fl.departments) {
        const deptNetEq = norm.equipment.filter((e) => e.scope === 'department' && e.departmentId === dept.id && e.kind === 'network' && e.deviceRefId);
        const deptSw = deptNetEq.find((e) => e.deviceType === 'switch-l2' || e.deviceType === 'switch-l3');
        if (deptSw?.deviceRefId) {
          const deptIds = new Set(deptNetEq.map((e) => e.deviceRefId!));
          const hasExternalLink = norm.networkTopology.connections.some(
            (c) =>
              (c.sourceDeviceId === deptSw.deviceRefId && !deptIds.has(c.targetDeviceId)) ||
              (c.targetDeviceId === deptSw.deviceRefId && !deptIds.has(c.sourceDeviceId))
          );
          if (!hasExternalLink) {
            issues.push({
              id: `uplink-dept-${dept.id}`,
              severity: 'warning',
              system: 'uplink',
              title: `Missing Department Uplink: ${dept.name}`,
              message: `${dept.name} switch (${deptSw.label}) has no uplink to its floor distribution switch or server room.`,
              suggestion: `Connect ${deptSw.label} to ${fl.name} distribution switch in the Topology view.`,
              floorId: fl.id,
              departmentId: dept.id,
              deviceRefId: deptSw.deviceRefId,
            });
          }
        }
      }
    }
  }

  // 3. Live CCTV Validation via evaluateCctvSystem()
  if (norm.cctvTopology.devices.length > 0) {
    const diag = evaluateCctvSystem(norm.cctvTopology);
    Object.values(diag.switchPoeUsage).forEach((swUsage, idx) => {
      const swId = Object.keys(diag.switchPoeUsage)[idx];
      if (swUsage.overloaded) {
        const sw = norm.cctvTopology.devices.find((d) => d.id === swId);
        const eq = eqByCctvId.get(swId);
        issues.push({
          id: `poe-over-${swId}`,
          severity: 'critical',
          system: 'poe',
          title: `PoE Budget Overload: ${sw?.name || swId}`,
          message: `Connected cameras draw ${swUsage.usedWatts}W exceeding switch budget of ${swUsage.budgetWatts}W.`,
          suggestion: 'Upgrade to a higher-wattage PoE+ switch, split cameras across switches, or use local 12V adapters.',
          floorId: eq?.floorId,
          departmentId: eq?.departmentId,
          deviceRefId: swId,
        });
      }
    });

    Object.values(diag.cameraDiagnostics).forEach((cd) => {
      const eq = eqByCctvId.get(cd.cameraId);
      if (!cd.online) {
        issues.push({
          id: `cam-off-${cd.cameraId}`,
          severity: 'critical',
          system: 'cctv',
          title: `Camera Offline: ${cd.cameraName}`,
          message: cd.reason || 'Camera has no valid network or power connection.',
          suggestion: 'Connect camera to a powered PoE switch on the CCTV subnet.',
          floorId: eq?.floorId,
          departmentId: eq?.departmentId,
          deviceRefId: cd.cameraId,
        });
      } else if (!cd.recording) {
        issues.push({
          id: `cam-norec-${cd.cameraId}`,
          severity: 'warning',
          system: 'cctv',
          title: `Camera Not Recording: ${cd.cameraName}`,
          message: cd.reason || 'No formatted NVR/DVR recording destination assigned.',
          suggestion: 'Register this camera on an NVR/DVR and ensure the surveillance HDD is formatted.',
          floorId: eq?.floorId,
          departmentId: eq?.departmentId,
          deviceRefId: cd.cameraId,
        });
      }
    });
  }

  return issues;
}

/** Computes complete building KPI stats, optionally filtered to a floor or department */
export function computeBuildingStats(
  project: VirtualOfficeProject,
  issues?: OfficeValidationIssue[],
  scope?: { type: 'building' | 'floor' | 'department' | 'server-room'; floorId?: string; departmentId?: string }
): OfficeBuildingStats {
  const norm = normalizeOfficeProject(project);
  const allIssues = issues ?? validateOfficeBuilding(norm);
  const eq = scope ? getScopedEquipment(norm, scope) : norm.equipment;

  const scopedNetIds = new Set(eq.filter((e) => e.kind === 'network' && e.deviceRefId).map((e) => e.deviceRefId!));
  const scopedCctvIds = new Set(eq.filter((e) => e.kind === 'cctv' && e.deviceRefId).map((e) => e.deviceRefId!));
  const filteredIssues = scope && scope.type !== 'building'
    ? allIssues.filter((i) => {
        if (scope.type === 'department') return i.departmentId === scope.departmentId;
        if (scope.type === 'floor') return i.floorId === scope.floorId;
        return !i.departmentId;
      })
    : allIssues;

  const netConns = norm.networkTopology.connections.filter(
    (c) => scopedNetIds.has(c.sourceDeviceId) || scopedNetIds.has(c.targetDeviceId)
  );
  const cctvConns = norm.cctvTopology.connections.filter(
    (c) => scopedCctvIds.has(c.sourceDeviceId) || scopedCctvIds.has(c.targetDeviceId)
  );

  const crossConns = (norm.crossSystemLinks || []).filter((lk) => {
    const srcHit =
      (lk.sourceKind === 'network' && scopedNetIds.has(lk.sourceDeviceId)) ||
      (lk.sourceKind === 'cctv' && scopedCctvIds.has(lk.sourceDeviceId));
    const dstHit =
      (lk.targetKind === 'network' && scopedNetIds.has(lk.targetDeviceId)) ||
      (lk.targetKind === 'cctv' && scopedCctvIds.has(lk.targetDeviceId));
    return srcHit || dstHit;
  });

  let activeLinks = 0;
  netConns.forEach((c) => {
    if (evaluateConnectionStatus(c, norm.networkTopology.devices).isUp) activeLinks += 1;
  });
  const cctvDiag = norm.cctvTopology.devices.length > 0 ? evaluateCctvSystem(norm.cctvTopology) : null;
  cctvConns.forEach((c) => {
    if (cctvDiag?.connectionStates[c.id]?.up) activeLinks += 1;
  });
  crossConns.forEach((lk) => {
    const sDev =
      lk.sourceKind === 'network'
        ? norm.networkTopology.devices.find((d) => d.id === lk.sourceDeviceId)
        : norm.cctvTopology.devices.find((d) => d.id === lk.sourceDeviceId);
    const tDev =
      lk.targetKind === 'network'
        ? norm.networkTopology.devices.find((d) => d.id === lk.targetDeviceId)
        : norm.cctvTopology.devices.find((d) => d.id === lk.targetDeviceId);
    if (sDev?.powerOn && tDev?.powerOn) activeLinks += 1;
  });

  const disconnected = eq.filter((e) => {
    if (!e.deviceRefId) return false;
    const inCross = (norm.crossSystemLinks || []).some(
      (lk) =>
        (lk.sourceKind === e.kind && lk.sourceDeviceId === e.deviceRefId) ||
        (lk.targetKind === e.kind && lk.targetDeviceId === e.deviceRefId)
    );
    if (inCross) return false;
    if (e.kind === 'network') {
      return !norm.networkTopology.connections.some(
        (c) => c.sourceDeviceId === e.deviceRefId || c.targetDeviceId === e.deviceRefId
      );
    }
    if (e.kind === 'cctv') {
      return !norm.cctvTopology.connections.some(
        (c) => c.sourceDeviceId === e.deviceRefId || c.targetDeviceId === e.deviceRefId
      );
    }
    return false;
  }).length;

  const floors = norm.floors || [];
  const allDepts = floors.flatMap((f) => f.departments);
  const totalRooms =
    (norm.serverRoom?.rooms.length || 0) +
    allDepts.reduce((s, d) => s + d.rooms.length, 0);

  return {
    totalFloors: floors.length,
    totalDepartments: allDepts.length,
    totalRooms,
    totalComputers: eq.filter((e) => e.deviceType === 'pc' || e.deviceType === 'laptop').length,
    totalPrinters: eq.filter((e) => e.deviceType === 'printer' || e.deviceType === 'network-printer').length,
    totalSwitches: eq.filter((e) => e.deviceType === 'switch-l2' || e.deviceType === 'switch-l3' || e.deviceType === 'poe-switch' || e.deviceType === 'ethernet-switch').length,
    totalRouters: eq.filter((e) => e.deviceType === 'router' || e.deviceType === 'wireless-router' || e.deviceType === 'cctv-router').length,
    totalAccessPoints: eq.filter((e) => e.deviceType === 'access-point').length,
    totalServers: eq.filter((e) => e.deviceType === 'server').length,
    totalIpPhones: eq.filter((e) => e.deviceType === 'ip-phone').length,
    totalCameras: eq.filter((e) => ['ip-dome', 'ip-bullet', 'ptz-camera', 'analog-bullet', 'analog-dome', 'indoor-camera', 'outdoor-camera'].includes(e.deviceType as string)).length,
    totalNvrs: eq.filter((e) => ['nvr', 'dvr', 'hybrid-dvr'].includes(e.deviceType as string)).length,
    totalInfraUnits: eq.filter((e) => e.kind === 'infra').length,
    activeConnections: activeLinks,
    totalConnections: netConns.length + cctvConns.length + crossConns.length,
    disconnectedDevices: disconnected,
    configurationErrors: filteredIssues.filter((i) => i.severity === 'critical').length,
    configurationWarnings: filteredIssues.filter((i) => i.severity === 'warning').length,
  };
}

/** Detects approximate camera coverage overlaps and room blind spots inside a department canvas */
export function detectCameraCoverageIssues(
  rooms: OfficeRoom[],
  equipment: OfficeEquipmentPlacement[],
  pixelsPerMeter = 20
): { overlappingPairs: Array<[string, string]>; uncoveredRooms: OfficeRoom[] } {
  const cameras = equipment.filter(
    (e) => e.kind === 'cctv' && typeof e.cameraAngleDeg === 'number'
  );
  const overlappingPairs: Array<[string, string]> = [];

  for (let i = 0; i < cameras.length; i += 1) {
    for (let j = i + 1; j < cameras.length; j += 1) {
      const a = cameras[i];
      const b = cameras[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const rA = (a.rangeMeters || 10) * pixelsPerMeter;
      const rB = (b.rangeMeters || 10) * pixelsPerMeter;
      if (dist < (rA + rB) * 0.65) {
        overlappingPairs.push([a.label, b.label]);
      }
    }
  }

  const uncoveredRooms = rooms.filter((rm) => {
    const cx = rm.x + rm.width / 2;
    const cy = rm.y + rm.height / 2;
    return !cameras.some((cam) => {
      const dist = Math.hypot(cx - cam.x, cy - cam.y);
      const r = (cam.rangeMeters || 10) * pixelsPerMeter;
      return dist <= r;
    });
  });

  return { overlappingPairs, uncoveredRooms };
}

/** Enhanced hierarchical cable schedule including scopes, speeds, VLANs & cross-floor backbone tag */
export function buildHierarchicalCableSchedule(project: VirtualOfficeProject): OfficeCableScheduleRow[] {
  const norm = normalizeOfficeProject(project);
  const ppm = Math.max(5, norm.pixelsPerMeter || 20);
  const eqByRef = new Map<string, OfficeEquipmentPlacement>();
  norm.equipment.forEach((eq) => {
    if (eq.deviceRefId) eqByRef.set(eq.deviceRefId, eq);
  });

  const rows: OfficeCableScheduleRow[] = [];
  const calcMeters = (a?: OfficeEquipmentPlacement, b?: OfficeEquipmentPlacement) => {
    if (!a || !b) return 10;
    const sameDept = a.scope === 'department' && b.scope === 'department' && a.departmentId === b.departmentId;
    const sameFloor = a.floorId && b.floorId && a.floorId === b.floorId;
    const riserBonus = sameDept ? 3 : sameFloor ? 12 : 28; // realistic vertical riser allowance across floors
    const manhattan = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    return Math.max(2, Math.round((manhattan / ppm) * 1.2 + riserBonus));
  };

  norm.networkTopology.connections.forEach((c, idx) => {
    const src = norm.networkTopology.devices.find((d) => d.id === c.sourceDeviceId);
    const dst = norm.networkTopology.devices.find((d) => d.id === c.targetDeviceId);
    if (!src || !dst) return;
    const sEq = eqByRef.get(src.id);
    const dEq = eqByRef.get(dst.id);
    const srcIf = src.interfaces.find((i) => i.id === c.sourceInterfaceId);
    const dstIf = dst.interfaces.find((i) => i.id === c.targetInterfaceId);
    const isBackbone =
      (sEq?.scope === 'server-room' && dEq?.scope === 'floor') ||
      (dEq?.scope === 'server-room' && sEq?.scope === 'floor');
    const isUplink = !isBackbone && sEq?.departmentId !== dEq?.departmentId;
    const statusObj = evaluateConnectionStatus(c, norm.networkTopology.devices);

    rows.push({
      cableId: `${isBackbone ? 'BB' : isUplink ? 'UP' : 'NET'}-${String(idx + 1).padStart(3, '0')}`,
      sourceName: src.name,
      sourcePort: srcIf?.name || 'eth0',
      sourceScope: getPlacementScopeLabel(norm, sEq),
      destinationName: dst.name,
      destinationPort: dstIf?.name || 'eth0',
      destinationScope: getPlacementScopeLabel(norm, dEq),
      cableType: c.cableType === 'fiber' ? 'OS2 Fiber' : c.cableType === 'wireless' ? 'Wi-Fi 6' : 'Cat6 UTP',
      speedLabel: c.cableType === 'fiber' ? '10 Gbps' : '1 Gbps',
      vlanLabel: sEq?.vlanId ? `VLAN ${sEq.vlanId}` : 'Trunk',
      system: isBackbone ? 'Backbone' : isUplink ? 'Uplink' : 'Network',
      estimatedLengthMeters: calcMeters(sEq, dEq),
      status: statusObj.isUp ? 'UP' : 'DOWN',
    });
  });

  norm.cctvTopology.connections.forEach((c, idx) => {
    const src = norm.cctvTopology.devices.find((d) => d.id === c.sourceDeviceId);
    const dst = norm.cctvTopology.devices.find((d) => d.id === c.targetDeviceId);
    if (!src || !dst) return;
    const sEq = eqByRef.get(src.id);
    const dEq = eqByRef.get(dst.id);
    const srcP = src.ports.find((p) => p.id === c.sourcePortId);
    const dstP = dst.ports.find((p) => p.id === c.targetPortId);
    rows.push({
      cableId: `CCTV-${String(idx + 1).padStart(3, '0')}`,
      sourceName: src.name,
      sourcePort: srcP?.name || 'P1',
      sourceScope: getPlacementScopeLabel(norm, sEq),
      destinationName: dst.name,
      destinationPort: dstP?.name || 'P1',
      destinationScope: getPlacementScopeLabel(norm, dEq),
      cableType:
        c.cableType === 'bnc'
          ? 'RG59 Coax'
          : c.cableType === 'hdmi-vga'
          ? 'HDMI'
          : c.cableType === 'sata-storage'
          ? 'SATA'
          : c.cableType === 'ethernet-poe'
          ? 'Cat6 PoE'
          : 'Cat6 Data',
      speedLabel: c.cableType === 'sata-storage' ? '6 Gbps' : c.cableType === 'hdmi-vga' ? 'Video' : '1 Gbps',
      vlanLabel: 'VLAN 50',
      system: 'CCTV',
      estimatedLengthMeters: c.cableType === 'sata-storage' ? 0.5 : calcMeters(sEq, dEq),
      status: src.powerOn && dst.powerOn ? 'UP' : 'DOWN',
    });
  });

  (norm.crossSystemLinks || []).forEach((lk, idx) => {
    const sDev =
      lk.sourceKind === 'network'
        ? norm.networkTopology.devices.find((d) => d.id === lk.sourceDeviceId)
        : norm.cctvTopology.devices.find((d) => d.id === lk.sourceDeviceId);
    const tDev =
      lk.targetKind === 'network'
        ? norm.networkTopology.devices.find((d) => d.id === lk.targetDeviceId)
        : norm.cctvTopology.devices.find((d) => d.id === lk.targetDeviceId);
    if (!sDev || !tDev) return;
    const sEq = eqByRef.get(sDev.id);
    const dEq = eqByRef.get(tDev.id);
    const sPortName =
      lk.sourceKind === 'network'
        ? norm.networkTopology.devices.find((d) => d.id === lk.sourceDeviceId)?.interfaces.find((i) => i.id === lk.sourcePortId)?.name || 'eth'
        : norm.cctvTopology.devices.find((d) => d.id === lk.sourceDeviceId)?.ports.find((p) => p.id === lk.sourcePortId)?.name || 'P';
    const tPortName =
      lk.targetKind === 'network'
        ? norm.networkTopology.devices.find((d) => d.id === lk.targetDeviceId)?.interfaces.find((i) => i.id === lk.targetPortId)?.name || 'eth'
        : norm.cctvTopology.devices.find((d) => d.id === lk.targetDeviceId)?.ports.find((p) => p.id === lk.targetPortId)?.name || 'P';
    rows.push({
      cableId: `BRG-${String(idx + 1).padStart(3, '0')}`,
      sourceName: sDev.name,
      sourcePort: sPortName,
      sourceScope: getPlacementScopeLabel(norm, sEq),
      destinationName: tDev.name,
      destinationPort: tPortName,
      destinationScope: getPlacementScopeLabel(norm, dEq),
      cableType: lk.cableType === 'fiber' ? 'OS2 Fiber' : lk.cableType === 'ethernet-poe' ? 'Cat6 PoE' : 'Cat6 UTP',
      speedLabel: lk.cableType === 'fiber' ? '10 Gbps' : '1 Gbps',
      vlanLabel: 'Trunk / CCTV',
      system: 'Backbone',
      estimatedLengthMeters: calcMeters(sEq, dEq),
      status: sDev.powerOn && tDev.powerOn ? 'UP' : 'DOWN',
    });
  });

  return rows;
}
