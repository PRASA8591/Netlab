import React, { useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRightLeft,
  Camera,
  Cloud,
  Copy,
  Download,
  FolderOpen,
  GraduationCap,
  HardDrive,
  History,
  Plus,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
  Users,
  Check,
  X,
  AlertCircle,
  Loader2,
  Megaphone,
  Search,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { CCTV_TEMPLATES } from '../models/cctvCatalog';
import { STARTER_TEMPLATES } from '../models/starterTopologies';
import type { GuestMigrationItemStatus } from '../services/projectService';
import type {
  AnnouncementRecord,
  LanguageCode,
  SystemSettingsRecord,
} from '../types/academy';
import type { NetLabProject, ProjectType } from '../types/network';

interface DashboardProps {
  user: User | null;
  lang: LanguageCode;
  isOnline: boolean;
  cloudProjects: NetLabProject[];
  sharedProjects: NetLabProject[];
  guestProjects: NetLabProject[];
  loadingCloud: boolean;
  cloudError: string | null;
  announcements?: AnnouncementRecord[];
  systemSettings?: SystemSettingsRecord;
  onRetryCloudSync: () => void;
  onOpenAcademy: () => void;
  onCreateProject: (
    name: string,
    description: string,
    templateId: string,
    projectType?: ProjectType
  ) => Promise<void>;
  onOpenProject: (project: NetLabProject) => void;
  onRenameProject: (project: NetLabProject, newName: string) => Promise<void>;
  onDuplicateProject: (project: NetLabProject) => Promise<void>;
  onDeleteProject: (project: NetLabProject) => Promise<void>;
  onExportProject: (project: NetLabProject) => void;
  onImportProjectFile: (file: File) => Promise<void>;
  onTransferGuestToCloud: (onlyFailedIds?: string[]) => Promise<void>;
  migrationItems?: GuestMigrationItemStatus[];
  onOpenShareModal: (project: NetLabProject) => void;
  onOpenAuth: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  lang,
  isOnline,
  cloudProjects,
  sharedProjects,
  guestProjects,
  loadingCloud,
  cloudError,
  announcements = [],
  systemSettings,
  onRetryCloudSync,
  onOpenAcademy,
  onCreateProject,
  onOpenProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onExportProject,
  onImportProjectFile,
  onTransferGuestToCloud,
  migrationItems = [],
  onOpenShareModal,
  onOpenAuth,
}) => {
  const t = UI_TRANSLATIONS[lang].dashboard;
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectType, setNewProjectType] = useState<ProjectType>('network');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('switch-lan');
  const [creating, setCreating] = useState(false);

  const [typeFilter, setTypeFilter] = useState<'all' | ProjectType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'devices'>('newest');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<NetLabProject | null>(null);
  const [historyProject, setHistoryProject] = useState<NetLabProject | null>(null);
  const [transferring, setTransferring] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setCreating(true);
    try {
      await onCreateProject(
        newName.trim() ||
          (newProjectType === 'cctv' ? 'Untitled CCTV Lab' : 'Untitled Network Lab'),
        newDesc.trim(),
        selectedTemplate,
        newProjectType
      );
      setNewName('');
      setNewDesc('');
      setNewProjectOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setCreating(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setActionError(null);
    try {
      await onImportProjectFile(file);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to import JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const handleTransfer = async (failedOnlyIds?: string[]) => {
    setActionError(null);
    setTransferring(true);
    try {
      await onTransferGuestToCloud(failedOnlyIds);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Transfer failed.');
    } finally {
      setTransferring(false);
    }
  };

  const formatDate = (ts: number) => {
    if (!ts) return 'Unknown';
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getDeviceCount = (p: NetLabProject) =>
    p.projectType === 'cctv' && p.cctvTopology
      ? p.cctvTopology.devices.length
      : p.topology.devices.length;

  const getLinkCount = (p: NetLabProject) =>
    p.projectType === 'cctv' && p.cctvTopology
      ? p.cctvTopology.connections.length
      : p.topology.connections.length;

  const displayedProjects = useMemo(() => {
    const allProjects = user
      ? [...cloudProjects, ...sharedProjects, ...guestProjects]
      : guestProjects;
    const filtered = allProjects.filter((p) => {
      const pType: ProjectType = p.projectType === 'cctv' ? 'cctv' : 'network';
      if (typeFilter !== 'all' && pType !== typeFilter) return false;
      return (
        !searchQuery.trim() ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
    return filtered.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'devices') {
        return getDeviceCount(b) - getDeviceCount(a);
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }, [user, cloudProjects, sharedProjects, guestProjects, typeFilter, searchQuery, sortBy]);

  return (
    <main className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Hero / Header Section */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-[var(--nl-border)]">
          <div className="flex items-start gap-4">
            <img
              src="/assets/aistudio/logo_fafb7d08.png"
              alt="PrasaTek NetLab official emblem"
              className="w-14 h-14 object-contain shrink-0 mt-0.5"
            />
            <div>
              <p className="text-xs font-medium text-sky-500">
                {UI_TRANSLATIONS[lang].companyName} · {UI_TRANSLATIONS[lang].simulatorTagline}
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold mt-1 text-balance text-[var(--nl-text-primary)]">
                {t.workspaceHeading}
              </h1>
              <p className="text-sm text-[var(--nl-text-muted)] mt-1.5 max-w-2xl">
                {t.workspaceSub}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] hover:border-sky-500 text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-[var(--nl-text-muted)]" />
              <span>{t.importJson}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNewProjectType('cctv');
                setSelectedTemplate('ip');
                setNewProjectOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              <span>{t.newCctvLab}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNewProjectType('network');
                setSelectedTemplate('switch-lan');
                setNewProjectOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t.newTopology}</span>
            </button>
          </div>
        </section>

        {/* PrasaTek NetLab Academy Banner */}
        <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-sky-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <GraduationCap className="w-6 h-6 text-sky-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-[var(--nl-text-primary)]">
                {t.academyBannerTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--nl-text-secondary)] mt-0.5 max-w-3xl">
                {t.academyBannerDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAcademy}
            className="inline-flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
          >
            <GraduationCap className="w-4 h-4" />
            <span>{t.openAcademy}</span>
          </button>
        </section>

        {!isOnline && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 text-xs text-amber-900 dark:text-amber-200">
            <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {systemSettings?.maintenanceMode && (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/40 text-xs text-amber-900 dark:text-amber-300">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-[var(--nl-text-primary)]">
                {lang === 'si' ? 'පද්ධති නඩත්තු දැනුම්දීම' : 'Scheduled Platform Maintenance'}
              </div>
              <p className="mt-0.5 text-[var(--nl-text-secondary)]">
                {(lang === 'si'
                  ? systemSettings.platformNoticeSi || systemSettings.platformNoticeEn
                  : systemSettings.platformNoticeEn) ||
                  (lang === 'si'
                    ? 'PrasaTek NetLab හි පද්ධති නඩත්තු කටයුතු සිදුවෙමින් පවතී.'
                    : 'Maintenance is active. Local simulator work remains available.')}
              </p>
            </div>
          </div>
        )}

        {announcements.length > 0 && (
          <section className="space-y-2.5" aria-label="Platform Announcements">
            {announcements.slice(0, 3).map((ann) => (
              <div
                key={ann.id}
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  ann.severity === 'maintenance'
                    ? 'bg-amber-500/10 border-amber-500/35'
                    : ann.severity === 'important'
                    ? 'bg-sky-500/10 border-sky-500/35'
                    : 'bg-[var(--nl-bg-surface)] border-[var(--nl-border)]'
                }`}
              >
                <Megaphone
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    ann.severity === 'maintenance' ? 'text-amber-400' : 'text-sky-400'
                  }`}
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--nl-text-primary)]">
                      {lang === 'si' ? ann.titleSi || ann.titleEn : ann.titleEn}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--nl-text-muted)]">
                      {new Date(ann.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-[var(--nl-text-secondary)] mt-1 leading-relaxed">
                    {lang === 'si' ? ann.bodySi || ann.bodyEn : ann.bodyEn}
                  </p>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Account & Migration Notice */}
        {!user ? (
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl">
            <div className="flex items-start gap-3">
              <HardDrive className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold">{t.guestModeTitle}</h2>
                <p className="text-xs text-[var(--nl-text-muted)] mt-0.5">{t.guestModeDesc}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-xs font-medium bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {t.signInOrRegister}
            </button>
          </section>
        ) : guestProjects.length > 0 || migrationItems.length > 0 ? (
          <section className="p-4 bg-[var(--nl-bg-surface)] border border-sky-300 dark:border-sky-800/50 rounded-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ArrowRightLeft className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold">
                    {guestProjects.length}{' '}
                    {guestProjects.length === 1 ? t.migrateTitleSingular : t.migrateTitlePlural}
                  </h2>
                  <p className="text-xs text-[var(--nl-text-muted)] mt-0.5">{t.migrateDesc}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {migrationItems.some((m) => m.status === 'failed') && (
                  <button
                    type="button"
                    disabled={transferring}
                    onClick={() =>
                      handleTransfer(
                        migrationItems
                          .filter((m) => m.status === 'failed')
                          .map((m) => m.localProjectId)
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{lang === 'si' ? 'අසාර්ථක ඒවා නැවත උත්සාහ කරන්න' : 'Retry Failed'}</span>
                  </button>
                )}
                {guestProjects.length > 0 && (
                  <button
                    type="button"
                    disabled={transferring}
                    onClick={() => handleTransfer()}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap"
                  >
                    {transferring && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{t.migrateBtn}</span>
                  </button>
                )}
              </div>
            </div>

            {migrationItems.length > 0 && (
              <div className="pt-2 border-t border-[var(--nl-border)] space-y-2">
                {migrationItems.map((item) => (
                  <div
                    key={item.localProjectId}
                    className="flex items-start justify-between gap-3 text-xs px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{item.projectName}</div>
                      {item.error && (
                        <div className="text-red-400 mt-0.5 break-words">{item.error}</div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[11px] ${
                        item.status === 'migrated'
                          ? 'text-emerald-400'
                          : item.status === 'failed'
                          ? 'text-red-400'
                          : 'text-sky-400'
                      }`}
                    >
                      {item.status === 'uploading'
                        ? lang === 'si'
                          ? 'උඩුගත වෙමින්...'
                          : 'Uploading...'
                        : item.status === 'verifying'
                        ? lang === 'si'
                          ? 'සත්‍යාපනය වෙමින්...'
                          : 'Verifying...'
                        : item.status === 'migrated'
                        ? lang === 'si'
                          ? 'සාර්ථකයි'
                          : 'Verified & Migrated'
                        : item.status === 'failed'
                        ? lang === 'si'
                          ? 'අසාර්ථකයි'
                          : 'Failed'
                        : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {(actionError || cloudError) && (
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800/60 text-xs text-red-800 dark:text-red-200">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{actionError || cloudError}</span>
            </div>
            {cloudError && user && (
              <button
                type="button"
                onClick={onRetryCloudSync}
                className="inline-flex items-center gap-1 px-3 py-1 bg-red-900/60 hover:bg-red-800 text-white rounded-md shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t.retrySync}</span>
              </button>
            )}
          </div>
        )}

        {/* Quick Starter Labs */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t.quickTemplates}</h2>
            <span className="text-xs text-[var(--nl-text-muted)]">{t.quickTemplatesHint}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STARTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onCreateProject(tpl.name, tpl.description, tpl.id)}
                className="text-left p-4 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] hover:border-sky-500 rounded-xl transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold group-hover:text-sky-400 transition-colors">
                    {tpl.name}
                  </span>
                  <Plus className="w-4 h-4 text-[var(--nl-text-muted)] group-hover:text-sky-400 shrink-0" />
                </div>
                <p className="text-xs text-[var(--nl-text-muted)] mt-1.5 leading-relaxed">
                  {tpl.description}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Saved Projects Table */}
        <section className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-sm font-semibold">{t.savedProjects}</h2>
              <span className="text-xs text-[var(--nl-text-muted)] tabular-nums">
                {displayedProjects.length}
              </span>
              <div className="inline-flex items-center rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-0.5 text-xs">
                {(['all', 'network', 'cctv'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTypeFilter(tab)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      typeFilter === tab
                        ? tab === 'cctv'
                          ? 'bg-cyan-600 text-white'
                          : 'bg-sky-600 text-white'
                        : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
                    }`}
                  >
                    {tab === 'all'
                      ? t.filterAll
                      : tab === 'network'
                      ? t.filterNetwork
                      : t.filterCctv}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'name' | 'devices')}
                aria-label="Sort projects"
                className="px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg text-xs focus:outline-none focus:border-sky-500"
              >
                <option value="newest">{t.sortNewest}</option>
                <option value="name">{t.sortName}</option>
                <option value="devices">{t.sortDevices}</option>
              </select>
              <div className="relative flex-1 sm:w-60">
                <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchProjects}
                  className="w-full pl-8 pr-3 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg text-xs focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          </div>

          {loadingCloud ? (
            <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl p-8 flex items-center justify-center gap-2 text-sm text-[var(--nl-text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
              <span>Loading cloud projects...</span>
            </div>
          ) : displayedProjects.length === 0 ? (
            <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl p-10 text-center">
              <FolderOpen className="w-8 h-8 text-[var(--nl-text-muted)] mx-auto mb-3" />
              <h3 className="text-sm font-semibold">{t.emptyProjectsTitle}</h3>
              <p className="text-xs text-[var(--nl-text-muted)] mt-1 max-w-md mx-auto">
                {t.emptyProjectsDesc}
              </p>
              <button
                type="button"
                onClick={() => setNewProjectOpen(true)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.createFirstProject}</span>
              </button>
            </div>
          ) : (
            <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--nl-border)] text-xs font-medium text-[var(--nl-text-muted)] bg-[var(--nl-bg-surface-2)]">
                      <th className="py-3 px-4">{t.colName}</th>
                      <th className="py-3 px-4">{t.colStorage}</th>
                      <th className="py-3 px-4 text-right">{t.colDevices}</th>
                      <th className="py-3 px-4 text-right">{t.colLinks}</th>
                      <th className="py-3 px-4">{t.colModified}</th>
                      <th className="py-3 px-4 text-right">{t.colActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--nl-border)] text-sm">
                    {displayedProjects.map((proj) => {
                      const isRenaming = renamingId === proj.id;
                      const isSharedCopy =
                        proj.storageType === 'cloud' && user && proj.ownerId !== user.uid;
                      return (
                        <tr
                          key={proj.id}
                          className="hover:bg-slate-500/5 transition-colors"
                        >
                          <td className="py-3 px-4">
                            {isRenaming ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={renameValue}
                                  onChange={(e) => setRenameValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && renameValue.trim()) {
                                      onRenameProject(proj, renameValue.trim());
                                      setRenamingId(null);
                                    } else if (e.key === 'Escape') {
                                      setRenamingId(null);
                                    }
                                  }}
                                  autoFocus
                                  className="px-2.5 py-1 bg-[var(--nl-bg-app)] border border-sky-500 rounded text-xs focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (renameValue.trim()) {
                                      onRenameProject(proj, renameValue.trim());
                                    }
                                    setRenamingId(null);
                                  }}
                                  className="p-1 text-emerald-400"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRenamingId(null)}
                                  className="p-1 text-[var(--nl-text-muted)]"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onOpenProject(proj)}
                                    className="font-medium hover:text-sky-400 transition-colors text-left"
                                  >
                                    {proj.name}
                                  </button>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                      proj.projectType === 'cctv'
                                        ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/35'
                                        : 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                                    }`}
                                  >
                                    {proj.projectType === 'cctv' ? 'CCTV Lab' : 'Network'}
                                  </span>
                                </div>
                                {proj.description && (
                                  <p className="text-xs text-[var(--nl-text-muted)] truncate max-w-sm mt-0.5">
                                    {proj.description}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-[var(--nl-text-muted)] whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              {isSharedCopy ? (
                                <>
                                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>Shared ({proj.shareAccess || 'view'})</span>
                                </>
                              ) : proj.storageType === 'cloud' ? (
                                <>
                                  <Cloud className="w-3.5 h-3.5 text-sky-400" />
                                  <span>Cloud Firestore</span>
                                </>
                              ) : (
                                <>
                                  <HardDrive className="w-3.5 h-3.5 text-[var(--nl-text-muted)]" />
                                  <span>Local Guest</span>
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-right font-mono tabular-nums">
                            {getDeviceCount(proj)}
                          </td>
                          <td className="py-3 px-4 text-xs text-right font-mono tabular-nums">
                            {getLinkCount(proj)}
                          </td>
                          <td className="py-3 px-4 text-xs text-[var(--nl-text-muted)] tabular-nums whitespace-nowrap">
                            {formatDate(proj.updatedAt)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => onOpenProject(proj)}
                                className="px-2.5 py-1 text-xs font-medium text-sky-500 hover:bg-sky-500/10 rounded transition-colors whitespace-nowrap"
                              >
                                {t.open}
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenShareModal(proj)}
                                title="Share & Collaborate"
                                className="p-1.5 text-[var(--nl-text-muted)] hover:text-sky-400 rounded transition-colors"
                              >
                                <Users className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setHistoryProject(proj)}
                                title="Revision History"
                                className="p-1.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded transition-colors"
                              >
                                <History className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDuplicateProject(proj)}
                                title="Duplicate project"
                                className="p-1.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingId(proj.id);
                                  setRenameValue(proj.name);
                                }}
                                title="Rename project"
                                className="p-1.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onExportProject(proj)}
                                title="Export JSON"
                                className="p-1.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded transition-colors"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              {!isSharedCopy && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete(proj)}
                                  title="Delete project"
                                  className="p-1.5 text-[var(--nl-text-muted)] hover:text-red-400 rounded transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        <footer className="pt-6 border-t border-[var(--nl-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--nl-text-muted)]">
          <span>PrasaTek NetLab · Developed by PrasaTek System Solutions</span>
          <span>
            Advanced Online Network Simulator · L2/L3 Switching, Routing, Services &amp; Academy
          </span>
        </footer>
      </div>

      {/* Create New Project Modal */}
      {newProjectOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--nl-border)]">
              <h3 className="text-sm font-semibold">
                {newProjectType === 'cctv' ? 'Create New CCTV Lab Project' : 'Create New Network Project'}
              </h3>
              <button
                type="button"
                onClick={() => setNewProjectOpen(false)}
                className="p-1 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--nl-text-muted)] mb-1.5">
                  Project Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewProjectType('network');
                      setSelectedTemplate('switch-lan');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-medium ${
                      newProjectType === 'network'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-400'
                        : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
                    }`}
                  >
                    Network Simulator
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewProjectType('cctv');
                      setSelectedTemplate('ip');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-medium ${
                      newProjectType === 'cctv'
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-400'
                        : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
                    }`}
                  >
                    CCTV Lab
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--nl-text-muted)] mb-1.5">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={
                    newProjectType === 'cctv'
                      ? 'e.g., Warehouse 8-Cam PoE CCTV'
                      : 'e.g., Campus Core Routing Lab'
                  }
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--nl-text-muted)] mb-1.5">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Short topology summary"
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--nl-text-muted)] mb-1.5">
                  Starting Template
                </label>
                <select
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                >
                  {newProjectType === 'cctv'
                    ? CCTV_TEMPLATES.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {lang === 'si' ? tpl.name.si : tpl.name.en}
                        </option>
                      ))
                    : STARTER_TEMPLATES.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.name}
                        </option>
                      ))}
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewProjectOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[var(--nl-text-muted)] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Create &amp; Open</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Revision History Modal */}
      {historyProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--nl-border)]">
              <h3 className="text-sm font-semibold">Project History — {historyProject.name}</h3>
              <button
                type="button"
                onClick={() => setHistoryProject(null)}
                className="p-1 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-80 overflow-y-auto space-y-2.5 text-xs">
              {(historyProject.revisions || []).length === 0 ? (
                <p className="text-[var(--nl-text-muted)]">No revision snapshots recorded yet.</p>
              ) : (
                (historyProject.revisions || []).map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-1"
                  >
                    <div className="font-medium">{rev.summary}</div>
                    <div className="text-[var(--nl-text-muted)] font-mono text-[11px]">
                      {formatDate(rev.timestamp)} · {rev.deviceCount} devices ·{' '}
                      {rev.connectionCount} links
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl p-5 space-y-4">
            <h3 className="text-sm font-semibold">Delete Project</h3>
            <p className="text-xs text-[var(--nl-text-muted)] leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <span className="font-medium text-[var(--nl-text-primary)]">
                {confirmDelete.name}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-[var(--nl-text-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  await onDeleteProject(target);
                }}
                className="px-3.5 py-1.5 text-xs font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
