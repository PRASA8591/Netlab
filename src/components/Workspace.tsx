import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Cable,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  FilePlus2,
  FileText,
  FlaskConical,
  Grid,
  Hand,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  MousePointer2,
  Play,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Scan,
  Sparkles,
  Trash2,
  Undo2,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  GUIDED_NETWORK_TRACKS,
  type GuidedStep,
  type GuidedTrack,
} from '../engine/guidedSetupEngine';
import { computeAllRoutingTables } from '../engine/routingEngine';
import {
  simulateDnsLookup,
  simulatePing,
  simulateTraceroute,
} from '../engine/simulationEngine';
import { UI_TRANSLATIONS, pickText } from '../i18n/translations';
import { CABLE_TYPES } from '../models/deviceCatalog';
import { createDevice, generateId, generateMacAddress } from '../models/deviceFactory';
import { saveAutoSaveDraft } from '../services/projectService';
import type {
  LabValidationReport,
  LanguageCode,
  Lesson,
  SaveSyncStatus,
} from '../types/academy';
import type { OfficeSimulatorContext } from '../types/itWorld';
import type {
  CableType,
  DeviceGroup,
  DeviceType,
  NetLabProject,
  NetworkConnection,
  NetworkDevice,
  PacketHop,
  SimulationLogEntry,
  SimulationMode,
  TopologyState,
  WorkspaceTool,
} from '../types/network';
import {
  formatDeptArea,
  formatDeptMeasure,
  getDepartmentBoundaryPx,
} from '../engine/officeBuildingEngine';
import { useWorkspaceHistory } from '../workspace/useWorkspaceHistory';
import { buildNetworkEquipmentChecklist } from '../engine/equipmentChecklist';
import { DeviceConfigModal, type DesktopAppId } from './modals/DeviceConfigModal';
import { DiagnosticReportModal } from './modals/DiagnosticReportModal';
import { EquipmentChecklistModal } from './modals/EquipmentChecklistModal';
import { GuidedTaskSelectorModal } from './modals/GuidedTaskSelectorModal';
import { NetworkTemplatesModal } from './modals/NetworkTemplatesModal';
import { ProNetworkSuiteModal } from './modals/ProNetworkSuiteModal';
import { TroubleshootModal } from './modals/TroubleshootModal';
import { ConsoleBottomPanel } from './workspace/ConsoleBottomPanel';
import { DeviceLibrarySidebar } from './workspace/DeviceLibrarySidebar';
import { GuidedSetupPanel } from './workspace/GuidedSetupPanel';
import { PropertiesSidebar } from './workspace/PropertiesSidebar';
import {
  TopologyCanvas,
  type ActivePacketAnimation,
} from './workspace/TopologyCanvas';

interface WorkspaceProps {
  project: NetLabProject;
  lang?: LanguageCode;
  readOnly?: boolean;
  saveStatus?: SaveSyncStatus;
  saveError?: string | null;
  isOnline?: boolean;
  officeFloorPlan?: OfficeSimulatorContext | null;
  onReturnToOfficeBuilder?: (latestProject: NetLabProject) => Promise<void>;
  activeLabLesson?: Lesson | null;
  activeLabReport?: LabValidationReport | null;
  onValidateLab?: (lesson: Lesson, topologySnapshot: NetLabProject['topology']) => void;
  onReturnToLesson?: () => void;
  onRetrySave?: (updatedProject: NetLabProject) => Promise<void>;
  onSaveProject: (updatedProject: NetLabProject) => Promise<void>;
  onSaveAsProject: (updatedProject: NetLabProject, newName: string) => Promise<void>;
  onExportProject: (project: NetLabProject) => void;
  onExportSvg: (project: NetLabProject) => void;
  onExportPng: (project: NetLabProject) => Promise<void>;
  onOpenTools: () => void;
  onBackToDashboard: () => void;
}

const GROUP_COLORS = ['#38BDF8', '#10B981', '#F59E0B', '#A855F7', '#EC4899'];

