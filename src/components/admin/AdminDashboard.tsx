import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  FileQuestion,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Loader2,
  Megaphone,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  deleteUserAccountServer,
  fetchAllAdminUsers,
  fetchAuditLogs,
  getAdminServerHealth,
  loadAllCertificatesAdmin,
  loadAllQuizResultsAdmin,
  saveSystemSettings,
  setUserDisabledServer,
  updateUserRoleServer,
  type AdminServerHealth,
} from '../../services/adminService';
import type {
  AdminRouteSection,
  AdminUserSummary,
  AnnouncementRecord,
  AuditLogRecord,
  CertificateRecord,
  CourseLevel,
  LanguageCode,
  ManagedCourseRecord,
  ManagedLessonRecord,
  ManagedQuizWithKeys,
  QuizAttempt,
  SystemSettingsRecord,
} from '../../types/academy';
import { AdminContentManager } from './AdminContentManager';
import { AdminConfirmModal, type AdminConfirmConfig } from './AdminConfirmModal';

interface AdminDashboardProps {
  user: User;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  activeSection: AdminRouteSection;
  onSelectSection: (section: AdminRouteSection) => void;
  onBackToStudentDashboard: () => void;
  lang: LanguageCode;
  courses: CourseLevel[];
  managedCourses: ManagedCourseRecord[];
  managedLessons: ManagedLessonRecord[];
  managedQuizzes: ManagedQuizWithKeys[];
  announcements: AnnouncementRecord[];
  systemSettings: SystemSettingsRecord;
  onRefreshAcademyContent: () => Promise<void>;
}

const NAV_ITEMS: Array<{
  id: AdminRouteSection;
  label: string;
  superAdminOnly?: boolean;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'roles', label: 'Role Management', superAdminOnly: true, icon: ShieldCheck },
  { id: 'courses', label: 'Courses', icon: Layers },
  { id: 'lessons', label: 'Lessons', icon: BookOpen },
  { id: 'quizzes', label: 'Quizzes', icon: FileQuestion },
  { id: 'students', label: 'Student Analytics', icon: GraduationCap },
  { id: 'certificates', label: 'Certificates', icon: Award },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'audit-logs', label: 'Audit Logs', superAdminOnly: true, icon: ScrollText },
  { id: 'settings', label: 'Admin Settings', superAdminOnly: true, icon: Settings },
];

