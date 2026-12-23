import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Activity,
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Camera,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Menu,
  Monitor,
  Network,
  Redo2,
  Save,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  Trash2,
  Trophy,
  Tv,
  Undo2,
  Upload,
  Wrench,
} from 'lucide-react';
import type {
  OfficeCctvArchitecture,
  OfficeDepartment,
  OfficeDepartmentSubView,
  OfficeEquipmentKind,
  OfficeFloor,
  OfficeInfraDeviceType,
  OfficeInfrastructureMode,
  OfficeMainView,
  OfficeMeasurementUnit,
  OfficeRoom,
  OfficeSaveScope,
  OfficeValidationIssue,
  OfficeWall,
  VirtualOfficeProject,
} from '../../types/itWorld';
import type { CableType, DeviceType } from '../../types/network';
import type { CctvCableType, CctvDeviceType } from '../../types/cctv';
import {
  DEFAULT_DEPT_HEIGHT_METERS,
  DEFAULT_DEPT_WIDTH_METERS,
  DEPT_PIXELS_PER_METER,
  addBuildingDevice,
  addDepartmentToFloor,
  addFloorToBuilding,
  addOpeningToWall,
  addWallToDepartment,
  buildHierarchicalCableSchedule,
  computeBuildingStats,
  connectCctvDevicesInOffice,
  connectNetworkDevicesInOffice,
  createBlankBuildingProject,
  createFourFloorStarterProject,
  duplicateDepartmentInBuilding,
  duplicateFloorInBuilding,
  findDepartmentById,
  findOutOfBoundsObjects,
  formatDeptMeasure,
  moveDepartmentBetweenFloors,
  normalizeOfficeProject,
  removeBuildingDevice,
  removeDepartmentFromBuilding,
  removeFloorFromBuilding,
  removeOpeningFromWall,
  removeWallFromDepartment,
  reorderFloorInBuilding,
  updateDepartmentDimensions,
  updateWallInDepartment,
  validateOfficeBuilding,
} from '../../engine/officeBuildingEngine';
import { computeOfficePoeSummary } from '../../engine/officeEngine';
import {
  clearOfficeRecoveryDraft,
  loadOfficeRecoveryDraft,
  mergeOfficeScopes,
  saveOfficeRecoveryDraft,
  type OfficeRecoveryDraft,
} from '../../services/itWorldService';
import { AdminConfirmModal, type AdminConfirmConfig } from '../admin/AdminConfirmModal';
import { OfficeSidebarTree } from './office/OfficeSidebarTree';
import { OfficeOverviewDashboard } from './office/OfficeOverviewDashboard';
import { OfficeFloorPlanView } from './office/OfficeFloorPlanView';
import { OfficeDepartmentCanvas } from './office/OfficeDepartmentCanvas';
import { OfficeTopologyView } from './office/OfficeTopologyView';
import { OfficeReportModal } from './office/OfficeReportModal';
import { VirtualWindowsPcView } from './VirtualWindowsPcView';
import { TrafficMonitorView } from './TrafficMonitorView';
import { AiNetworkEngineerView } from './AiNetworkEngineerView';
import { CctvControlRoomView } from './CctvControlRoomView';
import { ItToolsCenterView } from './ItToolsCenterView';

interface VirtualOfficeBuilderViewProps {
  lang?: 'en' | 'si';
  project: VirtualOfficeProject;
  savedProjects: VirtualOfficeProject[];
  initialFloorId?: string;
  initialDepartmentId?: string;
  initialSubView?: OfficeDepartmentSubView;
  onSaveProject: (proj: VirtualOfficeProject, scopes?: OfficeSaveScope[]) => Promise<void> | void;
  onSelectProject: (proj: VirtualOfficeProject) => void;
  onNewProject?: () => void;
  onDeleteProject?: (projectId: string) => Promise<void> | void;
  onUpdateProject: (proj: VirtualOfficeProject) => void;
  onOpenNetworkSimulator: (ctx?: { floorId?: string; departmentId?: string; subView?: OfficeDepartmentSubView }) => void;
  onOpenCctvLab: (ctx?: { floorId?: string; departmentId?: string; subView?: OfficeDepartmentSubView }) => void;
  onOpenControlRoom: () => void;
  onOpenHowToUse?: () => void;
  onOpenChallenges?: () => void;
  onOpenCareer?: () => void;
  onOpenAchievements?: () => void;
}

const MAX_HISTORY = 25;
const AUTOSAVE_DEBOUNCE_MS = 1200;