export const Workspace: React.FC<WorkspaceProps> = ({
  project,
  lang = 'en',
  readOnly = false,
  saveStatus = 'idle',
  saveError = null,
  isOnline = true,
  officeFloorPlan = null,
  onReturnToOfficeBuilder,
  activeLabLesson = null,
  activeLabReport = null,
  onValidateLab,
  onReturnToLesson,
  onRetrySave,
  onSaveProject,
  onSaveAsProject,
  onExportProject,
  onExportSvg,
  onExportPng,
  onOpenTools,
  onBackToDashboard,
}) => {
  const tw = UI_TRANSLATIONS[lang].workspace;
  const {
    topology,
    canUndo,
    canRedo,
    commitTopology,
    replacePresentSilent,
    undo,
    redo,
    resetHistory,
  } = useWorkspaceHistory(project.topology);

  const [projectName, setProjectName] = useState(project.name);
  const [selectedDeviceIds, setSelectedDeviceIds] = useState<string[]>([]);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<WorkspaceTool>('select');
  const [selectedCableType, setSelectedCableType] = useState<CableType>('straight-through');
  const [panMode, setPanMode] = useState(false);
  const [gridSnap, setGridSnap] = useState(
    project.simulationSettings?.gridSnap ?? true
  );
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(project.updatedAt || null);
  const [localSaveError, setLocalSaveError] = useState<string | null>(null);
  const [returningToOffice, setReturningToOffice] = useState(false);
  const [returnBlockError, setReturnBlockError] = useState<string | null>(null);
  const [confirmLeaveDirty, setConfirmLeaveDirty] = useState(false);
  const [showFloorPlanRulers, setShowFloorPlanRulers] = useState(true);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState(`${project.name} Copy`);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [clipboardDevices, setClipboardDevices] = useState<NetworkDevice[]>([]);
  const [configModalDeviceId, setConfigModalDeviceId] = useState<string | null>(null);
  const [configModalInitialTab, setConfigModalInitialTab] = useState<string | undefined>(undefined);
  const [configModalInitialDesktop, setConfigModalInitialDesktop] = useState<DesktopAppId | undefined>(
    undefined
  );

  // Templates & Guided Mode state
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [guidedModalOpen, setGuidedModalOpen] = useState(false);
  const [guidedTrackId, setGuidedTrackId] = useState<string>(GUIDED_NETWORK_TRACKS[0].id);
  const [guidedOn, setGuidedOn] = useState(false);
  const [guidedPaused, setGuidedPaused] = useState(false);
  const [guidedStepIndex, setGuidedStepIndex] = useState(0);
  const [guidedBlockedMsg, setGuidedBlockedMsg] = useState<string | null>(null);
  const [troubleshootOpen, setTroubleshootOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [proSuiteOpen, setProSuiteOpen] = useState(false);

  // Restore saved Guided Mode progress per project
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`prasatek_netlab_guided_net_${project.id}`);
      if (!raw) return;
      const saved = JSON.parse(raw) as { trackId?: string; stepIndex?: number; active?: boolean };
      if (saved.trackId && GUIDED_NETWORK_TRACKS.some((t) => t.id === saved.trackId)) {
        setGuidedTrackId(saved.trackId);
        setGuidedStepIndex(Math.max(0, saved.stepIndex || 0));
        if (saved.active) setGuidedOn(true);
      }
    } catch {
      // Ignore storage read issues
    }
  }, [project.id]);

  // Persist Guided Mode progress per project
  useEffect(() => {
    try {
      if (guidedOn) {
        localStorage.setItem(
          `prasatek_netlab_guided_net_${project.id}`,
          JSON.stringify({ trackId: guidedTrackId, stepIndex: guidedStepIndex, active: true })
        );
      } else {
        localStorage.removeItem(`prasatek_netlab_guided_net_${project.id}`);
      }
    } catch {
      // Ignore storage quota issues
    }
  }, [project.id, guidedOn, guidedTrackId, guidedStepIndex]);

  // Simulation playback state
  const [simMode, setSimMode] = useState<SimulationMode>(
    project.simulationSettings?.mode || 'realtime'
  );
  const [simPackets, setSimPackets] = useState<PacketHop[]>([]);
  const [simIndex, setSimIndex] = useState(0);
  const [simPlaying, setSimPlaying] = useState(false);
  const [simSpeed, setSimSpeed] = useState(project.simulationSettings?.speed || 1);

  const [logs, setLogs] = useState<SimulationLogEntry[]>([
    {
      id: generateId('log'),
      timestamp: Date.now(),
      severity: 'info',
      source: 'Workspace',
      message: `Loaded topology "${project.name}" (${project.topology.devices.length} devices, ${project.topology.connections.length} links).`,
    },
  ]);
  const [activePacket, setActivePacket] = useState<ActivePacketAnimation | null>(null);
  const [mobileLeftOpen, setMobileLeftOpen] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);

  const workspaceRootRef = useRef<HTMLDivElement | null>(null);
  const workspaceIdentityKey = `${project.id}:${officeFloorPlan?.departmentId || ''}`;
  const loadedProjectIdRef = useRef<string>(workspaceIdentityKey);

  useEffect(() => {
    if (loadedProjectIdRef.current !== workspaceIdentityKey) {
      loadedProjectIdRef.current = workspaceIdentityKey;
      resetHistory(project.topology);
      setProjectName(project.name);
      setSelectedDeviceIds([]);
      setSelectedConnectionId(null);
      setSimPackets([]);
      setSimIndex(0);
      setSimPlaying(false);
      setActivePacket(null);
    } else if (readOnly) {
      replacePresentSilent(project.topology);
      setProjectName(project.name);
    }
  }, [workspaceIdentityKey, project.name, project.topology, readOnly, resetHistory, replacePresentSilent]);

  // Keep latest snapshot ref always current for autosave, Ctrl+S, and Return to Office Builder
  const latestSnapshotRef = useRef<NetLabProject>({
    ...project,
    name: projectName.trim() || project.name,
    topology,
    simulationSettings: { mode: simMode, speed: simSpeed, gridSnap },
  });
  latestSnapshotRef.current = {
    ...project,
    name: projectName.trim() || project.name,
    topology,
    simulationSettings: { mode: simMode, speed: simSpeed, gridSnap },
  };
  const onSaveProjectRef = useRef(onSaveProject);
  onSaveProjectRef.current = onSaveProject;
  const lastSavedTopologyJsonRef = useRef<string>(JSON.stringify(project.topology));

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
    const availH = Math.max(300, window.innerHeight - 320);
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

  // Debounced local auto-save draft + honest background project persistence (never uses stale closure)
  const skipFirstAutoSaveRef = useRef(true);
  useEffect(() => {
    skipFirstAutoSaveRef.current = true;
    lastSavedTopologyJsonRef.current = JSON.stringify(project.topology);
    setIsDirty(false);
    setLocalSaveError(null);
    setReturnBlockError(null);
    setConfirmLeaveDirty(false);
    setLastSavedAt(project.updatedAt || null);
  }, [workspaceIdentityKey]);

  useEffect(() => {
    const serialized = JSON.stringify(topology);
    const changed = serialized !== lastSavedTopologyJsonRef.current;
    if (changed) {
      setIsDirty(true);
      setSavedNotice(false);
    }

    const draftTimer = window.setTimeout(() => {
      saveAutoSaveDraft(project.id, topology);
    }, 600);

    let cloudTimer: number | undefined;
    if (!readOnly && !activeLabLesson && !skipFirstAutoSaveRef.current && changed && isOnline) {
      cloudTimer = window.setTimeout(async () => {
        const snap = latestSnapshotRef.current;
        const snapJson = JSON.stringify(snap.topology);
        setSaving(true);
        setLocalSaveError(null);
        try {
          await onSaveProjectRef.current(snap);
          lastSavedTopologyJsonRef.current = snapJson;
          setLastSavedAt(Date.now());
          if (JSON.stringify(latestSnapshotRef.current.topology) === snapJson) {
            setIsDirty(false);
          }
          setSavedNotice(true);
        } catch (err) {
          setLocalSaveError(err instanceof Error ? err.message : 'Failed to save changes.');
        } finally {
          setSaving(false);
        }
      }, 1500);
    }
    skipFirstAutoSaveRef.current = false;

    return () => {
      window.clearTimeout(draftTimer);
      if (cloudTimer !== undefined) window.clearTimeout(cloudTimer);
    };
  }, [project.id, topology, readOnly, activeLabLesson, isOnline]);

  // Step-by-step Simulation Playback Timer
  useEffect(() => {
    if (!simPlaying || simPackets.length === 0) return;
    const intervalMs = Math.max(220, Math.round(700 / simSpeed));
    const timer = window.setInterval(() => {
      setSimIndex((prev) => {
        if (prev + 1 >= simPackets.length) {
          setSimPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [simPlaying, simPackets.length, simSpeed]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const appendLog = useCallback(
    (
      severity: SimulationLogEntry['severity'],
      source: string,
      message: string,
      details?: string
    ) => {
      setLogs((prev) => [
        ...prev.slice(-199),
        {
          id: generateId('log'),
          timestamp: Date.now(),
          severity,
          source,
          message,
          details,
        },
      ]);
    },
    []
  );

  const emitPacketTrace = useCallback(
    (hops: PacketHop[], success: boolean, logMsg: string) => {
      if (hops.length > 0) {
        setActivePacket({
          id: generateId('pkt'),
          hops,
          success,
        });
        setSimPackets(hops);
        setSimIndex(0);
        if (simMode === 'simulation') {
          setSimPlaying(true);
        }
      }
      appendLog(success ? 'success' : 'error', 'PacketFlow', logMsg);
    },
    [simMode, appendLog]
  );

  const handleSave = useCallback(async () => {
    const snap = latestSnapshotRef.current;
    if (readOnly) {
      setSaveAsName(`${snap.name} Copy`);
      setSaveAsOpen(true);
      return;
    }
    if (!isOnline && snap.storageType === 'cloud') {
      saveAutoSaveDraft(snap.id, snap.topology);
      setLocalSaveError('Offline — changes cached locally pending synchronization.');
      appendLog('warning', 'Storage', 'Offline: changes saved to local recovery cache pending sync.');
      return;
    }
    const snapJson = JSON.stringify(snap.topology);
    setSaving(true);
    setLocalSaveError(null);
    setReturnBlockError(null);
    try {
      await onSaveProjectRef.current(snap);
      lastSavedTopologyJsonRef.current = snapJson;
      setLastSavedAt(Date.now());
      if (JSON.stringify(latestSnapshotRef.current.topology) === snapJson) {
        setIsDirty(false);
      }
      setSavedNotice(true);
      appendLog(
        'success',
        'Storage',
        `Saved "${snap.name}" to ${
          snap.storageType === 'cloud' ? 'Cloud Firestore' : 'Local Guest Storage'
        }.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save project.';
      setLocalSaveError(msg);
      appendLog('error', 'Storage', msg);
    } finally {
      setSaving(false);
    }
  }, [readOnly, isOnline, appendLog]);

  const handleReturnToOfficeClick = useCallback(async () => {
    if (!onReturnToOfficeBuilder) return;
    const snap = latestSnapshotRef.current;
    setReturningToOffice(true);
    setReturnBlockError(null);
    setLocalSaveError(null);
    try {
      if (!readOnly && (isDirty || JSON.stringify(snap.topology) !== lastSavedTopologyJsonRef.current)) {
        if (!isOnline && snap.storageType === 'cloud') {
          saveAutoSaveDraft(snap.id, snap.topology);
          setReturnBlockError(
            'You are offline. Changes are cached locally and have not synced to Cloud Firestore yet.'
          );
          setReturningToOffice(false);
          return;
        }
        await onReturnToOfficeBuilder(snap);
        lastSavedTopologyJsonRef.current = JSON.stringify(snap.topology);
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

  const handleConfirmSaveAs = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetName = saveAsName.trim() || `${projectName} Copy`;
    setSaving(true);
    try {
      await onSaveAsProject(
        {
          ...project,
          name: projectName.trim() || project.name,
          topology,
          simulationSettings: { mode: simMode, speed: simSpeed, gridSnap },
        },
        targetName
      );
      setSaveAsOpen(false);
      appendLog('success', 'Storage', `Saved new project copy "${targetName}".`);
    } catch (err) {
      appendLog(
        'error',
        'Storage',
        err instanceof Error ? err.message : 'Failed to Save As.'
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (workspaceRootRef.current || document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((f) => !f);
    }
  };

  const handleAddDevice = (type: DeviceType, x: number, y: number) => {
    const newDev = createDevice(type, x, y, topology.devices);
    commitTopology((prev) => ({
      ...prev,
      devices: [...prev.devices, newDev],
    }));
    setSelectedDeviceIds([newDev.id]);
    setSelectedConnectionId(null);
    appendLog('info', 'Topology', `Added ${newDev.name} (${type}) to canvas.`);
  };

  const handleQuickAddDevice = (type: DeviceType) => {
    const offset = (topology.devices.length % 6) * 28;
    const worldX = Math.round((360 - pan.x) / zoom + offset);
    const worldY = Math.round((200 - pan.y) / zoom + offset);
    handleAddDevice(type, worldX, worldY);
    setMobileLeftOpen(false);
  };

  const handleMoveDevicesLive = (updates: Array<{ id: string; x: number; y: number }>) => {
    const map = new Map(updates.map((u) => [u.id, u]));
    replacePresentSilent((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => {
        const upd = map.get(d.id);
        return upd ? { ...d, x: upd.x, y: upd.y } : d;
      }),
    }));
  };

  const handleCommitMoveDevices = (beforeDevices: NetworkDevice[]) => {
    const afterDevices = topology.devices;
    replacePresentSilent((prev) => ({ ...prev, devices: beforeDevices }));
    commitTopology((prev) => ({ ...prev, devices: afterDevices }));
  };

  const handleUpdateDevice = useCallback(
    (updated: NetworkDevice) => {
      commitTopology((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === updated.id ? updated : d)),
      }));
    },
    [commitTopology]
  );

  const handleReplaceAllDevices = useCallback(
    (nextDevices: NetworkDevice[]) => {
      replacePresentSilent((prev) => ({
        ...prev,
        devices: nextDevices,
      }));
    },
    [replacePresentSilent]
  );

  const handleUpdateConnection = useCallback(
    (updated: NetworkConnection) => {
      commitTopology((prev) => ({
        ...prev,
        connections: prev.connections.map((c) => (c.id === updated.id ? updated : c)),
      }));
    },
    [commitTopology]
  );

  const handleDeleteDevices = useCallback(
    (deviceIds: string[]) => {
      if (deviceIds.length === 0) return;
      const idSet = new Set(deviceIds);
      commitTopology((prev) => ({
        ...prev,
        devices: prev.devices.filter((d) => !idSet.has(d.id)),
        connections: prev.connections.filter(
          (c) => !idSet.has(c.sourceDeviceId) && !idSet.has(c.targetDeviceId)
        ),
      }));
      setSelectedDeviceIds([]);
      appendLog('info', 'Topology', `Deleted ${deviceIds.length} device(s) and attached links.`);
    },
    [commitTopology, appendLog]
  );

  const handleDeleteConnection = useCallback(
    (connectionId: string) => {
      commitTopology((prev) => ({
        ...prev,
        connections: prev.connections.filter((c) => c.id !== connectionId),
      }));
      setSelectedConnectionId(null);
      appendLog('info', 'Topology', 'Disconnected link.');
    },
    [commitTopology, appendLog]
  );

  const handleCreateConnection = (
    srcDevId: string,
    srcIfId: string,
    dstDevId: string,
    dstIfId: string,
    cableType: CableType
  ) => {
    const conn: NetworkConnection = {
      id: generateId('link'),
      sourceDeviceId: srcDevId,
      sourceInterfaceId: srcIfId,
      targetDeviceId: dstDevId,
      targetInterfaceId: dstIfId,
      cableType,
    };
    commitTopology((prev) => ({
      ...prev,
      connections: [...prev.connections, conn],
    }));

    const src = topology.devices.find((d) => d.id === srcDevId);
    const dst = topology.devices.find((d) => d.id === dstDevId);
    appendLog('success', 'Link', `Connected ${src?.name} to ${dst?.name} (${cableType}).`);
  };

  const cloneDeviceList = useCallback(
    (sourceList: NetworkDevice[], baseExisting: NetworkDevice[]): NetworkDevice[] => {
      const existingNames = new Set(baseExisting.map((d) => d.name.toLowerCase()));
      return sourceList.map((src) => {
        const clone: NetworkDevice = JSON.parse(JSON.stringify(src));
        clone.id = generateId('dev');
        let copyName = `${src.name}-Copy`;
        let n = 2;
        while (existingNames.has(copyName.toLowerCase())) {
          copyName = `${src.name}-Copy${n}`;
          n += 1;
        }
        existingNames.add(copyName.toLowerCase());
        clone.name = copyName;
        clone.x += 40;
        clone.y += 40;
        clone.groupId = undefined;
        clone.macTable = [];
        clone.arpTable = [];
        clone.interfaces = clone.interfaces.map((iface) => ({
          ...iface,
          id: generateId('if'),
          macAddress: generateMacAddress(),
        }));
        return clone;
      });
    },
    []
  );

  const handleDuplicateSelected = useCallback(() => {
    if (selectedDeviceIds.length === 0) return;
    const selected = topology.devices.filter((d) => selectedDeviceIds.includes(d.id));
    if (selected.length === 0) return;
    const clones = cloneDeviceList(selected, topology.devices);
    commitTopology((prev) => ({
      ...prev,
      devices: [...prev.devices, ...clones],
    }));
    setSelectedDeviceIds(clones.map((c) => c.id));
    appendLog('info', 'Topology', `Duplicated ${clones.length} device(s).`);
  }, [selectedDeviceIds, topology.devices, cloneDeviceList, commitTopology, appendLog]);

  const handleCopySelected = useCallback(() => {
    if (selectedDeviceIds.length === 0) return;
    const selected = topology.devices.filter((d) => selectedDeviceIds.includes(d.id));
    if (selected.length > 0) {
      setClipboardDevices(JSON.parse(JSON.stringify(selected)));
      appendLog('info', 'Clipboard', `Copied ${selected.length} device(s) to clipboard.`);
    }
  }, [selectedDeviceIds, topology.devices, appendLog]);

  const handlePasteClipboard = useCallback(() => {
    if (clipboardDevices.length === 0) return;
    const clones = cloneDeviceList(clipboardDevices, topology.devices);
    commitTopology((prev) => ({
      ...prev,
      devices: [...prev.devices, ...clones],
    }));
    setSelectedDeviceIds(clones.map((c) => c.id));
    appendLog('info', 'Clipboard', `Pasted ${clones.length} device(s) onto canvas.`);
  }, [clipboardDevices, topology.devices, cloneDeviceList, commitTopology, appendLog]);

  const handleGroupSelected = useCallback(() => {
    if (selectedDeviceIds.length < 2) return;
    const currentGroups = topology.groups || [];
    const newGroup: DeviceGroup = {
      id: generateId('grp'),
      name: `Zone ${currentGroups.length + 1}`,
      color: GROUP_COLORS[currentGroups.length % GROUP_COLORS.length],
    };
    const idSet = new Set(selectedDeviceIds);
    commitTopology((prev) => ({
      ...prev,
      groups: [...(prev.groups || []), newGroup],
      devices: prev.devices.map((d) =>
        idSet.has(d.id) ? { ...d, groupId: newGroup.id } : d
      ),
    }));
    appendLog(
      'success',
      'Topology',
      `Grouped ${selectedDeviceIds.length} devices into "${newGroup.name}".`
    );
  }, [selectedDeviceIds, topology.groups, commitTopology, appendLog]);

  const handleAlignDevices = (axis: 'horizontal' | 'vertical') => {
    const selected = topology.devices.filter((d) => selectedDeviceIds.includes(d.id));
    if (selected.length < 2) return;
    const avgX = Math.round(selected.reduce((sum, d) => sum + d.x, 0) / selected.length);
    const avgY = Math.round(selected.reduce((sum, d) => sum + d.y, 0) / selected.length);

    commitTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => {
        if (!selectedDeviceIds.includes(d.id)) return d;
        return axis === 'horizontal' ? { ...d, y: avgY } : { ...d, x: avgX };
      }),
    }));
  };

  const runSimulationPing = useCallback(
    (srcDevId: string, targetIp: string) => {
      const result = simulatePing(
        srcDevId,
        targetIp,
        topology.devices,
        topology.connections
      );

      replacePresentSilent((prev) => ({
        ...prev,
        devices: result.updatedDevices,
      }));

      if (result.hops.length > 0) {
        setActivePacket({
          id: generateId('pkt'),
          hops: result.hops,
          success: result.success,
        });
        setSimPackets(result.hops);
        setSimIndex(0);
        if (simMode === 'simulation') {
          setSimPlaying(true);
        }
      }

      const src = topology.devices.find((d) => d.id === srcDevId);
      if (result.success) {
        appendLog(
          'success',
          src?.name || 'ICMP',
          `Ping ${targetIp} succeeded (${result.rttMs}ms)`,
          `${result.hops.length} total hops`
        );
      } else {
        appendLog(
          'error',
          src?.name || 'ICMP',
          `Ping ${targetIp} failed: ${result.errorReason || 'Unreachable'}`
        );
      }

      return result;
    },
    [topology.devices, topology.connections, simMode, replacePresentSilent, appendLog]
  );

  const handlePingDevices = (srcDevId: string, dstDevId: string) => {
    const dst = topology.devices.find((d) => d.id === dstDevId);
    const dstIp = dst?.interfaces.find((i) => i.isL3 && i.ipAddress.trim())?.ipAddress.trim();
    if (!dstIp) {
      appendLog(
        'warning',
        'ICMP',
        `${dst?.name || 'Target'} has no configured IPv4 address to ping.`
      );
      return;
    }
    runSimulationPing(srcDevId, dstIp);
  };

  const handleExecuteCommand = (deviceId: string, commandRaw: string): string[] => {
    const dev = topology.devices.find((d) => d.id === deviceId);
    if (!dev) return ['Error: Device not found.'];

    const trimmed = commandRaw.trim();
    const lower = trimmed.toLowerCase();
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts[1] || '';

    if (cmd === 'help' || cmd === '?') {
      return [
        'Available diagnostic commands:',
        '  ipconfig                 Display interface IPv4, subnet mask & MAC addresses',
        '  ping <ipv4>              Send simulated ICMP Echo through L2/L3/ACL engine',
        '  tracert <ipv4>           Trace Layer 3 path hop-by-hop',
        '  nslookup <domain>        Query configured DNS server (UDP/53)',
        '  arp -a                   Display learned ARP cache',
        '  route print              Display active Connected/Static/RIP/OSPF routes',
        '  show ip route            Display converged router forwarding table',
        '  show mac address-table   Display learned Switch MAC table & VLANs',
        '  show vlan brief          Display configured VLAN database on switch',
        '  netstat                  Display listening services & port states',
        '  hostname                 Display device hostname',
        '  clear                    Clear terminal output',
      ];
    }

    if (cmd === 'hostname') {
      return [dev.name];
    }

    if (
      cmd === 'ipconfig' ||
      cmd === 'ifconfig' ||
      lower.startsWith('show ip interface')
    ) {
      const lines = [
        `Host: ${dev.name} (${dev.model}) | Power: ${dev.powerOn ? 'On' : 'Off'} | GW: ${
          dev.defaultGateway || 'None'
        } | DNS: ${dev.dnsServer || 'None'}`,
      ];
      for (const iface of dev.interfaces) {
        lines.push(
          `  ${iface.name.padEnd(10)} ${iface.medium.padEnd(9)} MAC ${iface.macAddress}  ${
            iface.adminUp ? 'UP  ' : 'DOWN'
          }  IP: ${iface.ipAddress || 'Unassigned'} ${
            iface.subnetMask ? `(${iface.subnetMask})` : ''
          }${!iface.isL3 && iface.vlanMode ? ` [${iface.vlanMode === 'trunk' ? 'Trunk' : `VLAN ${iface.accessVlan || 1}`}]` : ''}`
        );
      }
      return lines;
    }

    if (cmd === 'ping') {
      if (!arg) return ['Usage: ping <ipv4-address>'];
      const res = runSimulationPing(deviceId, arg);
      return res.traceLines;
    }

    if (cmd === 'tracert' || cmd === 'traceroute') {
      if (!arg) return ['Usage: tracert <ipv4-address>'];
      const tr = simulateTraceroute(
        deviceId,
        arg,
        topology.devices,
        topology.connections
      );
      if (tr.packetHops.length > 0) {
        emitPacketTrace(
          tr.packetHops,
          tr.success,
          `Traceroute ${dev.name} -> ${arg}: ${tr.success ? `${tr.hops.length} hops` : tr.errorReason}`
        );
      }
      return tr.traceLines;
    }

    if (cmd === 'nslookup') {
      if (!arg) return ['Usage: nslookup <hostname>'];
      const dns = simulateDnsLookup(
        deviceId,
        arg,
        topology.devices,
        topology.connections
      );
      if (dns.hops.length > 0) {
        emitPacketTrace(
          dns.hops,
          dns.success,
          `DNS lookup "${arg}": ${dns.resolvedIp || 'NXDOMAIN'}`
        );
      }
      return dns.traceLines;
    }

    if (cmd === 'arp') {
      if (dev.arpTable.length === 0) return ['ARP cache is empty.'];
      return [
        'Internet Address      Physical Address    Interface',
        ...dev.arpTable.map((e) => {
          const ifName = dev.interfaces.find((i) => i.id === e.interfaceId)?.name || 'eth0';
          return `${e.ipAddress.padEnd(22)}${e.macAddress.padEnd(20)}${ifName}`;
        }),
      ];
    }

    if (cmd === 'netstat') {
      const lines = ['Proto  Local Address           State'];
      if (dev.serverServices) {
        if (dev.serverServices.dhcp.enabled) lines.push('UDP    0.0.0.0:67 (DHCP)       LISTENING');
        if (dev.serverServices.dns.enabled) lines.push('UDP    0.0.0.0:53 (DNS)        LISTENING');
        if (dev.serverServices.http.enabled) {
          lines.push(`TCP    0.0.0.0:${dev.serverServices.http.port} (HTTP)       LISTENING`);
        }
        if (dev.serverServices.ftp.enabled) lines.push('TCP    0.0.0.0:21 (FTP)        LISTENING');
        if (dev.serverServices.email.enabled) {
          lines.push('TCP    0.0.0.0:25 (SMTP)       LISTENING');
          lines.push('TCP    0.0.0.0:110 (POP3)      LISTENING');
        }
        if (dev.serverServices.ntp.enabled) lines.push('UDP    0.0.0.0:123 (NTP)       LISTENING');
      }
      if (dev.printerConfig && dev.printerConfig.status !== 'offline') {
        lines.push('TCP    0.0.0.0:9100 (RAW-PRT)  LISTENING');
      }
      if (lines.length === 1) {
        lines.push('TCP    127.0.0.1:0             NO SERVICE PORTS');
      }
      return lines;
    }

    if (
      lower.startsWith('show mac-address-table') ||
      lower.startsWith('show mac address-table') ||
      lower.startsWith('show mac')
    ) {
      if (dev.type !== 'switch-l2' && dev.type !== 'switch-l3' && dev.type !== 'bridge') {
        return ['Command only applicable on Layer 2 / Layer 3 Switches or Bridges.'];
      }
      if (dev.macTable.length === 0) return ['MAC address table is empty.'];
      return [
        'VLAN  MAC Address         Port',
        ...dev.macTable.map(
          (m) =>
            `${String(m.vlanId || 1).padEnd(6)}${m.macAddress.padEnd(20)}${m.interfaceName}`
        ),
      ];
    }

    if (lower.startsWith('show vlan')) {
      if (!dev.vlans || dev.vlans.length === 0) {
        return ['No VLAN database configured on this device.'];
      }
      return [
        'VLAN  Name                 Ports',
        ...dev.vlans.map((v) => {
          const ports = dev.interfaces
            .filter(
              (i) =>
                !i.isL3 &&
                i.medium !== 'console' &&
                i.vlanMode !== 'trunk' &&
                (i.accessVlan || 1) === v.id
            )
            .map((i) => i.name)
            .join(', ');
          return `${String(v.id).padEnd(6)}${v.name.padEnd(21)}${ports || 'None'}`;
        }),
      ];
    }

    if (lower.startsWith('show ip route') || lower.startsWith('route print')) {
      const tables = computeAllRoutingTables(topology.devices, topology.connections);
      const entries = tables.get(dev.id);
      if (!entries || entries.length === 0) {
        return [`Default Gateway: ${dev.defaultGateway || 'None'}`];
      }
      return [
        `Codes: C - Connected, S - Static, R - RIP, O - OSPF (${dev.routingProtocol || 'static'})`,
        ...entries.map(
          (r) =>
            `${r.protocol}   ${r.destination}/${r.cidr} -> ${
              r.nextHop === '0.0.0.0' ? 'Directly Connected' : r.nextHop
            } via ${r.outboundInterfaceName} [metric ${r.metric}]`
        ),
      ];
    }

    return [`Unknown command "${trimmed}". Type "help" for available commands.`];
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedDeviceIds.length > 0) {
          e.preventDefault();
          handleDeleteDevices(selectedDeviceIds);
        } else if (selectedConnectionId) {
          e.preventDefault();
          handleDeleteConnection(selectedConnectionId);
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopySelected();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePasteClipboard();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedDeviceIds,
    selectedConnectionId,
    handleDeleteDevices,
    handleDeleteConnection,
    handleCopySelected,
    handlePasteClipboard,
    handleDuplicateSelected,
    handleSave,
    undo,
    redo,
  ]);

  const handleFitToScreen = useCallback(() => {
    if (officeFloorPlan) {
      const b = getDepartmentBoundaryPx(officeFloorPlan.department, officeFloorPlan.pixelsPerMeter);
      const padX = 110;
      const padY = 120;
      const availW = Math.max(440, window.innerWidth - 580);
      const availH = Math.max(300, window.innerHeight - 320);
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
    if (topology.devices.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const minX = Math.min(...topology.devices.map((d) => d.x));
    const minY = Math.min(...topology.devices.map((d) => d.y));
    const maxX = Math.max(...topology.devices.map((d) => d.x + 112));
    const maxY = Math.max(...topology.devices.map((d) => d.y + 76));
    const boxW = Math.max(200, maxX - minX + 120);
    const boxH = Math.max(160, maxY - minY + 120);
    const availW = Math.max(480, window.innerWidth - 620);
    const availH = Math.max(320, window.innerHeight - 280);
    const fitZoom = Math.min(1.4, Math.max(0.45, Number(Math.min(availW / boxW, availH / boxH).toFixed(2))));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    setZoom(fitZoom);
    setPan({
      x: Math.round(availW / 2 - centerX * fitZoom),
      y: Math.round(availH / 2 - centerY * fitZoom),
    });
  }, [topology.devices, officeFloorPlan]);

  const handleRenameSingleDevice = useCallback(
    (deviceId: string, nextName: string) => {
      commitTopology((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, name: nextName } : d)),
      }));
      appendLog('info', 'Topology', `Renamed device to "${nextName}".`);
    },
    [commitTopology, appendLog]
  );

  const handleToggleSingleDevicePower = useCallback(
    (deviceId: string) => {
      commitTopology((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, powerOn: !d.powerOn } : d)),
      }));
    },
    [commitTopology]
  );

  const openModalForDevice = useCallback(
    (deviceId: string, initialTab?: string, initialDesktop?: DesktopAppId) => {
      setConfigModalInitialTab(initialTab);
      setConfigModalInitialDesktop(initialDesktop);
      setConfigModalDeviceId(deviceId);
    },
    []
  );

  const guidedTrack: GuidedTrack =
    GUIDED_NETWORK_TRACKS.find((t) => t.id === guidedTrackId) || GUIDED_NETWORK_TRACKS[0];
  const currentGuidedStep: GuidedStep | null = guidedOn
    ? guidedTrack.steps[guidedStepIndex] || null
    : null;
  const guidedTargetDevice =
    currentGuidedStep && currentGuidedStep.findTargetDevice
      ? currentGuidedStep.findTargetDevice(topology) || null
      : null;

  const openGuidedTargetModal = useCallback(
    (step: GuidedStep) => {
      const target = step.findTargetDevice ? step.findTargetDevice(topology) : undefined;
      if (target && step.autoOpenModal) {
        openModalForDevice(target.id, step.autoOpenModal.tab, step.autoOpenModal.desktopApp);
      }
    },
    [topology, openModalForDevice]
  );

  const handleGuidedNext = () => {
    if (!currentGuidedStep) return;
    const res = currentGuidedStep.validate(topology);
    if (!res.passed) {
      setGuidedBlockedMsg(lang === 'si' ? res.feedback.si : res.feedback.en);
      return;
    }
    setGuidedBlockedMsg(null);
    if (guidedStepIndex + 1 >= guidedTrack.steps.length) {
      setGuidedOn(false);
      setGuidedPaused(false);
      setGuidedStepIndex(0);
      appendLog('success', 'GuidedMode', `Completed "${guidedTrack.name.en}".`);
      return;
    }
    const nextIdx = guidedStepIndex + 1;
    setGuidedStepIndex(nextIdx);
    const nextStep = guidedTrack.steps[nextIdx];
    if (nextStep?.autoOpenModal) {
      const target = nextStep.findTargetDevice ? nextStep.findTargetDevice(topology) : undefined;
      if (target) {
        openModalForDevice(
          target.id,
          nextStep.autoOpenModal.tab,
          nextStep.autoOpenModal.desktopApp
        );
      }
    }
  };

  const handleLoadTemplateTopology = (nextTopo: TopologyState, title: string) => {
    commitTopology(() => nextTopo);
    setSelectedDeviceIds([]);
    setSelectedConnectionId(null);
    appendLog('success', 'Templates', `Loaded learning template "${title}".`);
  };

  const modalDevice = configModalDeviceId
    ? topology.devices.find((d) => d.id === configModalDeviceId) || null
    : null;

  const currentProjectSnapshot: NetLabProject = {
    ...project,
    name: projectName.trim() || project.name,
    topology,
    simulationSettings: { mode: simMode, speed: simSpeed, gridSnap },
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
    : savedNotice || saveStatus === 'saved' || lastSavedAt
    ? `All changes saved${
        lastSavedAt
          ? ` · ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          : ''
      }`
    : '';

  return (
    <div ref={workspaceRootRef} className="flex-1 flex flex-col min-h-0 bg-[var(--nl-bg-app)]">
      {/* Integrated Virtual Office Builder Context Bar (rendered ONLY when launched from Office Builder) */}
      {officeFloorPlan && (
        <div className="shrink-0 px-3 py-1.5 bg-sky-600/15 border-b border-sky-500/35 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0 text-sky-200">
            <span className="font-semibold text-white truncate">
              {officeFloorPlan.officeProjectName}
            </span>
            <span className="text-sky-400/70">/</span>
            <span className="truncate">{officeFloorPlan.floorName}</span>
            <span className="text-sky-400/70">/</span>
            <span className="font-semibold text-sky-300 truncate">
              {officeFloorPlan.departmentName}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-slate-900/70 border border-sky-500/35 font-mono text-[10px] text-sky-300">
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
            <span className="hidden md:inline font-mono text-[10px] text-slate-300">
              VLAN {officeFloorPlan.vlanId} · {officeFloorPlan.subnet}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setShowFloorPlanRulers((v) => !v)}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                showFloorPlanRulers
                  ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                  : 'border-slate-600 bg-slate-900/50 text-slate-300'
              }`}
            >
              Rulers
            </button>
            {saveStatusText && (
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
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
            {effectiveSaveError && (
              <button
                type="button"
                onClick={handleSave}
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
                className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white font-semibold text-[11px] flex items-center gap-1"
              >
                {returningToOffice && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>← Return to Office Builder</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Save-failed diagnostic banner showing exact actionable reason (never hides error) */}
      {effectiveSaveError && !returnBlockError && (
        <div
          role="alert"
          className="shrink-0 px-3 py-1.5 bg-red-600/15 border-b border-red-500/40 flex flex-wrap items-center justify-between gap-2 text-xs text-red-200"
        >
          <span className="flex items-start gap-1.5 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
            <span className="break-words">
              <strong>Save failed:</strong> {effectiveSaveError}
            </span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving || saveStatus === 'saving'}
              onClick={() => {
                void handleSave();
              }}
              className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-semibold text-[11px]"
            >
              Retry Save
            </button>
          </div>
        </div>
      )}

      {/* Save-blocked inline warning before leaving */}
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

      {/* Inline unsaved-changes confirmation before exiting via Projects button */}
      {confirmLeaveDirty && (
        <div
          role="alert"
          className="shrink-0 px-3 py-1.5 bg-amber-500/15 border-b border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200"
        >
          <span>
            <strong>Unsaved changes:</strong> Leaving now will skip syncing your latest edits to{' '}
            {project.storageType === 'cloud' ? 'Cloud Firestore' : 'local storage'}.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setConfirmLeaveDirty(false);
                await handleSave();
                if (!latestSnapshotRef.current || JSON.stringify(latestSnapshotRef.current.topology) === lastSavedTopologyJsonRef.current) {
                  onBackToDashboard();
                }
              }}
              className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[11px]"
            >
              Save &amp; Leave
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmLeaveDirty(false);
                onBackToDashboard();
              }}
              className="px-2 py-0.5 rounded bg-amber-600/80 hover:bg-amber-600 text-white font-semibold text-[11px]"
            >
              Leave Without Saving
            </button>
            <button
              type="button"
              onClick={() => setConfirmLeaveDirty(false)}
              className="px-2 py-0.5 rounded border border-amber-400/40 text-amber-200 text-[11px]"
            >
              Stay
            </button>
          </div>
        </div>
      )}

      {/* Workspace Toolbar */}
      <div className="shrink-0 bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Back & Project Name */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              const hasUnsaved =
                !readOnly &&
                (isDirty ||
                  Boolean(effectiveSaveError) ||
                  JSON.stringify(latestSnapshotRef.current.topology) !==
                    lastSavedTopologyJsonRef.current);
              if (hasUnsaved) {
                setConfirmLeaveDirty(true);
              } else {
                onBackToDashboard();
              }
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/50 rounded-lg transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Projects</span>
          </button>
          <span className="text-slate-600">|</span>
          <input
            type="text"
            value={projectName}
            disabled={readOnly}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project title"
            className="bg-transparent border border-transparent hover:border-[var(--nl-border)] focus:border-sky-500 rounded px-2 py-1 text-xs sm:text-sm font-semibold focus:outline-none w-32 sm:w-44 truncate"
          />
          {readOnly && (
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-500/15 text-amber-400">
              Read-Only Shared
            </span>
          )}
        </div>

        {/* Center: Tool & Cable Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setMobileLeftOpen((o) => !o);
              setMobileRightOpen(false);
            }}
            className="lg:hidden px-2.5 py-1 text-xs font-medium bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-md whitespace-nowrap"
          >
            Devices
          </button>

          <div className="flex items-center p-0.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setActiveTool('select');
                setPanMode(false);
              }}
              title="Select & Move"
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTool === 'select' && !panMode
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              <span>Select</span>
            </button>
            <button
              type="button"
              onClick={() => setPanMode((p) => !p)}
              title="Pan Workspace (Space + Drag)"
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                panMode
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Pan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTool('connect');
                setPanMode(false);
              }}
              title="Connect Cable"
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTool === 'connect' && !panMode
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cable className="w-3.5 h-3.5" />
              <span>Connect</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTool('ping');
                setPanMode(false);
              }}
              title="Ping Packet Tool"
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTool === 'ping' && !panMode
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Ping Test</span>
            </button>
          </div>

          <select
            value={selectedCableType}
            onChange={(e) => {
              setSelectedCableType(e.target.value as CableType);
              setActiveTool('connect');
              setPanMode(false);
            }}
            aria-label="Cable Medium"
            title="Select physical or wireless link medium"
            className="px-2 py-1 text-xs bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg focus:outline-none focus:border-sky-500"
          >
            {CABLE_TYPES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setMobileRightOpen((o) => !o);
              setMobileLeftOpen(false);
            }}
            className="lg:hidden px-2.5 py-1 text-xs font-medium bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-md whitespace-nowrap"
          >
            Properties
          </button>

          <div className="flex items-center gap-0.5 pl-1 border-l border-[var(--nl-border)]">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className="p-1.5 text-slate-400 hover:text-slate-100 disabled:opacity-35 rounded-md transition-colors"
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              className="p-1.5 text-slate-400 hover:text-slate-100 disabled:opacity-35 rounded-md transition-colors"
              aria-label="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDuplicateSelected}
              disabled={selectedDeviceIds.length === 0}
              title="Duplicate Selected (Ctrl+D)"
              className="p-1.5 text-slate-400 hover:text-slate-100 disabled:opacity-35 rounded-md transition-colors"
              aria-label="Duplicate"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleGroupSelected}
              disabled={selectedDeviceIds.length < 2}
              title="Group Selected Devices"
              className="p-1.5 text-slate-400 hover:text-slate-100 disabled:opacity-35 rounded-md transition-colors"
              aria-label="Group devices"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setGridSnap((g) => !g)}
              title="Toggle Grid Alignment Snap"
              className={`p-1.5 rounded-md transition-colors ${
                gridSnap ? 'bg-sky-600/20 text-sky-400' : 'text-slate-400 hover:text-slate-100'
              }`}
              aria-label="Toggle grid snap"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-0.5 pl-1 border-l border-[var(--nl-border)]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
              title="Zoom Out"
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono text-slate-400 w-10 text-center tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
              title="Zoom In"
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitToScreen}
              title="Fit Topology to Screen"
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
              aria-label="Fit to screen"
            >
              <Scan className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title="Reset Viewport"
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
              aria-label="Reset view"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title="Toggle Fullscreen"
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
              aria-label="Toggle fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Right: Guided Mode, Templates, Tools, Delete, Export, Save As, Save */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setGuidedModalOpen(true)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              guidedOn
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-[var(--nl-bg-app)] border-[var(--nl-border)] text-sky-700 dark:text-sky-400 hover:border-sky-500'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{guidedOn ? `GUIDED MODE (${guidedStepIndex + 1}/${guidedTrack.steps.length})` : 'GUIDED MODE'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTroubleshootOpen(true)}
            title="Live 10-Layer Network Troubleshooting Engine"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[var(--nl-bg-app)] hover:border-amber-500 border border-[var(--nl-border)] rounded-lg transition-colors whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span className="hidden lg:inline">Troubleshoot</span>
          </button>

          <button
            type="button"
            onClick={() => setProSuiteOpen(true)}
            title="Pro Network Suite: Auto Designer, Health, Discovery, Tables, Wi-Fi, Security Audit & BOM"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[var(--nl-bg-app)] hover:border-purple-500 border border-[var(--nl-border)] rounded-lg transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span className="hidden lg:inline">Pro Suite</span>
          </button>

          <button
            type="button"
            onClick={() => setReportOpen(true)}
            title="Generate Network Installation & Diagnostic Report"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[var(--nl-bg-app)] hover:border-sky-500 border border-[var(--nl-border)] rounded-lg transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span className="hidden xl:inline">Report</span>
          </button>

          <button
            type="button"
            onClick={() => setTemplatesModalOpen(true)}
            title="Load 14 Guided Network Templates"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[var(--nl-bg-app)] hover:border-sky-500 border border-[var(--nl-border)] rounded-lg transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Templates</span>
          </button>

          {(selectedDeviceIds.length > 0 || selectedConnectionId) && (
            <button
              type="button"
              onClick={() => {
                if (selectedDeviceIds.length > 0) {
                  handleDeleteDevices(selectedDeviceIds);
                } else if (selectedConnectionId) {
                  handleDeleteConnection(selectedConnectionId);
                }
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 border border-red-300 dark:border-red-800/50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenTools}
            title="Subnet, VLSM, Analyzer & Docs"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[var(--nl-bg-app)] hover:border-sky-500 border border-[var(--nl-border)] rounded-lg transition-colors whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Tools</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((o) => !o)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[var(--nl-bg-app)] hover:border-sky-500 border border-[var(--nl-border)] rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
            {exportMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-40 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg shadow-xl py-1 z-40 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onExportProject(currentProjectSnapshot);
                    setExportMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Export JSON (.json)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportSvg(currentProjectSnapshot);
                    setExportMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Export Vector (.svg)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportPng(currentProjectSnapshot);
                    setExportMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Export Image (.png)
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setSaveAsName(`${projectName} Copy`);
              setSaveAsOpen(true);
            }}
            title="Save As New Project Copy"
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[var(--nl-bg-app)] hover:border-sky-500 border border-[var(--nl-border)] rounded-lg transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Save As</span>
          </button>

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
                  disabled={saving || saveStatus === 'saving'}
                  onClick={() => {
                    void handleSave();
                  }}
                  title={effectiveSaveError || saveError || tw.saveFailed}
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-700/60 text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{tw.retry}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || saveStatus === 'saving'}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                {saving || saveStatus === 'saving' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : !isDirty && (savedNotice || saveStatus === 'saved') ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>
                  {saving || saveStatus === 'saving'
                    ? tw.saving
                    : !isDirty && (savedNotice || saveStatus === 'saved')
                    ? tw.saved
                    : tw.save}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active Academy Lab Verification Bar */}
      {activeLabLesson?.lab && (
        <div className="shrink-0 bg-[var(--nl-bg-surface)] border-b border-sky-500/40 px-4 py-2.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <FlaskConical className="w-4 h-4 text-sky-500 shrink-0" />
              <span className="font-semibold text-[var(--nl-text-primary)] truncate">
                {pickText(activeLabLesson.lab.title, lang)}
              </span>
              <span className="text-[var(--nl-text-muted)] hidden md:inline truncate">
                — {pickText(activeLabLesson.lab.scenario, lang)}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onValidateLab && (
                <button
                  type="button"
                  onClick={() => onValidateLab(activeLabLesson, topology)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{tw.validateLab}</span>
                </button>
              )}
              {onReturnToLesson && (
                <button
                  type="button"
                  onClick={onReturnToLesson}
                  className="px-3 py-1.5 border border-[var(--nl-border)] hover:border-sky-500 rounded-lg text-[var(--nl-text-primary)] font-medium"
                >
                  {tw.backToLesson}
                </button>
              )}
            </div>
          </div>

          {activeLabReport && (
            <div
              className={`p-2.5 rounded-lg border text-xs flex flex-col gap-1.5 ${
                activeLabReport.passed
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
              }`}
            >
              <div className="font-semibold">{activeLabReport.summary}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                {activeLabReport.checks.map((c) => (
                  <span
                    key={c.id}
                    className={`inline-flex items-center gap-1 ${
                      c.passed ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {c.passed ? (
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                    ) : (
                      <RefreshCw className="w-3 h-3 shrink-0" />
                    )}
                    <span>
                      {c.label}
                      {c.actual ? ` (${c.actual})` : ''}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Guided Network Mode Panel */}
      {guidedOn && (
        <GuidedSetupPanel
          track={guidedTrack}
          stepIndex={guidedStepIndex}
          paused={guidedPaused}
          topology={topology}
          lang={lang}
          blockedMessage={guidedBlockedMsg}
          onPrev={() => {
            setGuidedBlockedMsg(null);
            setGuidedStepIndex((i) => Math.max(0, i - 1));
          }}
          onNext={handleGuidedNext}
          onTogglePause={() => setGuidedPaused((p) => !p)}
          onStop={() => {
            setGuidedOn(false);
            setGuidedPaused(false);
            setGuidedStepIndex(0);
            setGuidedBlockedMsg(null);
          }}
          onSwitchTask={() => setGuidedModalOpen(true)}
          onRestart={() => {
            setGuidedStepIndex(0);
            setGuidedPaused(false);
            setGuidedBlockedMsg(null);
          }}
          onOpenTargetModal={openGuidedTargetModal}
          onOpenChecklist={() => setChecklistOpen(true)}
          onOpenTroubleshoot={() => setTroubleshootOpen(true)}
          onOpenReport={() => setReportOpen(true)}
        />
      )}

      {/* Main 3-Column IDE Body */}
      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        {(mobileLeftOpen || mobileRightOpen) && (
          <div
            className="lg:hidden fixed inset-0 z-20 bg-black/45"
            onClick={() => {
              setMobileLeftOpen(false);
              setMobileRightOpen(false);
            }}
            aria-hidden="true"
          />
        )}
        <div
          className={`${
            mobileLeftOpen ? 'flex absolute inset-y-0 left-0 z-30 shadow-2xl max-w-[85vw]' : 'hidden'
          } lg:flex lg:static min-h-0`}
        >
          <DeviceLibrarySidebar onQuickAddDevice={handleQuickAddDevice} />
        </div>

        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <TopologyCanvas
            devices={topology.devices}
            connections={topology.connections}
            groups={topology.groups || []}
            selectedDeviceIds={selectedDeviceIds}
            selectedConnectionId={selectedConnectionId}
            activeTool={activeTool}
            selectedCableType={selectedCableType}
            panMode={panMode}
            gridSnap={gridSnap}
            zoom={zoom}
            pan={pan}
            activePacket={activePacket}
            forcedHopIndex={
              simMode === 'simulation' && simPackets.length > 0 ? simIndex : null
            }
            highlightedDeviceId={guidedOn && !guidedPaused ? guidedTargetDevice?.id || null : null}
            highlightedPortHint={
              guidedOn && !guidedPaused ? currentGuidedStep?.portHint || null : null
            }
            canPaste={clipboardDevices.length > 0}
            lang={lang}
            officeFloorPlan={officeFloorPlan}
            showFloorPlanRulers={showFloorPlanRulers}
            onZoomChange={setZoom}
            onPanChange={setPan}
            onFitToScreen={handleFitToScreen}
            onToggleGridSnap={() => setGridSnap((g) => !g)}
            onSelectDevices={setSelectedDeviceIds}
            onSelectConnection={setSelectedConnectionId}
            onDropNewDevice={handleAddDevice}
            onDoubleClickDevice={(id) => openModalForDevice(id)}
            onMoveDevicesLive={handleMoveDevicesLive}
            onCommitMoveDevices={handleCommitMoveDevices}
            onCreateConnection={handleCreateConnection}
            onConnectionError={(reason) => appendLog('error', 'Link', reason)}
            onPingDevices={handlePingDevices}
            onRenameDevice={handleRenameSingleDevice}
            onToggleDevicePower={handleToggleSingleDevicePower}
            onDuplicateDevice={(id) => {
              setSelectedDeviceIds([id]);
              const target = topology.devices.find((d) => d.id === id);
              if (!target) return;
              const clones = cloneDeviceList([target], topology.devices);
              commitTopology((prev) => ({
                ...prev,
                devices: [...prev.devices, ...clones],
              }));
              setSelectedDeviceIds(clones.map((c) => c.id));
            }}
            onCopyDevice={(id) => {
              const target = topology.devices.find((d) => d.id === id);
              if (target) {
                setClipboardDevices(JSON.parse(JSON.stringify([target])));
                appendLog('info', 'Clipboard', `Copied ${target.name} to clipboard.`);
              }
            }}
            onPasteDevices={handlePasteClipboard}
            onDeleteDevice={(id) => handleDeleteDevices([id])}
            onStartConnectFromDevice={(id) => {
              setSelectedDeviceIds([id]);
              setActiveTool('connect');
              setPanMode(false);
            }}
          />

          <ConsoleBottomPanel
            devices={topology.devices}
            selectedDeviceId={selectedDeviceIds[0] || null}
            logs={logs}
            simMode={simMode}
            simPackets={simPackets}
            simIndex={simIndex}
            simPlaying={simPlaying}
            simSpeed={simSpeed}
            onSimModeChange={(m) => {
              setSimMode(m);
              if (m === 'realtime') setSimPlaying(false);
            }}
            onSimPlayPause={() => setSimPlaying((p) => !p)}
            onSimStep={() => {
              setSimPlaying(false);
              setSimIndex((prev) =>
                prev + 1 < simPackets.length ? prev + 1 : 0
              );
            }}
            onSimStop={() => {
              setSimPlaying(false);
              setSimIndex(0);
            }}
            onSimSpeedChange={setSimSpeed}
            onSelectSimStep={(idx) => {
              setSimPlaying(false);
              setSimIndex(idx);
            }}
            onClearLogs={() => setLogs([])}
            onExecuteCommand={handleExecuteCommand}
          />
        </div>

        <div
          className={`${
            mobileRightOpen ? 'flex absolute inset-y-0 right-0 z-30 shadow-2xl' : 'hidden'
          } lg:flex lg:static min-h-0`}
        >
          <PropertiesSidebar
            devices={topology.devices}
            connections={topology.connections}
            selectedDeviceIds={selectedDeviceIds}
            selectedConnectionId={selectedConnectionId}
            lang={lang}
            onUpdateDevice={handleUpdateDevice}
            onUpdateConnection={handleUpdateConnection}
            onDeleteDevices={handleDeleteDevices}
            onDeleteConnection={handleDeleteConnection}
            onAlignDevices={handleAlignDevices}
            onGroupSelected={handleGroupSelected}
            onDuplicateSelected={handleDuplicateSelected}
            onOpenConfigModal={(id) => openModalForDevice(id)}
          />
        </div>
      </div>

      {/* Full Device Configuration Modal */}
      <DeviceConfigModal
        key={`${modalDevice?.id || 'none'}_${configModalInitialTab || ''}_${configModalInitialDesktop || ''}`}
        device={modalDevice}
        allDevices={topology.devices}
        connections={topology.connections}
        lang={lang}
        initialTab={configModalInitialTab}
        initialDesktopApp={configModalInitialDesktop}
        onClose={() => {
          setConfigModalDeviceId(null);
          setConfigModalInitialTab(undefined);
          setConfigModalInitialDesktop(undefined);
        }}
        onUpdateDevice={handleUpdateDevice}
        onReplaceAllDevices={handleReplaceAllDevices}
        onReplaceDeviceAndConnections={(updatedDev, nextConns) => {
          commitTopology({
            ...topology,
            devices: topology.devices.map((d) => (d.id === updatedDev.id ? updatedDev : d)),
            connections: nextConns,
          });
          appendLog('info', 'SwitchPorts', `Updated port configuration for ${updatedDev.name}.`);
        }}
        onDisconnectConnection={handleDeleteConnection}
        onRunCliCommand={handleExecuteCommand}
        onEmitPacketTrace={emitPacketTrace}
      />

      {/* 14 Network Templates Modal */}
      <NetworkTemplatesModal
        isOpen={templatesModalOpen}
        hasExistingDevices={topology.devices.length > 0 || topology.connections.length > 0}
        lang={lang}
        onClose={() => setTemplatesModalOpen(false)}
        onLoadTemplate={(topo, tpl) =>
          handleLoadTemplateTopology(topo, lang === 'si' ? tpl.title.si : tpl.title.en)
        }
      />

      {/* Dynamic Guided Mode Task Selector Modal (Categories A-H) */}
      <GuidedTaskSelectorModal
        isOpen={guidedModalOpen}
        topology={topology}
        lang={lang}
        activeTrackId={guidedTrackId}
        onClose={() => setGuidedModalOpen(false)}
        onStartTask={(track) => {
          setGuidedTrackId(track.id);
          setGuidedStepIndex(0);
          setGuidedPaused(false);
          setGuidedBlockedMsg(null);
          setGuidedOn(true);
          setGuidedModalOpen(false);
          appendLog('info', 'GuidedMode', `Started guided task: "${track.name.en}".`);
        }}
        onPlaceRequiredDevice={(type) => {
          handleQuickAddDevice(type);
        }}
      />

      {/* Live 10-Layer Network Troubleshooting Engine */}
      <TroubleshootModal
        isOpen={troubleshootOpen}
        mode="network"
        lang={lang}
        networkTopology={topology}
        onClose={() => setTroubleshootOpen(false)}
        onInspectDevice={(devId) => {
          setSelectedDeviceIds([devId]);
          setConfigModalDeviceId(devId);
        }}
      />

      {/* Equipment & Shopping Checklist */}
      <EquipmentChecklistModal
        isOpen={checklistOpen}
        bundle={buildNetworkEquipmentChecklist(guidedTrack)}
        lang={lang}
        onClose={() => setChecklistOpen(false)}
      />

      {/* Installation & Diagnostic Report */}
      <DiagnosticReportModal
        isOpen={reportOpen}
        mode="network"
        project={project}
        lang={lang}
        networkTopology={topology}
        activeTaskTitle={guidedOn ? guidedTrack.name.en : undefined}
        activeTaskProgress={guidedOn ? `Step ${guidedStepIndex + 1}/${guidedTrack.steps.length}` : undefined}
        onClose={() => setReportOpen(false)}
      />

      {/* Pro Network Engineering Suite */}
      <ProNetworkSuiteModal
        isOpen={proSuiteOpen}
        topology={topology}
        onClose={() => setProSuiteOpen(false)}
        onLoadTopology={(topo, label) => handleLoadTemplateTopology(topo, label)}
      />

      {/* Save As Modal */}
      {saveAsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--nl-border)] flex items-center justify-between">
              <h3 className="text-sm font-semibold">Save Project Copy As</h3>
              <button
                type="button"
                onClick={() => setSaveAsOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-100 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmSaveAs} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1.5">New Project Name</label>
                <input
                  type="text"
                  required
                  value={saveAsName}
                  onChange={(e) => setSaveAsName(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSaveAsOpen(false)}
                  className="px-3.5 py-1.5 text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white font-medium rounded-lg"
                >
                  Save Copy
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
