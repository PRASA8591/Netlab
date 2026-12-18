import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Cable,
  Camera,
  Check,
  CheckCircle2,
  Download,
  Eye,
  GraduationCap,
  Grid,
  Hand,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  MousePointer,
  Pause,
  Play,
  Redo2,
  Save,
  SkipBack,
  SkipForward,
  Square,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CCTV_GUIDED_MODES,
  CCTV_GUIDED_STEPS,
  type CctvGuidedModeId,
} from '../../data/cctvGuidedSteps';
import { evaluateCctvSystem } from '../../engine/cctvEngine';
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
import type { NetLabProject } from '../../types/network';
import { CctvCanvas, type CctvTool } from './CctvCanvas';
import { CctvDeviceSidebar } from './CctvDeviceSidebar';
import { CctvPreviewModal } from './CctvPreviewModal';
import { CctvPropertiesSidebar } from './CctvPropertiesSidebar';

interface CctvLabWorkspaceProps {
  project: NetLabProject;
  lang: LanguageCode;
  readOnly?: boolean;
  saveStatus: SaveSyncStatus;
  saveError?: string | null;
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

  const [previewOpen, setPreviewOpen] = useState(false);
  const [hasOpenedPreview, setHasOpenedPreview] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Guided CCTV Installation Mode (7 selectable systems)
  const [guidedOn, setGuidedOn] = useState(false);
  const [guidedSelectorOpen, setGuidedSelectorOpen] = useState(false);
  const [guidedModeId, setGuidedModeId] = useState<CctvGuidedModeId>('ip-cctv');
  const [guidedPaused, setGuidedPaused] = useState(false);
  const [guidedIndex, setGuidedIndex] = useState(0);

  useEffect(() => {
    setCctvTopology(project.cctvTopology || { systemMode: 'ip', devices: [], connections: [] });
    setUndoStack([]);
    setRedoStack([]);
    setSelectedDeviceId(null);
  }, [project.id]);