export const VirtualOfficeBuilderView: React.FC<VirtualOfficeBuilderViewProps> = ({
  lang = 'en',
  project: rawProject,
  savedProjects,
  initialFloorId,
  initialDepartmentId,
  initialSubView,
  onSaveProject,
  onSelectProject,
  onDeleteProject,
  onUpdateProject,
  onOpenNetworkSimulator,
  onOpenCctvLab,
  onOpenControlRoom,
  onOpenHowToUse,
  onOpenChallenges,
  onOpenCareer,
  onOpenAchievements,
}) => {
  const project = useMemo(() => normalizeOfficeProject(rawProject), [rawProject]);
  const floors = project.floors || [];

  const [activeView, setActiveView] = useState<OfficeMainView>(
    initialDepartmentId ? 'department' : 'overview'
  );
  const [deptSubView, setDeptSubView] = useState<OfficeDepartmentSubView>(initialSubView || 'layout');
  const [selectedFloorId, setSelectedFloorId] = useState<string>(
    initialFloorId || floors[0]?.id || ''
  );
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>(
    initialDepartmentId || floors[0]?.departments[0]?.id || ''
  );
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'props' | 'validation' | 'cables' | 'poe'>('props');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'offline'>('idle');
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(project.lastSavedAt || project.updatedAt || null);
  const [recoveryDraft, setRecoveryDraft] = useState<OfficeRecoveryDraft | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [confirmConfig, setConfirmConfig] = useState<AdminConfirmConfig | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Undo / Redo stack
  const [past, setPast] = useState<VirtualOfficeProject[]>([]);
  const [future, setFuture] = useState<VirtualOfficeProject[]>([]);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Autosave refs (latest state + dirty scopes so rapid switching never loses edits)
  const latestProjectRef = useRef<VirtualOfficeProject>(project);
  latestProjectRef.current = project;
  const dirtyScopesRef = useRef<OfficeSaveScope[]>([]);
  const autosaveTimerRef = useRef<number | null>(null);
  const saveInFlightRef = useRef<boolean>(false);

  // Sync saved timestamp & check for newer local crash-recovery draft when switching projects
  useEffect(() => {
    setLastSavedAt(project.lastSavedAt || project.updatedAt || null);
    const draft = loadOfficeRecoveryDraft(project.id);
    if (draft && draft.savedAt > (project.lastSavedAt || project.updatedAt || 0) + 500) {
      setRecoveryDraft(draft);
    } else {
      setRecoveryDraft(null);
    }
    dirtyScopesRef.current = [];
    setSaveState('idle');
    setSaveErrorMsg(null);
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  // Keep selected floor & dept valid when switching projects
  useEffect(() => {
    if (!floors.some((f) => f.id === selectedFloorId)) {
      setSelectedFloorId(floors[0]?.id || '');
    }
    const foundDept = findDepartmentById(project, selectedDepartmentId);
    if (!foundDept) {
      setSelectedDepartmentId(floors[0]?.departments[0]?.id || '');
    }
  }, [floors, project, selectedDepartmentId, selectedFloorId]);

  const flushSave = useCallback(
    async (explicitScopes?: OfficeSaveScope[]) => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      const scopes = explicitScopes
        ? mergeOfficeScopes(dirtyScopesRef.current, explicitScopes)
        : dirtyScopesRef.current;
      if (scopes.length === 0) return;

      const snapshot = latestProjectRef.current;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        saveOfficeRecoveryDraft(snapshot, scopes);
        setSaveState('offline');
        setSaveErrorMsg('Offline — changes stored locally and will sync when back online.');
        return;
      }
      if (saveInFlightRef.current) return;
      saveInFlightRef.current = true;
      dirtyScopesRef.current = [];
      setSaveState('saving');
      setSaveErrorMsg(null);
      try {
        await onSaveProject(snapshot, scopes);
        const now = Date.now();
        setLastSavedAt(now);
        clearOfficeRecoveryDraft(snapshot.id);
        setRecoveryDraft(null);
        // If new edits arrived while saving, stay dirty & re-queue
        if (dirtyScopesRef.current.length > 0) {
          setSaveState('dirty');
          autosaveTimerRef.current = window.setTimeout(() => {
            void flushSave();
          }, AUTOSAVE_DEBOUNCE_MS);
        } else {
          setSaveState('saved');
        }
      } catch (err) {
        // Restore failed scopes so nothing is silently lost
        dirtyScopesRef.current = mergeOfficeScopes(dirtyScopesRef.current, scopes);
        saveOfficeRecoveryDraft(latestProjectRef.current, dirtyScopesRef.current);
        setSaveState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
        setSaveErrorMsg(err instanceof Error ? err.message : 'Failed to save changes.');
      } finally {
        saveInFlightRef.current = false;
      }
    },
    [onSaveProject]
  );

  // Flush pending offline/dirty saves automatically when internet returns
  useEffect(() => {
    const handleOnline = () => {
      if (dirtyScopesRef.current.length > 0) {
        void flushSave();
      }
    };
    const handleOffline = () => {
      if (dirtyScopesRef.current.length > 0) {
        setSaveState('offline');
      }
    };
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyScopesRef.current.length > 0 || saveInFlightRef.current) {
        saveOfficeRecoveryDraft(latestProjectRef.current, dirtyScopesRef.current);
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      if (dirtyScopesRef.current.length > 0) {
        saveOfficeRecoveryDraft(latestProjectRef.current, dirtyScopesRef.current);
      }
    };
  }, [flushSave]);

  const commit = useCallback(
    (next: VirtualOfficeProject, pushHistory = true, scope: OfficeSaveScope = 'full') => {
      if (pushHistory) {
        setPast((prev) => [...prev.slice(-MAX_HISTORY + 1), project]);
        setFuture([]);
      }
      const stamped: VirtualOfficeProject = { ...next, updatedAt: Date.now() };
      latestProjectRef.current = stamped;
      onUpdateProject(stamped);

      // Immediately write local recovery draft + schedule debounced cloud/local autosave
      dirtyScopesRef.current = mergeOfficeScopes(dirtyScopesRef.current, [scope]);
      saveOfficeRecoveryDraft(stamped, dirtyScopesRef.current);
      setSaveState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'dirty');
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = window.setTimeout(() => {
        void flushSave();
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [flushSave, onUpdateProject, project]
  );

  const safeSwitchProject = async (target: VirtualOfficeProject) => {
    if (dirtyScopesRef.current.length > 0) {
      await flushSave();
    }
    onSelectProject(normalizeOfficeProject(target));
    setPast([]);
    setFuture([]);
  };

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [project, ...f.slice(0, MAX_HISTORY - 1)]);
    const stamped: VirtualOfficeProject = { ...prev, updatedAt: Date.now() };
    latestProjectRef.current = stamped;
    onUpdateProject(stamped);
    dirtyScopesRef.current = mergeOfficeScopes(dirtyScopesRef.current, ['full']);
    saveOfficeRecoveryDraft(stamped, dirtyScopesRef.current);
    setSaveState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'dirty');
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      void flushSave();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [flushSave, onUpdateProject, past, project]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p.slice(-MAX_HISTORY + 1), project]);
    const stamped: VirtualOfficeProject = { ...next, updatedAt: Date.now() };
    latestProjectRef.current = stamped;
    onUpdateProject(stamped);
    dirtyScopesRef.current = mergeOfficeScopes(dirtyScopesRef.current, ['full']);
    saveOfficeRecoveryDraft(stamped, dirtyScopesRef.current);
    setSaveState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'dirty');
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      void flushSave();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [flushSave, future, onUpdateProject, project]);

  const issues = useMemo(() => validateOfficeBuilding(project), [project]);
  const stats = useMemo(() => computeBuildingStats(project, issues), [project, issues]);
  const cableRows = useMemo(() => buildHierarchicalCableSchedule(project), [project]);
  const poeSummary = useMemo(() => computeOfficePoeSummary(project), [project]);

  const activeFloor = floors.find((f) => f.id === selectedFloorId) || floors[0];
  const deptMatch = findDepartmentById(project, selectedDepartmentId);
  const activeDept = deptMatch?.department || activeFloor?.departments[0];

  const [draftDeptW, setDraftDeptW] = useState<string>(
    String(activeDept?.widthMeters ?? DEFAULT_DEPT_WIDTH_METERS)
  );
  const [draftDeptH, setDraftDeptH] = useState<string>(
    String(activeDept?.heightMeters ?? DEFAULT_DEPT_HEIGHT_METERS)
  );
  useEffect(() => {
    if (activeDept) {
      setDraftDeptW(String(activeDept.widthMeters ?? DEFAULT_DEPT_WIDTH_METERS));
      setDraftDeptH(String(activeDept.heightMeters ?? DEFAULT_DEPT_HEIGHT_METERS));
    }
  }, [activeDept?.id, activeDept?.widthMeters, activeDept?.heightMeters]);

  const scopedCanvasRooms = useMemo(() => {
    if (activeView === 'server-room') return project.serverRoom?.rooms || [];
    return activeDept?.rooms || [];
  }, [activeDept, activeView, project.serverRoom]);

  const scopedCanvasEquipment = useMemo(() => {
    if (activeView === 'server-room') {
      return project.equipment.filter((e) => e.scope === 'server-room');
    }
    if (!activeDept) return [];
    return project.equipment.filter(
      (e) => e.scope === 'department' && e.departmentId === activeDept.id
    );
  }, [activeDept, activeView, project.equipment]);

  const selectedPlacement = useMemo(
    () => project.equipment.find((e) => e.id === selectedPlacementId) || null,
    [project.equipment, selectedPlacementId]
  );

  const selectedNetDevice = useMemo(
    () =>
      selectedPlacement?.kind === 'network' && selectedPlacement.deviceRefId
        ? project.networkTopology.devices.find((d) => d.id === selectedPlacement.deviceRefId) || null
        : null,
    [project.networkTopology.devices, selectedPlacement]
  );

  const selectedCctvDevice = useMemo(
    () =>
      selectedPlacement?.kind === 'cctv' && selectedPlacement.deviceRefId
        ? project.cctvTopology.devices.find((d) => d.id === selectedPlacement.deviceRefId) || null
        : null,
    [project.cctvTopology.devices, selectedPlacement]
  );

  const selectedRoom = useMemo(() => {
    if (!selectedRoomId) return null;
    if (project.serverRoom?.rooms.some((r) => r.id === selectedRoomId)) {
      return project.serverRoom.rooms.find((r) => r.id === selectedRoomId) || null;
    }
    for (const fl of floors) {
      for (const d of fl.departments) {
        const rm = d.rooms.find((r) => r.id === selectedRoomId);
        if (rm) return rm;
      }
    }
    return null;
  }, [floors, project.serverRoom, selectedRoomId]);

  const selectedWall = useMemo(() => {
    if (!selectedWallId || !activeDept) return null;
    return (activeDept.walls || []).find((w) => w.id === selectedWallId) || null;
  }, [activeDept, selectedWallId]);

  const flash = (tone: 'ok' | 'error', text: string) => {
    setStatusMsg({ tone, text });
    window.setTimeout(() => setStatusMsg((cur) => (cur?.text === text ? null : cur)), 3800);
  };

  const handleSave = async () => {
    await flushSave(['full']);
    if (dirtyScopesRef.current.length === 0) {
      flash('ok', 'All building changes saved.');
    }
  };

  const handleRequestResizeDepartment = (dept: OfficeDepartment, widthMeters: number, heightMeters: number) => {
    const res = updateDepartmentDimensions(project, dept.id, { widthMeters, heightMeters });
    const oob = res.outOfBounds;
    if (oob && oob.totalCount > 0) {
      requestDelete({
        variant: 'change',
        title: 'Shrink Department Boundary?',
        message: `Resizing "${dept.name}" to ${formatDeptMeasure(widthMeters, dept.measurementUnit)} × ${formatDeptMeasure(heightMeters, dept.measurementUnit)} leaves ${oob.rooms.length} room(s), ${oob.walls.length} wall(s), and ${oob.devices.length} device(s) outside the boundary. Nothing will be deleted.`,
        itemName: dept.name,
        confirmLabel: 'Apply New Size',
        onConfirm: () => {
          commit(res.project, true, 'layout');
          flash('ok', `Updated "${dept.name}" boundary. Out-of-bounds items were preserved with warnings.`);
        },
      });
      return;
    }
    commit(res.project, true, 'layout');
    flash('ok', `Resized "${dept.name}" to ${formatDeptMeasure(widthMeters, dept.measurementUnit)} × ${formatDeptMeasure(heightMeters, dept.measurementUnit)}.`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.netlab-office.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('ok', 'Exported building JSON file.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as VirtualOfficeProject;
        if (!parsed.name || !parsed.networkTopology) {
          throw new Error('Invalid NetLab Office JSON structure.');
        }
        const normalized = normalizeOfficeProject(parsed);
        normalized.id = `office_imp_${Date.now().toString(36)}`;
        onSelectProject(normalized);
        setPast([]);
        setFuture([]);
        flash('ok', `Imported "${normalized.name}".`);
      } catch (err) {
        flash('error', err instanceof Error ? err.message : 'Invalid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const jumpToIssue = (issue: OfficeValidationIssue) => {
    if (issue.departmentId && issue.floorId) {
      setSelectedFloorId(issue.floorId);
      setSelectedDepartmentId(issue.departmentId);
      setActiveView('department');
    } else if (issue.floorId && !issue.departmentId) {
      setSelectedFloorId(issue.floorId);
      setActiveView('floor-view');
    } else {
      setActiveView('server-room');
    }
    if (issue.deviceRefId) {
      const eq = project.equipment.find((e) => e.deviceRefId === issue.deviceRefId);
      if (eq) setSelectedPlacementId(eq.id);
    }
    setInspectorTab('props');
  };

  const updateRoom = (roomId: string, updater: (rm: OfficeRoom) => OfficeRoom) => {
    if (activeView === 'server-room' && project.serverRoom) {
      commit({
        ...project,
        serverRoom: {
          ...project.serverRoom,
          rooms: project.serverRoom.rooms.map((r) => (r.id === roomId ? updater(r) : r)),
        },
      }, false, 'layout');
      return;
    }
    commit({
      ...project,
      floors: floors.map((fl) => ({
        ...fl,
        departments: fl.departments.map((d) => ({
          ...d,
          rooms: d.rooms.map((r) => (r.id === roomId ? updater(r) : r)),
        })),
      })),
    }, false, 'layout');
  };

  const updateDepartmentSettings = (deptId: string, patch: Partial<OfficeDepartment>) => {
    commit({
      ...project,
      floors: floors.map((fl) => ({
        ...fl,
        departments: fl.departments.map((d) => (d.id === deptId ? { ...d, ...patch } : d)),
      })),
      vlanPlan:
        patch.vlanId || patch.subnet || patch.gateway || patch.name
          ? project.vlanPlan.map((v) =>
              v.departmentId === deptId
                ? {
                    ...v,
                    id: patch.vlanId ?? v.id,
                    name: patch.name ?? v.name,
                    subnet: patch.subnet ?? v.subnet,
                    gateway: patch.gateway ?? v.gateway,
                  }
                : v
            )
          : project.vlanPlan,
    });
  };

  const requestDelete = (config: AdminConfirmConfig) => {
    setConfirmConfig(config);
  };

  const executeConfirm = async () => {
    if (!confirmConfig) return;
    setConfirmBusy(true);
    try {
      await confirmConfig.onConfirm();
      setConfirmConfig(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--nl-bg-app)] overflow-hidden">
      {/* Top Toolbar */}
      <header className="px-3 py-2 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open building explorer"
            className="lg:hidden p-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)]"
          >
            <Menu className="w-4 h-4" />
          </button>

          {/* Persistent Back + Location Breadcrumb: Building → Floor → Department → Workspace */}
          {(activeView === 'floor-view' || activeView === 'department' || activeView === 'server-room') && (
            <button
              type="button"
              onClick={() =>
                setActiveView(activeView === 'department' ? 'floor-view' : 'overview')
              }
              title={activeView === 'department' ? 'Back to Floor Plan' : 'Back to Project Overview'}
              className="px-2 py-1 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 text-[11px] font-medium text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)] flex items-center gap-1 shrink-0"
            >
              <ArrowLeft className="w-3 h-3" />
              <span className="hidden sm:inline">
                {activeView === 'department' ? 'Floor' : 'Project'}
              </span>
            </button>
          )}
          <nav className="flex items-center gap-1 text-xs min-w-0 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveView('overview')}
              className={`font-semibold truncate max-w-[140px] hover:text-sky-400 ${
                activeView === 'overview' ? 'text-sky-400' : 'text-[var(--nl-text-primary)]'
              }`}
              title="Back to Project Overview"
            >
              {project.name}
            </button>
            {activeView === 'server-room' && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--nl-text-muted)] shrink-0" />
                <span className="text-rose-400 font-semibold whitespace-nowrap">Central Server Room</span>
              </>
            )}
            {(activeView === 'floor-view' || activeView === 'department') && floors.length > 0 && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--nl-text-muted)] shrink-0" />
                <select
                  aria-label="Switch Floor"
                  value={activeFloor?.id || ''}
                  onChange={(e) => {
                    const nextFlId = e.target.value;
                    setSelectedFloorId(nextFlId);
                    const nextFl = floors.find((f) => f.id === nextFlId);
                    setSelectedDepartmentId(nextFl?.departments[0]?.id || '');
                    setSelectedPlacementId(null);
                    setSelectedRoomId(null);
                    setSelectedWallId(null);
                    if (activeView === 'department' && !nextFl?.departments.length) {
                      setActiveView('floor-view');
                    }
                  }}
                  className="bg-transparent text-[11px] font-semibold text-[var(--nl-text-secondary)] hover:text-sky-400 focus:outline-none max-w-[120px] truncate cursor-pointer"
                >
                  {floors.map((f) => (
                    <option key={f.id} value={f.id} className="bg-[var(--nl-bg-surface)] text-[var(--nl-text-primary)]">
                      {f.name}
                    </option>
                  ))}
                </select>
              </>
            )}
            {activeView === 'department' && activeFloor && activeFloor.departments.length > 0 && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--nl-text-muted)] shrink-0" />
                <select
                  aria-label="Switch Department"
                  value={activeDept?.id || ''}
                  onChange={(e) => {
                    setSelectedDepartmentId(e.target.value);
                    setSelectedPlacementId(null);
                    setSelectedRoomId(null);
                    setSelectedWallId(null);
                  }}
                  className="bg-transparent text-[11px] font-bold text-sky-400 focus:outline-none max-w-[140px] truncate cursor-pointer"
                >
                  {activeFloor.departments.map((d) => (
                    <option key={d.id} value={d.id} className="bg-[var(--nl-bg-surface)] text-[var(--nl-text-primary)]">
                      {d.name}
                    </option>
                  ))}
                </select>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--nl-text-muted)] shrink-0" />
                <span className="text-[11px] font-bold uppercase text-amber-400 whitespace-nowrap">
                  {deptSubView}
                </span>
              </>
            )}
          </nav>
        </div>

        {/* Center Main View Switcher (Building Design + Integrated IT World Live Suite) */}
        <div className="flex items-center gap-1 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5 overflow-x-auto max-w-full">
          {[
            { id: 'overview', label: 'Overview', icon: Building2 },
            { id: 'floor-view', label: 'Floor Plan', icon: Layers },
            { id: 'department', label: 'Department', icon: SlidersHorizontal },
            { id: 'topology', label: 'Topology', icon: Network },
            { id: 'server-room', label: 'Server Room', icon: Server },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id as OfficeMainView)}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                  activeView === tab.id
                    ? 'bg-sky-600 text-white'
                    : 'text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)]'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
          <span className="w-px h-4 bg-[var(--nl-border)] mx-0.5 shrink-0" aria-hidden="true" />
          {[
            { id: 'virtual-pc', label: 'Virtual PC', icon: Monitor },
            { id: 'traffic', label: 'Traffic', icon: Activity },
            { id: 'ai-engineer', label: 'AI Eng', icon: Bot },
            { id: 'cctv-control', label: 'CCTV Wall', icon: Tv },
            { id: 'it-tools', label: 'IT Tools', icon: Wrench },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id as OfficeMainView)}
                title={tab.label}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                  activeView === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)]'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={past.length === 0}
            onClick={handleUndo}
            title="Undo"
            className="p-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] hover:border-sky-500 disabled:opacity-35"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={handleRedo}
            title="Redo"
            className="p-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] hover:border-sky-500 disabled:opacity-35"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <input ref={importInputRef} type="file" accept=".json" className="hidden" onChange={handleImportJson} />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            title="Import JSON"
            className="p-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] hover:border-sky-500"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            title="Export JSON"
            className="p-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] hover:border-sky-500"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          {onOpenHowToUse && (
            <button
              type="button"
              onClick={onOpenHowToUse}
              className="px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:border-emerald-400 text-[11px] font-semibold text-emerald-400 flex items-center gap-1"
              title={lang === 'si' ? 'භාවිතා කරන ආකාරය' : 'How to Use'}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{lang === 'si' ? 'භාවිතා කරන ආකාරය' : 'How to Use'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] hover:border-sky-500 text-[11px] font-semibold text-[var(--nl-text-primary)] flex items-center gap-1"
          >
            <FileText className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">PDF Report</span>
          </button>
          {/* Live Autosave Status Badge */}
          <div className="flex items-center gap-1.5 text-[10px] font-medium px-2 py-1 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] whitespace-nowrap">
            {saveState === 'saving' && (
              <span className="text-sky-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                Saving...
              </span>
            )}
            {saveState === 'dirty' && (
              <span className="text-amber-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                Unsaved changes
              </span>
            )}
            {(saveState === 'saved' || saveState === 'idle') && (
              <span className="text-emerald-400 flex items-center gap-1" title={lastSavedAt ? new Date(lastSavedAt).toLocaleString() : ''}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {lastSavedAt
                  ? `Saved ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                  : 'All changes saved'}
              </span>
            )}
            {saveState === 'offline' && (
              <span className="text-amber-400 flex items-center gap-1" title={saveErrorMsg || 'Offline'}>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Offline (pending sync)
              </span>
            )}
            {saveState === 'error' && (
              <button
                type="button"
                onClick={() => void flushSave()}
                className="text-red-400 flex items-center gap-1 underline"
                title={saveErrorMsg || 'Retry Save'}
              >
                Save failed · Retry
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={saveState === 'saving'}
            onClick={handleSave}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saveState === 'saving' ? 'Saving...' : 'Save'}</span>
          </button>
        </div>
      </header>

      {/* Crash / Refresh Recovery Draft Banner */}
      {recoveryDraft && (
        <div className="px-4 py-2 text-xs border-b shrink-0 flex flex-wrap items-center justify-between gap-2 bg-amber-500/15 border-amber-500/40 text-amber-300">
          <span>
            Recovered unsaved changes from{' '}
            <strong>{new Date(recoveryDraft.savedAt).toLocaleString()}</strong> (
            {recoveryDraft.pendingScopes.join(', ')}). Restore them?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                commit(recoveryDraft.project, true, 'full');
                setRecoveryDraft(null);
                flash('ok', 'Restored recovered draft. Autosaving now...');
              }}
              className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold text-[11px]"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={() => {
                clearOfficeRecoveryDraft(project.id);
                setRecoveryDraft(null);
              }}
              className="px-2 py-1 rounded border border-amber-500/40 text-[11px] hover:bg-amber-500/10"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Transient Feedback Strip */}
      {statusMsg && (
        <div
          className={`px-4 py-1.5 text-xs border-b shrink-0 flex justify-between ${
            statusMsg.tone === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
              : 'bg-red-500/15 border-red-500/30 text-red-400'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-[10px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main 3-Pane Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Desktop Sidebar */}
        <div className="hidden lg:flex w-64 xl:w-72 shrink-0 min-h-0">
          <OfficeSidebarTree
            project={project}
            savedProjects={savedProjects}
            activeView={activeView}
            selectedFloorId={selectedFloorId}
            selectedDepartmentId={selectedDepartmentId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectProject={(p) => { void safeSwitchProject(p); }}
            onNewFourFloorProject={() => {
              void safeSwitchProject(createFourFloorStarterProject());
              setActiveView('overview');
            }}
            onNewBlankProject={() => {
              void safeSwitchProject(createBlankBuildingProject());
              setActiveView('overview');
            }}
            onDuplicateProject={() => {
              const clone: VirtualOfficeProject = JSON.parse(JSON.stringify(project));
              clone.id = `office_copy_${Date.now().toString(36)}`;
              clone.name = `${project.name} (Copy)`;
              clone.updatedAt = Date.now();
              onSelectProject(clone);
              flash('ok', `Duplicated project as "${clone.name}". Click Save to persist.`);
            }}
            onDeleteProject={(proj) => {
              requestDelete({
                variant: 'delete',
                title: 'Delete Building Project?',
                message: `Are you sure you want to permanently delete "${proj.name}"? All floors, departments, devices, and cables in this project will be removed.`,
                itemName: proj.name,
                confirmLabel: 'Confirm Delete',
                onConfirm: async () => {
                  if (onDeleteProject) {
                    await onDeleteProject(proj.id);
                    flash('ok', `Deleted project "${proj.name}".`);
                  } else {
                    onSelectProject(createFourFloorStarterProject());
                  }
                },
              });
            }}
            onRenameBuilding={(name) => commit({ ...project, name })}
            onChangeInfraMode={(mode: OfficeInfrastructureMode) =>
              commit({
                ...project,
                infrastructureMode: mode,
                serverRoom: project.serverRoom
                  ? { ...project.serverRoom, infrastructureMode: mode }
                  : project.serverRoom,
              })
            }
            onChangeCctvArch={(arch: OfficeCctvArchitecture) =>
              commit({
                ...project,
                cctvArchitecture: arch,
                serverRoom: project.serverRoom
                  ? { ...project.serverRoom, cctvArchitecture: arch }
                  : project.serverRoom,
              })
            }
            onSelectOverview={() => setActiveView('overview')}
            onSelectServerRoom={() => {
              setSelectedPlacementId(null);
              setSelectedRoomId(null);
              setActiveView('server-room');
            }}
            onSelectTopology={() => setActiveView('topology')}
            onSelectFloor={(flId) => {
              setSelectedFloorId(flId);
              setActiveView('floor-view');
            }}
            onSelectDepartment={(flId, deptId) => {
              setSelectedFloorId(flId);
              setSelectedDepartmentId(deptId);
              setSelectedPlacementId(null);
              setSelectedRoomId(null);
              setActiveView('department');
            }}
            onAddFloor={(name) => {
              const res = addFloorToBuilding(project, name);
              commit(res.project);
              setSelectedFloorId(res.floor.id);
              setActiveView('floor-view');
              flash('ok', `Added floor "${res.floor.name}".`);
            }}
            onRenameFloor={(flId, name) =>
              commit({
                ...project,
                floors: floors.map((f) => (f.id === flId ? { ...f, name } : f)),
              })
            }
            onReorderFloor={(flId, dir) => commit(reorderFloorInBuilding(project, flId, dir))}
            onDuplicateFloor={(flId) => {
              const res = duplicateFloorInBuilding(project, flId);
              if (res.floor) {
                commit(res.project);
                setSelectedFloorId(res.floor.id);
                flash('ok', `Duplicated floor as "${res.floor.name}".`);
              }
            }}
            onRequestDeleteFloor={(floor: OfficeFloor) => {
              requestDelete({
                variant: 'delete',
                title: 'Delete Floor?',
                message: `Are you sure you want to delete "${floor.name}" and its ${floor.departments.length} departments? Connected equipment will also be removed.`,
                itemName: floor.name,
                confirmLabel: 'Confirm Delete',
                onConfirm: () => {
                  commit(removeFloorFromBuilding(project, floor.id));
                  setActiveView('overview');
                  flash('ok', `Removed "${floor.name}".`);
                },
              });
            }}
            onAddDepartment={(flId, opts) => {
              const res = addDepartmentToFloor(project, flId, opts);
              if (res.department) {
                commit(res.project);
                setSelectedFloorId(flId);
                setSelectedDepartmentId(res.department.id);
                setActiveView('department');
                flash('ok', `Created "${res.department.name}" (VLAN ${res.department.vlanId}).`);
              }
            }}
            onRenameDepartment={(flId, deptId, name) => updateDepartmentSettings(deptId, { name })}
            onDuplicateDepartment={(flId, deptId) => {
              const res = duplicateDepartmentInBuilding(project, flId, deptId);
              if (res.department) {
                commit(res.project);
                setSelectedFloorId(flId);
                setSelectedDepartmentId(res.department.id);
                flash('ok', `Duplicated department as "${res.department.name}".`);
              }
            }}
            onRequestDeleteDepartment={(floor: OfficeFloor, dept: OfficeDepartment) => {
              requestDelete({
                variant: 'delete',
                title: 'Delete Department?',
                message: `Are you sure you want to delete "${dept.name}" from ${floor.name}? All devices and cables placed inside it will be removed.`,
                itemName: dept.name,
                confirmLabel: 'Confirm Delete',
                onConfirm: () => {
                  commit(removeDepartmentFromBuilding(project, floor.id, dept.id));
                  setActiveView('floor-view');
                  flash('ok', `Deleted "${dept.name}".`);
                },
              });
            }}
          />
        </div>

        {/* Mobile Drawer Sidebar */}
        {mobileSidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div className="w-72 max-w-[85vw] h-full shadow-2xl">
              <OfficeSidebarTree
                project={project}
                savedProjects={savedProjects}
                activeView={activeView}
                selectedFloorId={selectedFloorId}
                selectedDepartmentId={selectedDepartmentId}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onSelectProject={(p) => {
                  void safeSwitchProject(p);
                  setMobileSidebarOpen(false);
                }}
                onNewFourFloorProject={() => {
                  void safeSwitchProject(createFourFloorStarterProject());
                  setActiveView('overview');
                  setMobileSidebarOpen(false);
                }}
                onNewBlankProject={() => {
                  void safeSwitchProject(createBlankBuildingProject());
                  setActiveView('overview');
                  setMobileSidebarOpen(false);
                }}
                onDuplicateProject={() => {
                  const clone: VirtualOfficeProject = JSON.parse(JSON.stringify(project));
                  clone.id = `office_copy_${Date.now().toString(36)}`;
                  clone.name = `${project.name} (Copy)`;
                  clone.updatedAt = Date.now();
                  onSelectProject(clone);
                  setMobileSidebarOpen(false);
                  flash('ok', `Duplicated project as "${clone.name}". Click Save to persist.`);
                }}
                onDeleteProject={(proj) => {
                  setMobileSidebarOpen(false);
                  requestDelete({
                    variant: 'delete',
                    title: 'Delete Building Project?',
                    message: `Are you sure you want to delete "${proj.name}"?`,
                    itemName: proj.name,
                    onConfirm: async () => {
                      if (onDeleteProject) await onDeleteProject(proj.id);
                    },
                  });
                }}
                onRenameBuilding={(name) => commit({ ...project, name }, true, 'metadata')}
                onChangeInfraMode={(mode) => commit({ ...project, infrastructureMode: mode }, true, 'metadata')}
                onChangeCctvArch={(arch) => commit({ ...project, cctvArchitecture: arch }, true, 'metadata')}
                onSelectOverview={() => { setActiveView('overview'); setMobileSidebarOpen(false); }}
                onSelectServerRoom={() => {
                  setSelectedPlacementId(null);
                  setSelectedRoomId(null);
                  setSelectedWallId(null);
                  setActiveView('server-room');
                  setMobileSidebarOpen(false);
                }}
                onSelectTopology={() => { setActiveView('topology'); setMobileSidebarOpen(false); }}
                onSelectFloor={(flId) => { setSelectedFloorId(flId); setActiveView('floor-view'); setMobileSidebarOpen(false); }}
                onSelectDepartment={(flId, deptId) => {
                  setSelectedFloorId(flId);
                  setSelectedDepartmentId(deptId);
                  setSelectedPlacementId(null);
                  setSelectedRoomId(null);
                  setSelectedWallId(null);
                  setActiveView('department');
                  setMobileSidebarOpen(false);
                }}
                onAddFloor={(name) => { const res = addFloorToBuilding(project, name); commit(res.project); setSelectedFloorId(res.floor.id); setActiveView('floor-view'); }}
                onRenameFloor={(flId, name) => commit({ ...project, floors: floors.map((f) => (f.id === flId ? { ...f, name } : f)) })}
                onReorderFloor={(flId, dir) => commit(reorderFloorInBuilding(project, flId, dir))}
                onDuplicateFloor={(flId) => { const res = duplicateFloorInBuilding(project, flId); if (res.floor) { commit(res.project); setSelectedFloorId(res.floor.id); } }}
                onRequestDeleteFloor={(floor) => {
                  requestDelete({
                    variant: 'delete',
                    title: 'Delete Floor?',
                    message: `Delete "${floor.name}" and its departments?`,
                    itemName: floor.name,
                    onConfirm: () => { commit(removeFloorFromBuilding(project, floor.id)); setActiveView('overview'); },
                  });
                }}
                onAddDepartment={(flId, opts) => { const res = addDepartmentToFloor(project, flId, opts); if (res.department) { commit(res.project); setSelectedFloorId(flId); setSelectedDepartmentId(res.department.id); setActiveView('department'); } }}
                onRenameDepartment={(_flId, deptId, name) => updateDepartmentSettings(deptId, { name })}
                onDuplicateDepartment={(flId, deptId) => { const res = duplicateDepartmentInBuilding(project, flId, deptId); if (res.department) { commit(res.project); setSelectedDepartmentId(res.department.id); } }}
                onRequestDeleteDepartment={(floor, dept) => {
                  requestDelete({
                    variant: 'delete',
                    title: 'Delete Department?',
                    message: `Delete "${dept.name}" from ${floor.name}?`,
                    itemName: dept.name,
                    onConfirm: () => { commit(removeDepartmentFromBuilding(project, floor.id, dept.id)); setActiveView('floor-view'); },
                  });
                }}
                onCloseMobile={() => setMobileSidebarOpen(false)}
              />
            </div>
            <div className="flex-1 bg-black/50" onClick={() => setMobileSidebarOpen(false)} />
          </div>
        )}

        {/* Center Workspace View */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {activeView === 'overview' && (
            <OfficeOverviewDashboard
              project={project}
              stats={stats}
              issues={issues}
              selectedFloorId={selectedFloorId}
              selectedDepartmentId={selectedDepartmentId}
              onOpenFloor={(flId) => {
                setSelectedFloorId(flId);
                setActiveView('floor-view');
              }}
              onOpenDepartment={(flId, deptId) => {
                setSelectedFloorId(flId);
                setSelectedDepartmentId(deptId);
                setSelectedPlacementId(null);
                setActiveView('department');
              }}
              onOpenServerRoom={() => setActiveView('server-room')}
              onOpenTopology={() => setActiveView('topology')}
              onAddFloor={() => {
                const res = addFloorToBuilding(project, `Floor ${floors.length}`);
                commit(res.project);
                setSelectedFloorId(res.floor.id);
                setActiveView('floor-view');
              }}
              onNewBlankProject={() => {
                void safeSwitchProject(createBlankBuildingProject());
                setActiveView('overview');
                flash('ok', 'Started a blank virtual office building from scratch.');
              }}
              onNewFourFloorProject={() => {
                void safeSwitchProject(createFourFloorStarterProject());
                setActiveView('overview');
                flash('ok', 'Loaded optional 4-floor corporate template.');
              }}
              onOpenItWorldTab={(v) => setActiveView(v)}
              onJumpToIssue={jumpToIssue}
            />
          )}

          {activeView === 'floor-view' && activeFloor && (
            <OfficeFloorPlanView
              project={project}
              floor={activeFloor}
              issues={issues}
              onOpenDepartment={(deptId, subView) => {
                setSelectedDepartmentId(deptId);
                setSelectedPlacementId(null);
                setSelectedRoomId(null);
                setSelectedWallId(null);
                if (subView) setDeptSubView(subView);
                setActiveView('department');
              }}
              onAddDepartment={(opts) => {
                const res = addDepartmentToFloor(project, activeFloor.id, opts);
                if (res.department) {
                  commit(res.project);
                  flash('ok', `Added "${res.department.name}".`);
                }
              }}
              onDuplicateDepartment={(deptId) => {
                const res = duplicateDepartmentInBuilding(project, activeFloor.id, deptId);
                if (res.department) commit(res.project);
              }}
              onRequestDeleteDepartment={(dept) => {
                requestDelete({
                  variant: 'delete',
                  title: 'Delete Department?',
                  message: `Are you sure you want to delete "${dept.name}"? All devices inside will be removed.`,
                  itemName: dept.name,
                  onConfirm: () => commit(removeDepartmentFromBuilding(project, activeFloor.id, dept.id)),
                });
              }}
              onAddFloorDevice={(kind, type) => {
                const res = addBuildingDevice(project, {
                  kind,
                  deviceType: type,
                  scope: 'floor',
                  floorId: activeFloor.id,
                  x: 420,
                  y: 320,
                });
                commit(res.project);
                setSelectedPlacementId(res.placement.id);
                setInspectorTab('props');
                flash('ok', `Added ${res.placement.label} to ${activeFloor.name} IDF.`);
              }}
              onSelectPlacement={(id) => {
                setSelectedPlacementId(id);
                setInspectorTab('props');
              }}
              onOpenTopology={() => setActiveView('topology')}
              onJumpToIssue={jumpToIssue}
            />
          )}

          {(activeView === 'department' || activeView === 'server-room') && (
            <OfficeDepartmentCanvas
              project={project}
              mode={activeView === 'server-room' ? 'server-room' : 'department'}
              deptSubView={deptSubView}
              onChangeDeptSubView={setDeptSubView}
              department={activeView === 'department' ? activeDept : undefined}
              rooms={scopedCanvasRooms}
              equipment={scopedCanvasEquipment}
              selectedPlacementId={selectedPlacementId}
              selectedRoomId={selectedRoomId}
              selectedWallId={selectedWallId}
              onSelectPlacement={(id) => {
                setSelectedPlacementId(id);
                if (id) {
                  setSelectedWallId(null);
                  setInspectorTab('props');
                }
              }}
              onSelectRoom={(id) => {
                setSelectedRoomId(id);
                if (id) {
                  setSelectedWallId(null);
                  setInspectorTab('props');
                }
              }}
              onSelectWall={(id) => {
                setSelectedWallId(id);
                if (id) {
                  setSelectedPlacementId(null);
                  setSelectedRoomId(null);
                  setInspectorTab('props');
                }
              }}
              onMovePlacement={(id, x, y) => {
                commit(
                  {
                    ...project,
                    equipment: project.equipment.map((e) => (e.id === id ? { ...e, x, y } : e)),
                  },
                  false,
                  'layout'
                );
              }}
              onMoveRoom={(id, x, y) => updateRoom(id, (r) => ({ ...r, x, y }))}
              onResizeRoom={(id, width, height) => updateRoom(id, (r) => ({ ...r, width, height }))}
              onAddDevice={(kind: OfficeEquipmentKind, type: DeviceType | CctvDeviceType | OfficeInfraDeviceType, x: number, y: number, label?: string) => {
                const res = addBuildingDevice(project, {
                  kind,
                  deviceType: type,
                  scope: activeView === 'server-room' ? 'server-room' : 'department',
                  floorId: activeFloor?.id,
                  departmentId: activeView === 'department' ? activeDept?.id : undefined,
                  x,
                  y,
                  label,
                });
                commit(res.project, true, 'full');
                setSelectedPlacementId(res.placement.id);
                setInspectorTab('props');
              }}
              onAddRoom={(name) => {
                const newRoom: OfficeRoom = {
                  id: `rm_${Date.now().toString(36)}`,
                  name,
                  roomType: activeView === 'server-room' ? 'server-room' : 'custom',
                  floorId: activeFloor?.id,
                  departmentId: activeView === 'department' ? activeDept?.id : undefined,
                  x: 80 + scopedCanvasRooms.length * 30,
                  y: 80 + scopedCanvasRooms.length * 25,
                  width: 240,
                  height: 160,
                  color: activeView === 'server-room' ? '#ef4444' : activeDept?.color || '#0ea5e9',
                  openings: [{ id: `op_${Date.now()}`, kind: 'door', wall: 'bottom', offsetRatio: 0.5, widthPx: 40 }],
                };
                if (activeView === 'server-room' && project.serverRoom) {
                  commit({
                    ...project,
                    serverRoom: {
                      ...project.serverRoom,
                      rooms: [...project.serverRoom.rooms, newRoom],
                    },
                  }, true, 'layout');
                } else if (activeDept) {
                  commit({
                    ...project,
                    floors: floors.map((fl) => ({
                      ...fl,
                      departments: fl.departments.map((d) =>
                        d.id === activeDept.id ? { ...d, rooms: [...d.rooms, newRoom] } : d
                      ),
                    })),
                  }, true, 'layout');
                }
              }}
              onAddWall={(wall) => {
                if (!activeDept) return;
                const res = addWallToDepartment(project, activeDept.id, wall);
                commit(res.project, true, 'layout');
                setSelectedWallId(res.wall.id);
                setInspectorTab('props');
              }}
              onUpdateWall={(wallId, patch) => {
                if (!activeDept) return;
                commit(updateWallInDepartment(project, activeDept.id, wallId, patch), false, 'layout');
              }}
              onDeleteWall={(wallId) => {
                if (!activeDept) return;
                requestDelete({
                  variant: 'delete',
                  title: 'Delete Wall?',
                  message: 'Remove this wall from the shared department layout? It will also be removed from Network and CCTV views.',
                  itemName: 'Wall',
                  confirmLabel: 'Delete Wall',
                  onConfirm: () => {
                    commit(removeWallFromDepartment(project, activeDept.id, wallId), true, 'layout');
                    setSelectedWallId(null);
                  },
                });
              }}
              onRequestResizeDepartment={(wM, hM) => {
                if (!activeDept) return;
                handleRequestResizeDepartment(activeDept, wM, hM);
              }}
              onConnectDevices={(kind, srcRefId, dstRefId) => {
                const res =
                  kind === 'network'
                    ? connectNetworkDevicesInOffice(project, srcRefId, dstRefId, 'straight-through')
                    : connectCctvDevicesInOffice(project, srcRefId, dstRefId, 'ethernet-poe');
                if (res.ok) commit(res.project, true, kind === 'network' ? 'network' : 'cctv');
                return { ok: res.ok, reason: res.reason };
              }}
              onRotatePlacement={(id) => {
                commit({
                  ...project,
                  equipment: project.equipment.map((e) =>
                    e.id === id
                      ? {
                          ...e,
                          rotationDeg: ((e.rotationDeg || 0) + 45) % 360,
                          cameraAngleDeg:
                            typeof e.cameraAngleDeg === 'number'
                              ? (e.cameraAngleDeg + 30) % 360
                              : e.cameraAngleDeg,
                        }
                      : e
                  ),
                }, true, 'layout');
              }}
            />
          )}

          {activeView === 'topology' && (
            <OfficeTopologyView
              project={project}
              selectedFloorId={selectedFloorId}
              selectedDepartmentId={selectedDepartmentId}
              onConnectNetwork={(src, dst, cable: CableType, srcPortId?: string, dstPortId?: string) => {
                const res = connectNetworkDevicesInOffice(project, src, dst, cable, srcPortId, dstPortId);
                if (res.ok) commit(res.project);
                return { ok: res.ok, reason: res.reason };
              }}
              onConnectCctv={(src, dst, cable: CctvCableType, srcPortId?: string, dstPortId?: string) => {
                const res = connectCctvDevicesInOffice(project, src, dst, cable, srcPortId, dstPortId);
                if (res.ok) commit(res.project);
                return { ok: res.ok, reason: res.reason };
              }}
              onRequestDeleteConnection={(system, connId, label) => {
                requestDelete({
                  variant: 'delete',
                  title: 'Remove Cable Link?',
                  message: `Disconnect ${system.toUpperCase()} link "${label}"?`,
                  itemName: label,
                  confirmLabel: 'Disconnect',
                  onConfirm: () => {
                    if (system === 'network') {
                      commit({
                        ...project,
                        networkTopology: {
                          ...project.networkTopology,
                          connections: project.networkTopology.connections.filter((c) => c.id !== connId),
                        },
                      }, true, 'network');
                    } else {
                      commit({
                        ...project,
                        cctvTopology: {
                          ...project.cctvTopology,
                          connections: project.cctvTopology.connections.filter((c) => c.id !== connId),
                        },
                      }, true, 'cctv');
                    }
                  },
                });
              }}
            />
          )}

          {activeView === 'virtual-pc' && (
            <VirtualWindowsPcView
              lang={lang}
              topology={project.networkTopology}
              onUpdateTopology={(nextTopo) =>
                commit({ ...project, networkTopology: nextTopo }, true, 'network')
              }
            />
          )}

          {activeView === 'traffic' && (
            <TrafficMonitorView
              lang={lang}
              topology={project.networkTopology}
              sourceLabel={`Office: ${project.name}`}
            />
          )}

          {activeView === 'ai-engineer' && (
            <AiNetworkEngineerView
              lang={lang}
              networkTopology={project.networkTopology}
              cctvTopology={project.cctvTopology}
              sourceLabel={`Office: ${project.name}`}
            />
          )}

          {activeView === 'cctv-control' && (
            <CctvControlRoomView
              lang={lang}
              topology={project.cctvTopology}
              sourceLabel={`Office: ${project.name}`}
              onUpdateTopology={(nextCctv) =>
                commit({ ...project, cctvTopology: nextCctv }, true, 'cctv')
              }
              onOpenCctvLab={() => {
                void flushSave().then(() =>
                  onOpenCctvLab({
                    floorId: activeFloor?.id,
                    departmentId: activeDept?.id,
                    subView: 'cctv',
                  })
                );
              }}
            />
          )}

          {activeView === 'it-tools' && (
            <ItToolsCenterView
              lang={lang}
              networkTopology={project.networkTopology}
              cctvTopology={project.cctvTopology}
              sourceLabel={`Office: ${project.name}`}
            />
          )}
        </main>

        {/* Right-Hand Properties & Diagnostics Inspector (hidden during full-width live IT World lab tabs) */}
        {!['virtual-pc', 'traffic', 'ai-engineer', 'cctv-control', 'it-tools'].includes(activeView) && (
        <aside className="hidden xl:flex flex-col w-72 shrink-0 bg-[var(--nl-bg-surface)] border-l border-[var(--nl-border)] overflow-hidden">
          <div className="grid grid-cols-4 border-b border-[var(--nl-border)] shrink-0">
            {[
              { id: 'props', label: 'Props' },
              { id: 'validation', label: `Issues (${issues.length})` },
              { id: 'cables', label: 'Cables' },
              { id: 'poe', label: 'PoE' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInspectorTab(t.id as typeof inspectorTab)}
                className={`py-2 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-colors ${
                  inspectorTab === t.id
                    ? 'border-sky-500 text-sky-400 bg-sky-500/5'
                    : 'border-transparent text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {inspectorTab === 'props' && (
              <>
                {selectedPlacement ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--nl-text-primary)]">Device Properties</span>
                      <button
                        type="button"
                        onClick={() => {
                          requestDelete({
                            variant: 'delete',
                            title: 'Remove Equipment?',
                            message: `Remove "${selectedPlacement.label}" and all of its attached cables?`,
                            itemName: selectedPlacement.label,
                            onConfirm: () => {
                              commit(removeBuildingDevice(project, selectedPlacement.id));
                              setSelectedPlacementId(null);
                            },
                          });
                        }}
                        className="p-1 rounded hover:bg-red-500/15 text-red-400"
                        title="Remove device"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-1">Label / Hostname</label>
                      <input
                        value={selectedPlacement.label}
                        onChange={(e) => {
                          const val = e.target.value;
                          commit({
                            ...project,
                            equipment: project.equipment.map((eq) =>
                              eq.id === selectedPlacement.id ? { ...eq, label: val } : eq
                            ),
                            networkTopology: selectedNetDevice
                              ? {
                                  ...project.networkTopology,
                                  devices: project.networkTopology.devices.map((d) =>
                                    d.id === selectedNetDevice.id ? { ...d, name: val } : d
                                  ),
                                }
                              : project.networkTopology,
                            cctvTopology: selectedCctvDevice
                              ? {
                                  ...project.cctvTopology,
                                  devices: project.cctvTopology.devices.map((d) =>
                                    d.id === selectedCctvDevice.id ? { ...d, name: val } : d
                                  ),
                                }
                              : project.cctvTopology,
                          }, false);
                        }}
                        className="w-full px-2 py-1.5 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs"
                      />
                    </div>

                    {selectedNetDevice && (
                      <div className="space-y-2.5 pt-2 border-t border-[var(--nl-border)]/70">
                        <label className="flex items-center justify-between text-[11px]">
                          <span>Power State</span>
                          <input
                            type="checkbox"
                            checked={selectedNetDevice.powerOn}
                            onChange={(e) =>
                              commit({
                                ...project,
                                networkTopology: {
                                  ...project.networkTopology,
                                  devices: project.networkTopology.devices.map((d) =>
                                    d.id === selectedNetDevice.id ? { ...d, powerOn: e.target.checked } : d
                                  ),
                                },
                              }, true, 'network')
                            }
                          />
                        </label>
                        {selectedNetDevice.interfaces[0] && (
                          <>
                            <div>
                              <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">
                                IPv4 Address ({selectedNetDevice.interfaces[0].name})
                              </label>
                              <input
                                value={selectedNetDevice.interfaces[0].ipAddress || ''}
                                onChange={(e) => {
                                  const ip = e.target.value;
                                  commit({
                                    ...project,
                                    networkTopology: {
                                      ...project.networkTopology,
                                      devices: project.networkTopology.devices.map((d) =>
                                        d.id === selectedNetDevice.id
                                          ? {
                                              ...d,
                                              interfaces: d.interfaces.map((iface, idx) =>
                                                idx === 0 ? { ...iface, ipAddress: ip } : iface
                                              ),
                                            }
                                          : d
                                      ),
                                    },
                                  }, false, 'network');
                                }}
                                placeholder="192.168.20.10"
                                className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Subnet Mask</label>
                              <input
                                value={selectedNetDevice.interfaces[0].subnetMask || '255.255.255.0'}
                                onChange={(e) => {
                                  const mask = e.target.value;
                                  commit({
                                    ...project,
                                    networkTopology: {
                                      ...project.networkTopology,
                                      devices: project.networkTopology.devices.map((d) =>
                                        d.id === selectedNetDevice.id
                                          ? {
                                              ...d,
                                              interfaces: d.interfaces.map((iface, idx) =>
                                                idx === 0 ? { ...iface, subnetMask: mask } : iface
                                              ),
                                            }
                                          : d
                                      ),
                                    },
                                  }, false, 'network');
                                }}
                                className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                              />
                            </div>
                          </>
                        )}
                        <div>
                          <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Default Gateway</label>
                          <input
                            value={selectedNetDevice.defaultGateway || ''}
                            onChange={(e) => {
                              const gw = e.target.value;
                              commit({
                                ...project,
                                networkTopology: {
                                  ...project.networkTopology,
                                  devices: project.networkTopology.devices.map((d) =>
                                    d.id === selectedNetDevice.id ? { ...d, defaultGateway: gw } : d
                                  ),
                                },
                              }, false, 'network');
                            }}
                            placeholder="192.168.20.1"
                            className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">VLAN ID</label>
                          <input
                            type="number"
                            value={selectedPlacement.vlanId ?? ''}
                            onChange={(e) => {
                              const v = Number(e.target.value) || undefined;
                              commit({
                                ...project,
                                equipment: project.equipment.map((eq) =>
                                  eq.id === selectedPlacement.id ? { ...eq, vlanId: v } : eq
                                ),
                              }, false, 'layout');
                            }}
                            className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                          />
                        </div>
                        {selectedNetDevice.interfaces[0]?.macAddress && (
                          <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                            <span className="text-[var(--nl-text-muted)]">MAC (Sim)</span>
                            <span className="font-mono text-[var(--nl-text-primary)]">{selectedNetDevice.interfaces[0].macAddress}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                          <span className="text-[var(--nl-text-muted)]">Interfaces</span>
                          <span className="font-mono text-[var(--nl-text-primary)]">{selectedNetDevice.interfaces.length} port(s)</span>
                        </div>
                        {selectedNetDevice.type === 'server' && (
                          <div className="px-2 py-1.5 rounded bg-sky-500/10 border border-sky-500/25 text-[10px] text-sky-300 leading-snug">
                            Configure full server services (DNS, DHCP, Web, File, Mail) in the integrated Network Simulator.
                          </div>
                        )}
                      </div>
                    )}

                    {selectedCctvDevice && (
                      <div className="space-y-2.5 pt-2 border-t border-[var(--nl-border)]/70">
                        <div className="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-400">
                          SIMULATED CCTV Hardware Config
                        </div>
                        <label className="flex items-center justify-between text-[11px]">
                          <span>Power State</span>
                          <input
                            type="checkbox"
                            checked={selectedCctvDevice.powerOn}
                            onChange={(e) =>
                              commit({
                                ...project,
                                cctvTopology: {
                                  ...project.cctvTopology,
                                  devices: project.cctvTopology.devices.map((d) =>
                                    d.id === selectedCctvDevice.id ? { ...d, powerOn: e.target.checked } : d
                                  ),
                                },
                              }, true, 'cctv')
                            }
                          />
                        </label>
                        {selectedCctvDevice.cameraConfig && (
                          <>
                            <div>
                              <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Camera IP</label>
                              <input
                                value={selectedCctvDevice.cameraConfig.ipAddress || ''}
                                onChange={(e) => {
                                  const ip = e.target.value;
                                  commit({
                                    ...project,
                                    cctvTopology: {
                                      ...project.cctvTopology,
                                      devices: project.cctvTopology.devices.map((d) =>
                                        d.id === selectedCctvDevice.id && d.cameraConfig
                                          ? { ...d, cameraConfig: { ...d.cameraConfig, ipAddress: ip } }
                                          : d
                                      ),
                                    },
                                  }, false, 'cctv');
                                }}
                                className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] uppercase text-[var(--nl-text-muted)]">
                                Aim Angle: {selectedPlacement.cameraAngleDeg ?? 0}°
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={360}
                                value={selectedPlacement.cameraAngleDeg ?? 0}
                                onChange={(e) =>
                                  commit({
                                    ...project,
                                    equipment: project.equipment.map((eq) =>
                                      eq.id === selectedPlacement.id
                                        ? { ...eq, cameraAngleDeg: Number(e.target.value) }
                                        : eq
                                    ),
                                  }, false, 'layout')
                                }
                                className="w-full"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] uppercase text-[var(--nl-text-muted)]">
                                FOV: {selectedPlacement.fovDeg ?? 82}°
                              </label>
                              <input
                                type="range"
                                min={30}
                                max={140}
                                value={selectedPlacement.fovDeg ?? 82}
                                onChange={(e) =>
                                  commit({
                                    ...project,
                                    equipment: project.equipment.map((eq) =>
                                      eq.id === selectedPlacement.id
                                        ? { ...eq, fovDeg: Number(e.target.value) }
                                        : eq
                                    ),
                                  }, false, 'layout')
                                }
                                className="w-full"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] uppercase text-[var(--nl-text-muted)]">
                                Range: {selectedPlacement.rangeMeters ?? 12}m
                              </label>
                              <input
                                type="range"
                                min={4}
                                max={40}
                                value={selectedPlacement.rangeMeters ?? 12}
                                onChange={(e) =>
                                  commit({
                                    ...project,
                                    equipment: project.equipment.map((eq) =>
                                      eq.id === selectedPlacement.id
                                        ? { ...eq, rangeMeters: Number(e.target.value) }
                                        : eq
                                    ),
                                  }, false, 'layout')
                                }
                                className="w-full"
                              />
                            </div>
                          </>
                        )}
                        {selectedCctvDevice.recorderConfig && (
                          <div className="space-y-2 pt-2 border-t border-[var(--nl-border)]/70">
                            <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                              <span className="text-[var(--nl-text-muted)]">Registered Cameras</span>
                              <span className="font-mono text-[var(--nl-text-primary)]">
                                {selectedCctvDevice.recorderConfig.registeredCameraIds.length} / {selectedCctvDevice.recorderConfig.channels}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                              <span className="text-[var(--nl-text-muted)]">HDD Capacity</span>
                              <span className="font-mono text-[var(--nl-text-primary)]">
                                {selectedCctvDevice.recorderConfig.builtInHddTb} TB
                              </span>
                            </div>
                            <label className="flex items-center justify-between text-[11px]">
                              <span>HDD Formatted (Sim)</span>
                              <input
                                type="checkbox"
                                checked={selectedCctvDevice.recorderConfig.hddFormatted}
                                onChange={(e) =>
                                  commit({
                                    ...project,
                                    cctvTopology: {
                                      ...project.cctvTopology,
                                      devices: project.cctvTopology.devices.map((d) =>
                                        d.id === selectedCctvDevice.id && d.recorderConfig
                                          ? {
                                              ...d,
                                              recorderConfig: {
                                                ...d.recorderConfig,
                                                hddFormatted: e.target.checked,
                                              },
                                            }
                                          : d
                                      ),
                                    },
                                  }, true, 'cctv')
                                }
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : selectedRoom ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--nl-text-primary)]">Room Properties</span>
                      <button
                        type="button"
                        onClick={() => {
                          requestDelete({
                            variant: 'delete',
                            title: 'Delete Room?',
                            message: `Are you sure you want to delete room "${selectedRoom.name}"?`,
                            itemName: selectedRoom.name,
                            confirmLabel: 'Confirm Delete',
                            onConfirm: () => {
                              const targetId = selectedRoom.id;
                              commit({
                                ...project,
                                serverRoom: project.serverRoom
                                  ? {
                                      ...project.serverRoom,
                                      rooms: project.serverRoom.rooms.filter((r) => r.id !== targetId),
                                    }
                                  : undefined,
                                floors: floors.map((fl) => ({
                                  ...fl,
                                  departments: fl.departments.map((d) => ({
                                    ...d,
                                    rooms: d.rooms.filter((r) => r.id !== targetId),
                                  })),
                                })),
                              });
                              setSelectedRoomId(null);
                              flash('ok', `Deleted room "${selectedRoom.name}".`);
                            },
                          });
                        }}
                        className="p-1 rounded hover:bg-red-500/15 text-red-400"
                        title="Delete room"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Room Name</label>
                      <input
                        value={selectedRoom.name}
                        onChange={(e) => updateRoom(selectedRoom.id, (r) => ({ ...r, name: e.target.value }))}
                        className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Width (px)</label>
                        <input
                          type="number"
                          value={selectedRoom.width}
                          onChange={(e) => updateRoom(selectedRoom.id, (r) => ({ ...r, width: Math.max(80, Number(e.target.value) || 200) }))}
                          className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Height (px)</label>
                        <input
                          type="number"
                          value={selectedRoom.height}
                          onChange={(e) => updateRoom(selectedRoom.id, (r) => ({ ...r, height: Math.max(60, Number(e.target.value) || 140) }))}
                          className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                        />
                      </div>
                    </div>
                    <div className="pt-2 border-t border-[var(--nl-border)]/70 space-y-1.5">
                      <div className="text-[10px] uppercase text-[var(--nl-text-muted)]">
                        Wall Openings ({selectedRoom.openings.length})
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const walls: Array<'top' | 'bottom' | 'left' | 'right'> = ['bottom', 'top', 'left', 'right'];
                            const wall = walls[selectedRoom.openings.length % walls.length];
                            updateRoom(selectedRoom.id, (r) => ({
                              ...r,
                              openings: [
                                ...r.openings,
                                {
                                  id: `op_${Date.now().toString(36)}`,
                                  kind: 'door',
                                  wall,
                                  offsetRatio: 0.5,
                                  widthPx: 38,
                                },
                              ],
                            }));
                          }}
                          className="px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-amber-500 text-[10px] font-semibold"
                        >
                          + Add Door
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const walls: Array<'top' | 'bottom' | 'left' | 'right'> = ['top', 'right', 'left', 'bottom'];
                            const wall = walls[selectedRoom.openings.length % walls.length];
                            updateRoom(selectedRoom.id, (r) => ({
                              ...r,
                              openings: [
                                ...r.openings,
                                {
                                  id: `op_${Date.now().toString(36)}`,
                                  kind: 'window',
                                  wall,
                                  offsetRatio: 0.5,
                                  widthPx: 46,
                                },
                              ],
                            }));
                          }}
                          className="px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 text-[10px] font-semibold"
                        >
                          + Add Window
                        </button>
                      </div>
                    </div>
                  </div>
                ) : selectedWall && activeDept ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--nl-text-primary)]">Wall Properties</span>
                      <button
                        type="button"
                        onClick={() => {
                          requestDelete({
                            variant: 'delete',
                            title: 'Delete Wall?',
                            message: 'Remove this wall from Layout, Network & CCTV views?',
                            itemName: selectedWall.label || 'Wall',
                            confirmLabel: 'Confirm Delete',
                            onConfirm: () => {
                              commit(removeWallFromDepartment(project, activeDept.id, selectedWall.id), true, 'layout');
                              setSelectedWallId(null);
                            },
                          });
                        }}
                        className="p-1 rounded hover:bg-red-500/15 text-red-400"
                        title="Delete wall"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Wall Label</label>
                      <input
                        value={selectedWall.label || ''}
                        onChange={(e) =>
                          commit(
                            updateWallInDepartment(project, activeDept.id, selectedWall.id, { label: e.target.value }),
                            false,
                            'layout'
                          )
                        }
                        className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Type</label>
                        <select
                          value={selectedWall.kind}
                          onChange={(e) =>
                            commit(
                              updateWallInDepartment(project, activeDept.id, selectedWall.id, {
                                kind: e.target.value as OfficeWall['kind'],
                              }),
                              true,
                              'layout'
                            )
                          }
                          className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[11px]"
                        >
                          <option value="partition">Partition</option>
                          <option value="exterior">Exterior</option>
                          <option value="glass">Glass</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Thickness (m)</label>
                        <input
                          type="number"
                          step={0.05}
                          min={0.1}
                          max={0.5}
                          value={selectedWall.thicknessMeters ?? 0.15}
                          onChange={(e) =>
                            commit(
                              updateWallInDepartment(project, activeDept.id, selectedWall.id, {
                                thicknessMeters: Math.max(0.1, Math.min(0.5, Number(e.target.value) || 0.15)),
                              }),
                              false,
                              'layout'
                            )
                          }
                          className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                        />
                      </div>
                    </div>
                    <div className="text-[10px] font-mono text-[var(--nl-text-muted)]">
                      Length: {formatDeptMeasure(Math.hypot(selectedWall.x2 - selectedWall.x1, selectedWall.y2 - selectedWall.y1) / DEPT_PIXELS_PER_METER, activeDept.measurementUnit)}
                    </div>
                    <div className="pt-2 border-t border-[var(--nl-border)]/70 space-y-1.5">
                      <div className="text-[10px] uppercase text-[var(--nl-text-muted)]">
                        Wall Openings ({selectedWall.openings.length})
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            commit(
                              addOpeningToWall(project, activeDept.id, selectedWall.id, {
                                kind: 'door',
                                offsetRatio: 0.5,
                                widthMeters: 1.0,
                              }),
                              true,
                              'layout'
                            )
                          }
                          className="px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-amber-500 text-[10px] font-semibold"
                        >
                          + Door
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            commit(
                              addOpeningToWall(project, activeDept.id, selectedWall.id, {
                                kind: 'window',
                                offsetRatio: 0.5,
                                widthMeters: 1.4,
                              }),
                              true,
                              'layout'
                            )
                          }
                          className="px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 text-[10px] font-semibold"
                        >
                          + Window
                        </button>
                      </div>
                      {selectedWall.openings.map((op) => (
                        <div
                          key={op.id}
                          className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                        >
                          <span className="capitalize">
                            {op.kind} ({op.widthMeters}m)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              commit(removeOpeningFromWall(project, activeDept.id, selectedWall.id, op.id), true, 'layout')
                            }
                            className="text-red-400 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : activeView === 'department' && activeDept ? (
                  <div className="space-y-2.5">
                    <div className="font-bold text-[var(--nl-text-primary)]">Department Dimensions &amp; LAN</div>
                    {/* Editable Shared Physical Dimensions */}
                    <div className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-sky-500/30 space-y-2">
                      <div className="text-[10px] font-bold uppercase text-sky-400">
                        Shared Physical Boundary
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Width (m)</label>
                          <input
                            type="number"
                            min={4}
                            max={120}
                            value={draftDeptW}
                            onChange={(e) => setDraftDeptW(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const w = Math.max(4, Math.min(120, Number(draftDeptW) || DEFAULT_DEPT_WIDTH_METERS));
                                const h = Math.max(4, Math.min(100, Number(draftDeptH) || DEFAULT_DEPT_HEIGHT_METERS));
                                handleRequestResizeDepartment(activeDept, w, h);
                              }
                            }}
                            className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Height (m)</label>
                          <input
                            type="number"
                            min={4}
                            max={100}
                            value={draftDeptH}
                            onChange={(e) => setDraftDeptH(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const w = Math.max(4, Math.min(120, Number(draftDeptW) || DEFAULT_DEPT_WIDTH_METERS));
                                const h = Math.max(4, Math.min(100, Number(draftDeptH) || DEFAULT_DEPT_HEIGHT_METERS));
                                handleRequestResizeDepartment(activeDept, w, h);
                              }
                            }}
                            className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono text-[11px]"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const w = Math.max(4, Math.min(120, Number(draftDeptW) || DEFAULT_DEPT_WIDTH_METERS));
                          const h = Math.max(4, Math.min(100, Number(draftDeptH) || DEFAULT_DEPT_HEIGHT_METERS));
                          handleRequestResizeDepartment(activeDept, w, h);
                        }}
                        className="w-full py-1 rounded bg-sky-600/20 border border-sky-500/40 hover:bg-sky-600/30 text-sky-300 text-[10px] font-semibold"
                      >
                        Apply Boundary Size
                      </button>
                      <div>
                        <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Display Unit</label>
                        <select
                          value={activeDept.measurementUnit || 'm'}
                          onChange={(e) =>
                            updateDepartmentSettings(activeDept.id, {
                              measurementUnit: e.target.value as OfficeMeasurementUnit,
                            })
                          }
                          className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-[11px]"
                        >
                          <option value="m">Metres (m / m²)</option>
                          <option value="ft">Feet (ft / ft²)</option>
                        </select>
                      </div>
                      {(() => {
                        const oob = findOutOfBoundsObjects(activeDept, project.equipment, DEPT_PIXELS_PER_METER);
                        return oob.totalCount > 0 ? (
                          <div className="text-[10px] text-amber-400">
                            ⚠ {oob.totalCount} item(s) outside boundary (preserved).
                          </div>
                        ) : null;
                      })()}
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Department VLAN ID</label>
                      <input
                        type="number"
                        value={activeDept.vlanId}
                        onChange={(e) => {
                          const v = Math.max(1, Math.min(4094, Number(e.target.value) || 10));
                          updateDepartmentSettings(activeDept.id, { vlanId: v });
                        }}
                        className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Subnet (CIDR)</label>
                      <input
                        value={activeDept.subnet}
                        onChange={(e) => updateDepartmentSettings(activeDept.id, { subnet: e.target.value })}
                        className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Default Gateway</label>
                      <input
                        value={activeDept.gateway}
                        onChange={(e) => updateDepartmentSettings(activeDept.id, { gateway: e.target.value })}
                        className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                      />
                    </div>
                    {floors.length > 1 && activeFloor && (
                      <div className="pt-2 border-t border-[var(--nl-border)]/70">
                        <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-1">
                          Move Department to Floor
                        </label>
                        <select
                          value={activeFloor.id}
                          onChange={(e) => {
                            const targetFloorId = e.target.value;
                            if (!targetFloorId || targetFloorId === activeFloor.id) return;
                            const nextProj = moveDepartmentBetweenFloors(
                              project,
                              activeFloor.id,
                              activeDept.id,
                              targetFloorId
                            );
                            commit(nextProj);
                            setSelectedFloorId(targetFloorId);
                            const tgtName = floors.find((f) => f.id === targetFloorId)?.name || 'selected floor';
                            flash('ok', `Moved "${activeDept.name}" to ${tgtName}.`);
                          }}
                          className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[11px]"
                        >
                          {floors.map((fl) => (
                            <option key={fl.id} value={fl.id}>
                              {fl.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <p className="text-[10px] text-[var(--nl-text-muted)] leading-relaxed pt-1">
                      Select any device or room on the canvas to edit its IP, VLAN, power state, or camera FOV.
                    </p>
                  </div>
                ) : activeView === 'floor-view' && activeFloor ? (
                  <div className="space-y-2.5">
                    <div className="font-bold text-[var(--nl-text-primary)]">Floor Dimensions</div>
                    <div className="text-[10px] text-[var(--nl-text-muted)]">{activeFloor.name}</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Width (m)</label>
                        <input
                          type="number"
                          min={5}
                          max={200}
                          value={activeFloor.widthMeters ?? 32}
                          onChange={(e) => {
                            const w = Math.max(5, Math.min(200, Number(e.target.value) || 32));
                            commit({
                              ...project,
                              floors: floors.map((fl) =>
                                fl.id === activeFloor.id ? { ...fl, widthMeters: w } : fl
                              ),
                            }, false);
                          }}
                          className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">Depth (m)</label>
                        <input
                          type="number"
                          min={5}
                          max={200}
                          value={activeFloor.heightMeters ?? 20}
                          onChange={(e) => {
                            const h = Math.max(5, Math.min(200, Number(e.target.value) || 20));
                            commit({
                              ...project,
                              floors: floors.map((fl) =>
                                fl.id === activeFloor.id ? { ...fl, heightMeters: h } : fl
                              ),
                            }, false);
                          }}
                          className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-[var(--nl-text-muted)] leading-relaxed">
                    Select a device, room, or department workspace to inspect and edit its real simulator parameters.
                  </div>
                )}

                {/* Deep-link Simulators */}
                <div className="pt-3 border-t border-[var(--nl-border)] space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--nl-text-muted)]">
                    Launch Integrated Simulators
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void flushSave().then(() =>
                        onOpenNetworkSimulator({
                          floorId: activeFloor?.id,
                          departmentId: activeDept?.id,
                          subView: 'network',
                        })
                      );
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 text-[11px] font-medium flex items-center justify-between"
                  >
                    <span className="flex items-center gap-1.5"><Network className="w-3.5 h-3.5 text-sky-400" /> Network Simulator</span>
                    <ExternalLink className="w-3 h-3 text-[var(--nl-text-muted)]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void flushSave().then(() =>
                        onOpenCctvLab({
                          floorId: activeFloor?.id,
                          departmentId: activeDept?.id,
                          subView: 'cctv',
                        })
                      );
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-teal-500 text-[11px] font-medium flex items-center justify-between"
                  >
                    <span className="flex items-center gap-1.5"><Camera className="w-3.5 h-3.5 text-teal-400" /> CCTV Simulator Lab</span>
                    <ExternalLink className="w-3 h-3 text-[var(--nl-text-muted)]" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenControlRoom}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-teal-500 text-[11px] font-medium flex items-center justify-between"
                  >
                    <span className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-teal-400" /> Standalone Control Room</span>
                    <ExternalLink className="w-3 h-3 text-[var(--nl-text-muted)]" />
                  </button>
                  {onOpenChallenges && (
                    <button
                      type="button"
                      onClick={onOpenChallenges}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-amber-500 text-[11px] font-medium flex items-center justify-between"
                    >
                      <span className="flex items-center gap-1.5"><Target className="w-3.5 h-3.5 text-amber-400" /> Network Challenges</span>
                      <ExternalLink className="w-3 h-3 text-[var(--nl-text-muted)]" />
                    </button>
                  )}
                  {onOpenCareer && (
                    <button
                      type="button"
                      onClick={onOpenCareer}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-blue-500 text-[11px] font-medium flex items-center justify-between"
                    >
                      <span className="flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5 text-blue-400" /> IT Career Mode</span>
                      <ExternalLink className="w-3 h-3 text-[var(--nl-text-muted)]" />
                    </button>
                  )}
                  {onOpenAchievements && (
                    <button
                      type="button"
                      onClick={onOpenAchievements}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-orange-500 text-[11px] font-medium flex items-center justify-between"
                    >
                      <span className="flex items-center gap-1.5"><Trophy className="w-3.5 h-3.5 text-orange-400" /> Badges &amp; Certificates</span>
                      <ExternalLink className="w-3 h-3 text-[var(--nl-text-muted)]" />
                    </button>
                  )}
                </div>
              </>
            )}

            {inspectorTab === 'validation' && (
              <div className="space-y-2">
                {issues.length === 0 ? (
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px]">
                    All checks passed. Zero conflicts or disconnected links.
                  </div>
                ) : (
                  issues.map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => jumpToIssue(issue)}
                      className="w-full text-left p-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 space-y-0.5"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-[11px]">
                        {issue.severity === 'critical' ? (
                          <AlertCircle className="w-3 h-3 text-red-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                        )}
                        <span className="truncate">{issue.title}</span>
                      </div>
                      <div className="text-[10px] text-[var(--nl-text-secondary)]">{issue.message}</div>
                    </button>
                  ))
                )}
              </div>
            )}

            {inspectorTab === 'cables' && (
              <div className="space-y-1.5">
                <div className="text-[10px] text-[var(--nl-text-muted)]">
                  {cableRows.length} runs • Est. {cableRows.reduce((s, r) => s + r.estimatedLengthMeters, 0)}m total
                </div>
                {cableRows.slice(0, 40).map((row) => (
                  <div key={row.cableId} className="p-2 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[10px]">
                    <div className="flex justify-between font-mono font-bold">
                      <span className="text-sky-400">{row.cableId}</span>
                      <span>{row.estimatedLengthMeters}m</span>
                    </div>
                    <div className="truncate text-[var(--nl-text-primary)]">{row.sourceName} → {row.destinationName}</div>
                    <div className="text-[var(--nl-text-muted)]">{row.cableType} • {row.status}</div>
                  </div>
                ))}
              </div>
            )}

            {inspectorTab === 'poe' && (
              <div className="space-y-2">
                <div className="text-[10px] text-[var(--nl-text-muted)]">
                  {poeSummary.totalOnline}/{poeSummary.totalCameras} cameras online • {poeSummary.totalRecording} recording
                </div>
                {poeSummary.switches.map((sw) => (
                  <div key={sw.switchId} className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-1">
                    <div className="flex justify-between font-semibold text-[11px]">
                      <span className="truncate">{sw.switchName}</span>
                      <span className={sw.overloaded ? 'text-red-400' : 'text-emerald-400'}>
                        {sw.overloaded ? 'OVER' : 'OK'}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-[var(--nl-text-secondary)]">
                      {sw.usedWatts}W / {sw.budgetWatts}W ({sw.headroomPct}% free)
                    </div>
                    <div className="h-1.5 rounded bg-[var(--nl-bg-surface-2)] overflow-hidden">
                      <div
                        className={`h-full ${sw.overloaded ? 'bg-red-500' : 'bg-teal-500'}`}
                        style={{ width: `${Math.min(100, Math.round((sw.usedWatts / Math.max(1, sw.budgetWatts)) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
        )}
      </div>

      {/* Printable PDF Report Overlay */}
      <OfficeReportModal
        open={reportOpen}
        project={project}
        stats={stats}
        issues={issues}
        defaultFloorId={selectedFloorId}
        defaultDepartmentId={selectedDepartmentId}
        onClose={() => setReportOpen(false)}
      />

      {/* Reusable Delete Confirmation Modal */}
      <AdminConfirmModal
        config={confirmConfig}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmConfig(null);
        }}
        onConfirm={executeConfirm}
      />
    </div>
  );
};