function formatTs(ts?: number): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  isAdmin,
  isSuperAdmin,
  activeSection,
  onSelectSection,
  onBackToStudentDashboard,
  lang,
  courses,
  managedCourses,
  managedLessons,
  managedQuizzes,
  announcements,
  systemSettings,
  onRefreshAcademyContent,
}) => {
  const [loading, setLoading] = useState(true);
  const [healthLoaded, setHealthLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [telemetryWarning, setTelemetryWarning] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [health, setHealth] = useState<AdminServerHealth>({
    ok: false,
    adminSdkConfigured: false,
    projectId: 'netlab-7c157',
  });

  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [usersSource, setUsersSource] = useState<'admin-sdk' | 'firestore'>('firestore');
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [quizResults, setQuizResults] = useState<QuizAttempt[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // Filters & interactive state
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'admin' | 'super_admin'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');
  const [selectedUser, setSelectedUser] = useState<AdminUserSummary | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmConfig, setConfirmConfig] = useState<AdminConfirmConfig | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Certificate verification lookup
  const [certQuery, setCertQuery] = useState('');

  // Editable System Settings draft
  const [settingsDraft, setSettingsDraft] = useState<SystemSettingsRecord>(systemSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsDraft(systemSettings);
  }, [systemSettings]);

  const loadAdminTelemetry = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    setTelemetryWarning(null);
    try {
      const [srvHealth, userRes, certsRes, resultsRes, logsRes] = await Promise.all([
        getAdminServerHealth(),
        fetchAllAdminUsers(user).catch((userErr) => ({
          users: [] as AdminUserSummary[],
          source: 'firestore' as const,
          warning:
            userErr instanceof Error
              ? userErr.message
              : 'Permission denied (users): Publish firestore.rules or mount FIREBASE_SERVICE_ACCOUNT_JSON.',
        })),
        loadAllCertificatesAdmin(user).catch(() => [] as CertificateRecord[]),
        loadAllQuizResultsAdmin(user).catch(() => [] as QuizAttempt[]),
        isSuperAdmin ? fetchAuditLogs(user).catch(() => [] as AuditLogRecord[]) : Promise.resolve([]),
      ]);
      setHealth(srvHealth);
      setHealthLoaded(true);
      setUsers(userRes.users);
      setUsersSource(userRes.source);
      if (userRes.warning) {
        setTelemetryWarning(userRes.warning);
      }
      setCertificates(certsRes);
      setQuizResults(resultsRes);
      setAuditLogs(logsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load administrative records.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isSuperAdmin, user]);

  useEffect(() => {
    loadAdminTelemetry();
  }, [loadAdminTelemetry]);

  const runConfirmedAction = async () => {
    if (!confirmConfig || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await confirmConfig.onConfirm();
      setConfirmConfig(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleToggleDisableUser = async (target: AdminUserSummary) => {
    setError(null);
    setNotice(null);
    setBusyUid(target.uid);
    try {
      await setUserDisabledServer(user, target.uid, !target.disabled);
      setNotice(
        `Account "${target.email}" ${!target.disabled ? 'disabled' : 'enabled'} successfully.`
      );
      await loadAdminTelemetry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update account status.');
    } finally {
      setBusyUid(null);
    }
  };

  const requestToggleDisableUser = (target: AdminUserSummary) => {
    const actionWord = target.disabled ? 'Activate' : 'Deactivate';
    setConfirmConfig({
      variant: 'change',
      title: `Confirm ${actionWord} User`,
      message: `Are you sure you want to ${actionWord.toLowerCase()} "${target.email}"?`,
      itemName: `${target.displayName} (${target.email})`,
      warning: target.disabled
        ? 'The user will regain access to sign in and access their saved projects and Academy progress.'
        : 'The user will be blocked from signing in until reactivated by an administrator.',
      confirmLabel: `Confirm ${actionWord}`,
      onConfirm: () => handleToggleDisableUser(target),
    });
  };

  const handleChangeUserRole = async (
    target: AdminUserSummary,
    newRole: 'student' | 'admin' | 'super_admin'
  ) => {
    setError(null);
    setNotice(null);
    setBusyUid(target.uid);
    try {
      await updateUserRoleServer(user, target.uid, newRole);
      setNotice(
        `Updated Firebase Custom Claims for ${target.email} to ${newRole.toUpperCase()}. User should re-login or refresh ID token for updated dashboard routing.`
      );
      await loadAdminTelemetry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update Firebase Custom Claims.');
    } finally {
      setBusyUid(null);
    }
  };

  const requestChangeUserRole = (
    target: AdminUserSummary,
    newRole: 'student' | 'admin' | 'super_admin'
  ) => {
    const oldRole = target.claims.superAdmin
      ? 'SUPER ADMIN'
      : target.claims.admin
      ? 'ADMIN'
      : 'STUDENT';
    const nextLabel = newRole.replace('_', ' ').toUpperCase();
    if (
      (newRole === 'super_admin' && target.claims.superAdmin) ||
      (newRole === 'admin' && target.claims.admin && !target.claims.superAdmin) ||
      (newRole === 'student' && !target.claims.admin && !target.claims.superAdmin)
    ) {
      return;
    }
    setConfirmConfig({
      variant: 'change',
      title: 'Confirm Role & Permission Change',
      message: `Are you sure you want to change "${target.email}" from ${oldRole} to ${nextLabel}?`,
      itemName: `${target.email} — ${oldRole} → ${nextLabel}`,
      warning:
        'This updates Firebase Authentication Custom Claims on the server and takes effect after the user refreshes their ID token or signs in again.',
      confirmLabel: 'Confirm Change',
      onConfirm: () => handleChangeUserRole(target, newRole),
    });
  };

  const handleDeleteUser = async (target: AdminUserSummary) => {
    setError(null);
    setNotice(null);
    setBusyUid(target.uid);
    try {
      await deleteUserAccountServer(user, target.uid);
      if (selectedUser?.uid === target.uid) setSelectedUser(null);
      setNotice(`Permanently deleted user ${target.email} from Firebase Auth & Firestore.`);
      await loadAdminTelemetry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user.');
    } finally {
      setBusyUid(null);
    }
  };

  const requestDeleteUser = (target: AdminUserSummary) => {
    setConfirmConfig({
      variant: 'delete',
      title: 'Are you sure you want to delete?',
      message: `Are you sure you want to delete "${target.email}"? This action will permanently remove their Firebase Authentication account, Firestore profile, progress, and projects.`,
      itemName: `${target.displayName} (${target.email})`,
      warning: 'This permanent deletion cannot be undone and is recorded in Audit Logs.',
      confirmLabel: 'Confirm Delete',
      onConfirm: () => handleDeleteUser(target),
    });
  };

  const executeSaveSystemSettings = async () => {
    setError(null);
    setNotice(null);
    setSavingSettings(true);
    try {
      await saveSystemSettings(user, settingsDraft, lang);
      await onRefreshAcademyContent();
      await loadAdminTelemetry();
      setNotice('System settings saved to /system/settings and recorded in Audit Logs.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save system settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSystemSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmConfig({
      variant: 'edit',
      title: 'Confirm Changes',
      message: 'Are you sure you want to save these platform runtime settings to /system/settings?',
      itemName: `maintenanceMode=${settingsDraft.maintenanceMode} · allowRegistrations=${settingsDraft.allowNewRegistrations}`,
      warning: 'Changes take effect immediately across the Student Dashboard and registration modal.',
      confirmLabel: 'Confirm Changes',
      onConfirm: executeSaveSystemSettings,
    });
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'super_admin' && !u.claims.superAdmin) return false;
      if (roleFilter === 'admin' && (!u.claims.admin || u.claims.superAdmin)) return false;
      if (roleFilter === 'student' && (u.claims.admin || u.claims.superAdmin)) return false;
      if (statusFilter === 'active' && u.disabled) return false;
      if (statusFilter === 'disabled' && !u.disabled) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, roleFilter, statusFilter]);

  const metrics = useMemo(() => {
    const totalUsers = users.length;
    const superAdminsCount = users.filter((u) => u.claims.superAdmin).length;
    const adminsCount = users.filter((u) => u.claims.admin && !u.claims.superAdmin).length;
    const studentsCount = totalUsers - superAdminsCount - adminsCount;
    const publishedCoursesCount = courses.filter((c) => c.published).length;
    const totalLessonsCount = courses.reduce((sum, c) => sum + c.lessons.length, 0);
    const totalCompletedCourses = users.reduce((sum, u) => sum + u.completedCoursesCount, 0);
    const passCount = quizResults.filter((r) => r.passed).length;
    const quizPassRate =
      quizResults.length > 0 ? Math.round((passCount / quizResults.length) * 100) : 0;

    return {
      totalUsers,
      superAdminsCount,
      adminsCount,
      studentsCount,
      publishedCoursesCount,
      totalLessonsCount,
      totalCompletedCourses,
      quizPassRate,
    };
  }, [users, courses, quizResults]);

  const coursePopularity = useMemo(() => {
    return courses.map((course) => {
      const lessonIds = new Set(course.lessons.map((l) => l.id));
      let activeLearners = 0;
      let completions = 0;
      for (const u of users) {
        const lp = u.learningProgress;
        if (!lp) continue;
        if (lp.completedCourses.includes(course.id)) completions += 1;
        if (lp.completedLessons.some((lid) => lessonIds.has(lid))) activeLearners += 1;
      }
      return {
        courseId: course.id,
        level: course.level,
        title: course.title.en,
        activeLearners,
        completions,
        lessonCount: course.lessons.length,
      };
    });
  }, [courses, users]);

  const filteredCerts = useMemo(() => {
    const q = certQuery.trim().toLowerCase();
    if (!q) return certificates;
    return certificates.filter(
      (c) =>
        c.verificationCode.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q) ||
        c.courseTitle.toLowerCase().includes(q)
    );
  }, [certificates, certQuery]);

  const exportCsvReport = () => {
    const rows = [
      [
        'UID',
        'Email',
        'Display Name',
        'Role',
        'Status',
        'Cloud Projects',
        'Completed Lessons',
        'Completed Courses',
        'Points',
        'Created At',
      ],
      ...users.map((u) => [
        u.uid,
        u.email,
        u.displayName,
        u.claims.superAdmin ? 'SUPER_ADMIN' : u.claims.admin ? 'ADMIN' : 'STUDENT',
        u.disabled ? 'Disabled' : 'Active',
        String(u.projectCount),
        String(u.completedLessonsCount),
        String(u.completedCoursesCount),
        String(u.totalPoints),
        new Date(u.createdAt).toISOString(),
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prasatek-netlab-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="flex-1 flex flex-col lg:flex-row bg-[var(--nl-bg-app)] overflow-hidden">
      {/* Left Navigation Sidebar */}
      <aside className="w-full lg:w-60 shrink-0 bg-[var(--nl-bg-surface-2)] border-b lg:border-b-0 lg:border-r border-[var(--nl-border)] flex flex-col">
        <div className="px-4 py-4 border-b border-[var(--nl-border)] flex items-center justify-between lg:block">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/logo_fafb7d08.png"
              alt="PrasaTek NetLab"
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--nl-text-primary)] truncate">
                {isSuperAdmin ? 'Super Admin Console' : 'Admin Console'}
              </div>
              <div className="text-[11px] font-mono text-amber-400 truncate">
                {user.email}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToStudentDashboard}
            className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Student View
          </button>
        </div>

        <nav
          className="flex lg:flex-col gap-1 p-2 overflow-x-auto lg:overflow-y-auto flex-1"
          aria-label="Admin sections"
        >
          {NAV_ITEMS.filter((item) => !item.superAdminOnly || isSuperAdmin).map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-sky-600/15 text-sky-400 border border-sky-500/35'
                    : 'text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)] hover:bg-[var(--nl-bg-surface)] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block p-3 border-t border-[var(--nl-border)] space-y-2 text-[11px]">
          <div className="flex items-center justify-between text-[var(--nl-text-muted)] gap-2">
            <span>Admin SDK</span>
            <span
              className={`font-mono font-medium truncate ${
                !healthLoaded
                  ? 'text-[var(--nl-text-muted)]'
                  : health.adminSdkConfigured
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : health.diagnosticCode === 'missing-env'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              {!healthLoaded
                ? 'Checking...'
                : health.adminSdkConfigured
                ? 'Connected'
                : health.diagnosticCode === 'missing-env'
                ? 'Not Configured'
                : health.diagnosticCode === 'firestore-unreachable'
                ? 'Firestore Error'
                : health.diagnosticCode === 'auth-verification-failed'
                ? 'Auth Probe Error'
                : 'Init Failed'}
            </span>
          </div>
          <button
            type="button"
            onClick={onBackToStudentDashboard}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--nl-border)] hover:border-sky-500 text-xs font-medium text-[var(--nl-text-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Student Dashboard
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Top Breadcrumb + Refresh */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--nl-border)]">
            <div>
              <div className="text-[11px] font-mono text-[var(--nl-text-muted)]">
                PrasaTek System Solutions · /admin{activeSection === 'overview' ? '' : `/${activeSection}`}
              </div>
              <h1 className="text-xl sm:text-2xl font-semibold text-[var(--nl-text-primary)] mt-0.5">
                {NAV_ITEMS.find((n) => n.id === activeSection)?.label || 'Admin Overview'}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadAdminTelemetry}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500 text-xs font-medium"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {healthLoaded && health.adminSdkConfigured && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-700/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-semibold">Admin SDK Connected</span>
                <span className="text-emerald-800/85 dark:text-emerald-200/80 font-mono text-[11px]">
                  · {health.projectId} · Auth OK · Firestore OK
                  {health.environment ? ` · ${health.environment}` : ''}
                </span>
              </div>
              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                {usersSource === 'admin-sdk' ? 'Live Server Mode' : 'Verified'}
              </span>
            </div>
          )}

          {healthLoaded && !health.adminSdkConfigured && (() => {
            const isMissing = health.diagnosticCode === 'missing-env';
            const isFsFail = health.diagnosticCode === 'firestore-unreachable';
            const isAuthFail = health.diagnosticCode === 'auth-verification-failed';
            const title = isMissing
              ? 'Admin SDK Not Configured'
              : isFsFail
              ? 'Firestore Connection Failed'
              : isAuthFail
              ? 'Authentication Verification Failed'
              : 'Admin SDK Initialization Failed';
            const detailTone = isMissing
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/50 text-amber-950 dark:text-amber-200'
              : 'bg-red-50 dark:bg-red-950/35 border-red-300 dark:border-red-800/60 text-red-950 dark:text-red-200';
            const iconTone = isMissing
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-red-600 dark:text-red-400';

            return (
              <div className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${detailTone}`}>
                <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${iconTone}`} />
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold flex flex-wrap items-center gap-2">
                    <span>{title}</span>
                    {health.diagnosticCode && (
                      <span className="font-mono text-[10px] opacity-80">
                        [{health.diagnosticCode}]
                      </span>
                    )}
                    {health.environment && (
                      <span className="font-mono text-[10px] opacity-80">
                        env: {health.environment}
                      </span>
                    )}
                  </div>
                  <p className="leading-relaxed opacity-90">
                    {health.diagnosticMessage ||
                      'Check FIREBASE_SERVICE_ACCOUNT_JSON in your server environment variables and redeploy.'}
                  </p>
                  <p className="text-[11px] opacity-80">
                    Course, lesson, quiz, and announcement management still work directly via Firebase Custom Claims.
                    {isMissing
                      ? ' Configure FIREBASE_SERVICE_ACCOUNT_JSON for Production in Vercel Environment Variables and redeploy.'
                      : ' Verify the JSON structure, private_key \\n formatting, project_id (netlab-7c157), and IAM permissions.'}
                  </p>
                </div>
              </div>
            );
          })()}

          {telemetryWarning &&
            ['overview', 'users', 'roles', 'students', 'reports'].includes(activeSection) && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700/50 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>{telemetryWarning}</span>
              </div>
            )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800/60 text-xs text-red-900 dark:text-red-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {/* OVERVIEW SECTION */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: 'Total Users', value: metrics.totalUsers, sub: `${metrics.studentsCount} students · ${metrics.adminsCount + metrics.superAdminsCount} admins` },
                  { label: 'Published Courses', value: metrics.publishedCoursesCount, sub: `${metrics.totalLessonsCount} total lessons` },
                  { label: 'Course Completions', value: metrics.totalCompletedCourses, sub: `${certificates.length} certificates issued` },
                  { label: 'Quiz Pass Rate', value: `${metrics.quizPassRate}%`, sub: `${quizResults.length} recorded attempts` },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                  >
                    <div className="text-xs text-[var(--nl-text-muted)]">{kpi.label}</div>
                    <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[var(--nl-text-primary)]">
                      {kpi.value}
                    </div>
                    <div className="mt-1 text-[11px] text-[var(--nl-text-muted)] font-mono">
                      {kpi.sub}
                    </div>
                  </div>
                ))}
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">
                      Recent User Registrations
                    </h2>
                    <button
                      type="button"
                      onClick={() => onSelectSection('users')}
                      className="text-xs text-sky-400 hover:underline"
                    >
                      Manage all
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--nl-border)] text-xs">
                    {users.slice(0, 6).map((u) => (
                      <div key={u.uid} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--nl-text-primary)] truncate">
                            {u.displayName}
                          </div>
                          <div className="text-[11px] text-[var(--nl-text-muted)] truncate">
                            {u.email}
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono text-[11px] text-[var(--nl-text-muted)]">
                          <div>{u.claims.superAdmin ? 'SUPER ADMIN' : u.claims.admin ? 'ADMIN' : 'STUDENT'}</div>
                          <div>{new Date(u.createdAt).toLocaleDateString()}</div>
                        </div>
                      </div>
                    ))}
                    {users.length === 0 && (
                      <p className="py-4 text-[var(--nl-text-muted)]">No registered users loaded yet.</p>
                    )}
                  </div>
                </section>

                <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
                  <h2 className="text-sm font-semibold text-[var(--nl-text-primary)] flex items-center gap-2">
                    <Activity className="w-4 h-4 text-sky-400" />
                    Recent Quiz & Learning Activity
                  </h2>
                  <div className="divide-y divide-[var(--nl-border)] text-xs">
                    {quizResults.slice(0, 6).map((r) => {
                      const matchUser = users.find((u) => u.uid === r.uid);
                      return (
                        <div key={r.resultId} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--nl-text-primary)] truncate">
                              {matchUser?.displayName || r.uid}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--nl-text-muted)]">
                              {r.courseId} {r.lessonId ? `· ${r.lessonId}` : ''}
                            </div>
                          </div>
                          <div className="text-right shrink-0 font-mono">
                            <span className={r.passed ? 'text-emerald-400' : 'text-amber-400'}>
                              {r.percentage}%
                            </span>
                            <div className="text-[11px] text-[var(--nl-text-muted)]">
                              {new Date(r.completedAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {quizResults.length === 0 && (
                      <p className="py-4 text-[var(--nl-text-muted)]">No quiz attempts recorded yet.</p>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* USER MANAGEMENT */}
          {activeSection === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search email, name, or UID..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <select
                    value={roleFilter}
                    onChange={(e) =>
                      setRoleFilter(e.target.value as 'all' | 'student' | 'admin' | 'super_admin')
                    }
                    className="px-3 py-2 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                  >
                    <option value="all">{isSuperAdmin ? 'All Roles' : 'Permitted Students'}</option>
                    <option value="student">Students</option>
                    {isSuperAdmin && <option value="admin">Admins</option>}
                    {isSuperAdmin && <option value="super_admin">Super Admins</option>}
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'all' | 'active' | 'disabled')
                    }
                    className="px-3 py-2 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                  >
                    <option value="all">All Status</option>
                    <option value="active">Active</option>
                    <option value="disabled">Disabled</option>
                  </select>
                  <span className="text-[11px] font-mono text-[var(--nl-text-muted)]">
                    Source: {usersSource}
                  </span>
                </div>
              </div>

              <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]">
                        <th className="py-3 px-4">User</th>
                        <th className="py-3 px-4">Claim Role</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Projects</th>
                        <th className="py-3 px-4 text-right">Lessons</th>
                        <th className="py-3 px-4">Registered</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--nl-border)]">
                      {filteredUsers.map((u) => {
                        const isSelf = u.uid === user.uid;
                        const targetIsPriv = u.claims.admin || u.claims.superAdmin;
                        const canToggleStatus =
                          !isSelf && (!targetIsPriv || isSuperAdmin) && health.adminSdkConfigured;
                        return (
                          <tr key={u.uid} className="hover:bg-slate-500/5">
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => setSelectedUser(u)}
                                className="text-left hover:text-sky-400"
                              >
                                <div className="font-medium text-[var(--nl-text-primary)]">
                                  {u.displayName} {isSelf ? '(You)' : ''}
                                </div>
                                <div className="text-[11px] text-[var(--nl-text-muted)]">
                                  {u.email}
                                </div>
                              </button>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px]">
                              {u.claims.superAdmin
                                ? 'SUPER ADMIN'
                                : u.claims.admin
                                ? 'ADMIN'
                                : 'STUDENT'}
                            </td>
                            <td className="py-3 px-4">
                              <span className={u.disabled ? 'text-red-400' : 'text-emerald-400'}>
                                {u.disabled ? 'Disabled' : 'Active'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {u.projectCount}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {u.completedLessonsCount}
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-[var(--nl-text-muted)] whitespace-nowrap">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedUser(u)}
                                  className="px-2 py-1 rounded border border-[var(--nl-border)] hover:border-sky-500"
                                >
                                  Details
                                </button>
                                <button
                                  type="button"
                                  disabled={!canToggleStatus || busyUid === u.uid}
                                  onClick={() => requestToggleDisableUser(u)}
                                  title={
                                    isSelf
                                      ? 'You cannot disable your own account'
                                      : !health.adminSdkConfigured
                                      ? 'Requires Admin SDK on server'
                                      : u.disabled
                                      ? 'Enable account'
                                      : 'Disable account'
                                  }
                                  className="p-1.5 rounded border border-[var(--nl-border)] hover:border-amber-500 disabled:opacity-30 text-[var(--nl-text-secondary)]"
                                >
                                  {u.disabled ? (
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <UserMinus className="w-3.5 h-3.5 text-amber-400" />
                                  )}
                                </button>
                                {isSuperAdmin && !isSelf && (
                                  <button
                                    type="button"
                                    disabled={!health.adminSdkConfigured || busyUid === u.uid}
                                    onClick={() => requestDeleteUser(u)}
                                    title="Permanently delete user (Super Admin only)"
                                    className="p-1.5 rounded border border-[var(--nl-border)] hover:border-red-500 disabled:opacity-30 text-red-400"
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

              {selectedUser && (
                <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-sky-500/40 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--nl-text-primary)]">
                      User Profile & Activity — {selectedUser.displayName}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSelectedUser(null)}
                      className="text-[var(--nl-text-muted)]"
                    >
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono">
                    <div>
                      <span className="text-[var(--nl-text-muted)] block">UID</span>
                      <span className="break-all">{selectedUser.uid}</span>
                    </div>
                    <div>
                      <span className="text-[var(--nl-text-muted)] block">Preferred Language</span>
                      <span>{selectedUser.preferredLanguage.toUpperCase()}</span>
                    </div>
                    <div>
                      <span className="text-[var(--nl-text-muted)] block">Academy Points</span>
                      <span>{selectedUser.totalPoints} pts</span>
                    </div>
                    <div>
                      <span className="text-[var(--nl-text-muted)] block">Last Login</span>
                      <span>{formatTs(selectedUser.lastSignInTime)}</span>
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ROLE MANAGEMENT (SUPER ADMIN ONLY) */}
          {activeSection === 'roles' && isSuperAdmin && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="font-semibold text-[var(--nl-text-primary)]">1. STUDENT</div>
                  <p className="text-[var(--nl-text-muted)] mt-1">
                    Access simulator topologies, bilingual lessons, quizzes, labs, personal notes,
                    and earned certificates. No access to `/admin` routes.
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-amber-400">2. ADMIN</div>
                  <p className="text-[var(--nl-text-muted)] mt-1">
                    Firebase Custom Claim <code className="font-mono">admin: true</code>. Manage
                    courses, lessons, quizzes, view analytics, verify certificates, and toggle
                    student accounts.
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-sky-400">3. SUPER ADMIN</div>
                  <p className="text-[var(--nl-text-muted)] mt-1">
                    Custom Claims <code className="font-mono">admin: true, superAdmin: true</code>.
                    Appoint/revoke Admins, delete users, publish announcements, inspect immutable
                    audit logs, and configure system settings.
                  </p>
                </div>
              </div>

              <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]">
                        <th className="py-3 px-4">Account</th>
                        <th className="py-3 px-4">Verified Custom Claims</th>
                        <th className="py-3 px-4 text-right">Assign Role via Server Admin SDK</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--nl-border)]">
                      {users.map((u) => {
                        const isSelf = u.uid === user.uid;
                        const currentRole = u.claims.superAdmin
                          ? 'super_admin'
                          : u.claims.admin
                          ? 'admin'
                          : 'student';
                        return (
                          <tr key={u.uid} className="hover:bg-slate-500/5">
                            <td className="py-3 px-4">
                              <div className="font-medium text-[var(--nl-text-primary)]">
                                {u.displayName} {isSelf ? '(You)' : ''}
                              </div>
                              <div className="text-[11px] text-[var(--nl-text-muted)]">{u.email}</div>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px]">
                              admin={String(u.claims.admin)} · superAdmin={String(u.claims.superAdmin)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                <select
                                  disabled={
                                    isSelf || !health.adminSdkConfigured || busyUid === u.uid
                                  }
                                  value={currentRole}
                                  onChange={(e) =>
                                    requestChangeUserRole(
                                      u,
                                      e.target.value as 'student' | 'admin' | 'super_admin'
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] disabled:opacity-40"
                                >
                                  <option value="student">STUDENT</option>
                                  <option value="admin">ADMIN</option>
                                  <option value="super_admin">SUPER ADMIN</option>
                                </select>
                                {busyUid === u.uid && (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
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
            </div>
          )}

          {/* COURSE / LESSON / QUIZ / ANNOUNCEMENT MANAGEMENT */}
          {(activeSection === 'courses' ||
            activeSection === 'lessons' ||
            activeSection === 'quizzes' ||
            activeSection === 'announcements') && (
            <AdminContentManager
              section={activeSection}
              user={user}
              isSuperAdmin={isSuperAdmin}
              lang={lang}
              courses={courses}
              managedCourses={managedCourses}
              managedLessons={managedLessons}
              managedQuizzes={managedQuizzes}
              announcements={announcements}
              onRefreshContent={onRefreshAcademyContent}
            />
          )}

          {/* STUDENT PROGRESS & ANALYTICS */}
          {activeSection === 'students' && (
            <div className="space-y-6">
              <section className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--nl-border)]">
                  <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">
                    Student Progress Leaderboard
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]">
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4 text-right">Lessons Done</th>
                        <th className="py-3 px-4 text-right">Courses Done</th>
                        <th className="py-3 px-4 text-right">Labs Done</th>
                        <th className="py-3 px-4 text-right">Projects</th>
                        <th className="py-3 px-4 text-right">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--nl-border)]">
                      {[...users]
                        .sort((a, b) => b.totalPoints - a.totalPoints)
                        .map((u) => (
                          <tr key={u.uid} className="hover:bg-slate-500/5">
                            <td className="py-3 px-4">
                              <div className="font-medium text-[var(--nl-text-primary)]">
                                {u.displayName}
                              </div>
                              <div className="text-[11px] text-[var(--nl-text-muted)]">{u.email}</div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {u.completedLessonsCount}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {u.completedCoursesCount}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {u.learningProgress?.completedLabs?.length || 0}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {u.projectCount}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-400">
                              {u.totalPoints}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
                <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">
                  Course Engagement & Completion Rates
                </h2>
                <div className="space-y-3 text-xs">
                  {coursePopularity.map((cp) => {
                    const pct =
                      users.length > 0 ? Math.round((cp.activeLearners / users.length) * 100) : 0;
                    return (
                      <div key={cp.courseId} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[var(--nl-text-primary)]">
                            L{cp.level} · {cp.title}
                          </span>
                          <span className="font-mono text-[var(--nl-text-muted)] tabular-nums">
                            {cp.activeLearners} active · {cp.completions} completed ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--nl-bg-app)] overflow-hidden">
                          <div className="h-full bg-sky-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* CERTIFICATES */}
          {activeSection === 'certificates' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                  <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={certQuery}
                    onChange={(e) => setCertQuery(e.target.value)}
                    placeholder="Verify certificate by PTN-... code, student name, or course..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs font-mono"
                  />
                </div>
                <span className="text-xs font-mono text-[var(--nl-text-muted)]">
                  {filteredCerts.length} issued certificate(s)
                </span>
              </div>

              <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl overflow-hidden">
                {filteredCerts.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--nl-text-muted)]">
                    No matching issued certificates found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]">
                          <th className="py-3 px-4">Verification Code</th>
                          <th className="py-3 px-4">Student</th>
                          <th className="py-3 px-4">Course</th>
                          <th className="py-3 px-4">Issued</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--nl-border)]">
                        {filteredCerts.map((c) => (
                          <tr key={`${c.uid}-${c.certId}`} className="hover:bg-slate-500/5">
                            <td className="py-3 px-4 font-mono text-sky-400">
                              {c.verificationCode}
                            </td>
                            <td className="py-3 px-4 font-medium text-[var(--nl-text-primary)]">
                              {c.studentName}
                            </td>
                            <td className="py-3 px-4">{c.courseTitle}</td>
                            <td className="py-3 px-4 font-mono text-[11px] text-[var(--nl-text-muted)]">
                              {new Date(c.issuedAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* REPORTS */}
          {activeSection === 'reports' && (
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">
                    Live Platform Export & Reports
                  </h2>
                  <p className="text-xs text-[var(--nl-text-muted)] mt-0.5">
                    Generate CSV snapshots of real Firestore user profiles, Academy completion
                    scores, and cloud project counts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportCsvReport}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download CSV Report
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                  <div className="text-[var(--nl-text-muted)]">Managed Firestore Overrides</div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                    {managedCourses.length} courses · {managedLessons.length} lessons
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                  <div className="text-[var(--nl-text-muted)]">Server-Graded Quizzes</div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                    {managedQuizzes.length}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                  <div className="text-[var(--nl-text-muted)]">Cloud Projects Tracked</div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                    {users.reduce((s, u) => s + u.projectCount, 0)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AUDIT LOGS (SUPER ADMIN ONLY) */}
          {activeSection === 'audit-logs' && isSuperAdmin && (
            <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--nl-border)] flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">
                    Immutable Server Audit Logs
                  </h2>
                  <p className="text-xs text-[var(--nl-text-muted)]">
                    Written exclusively via Firebase Admin SDK (<code className="font-mono">allow write: if false</code> for clients).
                  </p>
                </div>
              </div>
              {auditLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--nl-text-muted)]">
                  No audit events recorded yet. Actions like role changes, account disables, and
                  content edits appear here once Admin SDK is active.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]">
                        <th className="py-3 px-4">Timestamp</th>
                        <th className="py-3 px-4">Action</th>
                        <th className="py-3 px-4">Actor</th>
                        <th className="py-3 px-4">Target</th>
                        <th className="py-3 px-4">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--nl-border)]">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-500/5">
                          <td className="py-3 px-4 font-mono text-[11px] text-[var(--nl-text-muted)] whitespace-nowrap">
                            {formatTs(log.timestamp)}
                          </td>
                          <td className="py-3 px-4 font-mono text-sky-400">{log.action}</td>
                          <td className="py-3 px-4 font-mono text-[11px]">
                            {log.actorEmail || log.actorUid}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px]">{log.target}</td>
                          <td className="py-3 px-4 text-[var(--nl-text-muted)]">
                            {log.details || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ADMIN SETTINGS (SUPER ADMIN ONLY) */}
          {activeSection === 'settings' && isSuperAdmin && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveSystemSettings}
                className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-4 text-xs"
              >
                <h2 className="text-sm font-semibold text-[var(--nl-text-primary)] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-sky-400" />
                  Platform Runtime Settings (/system/settings)
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.maintenanceMode}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, maintenanceMode: e.target.checked })
                      }
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-medium text-[var(--nl-text-primary)]">
                        Maintenance Mode Banner
                      </div>
                      <div className="text-[var(--nl-text-muted)]">
                        Displays scheduled maintenance banner on Student Dashboard.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.allowNewRegistrations}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          allowNewRegistrations: e.target.checked,
                        })
                      }
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-medium text-[var(--nl-text-primary)]">
                        Allow New Student Registrations
                      </div>
                      <div className="text-[var(--nl-text-muted)]">
                        Toggle public sign-up availability in the Auth dialog.
                      </div>
                    </div>
                  </label>

                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Platform Notice (English)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.platformNoticeEn}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, platformNoticeEn: e.target.value })
                      }
                      placeholder="Optional maintenance or platform banner notice"
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>

                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Platform Notice (Sinhala)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.platformNoticeSi}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, platformNoticeSi: e.target.value })
                      }
                      placeholder="විකල්ප නඩත්තු හෝ පද්ධති දැනුම්දීම"
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
                  >
                    {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Save Settings
                  </button>
                </div>
              </form>

              <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2 text-xs">
                <h3 className="text-sm font-semibold text-[var(--nl-text-primary)]">
                  First Super Admin Bootstrap CLI Reference
                </h3>
                <p className="text-[var(--nl-text-muted)] leading-relaxed">
                  Provision initial Super Admin Firebase Custom Claims securely from your terminal
                  using a local Firebase Service Account key (never committed to Git):
                </p>
                <pre className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px] overflow-x-auto text-sky-800 dark:text-sky-300">
                  FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json node
                  scripts/create-super-admin.js --email your-admin@domain.com
                </pre>
              </section>
            </div>
          )}
        </div>
      </main>

      {/* Reusable Admin Confirmation Modal */}
      <AdminConfirmModal
        config={confirmConfig}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmConfig(null);
        }}
        onConfirm={() => void runConfirmedAction()}
      />
    </div>
  );
};