  // Background auto-save draft
  useEffect(() => {
    const timer = setTimeout(() => {
      saveAutoSaveDraft(project.id, project.topology, cctvTopology);
    }, 800);
    return () => clearTimeout(timer);
  }, [project.id, project.topology, cctvTopology]);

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
    const z = Math.min(1.15, Math.max(0.55, Math.min(820 / spanW, 500 / spanH)));
    setZoom(Number(z.toFixed(2)));
    setPan({
      x: Math.round(40 - minX * z),
      y: Math.round(40 - minY * z),
    });
  }, [cctvTopology.devices]);

  const activeGuidedMode =
    CCTV_GUIDED_MODES.find((m) => m.id === guidedModeId) || CCTV_GUIDED_MODES[1];
  const activeGuidedSteps = activeGuidedMode?.steps || CCTV_GUIDED_STEPS;
  const activeGuidedStep = activeGuidedSteps[guidedIndex] || activeGuidedSteps[0];
  const guidedValidation = useMemo(
    () => activeGuidedStep.validate(cctvTopology, diagnostics, hasOpenedPreview),
    [activeGuidedStep, cctvTopology, diagnostics, hasOpenedPreview]
  );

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

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[var(--nl-bg-app)]">
      {/* Top CCTV Toolbar */}
      <div className="h-12 shrink-0 bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] px-3 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] text-xs font-medium hover:border-sky-500"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'si' ? 'ව්‍යාපෘති' : 'Projects'}</span>
          </button>

          <div className="px-2 py-1 rounded-md bg-cyan-500/15 border border-cyan-500/35 text-cyan-400 text-[11px] font-semibold inline-flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" />
            <span className="max-w-[160px] truncate">{project.name}</span>
          </div>

          {onExitToStartup && (
            <button
              type="button"
              onClick={onExitToStartup}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] text-xs font-medium hover:border-cyan-500 text-cyan-300"
              title="Open CCTV Startup Screen (Sample / Blank / Saved)"
            >
              <span>Startup</span>
            </button>
          )}

          {/* System Mode Picker */}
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
            className="px-2 py-1 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs font-medium"
          >
            <option value="analog">Mode 1: Analog (BNC + DVR)</option>
            <option value="ip">Mode 2: IP (PoE Switch + NVR)</option>
            <option value="direct-poe">Mode 3: Direct PoE NVR</option>
            <option value="hybrid">Mode 4: Hybrid DVR</option>
          </select>

          {/* Starter Templates Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] text-xs font-medium hover:border-sky-500"
            >
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              <span>{lang === 'si' ? 'CCTV සැකිලි' : 'Starter Modes'}</span>
            </button>
            {templateMenuOpen && (
              <div className="absolute left-0 top-10 z-50 w-80 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl p-2 space-y-1.5">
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
                    <div className="text-xs font-semibold text-[var(--nl-text-primary)]">
                      {lang === 'si' ? tpl.name.si : tpl.name.en}
                    </div>
                    <div className="text-[11px] text-[var(--nl-text-muted)] mt-0.5 leading-snug">
                      {lang === 'si' ? tpl.description.si : tpl.description.en}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 7-Mode Guided CCTV Install Selector */}
          <button
            type="button"
            onClick={() => setGuidedSelectorOpen(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
              guidedOn
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                : 'border-[var(--nl-border)] text-[var(--nl-text-muted)] hover:border-amber-500/50'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>
              {guidedOn
                ? `GUIDED INSTALL (${guidedIndex + 1}/${activeGuidedSteps.length})`
                : 'GUIDED INSTALL'}
            </span>
          </button>
        </div>

        {/* Center Tools */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTool('select')}
            className={`p-1.5 rounded-lg border text-xs ${
              activeTool === 'select'
                ? 'bg-sky-600 text-white border-sky-500'
                : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
            }`}
            title="Select / Move"
          >
            <MousePointer className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTool('pan')}
            className={`p-1.5 rounded-lg border text-xs ${
              activeTool === 'pan'
                ? 'bg-sky-600 text-white border-sky-500'
                : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
            }`}
            title="Pan Canvas"
          >
            <Hand className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTool('connect')}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs ${
              activeTool === 'connect'
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
            }`}
            title="Connect CCTV Cable"
          >
            <Cable className="w-3.5 h-3.5" />
            <span>Connect</span>
          </button>

          <select
            value={activeCableType}
            onChange={(e) => {
              setActiveCableType(e.target.value as CctvCableType);
              setActiveTool('connect');
            }}
            aria-label="CCTV Cable Type"
            className="px-2 py-1 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs"
          >
            {CCTV_CABLE_TYPES.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'si' ? c.label.si : c.label.en}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo"
            className="p-1.5 rounded-lg border border-[var(--nl-border)] text-[var(--nl-text-muted)] disabled:opacity-35"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo"
            className="p-1.5 rounded-lg border border-[var(--nl-border)] text-[var(--nl-text-muted)] disabled:opacity-35"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
            title="Zoom Out"
            className="p-1.5 rounded-lg border border-[var(--nl-border)] text-[var(--nl-text-muted)]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleFitToScreen}
            title="Fit to Screen"
            className="p-1.5 rounded-lg border border-[var(--nl-border)] text-[var(--nl-text-muted)]"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
            title="Zoom In"
            className="p-1.5 rounded-lg border border-[var(--nl-border)] text-[var(--nl-text-muted)]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setGridSnap((g) => !g)}
            title="Toggle Grid Snap"
            className={`p-1.5 rounded-lg border ${
              gridSnap
                ? 'border-sky-500/50 text-sky-400'
                : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Actions: Camera Preview, Export, Save */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPreviewOpen(true);
              setHasOpenedPreview(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Camera Preview ({diagnostics.onlineCount}/{diagnostics.totalCameras})</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-10 z-50 w-44 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl p-1.5 text-xs space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    onExportProject(currentProjectSnapshot);
                    setExportOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-sky-500/10 text-left"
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
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-sky-500/10 text-left"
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
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-sky-500/10 text-left"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Export PNG</span>
                </button>
              </div>
            )}
          </div>

          {!readOnly && (
            <button
              type="button"
              disabled={saveStatus === 'saving'}
              onClick={() => onSaveProject(currentProjectSnapshot)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {saveStatus === 'saving' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : saveStatus === 'saved' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{saveStatus === 'saving' ? 'Saving...' : 'Save'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Validation / Save Feedback Banner */}
      {(bannerError || saveError) && (
        <div className="px-4 py-2 bg-red-950/60 border-b border-red-800/60 text-xs text-red-200 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{bannerError || saveError}</span>
          </span>
          {bannerError && (
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="text-red-300 hover:text-white underline text-[11px]"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Guided CCTV Installation Mode Bar */}
      {guidedOn && (
        <div className="px-4 py-2.5 bg-[var(--nl-bg-surface)] border-b border-amber-500/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[11px] font-semibold">
                {lang === 'si' ? activeGuidedMode.name.si : activeGuidedMode.name.en}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-mono font-semibold">
                Step {activeGuidedStep.stepNumber} / {activeGuidedSteps.length}
              </span>
              <span className="text-xs font-semibold text-[var(--nl-text-primary)]">
                {lang === 'si' ? activeGuidedStep.title.si : activeGuidedStep.title.en}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                  guidedValidation.passed
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-sky-500/15 text-sky-300'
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
            <p className="text-xs text-[var(--nl-text-secondary)]">
              {lang === 'si' ? activeGuidedStep.instruction.si : activeGuidedStep.instruction.en}
            </p>
            <p className="text-[11px] text-amber-300/90">
              <strong>WHY:</strong>{' '}
              {lang === 'si' ? activeGuidedStep.why.si : activeGuidedStep.why.en}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            {activeGuidedStep.targetCategory === 'preview' && (
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(true);
                  setHasOpenedPreview(true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium"
              >
                Open Preview
              </button>
            )}
            <button
              type="button"
              onClick={() => setGuidedSelectorOpen(true)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] hover:border-amber-500/50 text-xs"
            >
              {lang === 'si' ? 'වෙනත් ක්‍රමයක්' : 'Switch Mode'}
            </button>
            <button
              type="button"
              disabled={guidedIndex === 0}
              onClick={() => setGuidedIndex((i) => Math.max(0, i - 1))}
              className="p-1.5 rounded-lg border border-[var(--nl-border)] disabled:opacity-40"
              title="Previous Step"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setGuidedPaused((p) => !p)}
              className="p-1.5 rounded-lg border border-[var(--nl-border)]"
              title={guidedPaused ? 'Resume Guidance' : 'Pause Guidance'}
            >
              {guidedPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              disabled={guidedIndex >= activeGuidedSteps.length - 1}
              onClick={() => setGuidedIndex((i) => Math.min(activeGuidedSteps.length - 1, i + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-medium"
            >
              <span>Next</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setGuidedOn(false)}
              className="p-1.5 rounded-lg border border-[var(--nl-border)] text-red-400"
              title="Stop Guided Mode"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main 3-Pane CCTV Workbench */}
      <div className="flex-1 flex overflow-hidden">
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
        />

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

        <CctvPropertiesSidebar
          lang={lang}
          device={selectedDevice}
          topology={cctvTopology}
          diagnostics={diagnostics}
          readOnly={readOnly}
          onUpdateDevice={handleUpdateDevice}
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
        />
      </div>

      <CctvPreviewModal
        isOpen={previewOpen}
        cameras={cctvTopology.devices.filter((d) => d.category === 'cameras')}
        diagnostics={diagnostics.cameraDiagnostics}
        initialLayout={
          cctvTopology.devices.find((d) => d.type === 'cctv-monitor')?.monitorConfig?.layout || 4
        }
        onClose={() => setPreviewOpen(false)}
        onSelectCamera={(camId) => setSelectedDeviceId(camId)}
      />

      {/* 7-Mode CCTV Guided Install Selector Modal */}
      {guidedSelectorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Select CCTV Guided Install System"
        >
          <div className="w-full max-w-3xl max-h-[88vh] bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-[var(--nl-border)] flex items-center justify-between gap-3 bg-[var(--nl-bg-surface-2)]">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[var(--nl-text-primary)]">
                    {lang === 'si'
                      ? 'ඔබ ගොඩනඟන්නේ කුමන CCTV පද්ධතියද?'
                      : 'Which CCTV system do you want to build?'}
                  </h2>
                  <p className="text-[11px] text-[var(--nl-text-muted)]">
                    {lang === 'si'
                      ? 'පද්ධති 7න් එකක් තෝරන්න — ඔබේ දැනට පවතින Canvas සැලැස්ම ආරක්ෂිතයි.'
                      : 'Choose one of 7 CCTV installation guides. Starting Guided Install never overwrites your canvas.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuidedSelectorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                aria-label="Close CCTV Guided Selector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3">
              {CCTV_GUIDED_MODES.map((mode) => {
                const isSelected = guidedModeId === mode.id && guidedOn;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setGuidedModeId(mode.id);
                      setGuidedIndex(0);
                      setGuidedPaused(false);
                      setGuidedOn(true);
                      setGuidedSelectorOpen(false);
                    }}
                    className={`text-left p-3.5 rounded-xl border transition-colors space-y-1.5 ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-500'
                        : 'bg-[var(--nl-bg-app)] border-[var(--nl-border)] hover:border-amber-500/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[var(--nl-text-primary)]">
                        {lang === 'si' ? mode.name.si : mode.name.en}
                      </span>
                      <span className="text-[10px] font-mono text-amber-300 shrink-0">
                        {mode.steps.length} steps
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--nl-text-muted)] leading-relaxed">
                      {lang === 'si' ? mode.summary.si : mode.summary.en}
                    </p>
                    <div className="text-[10px] font-mono text-cyan-400 pt-1">
                      {lang === 'si' ? mode.recommendedDevices.si : mode.recommendedDevices.en}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
