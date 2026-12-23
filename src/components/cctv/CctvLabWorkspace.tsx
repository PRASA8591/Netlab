import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Cable,
  Calculator,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Grid,
  Hand,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Loader2,
  Maximize2,
  MousePointer,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Save,
  SkipBack,
  SkipForward,
  Square,
  Undo2,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CCTV_GUIDED_CATALOG,
  type CctvGuidedTask,
} from '../../data/cctvGuidedCatalog';
import { evaluateCctvSystem } from '../../engine/cctvEngine';
import {
  formatDeptArea,
  formatDeptMeasure,
  getDepartmentBoundaryPx,
} from '../../engine/officeBuildingEngine';
import {
  CCTV_CABLE_TYPES,
  CCTV_TEMPLATES,
  createCctvDevice,
  generateCctvId,
} from '../../models/cctvCatalog';
import { saveAutoSaveDraft } from '../../services/projectService';
import type { LanguageCode, SaveSyncStatus } from '../../types/academy';
import type {
  CctvCableType,
  CctvDevice,
  CctvDeviceType,
  CctvSystemMode,
  CctvTopologyState,
} from '../../types/cctv';
import type { OfficeSimulatorContext } from '../../types/itWorld';
import type { NetLabProject } from '../../types/network';
import { CctvCanvas, type CctvTool } from './CctvCanvas';
import { CctvDeviceSidebar } from './CctvDeviceSidebar';
import { CctvGuidedTaskModal } from './CctvGuidedTaskModal';
import { CctvPreviewModal } from './CctvPreviewModal';
import { CctvPropertiesSidebar } from './CctvPropertiesSidebar';
import { TroubleshootModal } from '../modals/TroubleshootModal';
import { EquipmentChecklistModal } from '../modals/EquipmentChecklistModal';
import { DiagnosticReportModal } from '../modals/DiagnosticReportModal';
import { ProCctvToolsModal } from '../modals/ProCctvToolsModal';
import { buildCctvEquipmentChecklist } from '../../engine/equipmentChecklist';

interface CctvLabWorkspaceProps {
  project: NetLabProject;
  lang: LanguageCode;
  readOnly?: boolean;
  saveStatus: SaveSyncStatus;
  saveError?: string | null;
  isOnline?: boolean;
  officeFloorPlan?: OfficeSimulatorContext | null;
  onReturnToOfficeBuilder?: (latestProject: NetLabProject) => Promise<void>;
  onSaveProject: (updated: NetLabProject) => Promise<void>;
  onExportProject: (project: NetLabProject) => void;
  onExportSvg: (project: NetLabProject) => void;
  onExportPng: (project: NetLabProject) => Promise<void>;
  onExitToStartup?: () => void;
  onBackToDashboard: () => void;
}

