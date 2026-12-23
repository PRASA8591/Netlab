import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  FolderPlus,
  Layers,
  Network,
  Plus,
  Search,
  Server,
  Trash2,
  X,
} from 'lucide-react';
import type {
  OfficeCctvArchitecture,
  OfficeDepartment,
  OfficeFloor,
  OfficeInfrastructureMode,
  OfficeMainView,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import { DEPT_TEMPLATES } from '../../../engine/officeBuildingEngine';

interface OfficeSidebarTreeProps {
  project: VirtualOfficeProject;
  savedProjects: VirtualOfficeProject[];
  activeView: OfficeMainView;
  selectedFloorId: string;
  selectedDepartmentId: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectProject: (proj: VirtualOfficeProject) => void;
  onNewFourFloorProject: () => void;
  onNewBlankProject: () => void;
  onDuplicateProject: () => void;
  onDeleteProject: (proj: VirtualOfficeProject) => void;
  onRenameBuilding: (name: string) => void;
  onChangeInfraMode: (mode: OfficeInfrastructureMode) => void;
  onChangeCctvArch: (arch: OfficeCctvArchitecture) => void;
  onSelectOverview: () => void;
  onSelectServerRoom: () => void;
  onSelectTopology: () => void;
  onSelectFloor: (floorId: string) => void;
  onSelectDepartment: (floorId: string, deptId: string) => void;
  onAddFloor: (name: string) => void;
  onRenameFloor: (floorId: string, name: string) => void;
  onReorderFloor: (floorId: string, direction: 'up' | 'down') => void;
  onDuplicateFloor: (floorId: string) => void;
  onRequestDeleteFloor: (floor: OfficeFloor) => void;
  onAddDepartment: (floorId: string, opts: { name: string; code?: string; type?: OfficeDepartment['type']; color?: string; vlanId?: number }) => void;
  onRenameDepartment: (floorId: string, deptId: string, name: string) => void;
  onDuplicateDepartment: (floorId: string, deptId: string) => void;
  onRequestDeleteDepartment: (floor: OfficeFloor, dept: OfficeDepartment) => void;
  onCloseMobile?: () => void;
}

export const OfficeSidebarTree: React.FC<OfficeSidebarTreeProps> = ({
  project,
  savedProjects,
  activeView,
  selectedFloorId,
  selectedDepartmentId,
  searchQuery,
  onSearchChange,
  onSelectProject,
  onNewFourFloorProject,
  onNewBlankProject,
  onDuplicateProject,
  onDeleteProject,
  onRenameBuilding,
  onChangeInfraMode,
  onChangeCctvArch,
  onSelectOverview,
  onSelectServerRoom,
  onSelectTopology,
  onSelectFloor,
  onSelectDepartment,
  onAddFloor,
  onRenameFloor,
  onReorderFloor,
  onDuplicateFloor,
  onRequestDeleteFloor,
  onAddDepartment,
  onRenameDepartment,
  onDuplicateDepartment,
  onRequestDeleteDepartment,
  onCloseMobile,
}) => {
  const [expandedFloors, setExpandedFloors] = useState<Record<string, boolean>>({});
  const [addingFloor, setAddingFloor] = useState(false);
  const [newFloorName, setNewFloorName] = useState('');
  const [addingDeptFloorId, setAddingDeptFloorId] = useState<string | null>(null);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptTemplateIdx, setNewDeptTemplateIdx] = useState(0);
  const [editingFloorId, setEditingFloorId] = useState<string | null>(null);
  const [editingFloorName, setEditingFloorName] = useState('');
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [editingDeptName, setEditingDeptName] = useState('');
  const [editingBuildingName, setEditingBuildingName] = useState(false);
  const [buildingNameDraft, setBuildingNameDraft] = useState(project.name);

  const floors = project.floors || [];
  const q = searchQuery.trim().toLowerCase();

  const toggleFloor = (id: string) => {
    setExpandedFloors((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  const deviceCountsByDept = useMemo(() => {
    const map: Record<string, number> = {};
    for (const eq of project.equipment) {
      if (eq.scope === 'department' && eq.departmentId) {
        map[eq.departmentId] = (map[eq.departmentId] || 0) + 1;
      }
    }
    return map;
  }, [project.equipment]);

  const deviceCountsByFloor = useMemo(() => {
    const map: Record<string, number> = {};
    for (const eq of project.equipment) {
      if (eq.floorId && eq.scope !== 'server-room') {
        map[eq.floorId] = (map[eq.floorId] || 0) + 1;
      }
    }
    return map;
  }, [project.equipment]);

  const serverRoomCount = useMemo(
    () => project.equipment.filter((e) => e.scope === 'server-room').length,
    [project.equipment]
  );

  const filteredFloors = useMemo(() => {
    if (!q) return floors;
    return floors
      .map((fl) => {
        const floorMatch = fl.name.toLowerCase().includes(q);
        const matchingDepts = fl.departments.filter((d) => {
          if (d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q)) return true;
          return project.equipment.some(
            (e) =>
              e.departmentId === d.id &&
              (e.label.toLowerCase().includes(q) || String(e.deviceType).toLowerCase().includes(q))
          );
        });
        if (floorMatch || matchingDepts.length > 0) {
          return { ...fl, departments: floorMatch && matchingDepts.length === 0 ? fl.departments : matchingDepts };
        }
        return null;
      })
      .filter((x): x is OfficeFloor => Boolean(x));
  }, [floors, project.equipment, q]);

  const handleSubmitFloor = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFloorName.trim();
    if (!cleaned) return;
    onAddFloor(cleaned);
    setNewFloorName('');
    setAddingFloor(false);
  };

  const handleSubmitDept = (e: React.FormEvent, floorId: string) => {
    e.preventDefault();
    const tpl = DEPT_TEMPLATES[newDeptTemplateIdx];
    const cleaned = newDeptName.trim() || tpl?.label || 'New Department';
    onAddDepartment(floorId, {
      name: cleaned,
      code: newDeptName.trim() ? undefined : tpl?.code,
      type: tpl?.type || 'custom',
      color: tpl?.color,
    });
    setNewDeptName('');
    setAddingDeptFloorId(null);
  };

  return (
    <aside className="flex flex-col h-full w-full bg-[var(--nl-bg-surface)] border-r border-[var(--nl-border)] select-none overflow-hidden">
      {/* Header & Project Switcher */}
      <div className="p-3 border-b border-[var(--nl-border)] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className="w-4 h-4 text-sky-500 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)] truncate">
              Building Explorer
            </span>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close building explorer"
              className="lg:hidden p-1 rounded-md hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <select
            value={savedProjects.some((p) => p.id === project.id) ? project.id : '__current__'}
            onChange={(e) => {
              const found = savedProjects.find((p) => p.id === e.target.value);
              if (found) onSelectProject(found);
            }}
            aria-label="Select saved office building project"
            className="w-full px-2 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)] truncate focus:outline-none focus:border-sky-500"
          >
            {!savedProjects.some((p) => p.id === project.id) && (
              <option value="__current__">{project.name} (Unsaved)</option>
            )}
            {savedProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={onNewFourFloorProject}
              title="New 4-Floor Corporate Starter"
              className="px-1.5 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] hover:border-sky-500/60 text-[10px] font-medium text-[var(--nl-text-primary)] flex items-center justify-center gap-1"
            >
              <Plus className="w-3 h-3" /> 4F
            </button>
            <button
              type="button"
              onClick={onNewBlankProject}
              title="New Blank Building"
              className="px-1.5 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] hover:border-sky-500/60 text-[10px] font-medium text-[var(--nl-text-primary)] flex items-center justify-center gap-1"
            >
              <Plus className="w-3 h-3" /> Blank
            </button>
            <button
              type="button"
              onClick={onDuplicateProject}
              title="Duplicate Current Building"
              className="px-1.5 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] hover:border-sky-500/60 text-[10px] font-medium text-[var(--nl-text-primary)] flex items-center justify-center"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteProject(project)}
              title="Delete Project"
              className="px-1.5 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] hover:border-red-500/60 hover:text-red-400 text-[10px] font-medium text-[var(--nl-text-muted)] flex items-center justify-center"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Building Name Editor */}
        {editingBuildingName ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (buildingNameDraft.trim()) onRenameBuilding(buildingNameDraft.trim());
              setEditingBuildingName(false);
            }}
            className="flex items-center gap-1"
          >
            <input
              autoFocus
              value={buildingNameDraft}
              onChange={(e) => setBuildingNameDraft(e.target.value)}
              onBlur={() => {
                if (buildingNameDraft.trim()) onRenameBuilding(buildingNameDraft.trim());
                setEditingBuildingName(false);
              }}
              className="flex-1 min-w-0 px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-sky-500 text-xs text-[var(--nl-text-primary)] focus:outline-none"
            />
          </form>
        ) : (
          <div className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
            <span className="text-xs font-semibold text-[var(--nl-text-primary)] truncate">
              {project.name}
            </span>
            <button
              type="button"
              onClick={() => {
                setBuildingNameDraft(project.name);
                setEditingBuildingName(true);
              }}
              title="Rename building"
              className="p-0.5 rounded hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)] hover:text-sky-400 shrink-0"
            >
              <Edit3 className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Architecture Modes */}
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="block text-[9px] uppercase tracking-wider text-[var(--nl-text-muted)] mb-0.5">
              Network Mode
            </label>
            <select
              value={project.infrastructureMode || 'centralized'}
              onChange={(e) => onChangeInfraMode(e.target.value as OfficeInfrastructureMode)}
              className="w-full px-1.5 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[10px] text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
            >
              <option value="centralized">Centralized</option>
              <option value="distributed">Distributed</option>
              <option value="hybrid">Hybrid</option>
              <option value="independent">Independent</option>
            </select>
          </div>
          <div>
            <label className="block text-[9px] uppercase tracking-wider text-[var(--nl-text-muted)] mb-0.5">
              CCTV Mode
            </label>
            <select
              value={project.cctvArchitecture || 'centralized'}
              onChange={(e) => onChangeCctvArch(e.target.value as OfficeCctvArchitecture)}
              className="w-full px-1.5 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[10px] text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
            >
              <option value="centralized">Central NVR</option>
              <option value="floor-nvr">Floor NVR</option>
              <option value="department-nvr">Dept NVR</option>
              <option value="hybrid">Hybrid NVR</option>
            </select>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search floors, depts, devices..."
            className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)] placeholder:text-[var(--nl-text-muted)] focus:outline-none focus:border-sky-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Hierarchy Tree */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <button
          type="button"
          onClick={() => {
            onSelectOverview();
            onCloseMobile?.();
          }}
          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
            activeView === 'overview'
              ? 'bg-sky-500/15 text-sky-400 border border-sky-500/40'
              : 'text-[var(--nl-text-secondary)] hover:bg-[var(--nl-bg-surface-2)] border border-transparent'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            Building Overview
          </span>
          <span className="text-[10px] font-mono text-[var(--nl-text-muted)]">{floors.length}F</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectServerRoom();
            onCloseMobile?.();
          }}
          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
            activeView === 'server-room'
              ? 'bg-rose-500/15 text-rose-400 border border-rose-500/40'
              : 'text-[var(--nl-text-secondary)] hover:bg-[var(--nl-bg-surface-2)] border border-transparent'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <Server className="w-3.5 h-3.5 shrink-0 text-rose-400" />
            Central Server Room
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--nl-bg-app)] text-[var(--nl-text-muted)]">
            {serverRoomCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTopology();
            onCloseMobile?.();
          }}
          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
            activeView === 'topology'
              ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/40'
              : 'text-[var(--nl-text-secondary)] hover:bg-[var(--nl-bg-surface-2)] border border-transparent'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <Network className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
            Infrastructure &amp; Links
          </span>
          <span className="text-[10px] font-mono text-[var(--nl-text-muted)]">
            {project.networkTopology.connections.length + project.cctvTopology.connections.length}
          </span>
        </button>

        {/* Floors Section Header */}
        <div className="pt-2 pb-1 px-1.5 flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--nl-text-muted)] flex items-center gap-1">
            <Layers className="w-3 h-3" /> Floors &amp; Departments
          </span>
          <button
            type="button"
            onClick={() => setAddingFloor((v) => !v)}
            className="text-[10px] font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-0.5"
          >
            <Plus className="w-3 h-3" /> Floor
          </button>
        </div>

        {addingFloor && (
          <form onSubmit={handleSubmitFloor} className="p-2 mb-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-sky-500/40 space-y-1.5">
            <input
              autoFocus
              value={newFloorName}
              onChange={(e) => setNewFloorName(e.target.value)}
              placeholder="e.g. Fourth Floor"
              className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
            />
            <div className="flex justify-end gap-1">
              <button
                type="button"
                onClick={() => setAddingFloor(false)}
                className="px-2 py-1 rounded text-[10px] text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-semibold"
              >
                Add
              </button>
            </div>
          </form>
        )}

        {/* Floors List */}
        <div className="space-y-1">
          {filteredFloors.map((floor, idx) => {
            const isExpanded = q ? true : expandedFloors[floor.id] ?? (floor.id === selectedFloorId || idx === 0);
            const isFloorActive = activeView === 'floor-view' && selectedFloorId === floor.id;
            return (
              <div key={floor.id} className="rounded-lg border border-[var(--nl-border)]/70 bg-[var(--nl-bg-app)]/40 overflow-hidden">
                <div
                  className={`group flex items-center gap-1 px-1.5 py-1.5 text-xs ${
                    isFloorActive
                      ? 'bg-sky-500/15 text-sky-400'
                      : 'text-[var(--nl-text-primary)] hover:bg-[var(--nl-bg-surface-2)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleFloor(floor.id)}
                    aria-label={isExpanded ? 'Collapse floor' : 'Expand floor'}
                    className="p-0.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] shrink-0"
                  >
                    {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: floor.color }}
                  />
                  {editingFloorId === floor.id ? (
                    <input
                      autoFocus
                      value={editingFloorName}
                      onChange={(e) => setEditingFloorName(e.target.value)}
                      onBlur={() => {
                        if (editingFloorName.trim()) onRenameFloor(floor.id, editingFloorName.trim());
                        setEditingFloorId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (editingFloorName.trim()) onRenameFloor(floor.id, editingFloorName.trim());
                          setEditingFloorId(null);
                        } else if (e.key === 'Escape') {
                          setEditingFloorId(null);
                        }
                      }}
                      className="flex-1 min-w-0 px-1 py-0.5 rounded bg-[var(--nl-bg-surface)] border border-sky-500 text-[11px] focus:outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectFloor(floor.id);
                        onCloseMobile?.();
                      }}
                      className="flex-1 min-w-0 text-left font-semibold truncate text-[11px]"
                    >
                      {floor.name}
                    </button>
                  )}
                  <span className="text-[9px] font-mono text-[var(--nl-text-muted)] px-1">
                    {deviceCountsByFloor[floor.id] || 0}
                  </span>
                </div>

                {/* Floor Action Strip (hover or active) */}
                {(isExpanded || isFloorActive) && (
                  <div className="flex items-center justify-end gap-0.5 px-2 py-0.5 border-t border-[var(--nl-border)]/40 bg-[var(--nl-bg-surface)]/50">
                    <button
                      type="button"
                      onClick={() => setAddingDeptFloorId(addingDeptFloorId === floor.id ? null : floor.id)}
                      title="Add department to floor"
                      className="mr-auto text-[9px] font-medium text-sky-400 hover:text-sky-300 flex items-center gap-0.5"
                    >
                      <FolderPlus className="w-3 h-3" /> Dept
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderFloor(floor.id, 'up')}
                      disabled={idx === 0}
                      title="Move floor up"
                      className="p-0.5 rounded hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)] disabled:opacity-30"
                    >
                      <ArrowUp className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderFloor(floor.id, 'down')}
                      disabled={idx === filteredFloors.length - 1}
                      title="Move floor down"
                      className="p-0.5 rounded hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)] disabled:opacity-30"
                    >
                      <ArrowDown className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFloorId(floor.id);
                        setEditingFloorName(floor.name);
                      }}
                      title="Rename floor"
                      className="p-0.5 rounded hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)] hover:text-sky-400"
                    >
                      <Edit3 className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateFloor(floor.id)}
                      title="Duplicate floor"
                      className="p-0.5 rounded hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)] hover:text-sky-400"
                    >
                      <Copy className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteFloor(floor)}
                      title="Delete floor"
                      className="p-0.5 rounded hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)] hover:text-red-400"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                )}

                {addingDeptFloorId === floor.id && (
                  <form
                    onSubmit={(e) => handleSubmitDept(e, floor.id)}
                    className="p-2 border-t border-[var(--nl-border)]/60 bg-[var(--nl-bg-app)] space-y-1.5"
                  >
                    <select
                      value={newDeptTemplateIdx}
                      onChange={(e) => {
                        const i = Number(e.target.value);
                        setNewDeptTemplateIdx(i);
                        setNewDeptName(DEPT_TEMPLATES[i]?.label || '');
                      }}
                      className="w-full px-1.5 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-[10px] text-[var(--nl-text-primary)]"
                    >
                      {DEPT_TEMPLATES.map((tpl, ti) => (
                        <option key={tpl.code} value={ti}>
                          Template: {tpl.label} (VLAN {tpl.defaultVlan})
                        </option>
                      ))}
                    </select>
                    <input
                      value={newDeptName}
                      onChange={(e) => setNewDeptName(e.target.value)}
                      placeholder="Department name"
                      className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-[11px] text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
                    />
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setAddingDeptFloorId(null)}
                        className="px-2 py-0.5 text-[10px] text-[var(--nl-text-muted)]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-semibold"
                      >
                        Create
                      </button>
                    </div>
                  </form>
                )}

                {isExpanded && (
                  <div className="px-1.5 py-1 space-y-0.5 border-t border-[var(--nl-border)]/30">
                    {floor.departments.length === 0 ? (
                      <div className="px-2 py-1.5 text-[10px] text-[var(--nl-text-muted)] italic">
                        No departments yet
                      </div>
                    ) : (
                      floor.departments.map((dept) => {
                        const isDeptActive =
                          activeView === 'department' && selectedDepartmentId === dept.id;
                        return (
                          <div
                            key={dept.id}
                            className={`group flex items-center gap-1 pl-3 pr-1 py-1 rounded-md text-[11px] transition-colors ${
                              isDeptActive
                                ? 'bg-sky-500/20 text-sky-400 border border-sky-500/40'
                                : 'text-[var(--nl-text-secondary)] hover:bg-[var(--nl-bg-surface-2)] border border-transparent'
                            }`}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: dept.color }}
                            />
                            {editingDeptId === dept.id ? (
                              <input
                                autoFocus
                                value={editingDeptName}
                                onChange={(e) => setEditingDeptName(e.target.value)}
                                onBlur={() => {
                                  if (editingDeptName.trim()) {
                                    onRenameDepartment(floor.id, dept.id, editingDeptName.trim());
                                  }
                                  setEditingDeptId(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    if (editingDeptName.trim()) {
                                      onRenameDepartment(floor.id, dept.id, editingDeptName.trim());
                                    }
                                    setEditingDeptId(null);
                                  } else if (e.key === 'Escape') {
                                    setEditingDeptId(null);
                                  }
                                }}
                                className="flex-1 min-w-0 px-1 py-0.5 rounded bg-[var(--nl-bg-surface)] border border-sky-500 text-[10px] focus:outline-none"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectDepartment(floor.id, dept.id);
                                  onCloseMobile?.();
                                }}
                                className="flex-1 min-w-0 text-left truncate"
                              >
                                {dept.name}
                              </button>
                            )}
                            <span className="text-[9px] font-mono text-[var(--nl-text-muted)] shrink-0">
                              V{dept.vlanId}
                            </span>
                            <span className="text-[9px] font-mono px-1 rounded bg-[var(--nl-bg-surface)] text-[var(--nl-text-muted)] shrink-0">
                              {deviceCountsByDept[dept.id] || 0}
                            </span>
                            <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDeptId(dept.id);
                                  setEditingDeptName(dept.name);
                                }}
                                title="Rename department"
                                className="p-0.5 rounded hover:bg-[var(--nl-bg-app)] text-[var(--nl-text-muted)] hover:text-sky-400"
                              >
                                <Edit3 className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDuplicateDepartment(floor.id, dept.id)}
                                title="Duplicate department"
                                className="p-0.5 rounded hover:bg-[var(--nl-bg-app)] text-[var(--nl-text-muted)] hover:text-sky-400"
                              >
                                <Copy className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestDeleteDepartment(floor, dept)}
                                title="Delete department"
                                className="p-0.5 rounded hover:bg-[var(--nl-bg-app)] text-[var(--nl-text-muted)] hover:text-red-400"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {filteredFloors.length === 0 && (
            <div className="p-3 text-center text-[11px] text-[var(--nl-text-muted)]">
              No floors or departments match &ldquo;{searchQuery}&rdquo;.
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