export const CctvLabWorkspace: React.FC<CctvLabWorkspaceProps> = ({
  project,
  lang,
  readOnly = false,
  saveStatus,
  saveError,
  isOnline = true,
  officeFloorPlan = null,
  onReturnToOfficeBuilder,
  onSaveProject,
  onExportProject,
  onExportSvg,
  onExportPng,
  onExitToStartup,
  onBackToDashboard,
}) => {
  const initialCctv: CctvTopologyState = useMemo(
    () =>
      project.cctvTopology || {
        systemMode: 'ip',
        devices: [],
        connections: [],
      },
    [project.id]
  );

  const [cctvTopology, setCctvTopology] = useState<CctvTopologyState>(initialCctv);
  const [undoStack, setUndoStack] = useState<CctvTopologyState[]>([]);
  const [redoStack, setRedoStack] = useState<CctvTopologyState[]>([]);

  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<CctvTool>('select');
  const [activeCableType, setActiveCableType] = useState<CctvCableType>('ethernet-poe');
  const [gridSnap, setGridSnap] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 30, y: 20 });
  const [clipboardDevice, setClipboardDevice] = useState<CctvDevice | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(project.updatedAt || null);
  const [localSaveError, setLocalSaveError] = useState<string | null>(null);
  const [returningToOffice, setReturningToOffice] = useState(false);
  const [returnBlockError, setReturnBlockError] = useState<string | null>(null);
  const [showFloorPlanRulers, setShowFloorPlanRulers] = useState(true);
  const [showFovOverlay, setShowFovOverlay] = useState(true);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [hasOpenedPreview, setHasOpenedPreview] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Responsive drawer states for laptop/tablet/mobile viewports
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);

  // 9-Category (A–I, 75 Tasks) Guided CCTV Mode
  const [guidedOn, setGuidedOn] = useState(false);
  const [guidedSelectorOpen, setGuidedSelectorOpen] = useState(false);
  const [guidedTaskId, setGuidedTaskId] = useState<string>(CCTV_GUIDED_CATALOG[0].id);
  const [guidedPaused, setGuidedPaused] = useState(false);
  const [guidedIndex, setGuidedIndex] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [troubleshootOpen, setTroubleshootOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [proToolsOpen, setProToolsOpen] = useState(false);

  // Restore saved CCTV Guided Mode progress per project
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`prasatek_netlab_guided_cctv_${project.id}`);
      if (!raw) return;
      const saved = JSON.parse(raw) as { taskId?: string; stepIndex?: number; active?: boolean };
      if (saved.taskId && CCTV_GUIDED_CATALOG.some((t) => t.id === saved.taskId)) {
        setGuidedTaskId(saved.taskId);
        setGuidedIndex(Math.max(0, saved.stepIndex || 0));
        if (saved.active) setGuidedOn(true);
      }
    } catch {
      // Ignore storage read errors
    }
  }, [project.id]);

  // Persist CCTV Guided Mode progress per project
  useEffect(() => {
    try {
      if (guidedOn) {
        localStorage.setItem(
          `prasatek_netlab_guided_cctv_${project.id}`,
          JSON.stringify({ taskId: guidedTaskId, stepIndex: guidedIndex, active: true })
        );
      } else {
        localStorage.removeItem(`prasatek_netlab_guided_cctv_${project.id}`);
      }
    } catch {
      // Ignore storage errors
    }
  }, [project.id, guidedOn, guidedTaskId, guidedIndex]);

  const latestSnapshotRef = useRef<NetLabProject>({
    ...project,
    projectType: 'cctv',
    cctvTopology,
  });
  latestSnapshotRef.current = {
    ...project,
    projectType: 'cctv',
    cctvTopology,
  };
  const onSaveProjectRef = useRef(onSaveProject);
  onSaveProjectRef.current = onSaveProject;
  const lastSavedCctvJsonRef = useRef<string>(
    JSON.stringify(project.cctvTopology || { systemMode: 'ip', devices: [], connections: [] })
  );
  const skipFirstAutoSaveRef = useRef(true);

  useEffect(() => {
    const initial = project.cctvTopology || { systemMode: 'ip', devices: [], connections: [] };
    setCctvTopology(initial);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedDeviceId(null);
    lastSavedCctvJsonRef.current = JSON.stringify(initial);
    skipFirstAutoSaveRef.current = true;
    setIsDirty(false);
    setLocalSaveError(null);
    setReturnBlockError(null);
    setLastSavedAt(project.updatedAt || null);
  }, [project.id]);

  // Auto-fit viewport to department boundary when launched from Virtual Office Builder
  const didFitDeptRef = useRef<string | null>(null);
  useEffect(() => {
    if (!officeFloorPlan) return;
    const key = `${project.id}:${officeFloorPlan.departmentId}`;
    if (didFitDeptRef.current === key) return;
    didFitDeptRef.current = key;
    const b = getDepartmentBoundaryPx(officeFloorPlan.department, officeFloorPlan.pixelsPerMeter);
    const padX = 110;
    const padY = 120;
    const availW = Math.max(440, window.innerWidth - 580);
    const availH = Math.max(300, window.innerHeight - 300);
    const fitZoom = Math.min(
      1.15,
      Math.max(0.45, Number(Math.min(availW / (b.widthPx + padX), availH / (b.heightPx + padY)).toFixed(2)))
    );
    setZoom(fitZoom);
    setPan({
      x: Math.round(Math.max(48, (availW - b.widthPx * fitZoom) / 2)),
      y: Math.round(Math.max(52, (availH - b.heightPx * fitZoom) / 2)),
    });
  }, [officeFloorPlan, project.id]);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty || saving) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty, saving]);

  // Local recovery draft + honest debounced cloud/guest autosave
  useEffect(() => {
    const serialized = JSON.stringify(cctvTopology);
    const changed = serialized !== lastSavedCctvJsonRef.current;
    if (changed) setIsDirty(true);

    const draftTimer = setTimeout(() => {
      saveAutoSaveDraft(project.id, project.topology, cctvTopology);
    }, 600);

    let persistTimer: ReturnType<typeof setTimeout> | undefined;
    if (!readOnly && !skipFirstAutoSaveRef.current && changed && isOnline) {
      persistTimer = setTimeout(async () => {
        const snap = latestSnapshotRef.current;
        const snapJson = JSON.stringify(snap.cctvTopology);
        setSaving(true);
        setLocalSaveError(null);
        try {
          await onSaveProjectRef.current(snap);
          lastSavedCctvJsonRef.current = snapJson;
          setLastSavedAt(Date.now());
          if (JSON.stringify(latestSnapshotRef.current.cctvTopology) === snapJson) {
            setIsDirty(false);
          }
        } catch (err) {
          setLocalSaveError(err instanceof Error ? err.message : 'Failed to save CCTV changes.');
        } finally {
          setSaving(false);
        }
      }, 1500);
    }
    skipFirstAutoSaveRef.current = false;

    return () => {
      clearTimeout(draftTimer);
      if (persistTimer) clearTimeout(persistTimer);
    };
  }, [project.id, project.topology, cctvTopology, readOnly, isOnline]);

  const handleSaveManual = useCallback(async () => {
    const snap = latestSnapshotRef.current;
    if (readOnly) return;
    if (!isOnline && snap.storageType === 'cloud') {
      saveAutoSaveDraft(snap.id, snap.topology, snap.cctvTopology);
      setLocalSaveError('Offline — changes cached locally pending synchronization.');
      return;
    }
    const snapJson = JSON.stringify(snap.cctvTopology);
    setSaving(true);
    setLocalSaveError(null);
    setReturnBlockError(null);
    try {
      await onSaveProjectRef.current(snap);
      lastSavedCctvJsonRef.current = snapJson;
      setLastSavedAt(Date.now());
      if (JSON.stringify(latestSnapshotRef.current.cctvTopology) === snapJson) {
        setIsDirty(false);
      }
    } catch (err) {
      setLocalSaveError(err instanceof Error ? err.message : 'Failed to save CCTV changes.');
    } finally {
      setSaving(false);
    }
  }, [readOnly, isOnline]);

  // Ctrl+S shortcut for reliable saving
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveManual();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveManual]);

  const handleReturnToOfficeClick = useCallback(async () => {
    if (!onReturnToOfficeBuilder) return;
    const snap = latestSnapshotRef.current;
    setReturningToOffice(true);
    setReturnBlockError(null);
    setLocalSaveError(null);
    try {
      if (
        !readOnly &&
        (isDirty || JSON.stringify(snap.cctvTopology) !== lastSavedCctvJsonRef.current)
      ) {
        if (!isOnline && snap.storageType === 'cloud') {
          saveAutoSaveDraft(snap.id, snap.topology, snap.cctvTopology);
          setReturnBlockError(
            'You are offline. Changes are cached locally and have not synced to Cloud Firestore yet.'
          );
          setReturningToOffice(false);
          return;
        }
        await onReturnToOfficeBuilder(snap);
        lastSavedCctvJsonRef.current = JSON.stringify(snap.cctvTopology);
        setLastSavedAt(Date.now());
        setIsDirty(false);
      } else {
        await onReturnToOfficeBuilder(snap);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save changes before returning.';
      setLocalSaveError(msg);
      setReturnBlockError(msg);
    } finally {
      setReturningToOffice(false);
    }
  }, [onReturnToOfficeBuilder, readOnly, isDirty, isOnline]);

  const diagnostics = useMemo(() => evaluateCctvSystem(cctvTopology), [cctvTopology]);

  const pushHistory = useCallback((snapshot: CctvTopologyState) => {
    setUndoStack((prev) => [...prev.slice(-24), snapshot]);
    setRedoStack([]);
  }, []);

  const commitTopology = useCallback(
    (next: CctvTopologyState) => {
      pushHistory(cctvTopology);
      setCctvTopology(next);
    },
    [cctvTopology, pushHistory]
  );

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, cctvTopology]);
    setUndoStack((u) => u.slice(0, -1));
    setCctvTopology(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, cctvTopology]);
    setRedoStack((r) => r.slice(0, -1));
    setCctvTopology(next);
  };

  const handleAddDevice = (type: CctvDeviceType, x?: number, y?: number) => {
    if (readOnly) return;
    const count = cctvTopology.devices.length;
    const dev = createCctvDevice(
      type,
      x ?? 120 + (count % 5) * 165,
      y ?? 110 + Math.floor(count / 5) * 130,
      cctvTopology.devices
    );
    commitTopology({
      ...cctvTopology,
      devices: [...cctvTopology.devices, dev],
    });
    setSelectedDeviceId(dev.id);
    setLeftDrawerOpen(false);
  };

  const handleUpdateDevice = (updated: CctvDevice) => {
    setCctvTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => (d.id === updated.id ? updated : d)),
    }));
  };

  const handleDeleteDevice = (id: string) => {
    if (readOnly) return;
    commitTopology({
      ...cctvTopology,
      devices: cctvTopology.devices.filter((d) => d.id !== id),
      connections: cctvTopology.connections.filter(
        (c) => c.sourceDeviceId !== id && c.targetDeviceId !== id
      ),
    });
    if (selectedDeviceId === id) setSelectedDeviceId(null);
  };

  const handleFitToScreen = useCallback(() => {
    if (officeFloorPlan) {
      const b = getDepartmentBoundaryPx(officeFloorPlan.department, officeFloorPlan.pixelsPerMeter);
      const padX = 110;
      const padY = 120;
      const availW = Math.max(440, window.innerWidth - 580);
      const availH = Math.max(300, window.innerHeight - 300);
      const fitZoom = Math.min(
        1.25,
        Math.max(0.45, Number(Math.min(availW / (b.widthPx + padX), availH / (b.heightPx + padY)).toFixed(2)))
      );
      setZoom(fitZoom);
      setPan({
        x: Math.round(Math.max(48, (availW - b.widthPx * fitZoom) / 2)),
        y: Math.round(Math.max(52, (availH - b.heightPx * fitZoom) / 2)),
      });
      return;
    }
    if (cctvTopology.devices.length === 0) {
      setZoom(1);
      setPan({ x: 30, y: 20 });
      return;
    }
    const minX = Math.min(...cctvTopology.devices.map((d) => d.x));
    const minY = Math.min(...cctvTopology.devices.map((d) => d.y));
    const maxX = Math.max(...cctvTopology.devices.map((d) => d.x + 140));
    const maxY = Math.max(...cctvTopology.devices.map((d) => d.y + 96));
    const spanW = Math.max(300, maxX - minX + 80);
    const spanH = Math.max(240, maxY - minY + 80);
    const z = Math.min(1.15, Math.max(0.45, Math.min(820 / spanW, 500 / spanH)));
    setZoom(Number(z.toFixed(2)));
    setPan({
      x: Math.round(40 - minX * z),
      y: Math.round(40 - minY * z),
    });
  }, [cctvTopology.devices, officeFloorPlan]);

  const activeGuidedTask: CctvGuidedTask =
    CCTV_GUIDED_CATALOG.find((t) => t.id === guidedTaskId) || CCTV_GUIDED_CATALOG[0];
  const activeGuidedSteps = activeGuidedTask.steps;
  const activeGuidedStep = activeGuidedSteps[guidedIndex] || activeGuidedSteps[0];
  const guidedValidation = useMemo(
    () => activeGuidedStep.validate(cctvTopology, diagnostics, hasOpenedPreview),
    [activeGuidedStep, cctvTopology, diagnostics, hasOpenedPreview]
  );
  const guidedProgressPct = Math.round(((guidedIndex + 1) / activeGuidedSteps.length) * 100);

  const guidedTargetId = useMemo(() => {
    if (!guidedOn || guidedPaused) return null;
    return activeGuidedStep.findTargetDeviceId
      ? activeGuidedStep.findTargetDeviceId(cctvTopology) || null
      : null;
  }, [guidedOn, guidedPaused, activeGuidedStep, cctvTopology]);

  const selectedDevice =
    cctvTopology.devices.find((d) => d.id === selectedDeviceId) || null;

  const currentProjectSnapshot: NetLabProject = {
    ...project,
    projectType: 'cctv',
    cctvTopology,
  };

  const effectiveSaveError = localSaveError || (saveStatus === 'error' ? saveError : null);
  const saveStatusText = saving || saveStatus === 'saving'
    ? 'Saving...'
    : !isOnline && project.storageType === 'cloud' && isDirty
    ? 'Offline changes pending sync'
    : effectiveSaveError
    ? 'Save failed'
    : isDirty
    ? 'Unsaved changes'
    : saveStatus === 'saved' || lastSavedAt
    ? `All changes saved${
        lastSavedAt
          ? ` · ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          : ''
      }`
    : '';

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[var(--background)]">
      {/* Integrated Virtual Office Builder Context Bar (rendered ONLY when launched from Office Builder) */}
      {officeFloorPlan && (
        <div className="shrink-0 px-3 py-1.5 bg-teal-600/15 border-b border-teal-500/35 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0 text-teal-200">
            <span className="font-semibold text-white truncate">
              {officeFloorPlan.officeProjectName}
            </span>
            <span className="text-teal-400/70">/</span>
            <span className="truncate">{officeFloorPlan.floorName}</span>
            <span className="text-teal-400/70">/</span>
            <span className="font-semibold text-teal-300 truncate">
              {officeFloorPlan.departmentName}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-slate-900/70 border border-teal-500/35 font-mono text-[10px] text-teal-300">
              {formatDeptMeasure(
                officeFloorPlan.department.widthMeters ?? 20,
                officeFloorPlan.department.measurementUnit || 'm'
              )}{' '}
              ×{' '}
              {formatDeptMeasure(
                officeFloorPlan.department.heightMeters ?? 15,
                officeFloorPlan.department.measurementUnit || 'm'
              )}{' '}
              (
              {formatDeptArea(
                officeFloorPlan.department.widthMeters ?? 20,
                officeFloorPlan.department.heightMeters ?? 15,
                officeFloorPlan.department.measurementUnit || 'm'
              )}
              )
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setShowFloorPlanRulers((v) => !v)}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                showFloorPlanRulers
                  ? 'border-teal-500/60 bg-teal-500/20 text-teal-200'
                  : 'border-slate-600 bg-slate-900/50 text-slate-300'
              }`}
            >
              Rulers
            </button>
            <button
              type="button"
              onClick={() => setShowFovOverlay((v) => !v)}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                showFovOverlay
                  ? 'border-teal-500/60 bg-teal-500/20 text-teal-200'
                  : 'border-slate-600 bg-slate-900/50 text-slate-300'
              }`}
            >
              FOV
            </button>
            {saveStatusText && (
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                  effectiveSaveError
                    ? 'bg-red-500/15 border-red-500/40 text-red-300'
                    : !isOnline && isDirty
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : saving || saveStatus === 'saving'
                    ? 'bg-teal-500/15 border-teal-500/40 text-teal-300'
                    : isDirty
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                }`}
              >
                {saveStatusText}
              </span>
            )}
            {effectiveSaveError && (
              <button
                type="button"
                onClick={handleSaveManual}
                className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-semibold"
              >
                Retry Save
              </button>
            )}
            {onReturnToOfficeBuilder && (
              <button
                type="button"
                disabled={returningToOffice}
                onClick={handleReturnToOfficeClick}
                className="px-2.5 py-1 rounded bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white font-semibold text-[11px] flex items-center gap-1"
              >
                {returningToOffice && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>← Return to Office Builder</span>
              </button>
            )}
          </div>
        </div>
      )}

      {effectiveSaveError && !returnBlockError && (
        <div
          role="alert"
          className="shrink-0 px-3 py-1.5 bg-red-600/15 border-b border-red-500/40 flex flex-wrap items-center justify-between gap-2 text-xs text-red-200"
        >
          <span className="break-words">
            <strong>Save failed:</strong> {effectiveSaveError}
          </span>
          <button
            type="button"
            disabled={saving || saveStatus === 'saving'}
            onClick={() => {
              void handleSaveManual();
            }}
            className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-semibold text-[11px] shrink-0"
          >
            Retry Save
          </button>
        </div>
      )}

      {returnBlockError && (
        <div
          role="alert"
          className="shrink-0 px-3 py-1.5 bg-red-600/20 border-b border-red-500/40 flex flex-wrap items-center justify-between gap-2 text-xs text-red-200"
        >
          <span className="break-words">
            <strong>Save failed before returning:</strong> {returnBlockError}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReturnToOfficeClick}
              className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white font-semibold text-[11px]"
            >
              Retry &amp; Return
            </button>
            <button
              type="button"
              onClick={() => setReturnBlockError(null)}
              className="px-2 py-0.5 rounded border border-red-400/50 text-red-200 text-[11px]"
            >
              Stay Here
            </button>
          </div>
        </div>
      )}

      {/* Adaptive 2-Row CCTV Toolbar — zero clipped controls on laptop, tablet, or mobile */}
      <div className="shrink-0 bg-[var(--surface-secondary)] border-b border-[var(--border)]">
        {/* Row 1: Navigation, Project, Prominent Guided Mode, Preview, Export, Save */}
        <div className="px-2.5 sm:px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/70">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            <button
              type="button"
              onClick={onBackToDashboard}
              title="Back to Projects Dashboard"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:border-sky-500"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'si' ? 'ව්‍යාපෘති' : 'Projects'}</span>
            </button>

            {onExitToStartup && (
              <button
                type="button"
                onClick={onExitToStartup}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-cyan-800 dark:text-cyan-300 hover:border-cyan-500"
                title="Open CCTV Startup Screen (Sample / Blank / Saved)"
              >
                <span>Startup</span>
              </button>
            )}

            <div className="px-2.5 py-1 rounded-md bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-300 dark:border-cyan-500/35 text-cyan-900 dark:text-cyan-300 text-[11px] font-semibold inline-flex items-center gap-1.5 max-w-[190px]">
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{project.name}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {/* Prominent CCTV Guided Mode button (9 Categories A–I · 75 Tasks) */}
            <button
              type="button"
              onClick={() => setGuidedSelectorOpen(true)}
              title="Open 9-Category CCTV Guided Mode (75 Tasks)"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                guidedOn
                  ? 'bg-amber-100 dark:bg-amber-500/20 border-amber-500 text-amber-950 dark:text-amber-300'
                  : 'bg-[var(--surface)] border-amber-400/70 dark:border-amber-500/50 text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span>
                {guidedOn
                  ? `GUIDED (${guidedIndex + 1}/${activeGuidedSteps.length})`
                  : 'CCTV GUIDED MODE'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTroubleshootOpen(true)}
              title="Open CCTV 6-Point Live Troubleshooter"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:border-amber-500"
            >
              <Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span className="hidden md:inline">Troubleshoot</span>
            </button>

            <button
              type="button"
              onClick={() => setChecklistOpen(true)}
              title="Open Equipment & Shopping Checklist"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:border-emerald-500"
            >
              <ClipboardList className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden lg:inline">Checklist</span>
            </button>

            <button
              type="button"
              onClick={() => setProToolsOpen(true)}
              title="Pro CCTV Tools: Storage/Bandwidth, FOV Cone, PoE Drop, Rack, Labels & BOM"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:border-purple-500"
            >
              <Calculator className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span className="hidden lg:inline">Pro Tools</span>
            </button>

            <button
              type="button"
              onClick={() => setReportOpen(true)}
              title="Generate CCTV Installation & Diagnostic Report"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:border-sky-500"
            >
              <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="hidden xl:inline">Report</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPreviewOpen(true);
                setHasOpenedPreview(true);
              }}
              title="Open Live Simulated Camera Preview Grid (1/4/9/16)"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-semibold"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline sm:inline">Preview</span>
              <span className="font-mono text-[11px]">
                ({diagnostics.onlineCount}/{diagnostics.totalCameras})
              </span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:border-sky-500"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>
              {exportOpen && (
                <div className="absolute right-0 top-10 z-50 w-44 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-2xl p-1.5 text-xs space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      onExportProject(currentProjectSnapshot);
                      setExportOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-sky-500/10 text-left text-[var(--text-primary)]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onExportSvg(currentProjectSnapshot);
                      setExportOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-sky-500/10 text-left text-[var(--text-primary)]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Export SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onExportPng(currentProjectSnapshot);
                      setExportOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-sky-500/10 text-left text-[var(--text-primary)]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Export PNG</span>
                  </button>
                </div>
              )}
            </div>

            {!readOnly && (
              <div className="flex items-center gap-1.5">
                {!officeFloorPlan && saveStatusText && (
                  <span
                    className={`hidden xl:inline-flex px-2 py-1 rounded text-[10px] font-medium border ${
                      effectiveSaveError
                        ? 'bg-red-500/15 border-red-500/40 text-red-300'
                        : !isOnline && isDirty
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        : saving || saveStatus === 'saving'
                        ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                        : isDirty
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                        : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    }`}
                  >
                    {saveStatusText}
                  </span>
                )}
                {(effectiveSaveError || saveStatus === 'error') && (
                  <button
                    type="button"
                    onClick={handleSaveManual}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-700/60 text-red-800 dark:text-red-300 text-[11px] font-medium"
                  >
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving || saveStatus === 'saving'}
                  onClick={handleSaveManual}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {saving || saveStatus === 'saving' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : !isDirty && (saveStatus === 'saved' || lastSavedAt) ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {saving || saveStatus === 'saving'
                      ? 'Saving...'
                      : !isDirty && (saveStatus === 'saved' || lastSavedAt)
                      ? 'Saved'
                      : 'Save'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Drawers (responsive), System Mode, Starter Templates, Canvas Tools, Cable Picker, Undo/Redo, Zoom */}
        <div className="px-2.5 sm:px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setLeftDrawerOpen((v) => !v);
                setRightDrawerOpen(false);
              }}
              className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)]"
            >
              <PanelLeft className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Devices</span>
            </button>

            <select
              disabled={readOnly}
              value={cctvTopology.systemMode}
              onChange={(e) =>
                commitTopology({
                  ...cctvTopology,
                  systemMode: e.target.value as CctvSystemMode,
                })
              }
              aria-label="CCTV System Mode"
              className="px-2 py-1 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="analog">Mode: Analog (BNC + DVR)</option>
              <option value="ip">Mode: IP (PoE Sw + NVR)</option>
              <option value="direct-poe">Mode: Direct PoE NVR</option>
              <option value="hybrid">Mode: Hybrid XVR</option>
            </select>

            <div className="relative">
              <button
                type="button"
                onClick={() => setTemplateMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:border-sky-500"
              >
                <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>{lang === 'si' ? 'සැකිලි' : 'Starters'}</span>
              </button>
              {templateMenuOpen && (
                <div className="absolute left-0 top-9 z-50 w-72 sm:w-80 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-2xl p-2 space-y-1.5">
                  {CCTV_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        commitTopology(tpl.build());
                        setTemplateMenuOpen(false);
                        setTimeout(() => handleFitToScreen(), 40);
                      }}
                      className="w-full text-left p-2.5 rounded-lg hover:bg-sky-500/10 border border-transparent hover:border-sky-500/40"
                    >
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {lang === 'si' ? tpl.name.si : tpl.name.en}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                        {lang === 'si' ? tpl.description.si : tpl.description.en}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="inline-flex items-center p-0.5 rounded-lg border border-[var(--border)] bg-[var(--background)]">
              <button
                type="button"
                onClick={() => setActiveTool('select')}
                className={`p-1.5 rounded-md text-xs ${
                  activeTool === 'select'
                    ? 'bg-sky-600 text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
                title="Select / Move Tool"
                aria-label="Select Tool"
              >
                <MousePointer className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('pan')}
                className={`p-1.5 rounded-md text-xs ${
                  activeTool === 'pan'
                    ? 'bg-sky-600 text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
                title="Pan Canvas"
                aria-label="Pan Tool"
              >
                <Hand className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('connect')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${
                  activeTool === 'connect'
                    ? 'bg-emerald-600 text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
                title="Connect CCTV Cable"
              >
                <Cable className="w-3.5 h-3.5" />
                <span>Connect</span>
              </button>
            </div>

            <select
              value={activeCableType}
              onChange={(e) => {
                setActiveCableType(e.target.value as CctvCableType);
                setActiveTool('connect');
              }}
              aria-label="CCTV Cable Type"
              className="px-2 py-1 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--text-primary)]"
            >
              {CCTV_CABLE_TYPES.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'si' ? c.label.si : c.label.en}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-0.5 pl-1 border-l border-[var(--border)]">
              <button
                type="button"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title="Undo"
                aria-label="Undo"
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface)] disabled:opacity-35"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                title="Redo"
                aria-label="Redo"
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface)] disabled:opacity-35"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
                title="Zoom Out"
                aria-label="Zoom Out"
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface)]"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="hidden sm:inline text-[11px] font-mono text-[var(--text-muted)] w-10 text-center tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
                title="Zoom In"
                aria-label="Zoom In"
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface)]"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFitToScreen}
                title="Fit to Screen"
                aria-label="Fit to Screen"
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface)]"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setGridSnap((g) => !g)}
                title="Toggle Grid Snap"
                aria-label="Toggle Grid Snap"
                className={`p-1.5 rounded-md ${
                  gridSnap
                    ? 'bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-400'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface)]'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setRightDrawerOpen((v) => !v);
                setLeftDrawerOpen(false);
              }}
              className="xl:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)]"
            >
              <PanelRight className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Inspector</span>
            </button>
          </div>
        </div>
      </div>

      {/* Validation / Save Feedback Banner */}
      {(bannerError || saveError) && (
        <div className="px-4 py-2 bg-red-50 dark:bg-red-950/60 border-b border-red-300 dark:border-red-800/60 text-xs text-red-800 dark:text-red-200 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <span>{bannerError || saveError}</span>
          </span>
          {bannerError && (
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="text-red-700 dark:text-red-300 hover:underline text-[11px] font-medium"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Enhanced CCTV Guided Mode Bar with Progress, Hint, Restart, Skip, Pause & Preview */}
      {guidedOn && (
        <div className="px-3.5 py-2.5 bg-[var(--surface)] border-b border-amber-400/70 dark:border-amber-500/40 space-y-2">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-500/15 text-cyan-900 dark:text-cyan-300 text-[11px] font-semibold">
                  {lang === 'si' ? activeGuidedTask.name.si : activeGuidedTask.name.en}
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-950 dark:text-amber-300 text-[11px] font-mono font-semibold">
                  Step {activeGuidedStep.stepNumber}/{activeGuidedSteps.length}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                    guidedValidation.passed
                      ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-400'
                      : 'bg-sky-100 dark:bg-sky-500/15 text-sky-900 dark:text-sky-300'
                  }`}
                >
                  {guidedValidation.passed && <CheckCircle2 className="w-3 h-3" />}
                  <span>
                    {lang === 'si'
                      ? guidedValidation.statusText.si
                      : guidedValidation.statusText.en}
                  </span>
                </span>
              </div>
              {!guidedPaused && (
                <>
                  <p className="text-xs text-[var(--text-primary)] font-medium">
                    {lang === 'si' ? activeGuidedStep.title.si : activeGuidedStep.title.en} —{' '}
                    <span className="font-normal text-[var(--text-secondary)]">
                      {lang === 'si'
                        ? activeGuidedStep.instruction.si
                        : activeGuidedStep.instruction.en}
                    </span>
                  </p>
                  <p className="text-[11px] text-amber-900 dark:text-amber-300/90">
                    <strong>WHY:</strong>{' '}
                    {lang === 'si' ? activeGuidedStep.why.si : activeGuidedStep.why.en}
                  </p>
                  {showHint && (
                    <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/35 border border-sky-300 dark:border-sky-800/60 text-[11px] text-sky-900 dark:text-sky-200">
                      <strong>Hint:</strong>{' '}
                      {activeGuidedStep.hint
                        ? lang === 'si'
                          ? activeGuidedStep.hint.si
                          : activeGuidedStep.hint.en
                        : activeGuidedTask.troubleshootingTip.en}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
              {activeGuidedStep.targetCategory === 'preview' && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewOpen(true);
                    setHasOpenedPreview(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-medium"
                >
                  Open Preview
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border)] text-[11px] font-medium text-[var(--text-primary)] hover:border-sky-500"
                title="Show troubleshooting hint"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Hint</span>
              </button>
              <button
                type="button"
                onClick={() => setGuidedSelectorOpen(true)}
                className="px-2 py-1 rounded-lg border border-[var(--border)] hover:border-amber-500 text-[11px] font-medium text-[var(--text-primary)]"
              >
                Switch
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuidedIndex(0);
                  setGuidedPaused(false);
                }}
                className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-secondary)]"
                title="Restart task"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={guidedIndex === 0}
                onClick={() => setGuidedIndex((i) => Math.max(0, i - 1))}
                className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-secondary)] disabled:opacity-40"
                title="Previous Step"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setGuidedPaused((p) => !p)}
                className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-secondary)]"
                title={guidedPaused ? 'Resume Guidance' : 'Pause Guidance'}
              >
                {guidedPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                disabled={guidedIndex >= activeGuidedSteps.length - 1}
                onClick={() =>
                  setGuidedIndex((i) => Math.min(activeGuidedSteps.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-medium"
              >
                <span>{guidedValidation.passed ? 'Next' : 'Skip'}</span>
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setGuidedOn(false)}
                className="p-1.5 rounded-lg border border-[var(--border)] text-red-600 dark:text-red-400"
                title="Stop Guided Mode"
              >
                <Square className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-[var(--background)] overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-300"
              style={{ width: `${guidedProgressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Main 3-Pane Responsive CCTV Workbench */}
      <div className="relative flex-1 flex overflow-hidden">
        {(leftDrawerOpen || rightDrawerOpen) && (
          <div
            className="xl:hidden fixed inset-0 z-20 bg-black/45"
            onClick={() => {
              setLeftDrawerOpen(false);
              setRightDrawerOpen(false);
            }}
            aria-hidden="true"
          />
        )}

        <div
          className={`${
            leftDrawerOpen ? 'flex absolute inset-y-0 left-0 z-30 shadow-2xl' : 'hidden'
          } lg:flex lg:static min-h-0`}
        >
          <CctvDeviceSidebar
            lang={lang}
            highlightedCategory={
              guidedOn &&
              !guidedPaused &&
              activeGuidedStep.targetCategory &&
              activeGuidedStep.targetCategory !== 'preview'
                ? activeGuidedStep.targetCategory
                : undefined
            }
            onAddDevice={(type) => handleAddDevice(type)}
            onCloseDrawer={() => setLeftDrawerOpen(false)}
          />
        </div>

        <CctvCanvas
          devices={cctvTopology.devices}
          connections={cctvTopology.connections}
          diagnostics={diagnostics}
          selectedDeviceId={selectedDeviceId}
          activeTool={activeTool}
          activeCableType={activeCableType}
          gridSnap={gridSnap}
          zoom={zoom}
          pan={pan}
          readOnly={readOnly}
          lang={lang}
          highlightedDeviceId={guidedTargetId}
          canPaste={Boolean(clipboardDevice)}
          officeFloorPlan={officeFloorPlan}
          showFloorPlanRulers={showFloorPlanRulers}
          showFovOverlay={showFovOverlay}
          onZoomChange={setZoom}
          onPanChange={setPan}
          onFitToScreen={handleFitToScreen}
          onToggleGridSnap={() => setGridSnap((g) => !g)}
          onSelectDevice={setSelectedDeviceId}
          onMoveDevice={(id, x, y) => {
            setCctvTopology((prev) => ({
              ...prev,
              devices: prev.devices.map((d) => (d.id === id ? { ...d, x, y } : d)),
            }));
          }}
          onMoveCommit={() => pushHistory(cctvTopology)}
          onRenameDevice={(id, name) => {
            commitTopology({
              ...cctvTopology,
              devices: cctvTopology.devices.map((d) => (d.id === id ? { ...d, name } : d)),
            });
          }}
          onTogglePower={(id) => {
            commitTopology({
              ...cctvTopology,
              devices: cctvTopology.devices.map((d) =>
                d.id === id ? { ...d, powerOn: !d.powerOn } : d
              ),
            });
          }}
          onCopyDevice={(id) => {
            const dev = cctvTopology.devices.find((d) => d.id === id);
            if (dev) setClipboardDevice(dev);
          }}
          onDuplicateDevice={(id) => {
            const dev = cctvTopology.devices.find((d) => d.id === id);
            if (!dev) return;
            const copy = createCctvDevice(
              dev.type,
              dev.x + 36,
              dev.y + 36,
              cctvTopology.devices
            );
            copy.name = `${dev.name} Copy`;
            commitTopology({
              ...cctvTopology,
              devices: [...cctvTopology.devices, copy],
            });
            setSelectedDeviceId(copy.id);
          }}
          onPasteAt={(x, y) => {
            if (!clipboardDevice) return;
            const pasted = createCctvDevice(
              clipboardDevice.type,
              x,
              y,
              cctvTopology.devices
            );
            pasted.name = `${clipboardDevice.name} Copy`;
            commitTopology({
              ...cctvTopology,
              devices: [...cctvTopology.devices, pasted],
            });
            setSelectedDeviceId(pasted.id);
          }}
          onDeleteDevice={handleDeleteDevice}
          onDropNewDevice={(type, x, y) => handleAddDevice(type, x, y)}
          onConnectPorts={(srcDevId, srcPortId, dstDevId, dstPortId, cableType) => {
            setBannerError(null);
            commitTopology({
              ...cctvTopology,
              connections: [
                ...cctvTopology.connections,
                {
                  id: generateCctvId('cblink'),
                  sourceDeviceId: srcDevId,
                  sourcePortId: srcPortId,
                  targetDeviceId: dstDevId,
                  targetPortId: dstPortId,
                  cableType,
                },
              ],
            });
          }}
          onDeleteConnection={(connId) => {
            commitTopology({
              ...cctvTopology,
              connections: cctvTopology.connections.filter((c) => c.id !== connId),
            });
          }}
          onValidationError={(msg) => setBannerError(msg)}
          onSwitchToConnect={() => setActiveTool('connect')}
        />

        <div
          className={`${
            rightDrawerOpen ? 'flex absolute inset-y-0 right-0 z-30 shadow-2xl' : 'hidden'
          } xl:flex xl:static min-h-0`}
        >
          <CctvPropertiesSidebar
            lang={lang}
            device={selectedDevice}
            topology={cctvTopology}
            diagnostics={diagnostics}
            readOnly={readOnly}
            onUpdateDevice={handleUpdateDevice}
            onReplaceTopology={commitTopology}
            onDeleteDevice={handleDeleteDevice}
            onDisconnectLink={(connId) => {
              commitTopology({
                ...cctvTopology,
                connections: cctvTopology.connections.filter((c) => c.id !== connId),
              });
            }}
            onOpenPreview={() => {
              setPreviewOpen(true);
              setHasOpenedPreview(true);
            }}
            onCloseDrawer={() => setRightDrawerOpen(false)}
          />
        </div>
      </div>

      <CctvPreviewModal
        isOpen={previewOpen}
        cameras={cctvTopology.devices.filter((d) => d.category === 'cameras')}
        diagnostics={diagnostics.cameraDiagnostics}
        initialLayout={
          cctvTopology.devices.find((d) => d.type === 'cctv-monitor')?.monitorConfig?.layout || 4
        }
        onClose={() => setPreviewOpen(false)}
        onSelectCamera={(camId) => {
          setSelectedDeviceId(camId);
          setRightDrawerOpen(true);
        }}
      />

      <CctvGuidedTaskModal
        isOpen={guidedSelectorOpen}
        lang={lang}
        activeTaskId={guidedOn ? guidedTaskId : undefined}
        onClose={() => setGuidedSelectorOpen(false)}
        onStartTask={(task) => {
          setGuidedTaskId(task.id);
          setGuidedIndex(0);
          setGuidedPaused(false);
          setShowHint(false);
          setGuidedOn(true);
          setGuidedSelectorOpen(false);
        }}
      />

      <TroubleshootModal
        isOpen={troubleshootOpen}
        mode="cctv"
        lang={lang}
        cctvTopology={cctvTopology}
        onClose={() => setTroubleshootOpen(false)}
        onInspectDevice={(devId) => {
          setSelectedDeviceId(devId);
          setRightDrawerOpen(true);
        }}
      />

      <EquipmentChecklistModal
        isOpen={checklistOpen}
        bundle={buildCctvEquipmentChecklist(activeGuidedTask, cctvTopology)}
        lang={lang}
        onClose={() => setChecklistOpen(false)}
      />

      <DiagnosticReportModal
        isOpen={reportOpen}
        mode="cctv"
        project={currentProjectSnapshot}
        lang={lang}
        cctvTopology={cctvTopology}
        activeTaskTitle={guidedOn ? activeGuidedTask.name.en : undefined}
        activeTaskProgress={guidedOn ? `Step ${guidedIndex + 1}/${activeGuidedSteps.length}` : undefined}
        onClose={() => setReportOpen(false)}
      />

      <ProCctvToolsModal
        isOpen={proToolsOpen}
        topology={cctvTopology}
        diagnostics={diagnostics}
        onClose={() => setProToolsOpen(false)}
      />
    </div>
  );
};
