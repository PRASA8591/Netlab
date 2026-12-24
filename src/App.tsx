import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AuthModal } from './components/AuthModal';
import { Dashboard } from './components/Dashboard';
import { Navbar } from './components/Navbar';
import { ProfileModal } from './components/ProfileModal';
import { Workspace } from './components/Workspace';
import { AcademyHome } from './components/academy/AcademyHome';
import { CertificateModal } from './components/academy/CertificateModal';
import { LessonView } from './components/academy/LessonView';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { CctvLabWorkspace } from './components/cctv/CctvLabWorkspace';
import { CctvStartupScreen } from './components/cctv/CctvStartupScreen';
import { AchievementsView } from './components/itworld/AchievementsView';
import { AiNetworkEngineerView } from './components/itworld/AiNetworkEngineerView';
import { CareerModeView } from './components/itworld/CareerModeView';
import { CctvControlRoomView } from './components/itworld/CctvControlRoomView';
import { ChallengeModeView } from './components/itworld/ChallengeModeView';
import { ItToolsCenterView } from './components/itworld/ItToolsCenterView';
import { TrafficMonitorView } from './components/itworld/TrafficMonitorView';
import { VirtualOfficeBuilderView } from './components/itworld/VirtualOfficeBuilderView';
import { OfficeHowToUseView } from './components/itworld/office/OfficeHowToUseView';
import { VirtualWindowsPcView } from './components/itworld/VirtualWindowsPcView';
import { NetworkToolsModal } from './components/modals/NetworkToolsModal';
import { ShareProjectModal } from './components/modals/ShareProjectModal';
import { isCourseEligibleForCertificate } from './data/achievements';
import {
  ACADEMY_COURSES,
  getAdjacentLessons,
  getLessonById,
  mergeAcademyCatalog,
} from './data/curriculum';
import { validateLabTopology } from './engine/labValidator';
import {
  buildValidatedOfficeSimulatorContext,
  createFourFloorStarterProject,
  extractDepartmentCctvTopology,
  extractDepartmentNetworkTopology,
  mergeDepartmentCctvIntoOffice,
  mergeDepartmentNetworkIntoOffice,
  normalizeOfficeProject,
} from './engine/officeBuildingEngine';
import { CCTV_TEMPLATES } from './models/cctvCatalog';
import { STARTER_TEMPLATES } from './models/starterTopologies';
import {
  deleteCloudOfficeProject,
  deleteGuestOfficeProject,
  loadCloudCareerProgress,
  loadCloudChallengeResults,
  loadCloudOfficeProjects,
  loadGuestCareerProgress,
  loadGuestChallengeResults,
  loadGuestOfficeProjects,
  saveCloudCareerProgress,
  saveCloudChallengeResult,
  saveCloudOfficeProjectComponent,
  saveGuestCareerProgress,
  saveGuestChallengeResult,
  saveGuestOfficeProjectComponent,
  type OfficeSaveContext,
} from './services/itWorldService';
import type { CctvSystemMode, CctvTopologyState } from './types/cctv';
import type {
  AppView,
  CareerJob,
  CareerJobProgress,
  ChallengeCompletionRecord,
  NetworkChallenge,
  OfficeDepartmentSubView,
  OfficeSaveScope,
  VirtualOfficeProject,
} from './types/itWorld';
import {
  applyLessonCompletionToProgress,
  generateVerificationCode,
  loadCloudCertificates,
  loadCloudQuizAttempts,
  loadGuestCertificates,
  loadGuestLearningProgress,
  loadGuestQuizResults,
  saveCloudCertificate,
  saveCloudLearningProgress,
  saveCloudQuizAttempt,
  saveGuestCertificate,
  saveGuestLearningProgress,
  saveGuestQuizResult,
  syncCloudBookmark,
  syncCloudNote,
} from './services/academyService';
import {
  DEFAULT_SYSTEM_SETTINGS,
  gradeManagedQuizOnServer,
  loadAllManagedQuizzesAdmin,
  loadAnnouncements,
  loadManagedCourses,
  loadManagedLessons,
  loadPublishedManagedQuizzes,
  loadSystemSettings,
  type ServerQuizGradeResponse,
} from './services/adminService';
import {
  ensureUserProfile,
  logoutUser,
  resolveAuthClaims,
  subscribeToAuth,
} from './services/authService';
import {
  createNewProject,
  deleteCloudProject,
  deleteGuestProject,
  exportProjectToJson,
  exportTopologyAsPng,
  exportTopologyAsSvg,
  formatFirestoreError,
  loadAutoSaveDraft,
  loadCloudProjects,
  loadGuestProjects,
  loadSharedWithMeProjects,
  parseImportedProjectJson,
  saveCloudProject,
  saveGuestProject,
  subscribeToSharedProject,
  transferGuestProjectsToCloud,
  updateProjectSharing,
  type GuestMigrationItemStatus,
} from './services/projectService';
import {
  createEmptyLearningProgress,
  type AdminRouteSection,
  type AnnouncementRecord,
  type AuthClaims,
  type CertificateRecord,
  type CourseLevel,
  type LabValidationReport,
  type LanguageCode,
  type LearningProgress,
  type Lesson,
  type ManagedCourseRecord,
  type ManagedLessonRecord,
  type ManagedQuizRecord,
  type ManagedQuizWithKeys,
  type QuizAttempt,
  type SaveSyncStatus,
  type SystemSettingsRecord,
  type UserProfile,
} from './types/academy';
import type { NetLabProject, ProjectShareEntry, ProjectType, TopologyState } from './types/network';
import { ErrorPage } from './components/ErrorPage';
import { adminSectionToPath, guardAdminRoute, parseAppRoute } from './utils/adminRoutes';
import { applyRouteSeoMeta } from './utils/seoMeta';

const THEME_KEY = 'prasatek_netlab_theme';
const LANG_KEY = 'prasatek_netlab_lang';

const EMPTY_CLAIMS: AuthClaims = {
  isAdmin: false,
  isSuperAdmin: false,
  effectiveRole: 'student',
};

function pushUrlPath(nextPath: string) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== nextPath) {
    window.history.pushState({}, '', nextPath);
  }
}

export default function App() {
  const initialRoute = useMemo(
    () =>
      parseAppRoute(
        typeof window !== 'undefined' ? window.location.pathname : '/'
      ),
    []
  );

  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authClaims, setAuthClaims] = useState<AuthClaims>(EMPTY_CLAIMS);
  const [authReady, setAuthReady] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'reset'>('login');
  const [authModalEmail, setAuthModalEmail] = useState('');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [toolsModalOpen, setToolsModalOpen] = useState(false);
  const [shareModalProject, setShareModalProject] = useState<NetLabProject | null>(null);
  const [userRev, setUserRev] = useState(0);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [lang, setLang] = useState<LanguageCode>(() => {
    try {
      return localStorage.getItem(LANG_KEY) === 'si' ? 'si' : 'en';
    } catch {
      return 'en';
    }
  });

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [currentView, setCurrentView] = useState<AppView>(initialRoute.view);
  const [adminSection, setAdminSection] = useState<AdminRouteSection>(
    initialRoute.adminSection
  );

  const [guestProjects, setGuestProjects] = useState<NetLabProject[]>(() => loadGuestProjects());
  const [cloudProjects, setCloudProjects] = useState<NetLabProject[]>([]);
  const [sharedProjects, setSharedProjects] = useState<NetLabProject[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [activeProject, setActiveProject] = useState<NetLabProject | null>(null);

  const [saveStatus, setSaveStatus] = useState<SaveSyncStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [migrationItems, setMigrationItems] = useState<GuestMigrationItemStatus[]>([]);

  // Managed Academy, Announcements & System Settings state
  const [managedCourses, setManagedCourses] = useState<ManagedCourseRecord[]>([]);
  const [managedLessons, setManagedLessons] = useState<ManagedLessonRecord[]>([]);
  const [publishedQuizzes, setPublishedQuizzes] = useState<ManagedQuizRecord[]>([]);
  const [adminQuizzes, setAdminQuizzes] = useState<ManagedQuizWithKeys[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettingsRecord>(
    DEFAULT_SYSTEM_SETTINGS
  );

  const [learningProgress, setLearningProgress] = useState<LearningProgress>(() =>
    loadGuestLearningProgress()
  );
  const [, setQuizAttempts] = useState<QuizAttempt[]>(() => loadGuestQuizResults());
  const [certificates, setCertificates] = useState<CertificateRecord[]>(() =>
    loadGuestCertificates()
  );
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [activeLabLesson, setActiveLabLesson] = useState<Lesson | null>(null);
  const [activeLabReport, setActiveLabReport] = useState<LabValidationReport | null>(null);
  const [viewingCertificate, setViewingCertificate] = useState<CertificateRecord | null>(null);

  // Virtual IT World state (integrated Office, Challenges, Career Mode)
  const [officeProjects, setOfficeProjects] = useState<VirtualOfficeProject[]>(() =>
    loadGuestOfficeProjects().map(normalizeOfficeProject)
  );
  const [activeOfficeProject, setActiveOfficeProject] = useState<VirtualOfficeProject>(() => {
    const saved = loadGuestOfficeProjects();
    return saved[0] ? normalizeOfficeProject(saved[0]) : createFourFloorStarterProject();
  });
  const [challengeResults, setChallengeResults] = useState<
    Record<string, ChallengeCompletionRecord>
  >(() => loadGuestChallengeResults());
  const [careerProgress, setCareerProgress] = useState<Record<string, CareerJobProgress>>(() =>
    loadGuestCareerProgress()
  );
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [officeReturnContext, setOfficeReturnContext] = useState<{
    officeProjectId: string;
    floorId?: string;
    departmentId?: string;
    subView?: OfficeDepartmentSubView;
  } | null>(null);
  const activeOfficeProjectRef = useRef<VirtualOfficeProject>(activeOfficeProject);
  activeOfficeProjectRef.current = activeOfficeProject;
  const officeProjectsRef = useRef<VirtualOfficeProject[]>(officeProjects);
  officeProjectsRef.current = officeProjects;
  const officeReturnContextRef = useRef(officeReturnContext);
  officeReturnContextRef.current = officeReturnContext;

  // Strictly validated floor-plan contexts (null for all standalone Network/CCTV projects)
  const activeOfficeNetContext = useMemo(() => {
    if (
      !activeProject ||
      activeProject.id !== `office_net_${activeOfficeProject.id}` ||
      !officeReturnContext ||
      officeReturnContext.officeProjectId !== activeOfficeProject.id
    ) {
      return null;
    }
    return buildValidatedOfficeSimulatorContext(
      activeOfficeProject,
      officeReturnContext.floorId,
      officeReturnContext.departmentId,
      'network'
    );
  }, [activeProject, activeOfficeProject, officeReturnContext]);

  const activeOfficeCctvContext = useMemo(() => {
    if (
      !activeProject ||
      activeProject.id !== `office_cctv_${activeOfficeProject.id}` ||
      !officeReturnContext ||
      officeReturnContext.officeProjectId !== activeOfficeProject.id
    ) {
      return null;
    }
    return buildValidatedOfficeSimulatorContext(
      activeOfficeProject,
      officeReturnContext.floorId,
      officeReturnContext.departmentId,
      'cctv'
    );
  }, [activeProject, activeOfficeProject, officeReturnContext]);

  const courses = useMemo(
    () =>
      mergeAcademyCatalog(
        ACADEMY_COURSES,
        managedCourses,
        managedLessons,
        authClaims.isAdmin && currentView === 'admin'
      ),
    [managedCourses, managedLessons, authClaims.isAdmin, currentView]
  );

  // Route navigation helper syncing SPA state & browser URL cleanly
  const navigateToView = useCallback(
    (view: AppView, section?: AdminRouteSection) => {
      if (view === 'admin') {
        const requested = section || adminSection || 'overview';
        const guard = guardAdminRoute(requested, authClaims);
        if (!guard.allowed && guard.fallbackView === 'dashboard') {
          setCurrentView('dashboard');
          pushUrlPath('/');
          if (!user) setAuthModalOpen(true);
          return;
        }
        setAdminSection(guard.resolvedSection);
        setCurrentView('admin');
        pushUrlPath(adminSectionToPath(guard.resolvedSection));
        return;
      }
      if (!['office', 'workspace', 'cctv', 'cctv-control', 'guide'].includes(view)) {
        setOfficeReturnContext(null);
      }
      setCurrentView(view);
      const pathMap: Record<Exclude<AppView, 'admin'>, string> = {
        dashboard: '/',
        academy: '/academy',
        workspace: '/simulator',
        cctv: '/cctv',
        office: '/office',
        'virtual-pc': '/virtual-pc',
        traffic: '/traffic',
        'ai-engineer': '/ai-engineer',
        challenges: '/challenges',
        tools: '/tools',
        career: '/career',
        achievements: '/achievements',
        'cctv-control': '/cctv-control',
        guide: '/guide',
        'not-found': '/404',
      };
      pushUrlPath(pathMap[view]);
    },
    [adminSection, authClaims, user]
  );

  // Sync page title, description, canonical URL, and social tags on route change
  useEffect(() => {
    applyRouteSeoMeta(currentView);
  }, [currentView]);

  // Handle browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseAppRoute(window.location.pathname);
      setCurrentView(parsed.view);
      setAdminSection(parsed.adminSection);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // When navigating to /cctv directly without an open CCTV project, show the 3-option CctvStartupScreen.
  // Never auto-create or auto-open a sample project unexpectedly.

  // Enforce protected Admin / Super Admin route guards whenever authReady or claims update
  useEffect(() => {
    if (!authReady) return;
    if (currentView === 'admin') {
      const guard = guardAdminRoute(adminSection, authClaims);
      if (!guard.allowed) {
        if (guard.fallbackView === 'dashboard') {
          setCurrentView('dashboard');
          pushUrlPath('/');
          if (!user) setAuthModalOpen(true);
        } else {
          setAdminSection(guard.resolvedSection);
          pushUrlPath(adminSectionToPath(guard.resolvedSection));
        }
      }
    } else if (currentView === 'workspace' && !activeProject) {
      setCurrentView('dashboard');
      pushUrlPath('/');
    }
  }, [authReady, currentView, adminSection, authClaims, user, activeProject]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage quota error
    }
  }, [theme]);

  const handleChangeLanguage = useCallback((nextLang: LanguageCode) => {
    setLang(nextLang);
    try {
      localStorage.setItem(LANG_KEY, nextLang);
    } catch {
      // Ignore storage error
    }
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const langRef = useRef<LanguageCode>(lang);
  langRef.current = lang;

  const refreshAcademyCatalogAndSettings = useCallback(
    async (adminFlag = false, currentUser: User | null = null) => {
      const [mCourses, mLessons, pubQuizzes, anns, sysSettings, admQuizzes] = await Promise.all([
        loadManagedCourses(adminFlag),
        loadManagedLessons(adminFlag),
        loadPublishedManagedQuizzes(),
        loadAnnouncements(adminFlag),
        loadSystemSettings(),
        adminFlag && currentUser
          ? loadAllManagedQuizzesAdmin(currentUser).catch(() => [] as ManagedQuizWithKeys[])
          : Promise.resolve([] as ManagedQuizWithKeys[]),
      ]);
      setManagedCourses(mCourses);
      setManagedLessons(mLessons);
      setPublishedQuizzes(pubQuizzes);
      setAnnouncements(anns);
      setSystemSettings(sysSettings);
      if (adminFlag) setAdminQuizzes(admQuizzes);
    },
    []
  );

  useEffect(() => {
    refreshAcademyCatalogAndSettings(authClaims.isAdmin, user);
  }, [refreshAcademyCatalogAndSettings, authClaims.isAdmin, user]);

  const hydrateAccountData = useCallback(
    async (
      firebaseUser: User,
      preloadedProfile?: UserProfile,
      preloadedClaims?: AuthClaims,
      forceTokenRefresh = false
    ): Promise<AuthClaims> => {
      const currentLang = langRef.current;
      setLoadingCloud(true);
      setCloudError(null);
      try {
        const [profile, claims, owned, shared, quizzes, certs, cOffice, cChallenges, cCareer] =
          await Promise.all([
            preloadedProfile
              ? Promise.resolve(preloadedProfile)
              : ensureUserProfile(firebaseUser, currentLang),
            preloadedClaims
              ? Promise.resolve(preloadedClaims)
              : resolveAuthClaims(firebaseUser, forceTokenRefresh),
            loadCloudProjects(firebaseUser.uid),
            firebaseUser.email
              ? loadSharedWithMeProjects(firebaseUser.email).catch(() => [])
              : Promise.resolve([]),
            loadCloudQuizAttempts(firebaseUser.uid, currentLang).catch(() => []),
            loadCloudCertificates(firebaseUser.uid, currentLang).catch(() => []),
            loadCloudOfficeProjects(firebaseUser.uid).catch((err) => {
              console.error('[PrasaTek Office Load Error]', {
                code: (err as { code?: string })?.code || 'unknown',
                message: err instanceof Error ? err.message : String(err),
                operation: 'list',
                path: `users/${firebaseUser.uid}/officeProjects`,
              });
              return [] as VirtualOfficeProject[];
            }),
            loadCloudChallengeResults(firebaseUser.uid).catch(() => ({})),
            loadCloudCareerProgress(firebaseUser.uid).catch(() => ({})),
          ]);

        setUserProfile(profile);
        setAuthClaims(claims);
        setCloudProjects(owned);
        setSharedProjects(shared.filter((s) => s.ownerId !== firebaseUser.uid));
        setLearningProgress(profile.learningProgress || createEmptyLearningProgress());
        setQuizAttempts(quizzes);
        setCertificates(certs);
        const normalizedOffice = cOffice.map(normalizeOfficeProject);
        setOfficeProjects(normalizedOffice);
        if (normalizedOffice.length > 0 && !officeReturnContextRef.current) {
          setActiveOfficeProject((curr) => {
            const matched = normalizedOffice.find((p) => p.id === curr.id);
            if (matched) {
              activeOfficeProjectRef.current = matched;
              return matched;
            }
            activeOfficeProjectRef.current = normalizedOffice[0];
            return normalizedOffice[0];
          });
        }
        setChallengeResults(cChallenges);
        setCareerProgress(cCareer);
        return claims;
      } catch (err) {
        setCloudError(formatFirestoreError(err, currentLang));
        return EMPTY_CLAIMS;
      } finally {
        setLoadingCloud(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = subscribeToAuth((firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const onAdminPath =
          typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
        hydrateAccountData(firebaseUser, undefined, undefined, onAdminPath).finally(() => {
          setAuthReady(true);
        });
      } else {
        setUserProfile(null);
        setAuthClaims(EMPTY_CLAIMS);
        setAdminQuizzes([]);
        setCloudProjects([]);
        setSharedProjects([]);
        setCloudError(null);
        setLearningProgress(loadGuestLearningProgress());
        setQuizAttempts(loadGuestQuizResults());
        setCertificates(loadGuestCertificates());
        const gOff = loadGuestOfficeProjects().map(normalizeOfficeProject);
        setOfficeProjects(gOff);
        setActiveOfficeProject(gOff[0] || createFourFloorStarterProject());
        setChallengeResults(loadGuestChallengeResults());
        setCareerProgress(loadGuestCareerProgress());
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [hydrateAccountData]);

  // Live Firestore subscription when collaborating on a shared project
  useEffect(() => {
    if (
      !activeProject ||
      activeProject.storageType !== 'cloud' ||
      !activeProject.shareAccess ||
      activeProject.shareAccess === 'private'
    ) {
      return;
    }

    const unsub = subscribeToSharedProject(activeProject.id, (remoteProj) => {
      setActiveProject((curr) => {
        if (!curr || curr.id !== remoteProj.id) return curr;
        if ((remoteProj.updatedAt || 0) <= (curr.updatedAt || 0)) return curr;
        return remoteProj;
      });
    });

    return unsub;
  }, [activeProject?.id, activeProject?.storageType, activeProject?.shareAccess]);

  const persistLearningProgress = useCallback(
    async (nextProgress: LearningProgress) => {
      setLearningProgress(nextProgress);
      if (user) {
        try {
          await saveCloudLearningProgress(user.uid, nextProgress, lang);
        } catch (err) {
          setCloudError(formatFirestoreError(err, lang));
        }
      } else {
        saveGuestLearningProgress(nextProgress);
      }
    },
    [user, lang]
  );

  const computeCompletedCourseIds = useCallback(
    (progress: LearningProgress): string[] => {
      return courses
        .filter((c) => {
          const allLessonsDone = c.lessons.every((l) =>
            progress.completedLessons.includes(l.id)
          );
          const allLabsDone = c.lessons
            .filter((l) => Boolean(l.lab))
            .every((l) => l.lab && progress.completedLabs.includes(l.lab.id));
          return allLessonsDone && allLabsDone;
        })
        .map((c) => c.id);
    },
    [courses]
  );

  // ---------- Simulator Project Handlers ----------

  const handleCreateCctvProjectExplicit = async (
    name: string,
    description: string,
    cctvTopology: CctvTopologyState
  ) => {
    setActiveLabLesson(null);
    setActiveLabReport(null);
    const emptyNet = { devices: [], connections: [], groups: [] };
    if (user) {
      const draft = createNewProject(
        name,
        description,
        emptyNet,
        'cloud',
        user.uid,
        user.email || undefined,
        'cctv',
        cctvTopology
      );
      try {
        setSaveStatus('saving');
        const saved = await saveCloudProject(user.uid, draft, 'Created CCTV Lab project', true);
        setSaveStatus('saved');
        setSaveError(null);
        setCloudProjects((prev) => [saved, ...prev]);
        setActiveProject(saved);
        navigateToView('cctv');
      } catch (err) {
        const msg = formatFirestoreError(err, lang);
        setSaveStatus('error');
        setSaveError(msg);
        setCloudError(msg);
        throw new Error(msg);
      }
    } else {
      const draft = createNewProject(
        name,
        description,
        emptyNet,
        'local',
        undefined,
        undefined,
        'cctv',
        cctvTopology
      );
      const saved = saveGuestProject(draft, 'Created CCTV Lab project');
      setGuestProjects(loadGuestProjects());
      setActiveProject(saved);
      setSaveStatus('saved');
      navigateToView('cctv');
    }
  };

  const handleOpenSampleCctvTemplate = async (templateId: CctvSystemMode) => {
    const tpl = CCTV_TEMPLATES.find((t) => t.id === templateId) || CCTV_TEMPLATES[1];
    await handleCreateCctvProjectExplicit(
      `${tpl.name.en} (Sample)`,
      tpl.description.en,
      tpl.build()
    );
  };

  const handleCreateBlankCctvProject = async (name: string, systemMode: CctvSystemMode) => {
    await handleCreateCctvProjectExplicit(
      name,
      `Blank ${systemMode.toUpperCase()} CCTV project`,
      { systemMode, devices: [], connections: [] }
    );
  };

  const handleCreateProject = async (
    name: string,
    description: string,
    templateId: string,
    projectType: ProjectType = 'network'
  ) => {
    setActiveLabLesson(null);
    setActiveLabReport(null);

    const isCctv = projectType === 'cctv';
    const topology = isCctv
      ? { devices: [], connections: [], groups: [] }
      : (STARTER_TEMPLATES.find((t) => t.id === templateId) || STARTER_TEMPLATES[0]).build();
    const cctvTopology: CctvTopologyState | undefined = isCctv
      ? templateId === 'blank'
        ? { systemMode: 'ip', devices: [], connections: [] }
        : (CCTV_TEMPLATES.find((t) => t.id === templateId) || CCTV_TEMPLATES[1]).build()
      : undefined;
    const targetView = isCctv ? 'cctv' : 'workspace';

    if (user) {
      const draft = createNewProject(
        name,
        description,
        topology,
        'cloud',
        user.uid,
        user.email || undefined,
        projectType,
        cctvTopology
      );
      try {
        setSaveStatus('saving');
        const saved = await saveCloudProject(user.uid, draft, 'Initial project creation', true);
        setSaveStatus('saved');
        setSaveError(null);
        setCloudProjects((prev) => [saved, ...prev]);
        setActiveProject(saved);
        navigateToView(targetView);
      } catch (err) {
        const msg = formatFirestoreError(err, lang);
        setSaveStatus('error');
        setSaveError(msg);
        setCloudError(msg);
        throw new Error(msg);
      }
    } else {
      const draft = createNewProject(
        name,
        description,
        topology,
        'local',
        undefined,
        undefined,
        projectType,
        cctvTopology
      );
      const saved = saveGuestProject(draft, 'Initial project creation');
      setGuestProjects(loadGuestProjects());
      setActiveProject(saved);
      setSaveStatus('saved');
      navigateToView(targetView);
    }
  };

  const handleOpenProject = (project: NetLabProject) => {
    setActiveLabLesson(null);
    setActiveLabReport(null);
    setSaveStatus('idle');
    setSaveError(null);
    const autoDraft = loadAutoSaveDraft(project.id);
    if (autoDraft && autoDraft.updatedAt > (project.updatedAt || 0)) {
      setActiveProject({
        ...project,
        topology: autoDraft.topology,
        ...(autoDraft.cctvTopology ? { cctvTopology: autoDraft.cctvTopology } : {}),
      });
    } else {
      setActiveProject(project);
    }
    navigateToView(project.projectType === 'cctv' ? 'cctv' : 'workspace');
  };

  const handleSaveProject = async (updatedProject: NetLabProject) => {
    const isOfficeNet = updatedProject.id.startsWith('office_net_');
    const isOfficeCctv = updatedProject.id.startsWith('office_cctv_');

    // Sync integrated Network Office edits back into ONLY networkTopology (+ department equipment placements)
    if (isOfficeNet) {
      const targetOfficeId = updatedProject.id.slice('office_net_'.length);
      const retCtx = officeReturnContextRef.current;
      const targetOffice =
        activeOfficeProjectRef.current.id === targetOfficeId
          ? activeOfficeProjectRef.current
          : officeProjectsRef.current.find((p) => p.id === targetOfficeId) || null;

      setSaveStatus('saving');
      setSaveError(null);
      try {
        if (!targetOfficeId || !targetOffice) {
          throw Object.assign(
            new Error(
              `Invalid project context: Virtual Office project "${targetOfficeId || 'missing'}" could not be found. Reopen the department from Virtual Office Builder.`
            ),
            { code: 'invalid-context' }
          );
        }
        const netCtx =
          retCtx?.officeProjectId === targetOffice.id
            ? buildValidatedOfficeSimulatorContext(
                targetOffice,
                retCtx.floorId,
                retCtx.departmentId,
                'network'
              )
            : null;
        if (!netCtx) {
          throw Object.assign(
            new Error(
              `Invalid project context: Department "${retCtx?.departmentId || 'missing'}" on floor "${retCtx?.floorId || 'missing'}" was not found in "${targetOffice.name}". Refusing to overwrite building-wide network data.`
            ),
            { code: 'invalid-context' }
          );
        }
        const merged = mergeDepartmentNetworkIntoOffice(
          targetOffice,
          netCtx.floorId,
          netCtx.departmentId,
          updatedProject.topology
        );
        const savedOffice = await handleSaveOfficeProject(merged, ['network', 'equipment'], {
          officeProjectId: targetOffice.id,
          floorId: netCtx.floorId,
          departmentId: netCtx.departmentId,
          workspaceType: 'network',
          scopes: ['network', 'equipment'],
        });
        setActiveProject({
          ...updatedProject,
          projectId: updatedProject.id,
          storageType: user ? 'cloud' : 'local',
          updatedAt: savedOffice?.lastSavedAt || Date.now(),
        });
        setSaveStatus('saved');
      } catch (err) {
        const errCode = (err as { code?: string })?.code;
        const msg =
          err instanceof Error &&
          (errCode ||
            /^(Permission denied|Project not found|Invalid project context|Invalid data structure|Network connection problem|Authentication required|Firestore write failed|Firestore quota exceeded)/.test(
              err.message
            ))
            ? err.message
            : formatFirestoreError(err, lang);
        console.error('[PrasaTek Integrated Network Save Failed]', {
          code: errCode || 'unknown',
          message: err instanceof Error ? err.message : String(err),
          operation: 'saveIntegratedNetwork',
          path: user
            ? `users/${user.uid}/officeProjects/${targetOfficeId}`
            : `localStorage/officeProjects/${targetOfficeId}`,
          officeProjectId: targetOfficeId,
          floorId: retCtx?.floorId,
          departmentId: retCtx?.departmentId,
          workspaceType: 'network',
        });
        setSaveStatus('error');
        setSaveError(msg);
        throw Object.assign(new Error(msg), { code: errCode || 'unknown' });
      }
      return;
    }

    // Sync integrated CCTV Office edits back into ONLY cctvTopology (+ department equipment placements)
    if (isOfficeCctv && updatedProject.cctvTopology) {
      const targetOfficeId = updatedProject.id.slice('office_cctv_'.length);
      const retCtx = officeReturnContextRef.current;
      const targetOffice =
        activeOfficeProjectRef.current.id === targetOfficeId
          ? activeOfficeProjectRef.current
          : officeProjectsRef.current.find((p) => p.id === targetOfficeId) || null;

      setSaveStatus('saving');
      setSaveError(null);
      try {
        if (!targetOfficeId || !targetOffice) {
          throw Object.assign(
            new Error(
              `Invalid project context: Virtual Office project "${targetOfficeId || 'missing'}" could not be found. Reopen the department from Virtual Office Builder.`
            ),
            { code: 'invalid-context' }
          );
        }
        const cctvCtx =
          retCtx?.officeProjectId === targetOffice.id
            ? buildValidatedOfficeSimulatorContext(
                targetOffice,
                retCtx.floorId,
                retCtx.departmentId,
                'cctv'
              )
            : null;
        if (!cctvCtx) {
          throw Object.assign(
            new Error(
              `Invalid project context: Department "${retCtx?.departmentId || 'missing'}" on floor "${retCtx?.floorId || 'missing'}" was not found in "${targetOffice.name}". Refusing to overwrite building-wide CCTV data.`
            ),
            { code: 'invalid-context' }
          );
        }
        const merged = mergeDepartmentCctvIntoOffice(
          targetOffice,
          cctvCtx.floorId,
          cctvCtx.departmentId,
          updatedProject.cctvTopology
        );
        const savedOffice = await handleSaveOfficeProject(merged, ['cctv', 'equipment'], {
          officeProjectId: targetOffice.id,
          floorId: cctvCtx.floorId,
          departmentId: cctvCtx.departmentId,
          workspaceType: 'cctv',
          scopes: ['cctv', 'equipment'],
        });
        setActiveProject({
          ...updatedProject,
          projectId: updatedProject.id,
          storageType: user ? 'cloud' : 'local',
          updatedAt: savedOffice?.lastSavedAt || Date.now(),
        });
        setSaveStatus('saved');
      } catch (err) {
        const errCode = (err as { code?: string })?.code;
        const msg =
          err instanceof Error &&
          (errCode ||
            /^(Permission denied|Project not found|Invalid project context|Invalid data structure|Network connection problem|Authentication required|Firestore write failed|Firestore quota exceeded)/.test(
              err.message
            ))
            ? err.message
            : formatFirestoreError(err, lang);
        console.error('[PrasaTek Integrated CCTV Save Failed]', {
          code: errCode || 'unknown',
          message: err instanceof Error ? err.message : String(err),
          operation: 'saveIntegratedCctv',
          path: user
            ? `users/${user.uid}/officeProjects/${targetOfficeId}`
            : `localStorage/officeProjects/${targetOfficeId}`,
          officeProjectId: targetOfficeId,
          floorId: retCtx?.floorId,
          departmentId: retCtx?.departmentId,
          workspaceType: 'cctv',
        });
        setSaveStatus('error');
        setSaveError(msg);
        throw Object.assign(new Error(msg), { code: errCode || 'unknown' });
      }
      return;
    }

    if (updatedProject.storageType === 'cloud' && user) {
      setSaveStatus('saving');
      setSaveError(null);
      try {
        const targetUid = updatedProject.ownerId || user.uid;
        const saved = await saveCloudProject(
          targetUid,
          updatedProject,
          'Updated topology configuration',
          false
        );
        if (targetUid === user.uid) {
          setCloudProjects((prev) => {
            const exists = prev.some((p) => p.id === saved.id);
            return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
          });
        } else {
          setSharedProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
        }
        setActiveProject(saved);
        setSaveStatus('saved');
      } catch (err) {
        const msg = formatFirestoreError(err, lang);
        setSaveStatus('error');
        setSaveError(msg);
        throw new Error(msg);
      }
    } else {
      const saved = saveGuestProject(updatedProject, 'Updated topology configuration');
      setGuestProjects(loadGuestProjects());
      setActiveProject(saved);
      setSaveStatus('saved');
      setSaveError(null);
    }
  };

  const handleSaveAsProject = async (sourceProject: NetLabProject, newName: string) => {
    if (user) {
      setSaveStatus('saving');
      const draft = createNewProject(
        newName,
        sourceProject.description,
        sourceProject.topology,
        'cloud',
        user.uid,
        user.email || undefined,
        sourceProject.projectType || 'network',
        sourceProject.cctvTopology
      );
      const saved = await saveCloudProject(
        user.uid,
        draft,
        `Saved copy from "${sourceProject.name}"`,
        true
      );
      setSaveStatus('saved');
      setCloudProjects((prev) => [saved, ...prev]);
      setActiveProject(saved);
    } else {
      const draft = createNewProject(
        newName,
        sourceProject.description,
        sourceProject.topology,
        'local',
        undefined,
        undefined,
        sourceProject.projectType || 'network',
        sourceProject.cctvTopology
      );
      const saved = saveGuestProject(draft, `Saved copy from "${sourceProject.name}"`);
      setGuestProjects(loadGuestProjects());
      setActiveProject(saved);
      setSaveStatus('saved');
    }
  };

  const handleDuplicateProject = async (project: NetLabProject) => {
    await handleSaveAsProject(project, `${project.name} (Copy)`);
  };

  const handleRenameProject = async (project: NetLabProject, newName: string) => {
    const updated = { ...project, name: newName };
    if (project.storageType === 'cloud' && user) {
      try {
        const saved = await saveCloudProject(user.uid, updated, `Renamed to "${newName}"`, false);
        setCloudProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
        if (activeProject?.id === saved.id) setActiveProject(saved);
      } catch (err) {
        setCloudError(formatFirestoreError(err, lang));
      }
    } else {
      const saved = saveGuestProject(updated, `Renamed to "${newName}"`);
      setGuestProjects(loadGuestProjects());
      if (activeProject?.id === saved.id) setActiveProject(saved);
    }
  };

  const handleDeleteProject = async (project: NetLabProject) => {
    if (project.storageType === 'cloud' && user) {
      try {
        await deleteCloudProject(user.uid, project.id);
        setCloudProjects((prev) => prev.filter((p) => p.id !== project.id));
      } catch (err) {
        setCloudError(formatFirestoreError(err, lang));
        return;
      }
    } else {
      deleteGuestProject(project.id);
      setGuestProjects(loadGuestProjects());
    }

    if (activeProject?.id === project.id) {
      setActiveProject(null);
      if (currentView !== 'cctv') {
        navigateToView('dashboard');
      }
    }
  };

  const handleImportProjectFile = async (file: File) => {
    const text = await file.text();
    const imported = parseImportedProjectJson(
      text,
      user ? 'cloud' : 'local',
      user?.uid,
      user?.email || undefined
    );
    const targetView = imported.projectType === 'cctv' ? 'cctv' : 'workspace';
    if (user) {
      try {
        const saved = await saveCloudProject(
          user.uid,
          imported,
          'Imported JSON topology',
          true
        );
        setCloudProjects((prev) => [saved, ...prev]);
        setActiveProject(saved);
        navigateToView(targetView);
      } catch (err) {
        throw new Error(formatFirestoreError(err, lang));
      }
    } else {
      const saved = saveGuestProject(imported, 'Imported JSON topology');
      setGuestProjects(loadGuestProjects());
      setActiveProject(saved);
      navigateToView(targetView);
    }
  };

  const handleTransferGuestToCloud = async (onlyFailedIds?: string[]) => {
    if (!user) return;
    const currentGuests = loadGuestProjects();
    const targetIds = onlyFailedIds && onlyFailedIds.length > 0 ? onlyFailedIds : undefined;
    const seeded = (targetIds
      ? currentGuests.filter((g) => targetIds.includes(g.id))
      : currentGuests
    ).map<GuestMigrationItemStatus>((g) => ({
      localProjectId: g.id,
      projectName: g.name,
      status: 'pending',
    }));
    setMigrationItems(seeded);

    try {
      const result = await transferGuestProjectsToCloud(
        user.uid,
        user.email || undefined,
        targetIds,
        (progressItem) => {
          setMigrationItems((prev) =>
            prev.map((p) =>
              p.localProjectId === progressItem.localProjectId ? progressItem : p
            )
          );
        },
        lang
      );
      setGuestProjects(loadGuestProjects());
      if (result.migrated.length > 0) {
        setCloudProjects((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const fresh = result.migrated.filter((m) => !existingIds.has(m.id));
          return [...fresh, ...prev];
        });
      }
      if (result.failed.length > 0) {
        throw new Error(
          lang === 'si'
            ? `ව්‍යාපෘති ${result.failed.length}ක් මාරු කිරීම අසාර්ථක විය. දේශීය පිටපත් ආරක්ෂිතව තබා ඇත.`
            : `${result.failed.length} project(s) failed to upload. Original local copies were preserved for retry.`
        );
      }
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : formatFirestoreError(err, lang));
    }
  };

  const handleSaveSharing = async (
    project: NetLabProject,
    shareAccess: 'private' | 'view' | 'edit',
    sharedWith: ProjectShareEntry[]
  ) => {
    if (!user) return;
    const updated = await updateProjectSharing(
      user.uid,
      project,
      shareAccess,
      sharedWith
    );
    setCloudProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (activeProject?.id === updated.id) setActiveProject(updated);
  };

  const handleLogout = async () => {
    await logoutUser();
    setAuthClaims(EMPTY_CLAIMS);
    if (activeProject?.storageType === 'cloud' || currentView === 'admin') {
      if (activeProject?.storageType === 'cloud') setActiveProject(null);
      setCurrentView('dashboard');
      pushUrlPath('/');
    }
  };

  // ---------- Academy Handlers ----------

  const handleOpenLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    navigateToView('academy');
    const updated: LearningProgress = {
      ...learningProgress,
      currentLessonId: lessonId,
    };
    persistLearningProgress(updated);
  };

  const handleToggleBookmark = (lessonId: string) => {
    const exists = learningProgress.bookmarks.includes(lessonId);
    const bookmarks = exists
      ? learningProgress.bookmarks.filter((id) => id !== lessonId)
      : [...learningProgress.bookmarks, lessonId];
    persistLearningProgress({ ...learningProgress, bookmarks });
    if (user) {
      syncCloudBookmark(user.uid, lessonId, !exists, lang).catch(() => {});
    }
  };

  const handleSaveNote = (lessonId: string, note: string) => {
    persistLearningProgress({
      ...learningProgress,
      notes: { ...learningProgress.notes, [lessonId]: note },
    });
    if (user) {
      syncCloudNote(user.uid, lessonId, note, lang).catch(() => {});
    }
  };

  const handleMarkLessonComplete = (lessonId: string) => {
    const already = learningProgress.completedLessons.includes(lessonId);
    const tentative = {
      ...learningProgress,
      completedLessons: already
        ? learningProgress.completedLessons
        : [...learningProgress.completedLessons, lessonId],
    };
    const completedCourses = computeCompletedCourseIds(tentative);
    const nextProgress = applyLessonCompletionToProgress(
      learningProgress,
      lessonId,
      completedCourses,
      already ? 0 : 25
    );
    persistLearningProgress(nextProgress);
  };

  const handleQuizAttempt = async (attempt: QuizAttempt) => {
    if (user && !attempt.serverVerified) {
      try {
        await saveCloudQuizAttempt(user.uid, attempt, lang);
      } catch (err) {
        setCloudError(formatFirestoreError(err, lang));
      }
    } else if (!user) {
      saveGuestQuizResult(attempt);
    }
    setQuizAttempts((prev) => [attempt, ...prev]);

    if (attempt.lessonId) {
      const prevBest = learningProgress.quizScores[attempt.lessonId] || 0;
      const updatedScores = {
        ...learningProgress.quizScores,
        [attempt.lessonId]: Math.max(prevBest, attempt.percentage),
      };
      if (attempt.passed) {
        const tentative = {
          ...learningProgress,
          quizScores: updatedScores,
          completedLessons: learningProgress.completedLessons.includes(attempt.lessonId)
            ? learningProgress.completedLessons
            : [...learningProgress.completedLessons, attempt.lessonId],
        };
        const nextProgress = applyLessonCompletionToProgress(
          { ...learningProgress, quizScores: updatedScores },
          attempt.lessonId,
          computeCompletedCourseIds(tentative),
          prevBest < attempt.percentage ? 30 : 0
        );
        persistLearningProgress(nextProgress);
      } else {
        persistLearningProgress({ ...learningProgress, quizScores: updatedScores });
      }
    }
  };

  const handleServerGradeQuiz = useCallback(
    async (
      quizId: string,
      answers: Record<string, string | number>
    ): Promise<ServerQuizGradeResponse> => {
      if (!user) {
        throw new Error(
          lang === 'si'
            ? 'සේවාදායකයෙන් ඇගයීම සඳහා කරුණාකර පිවිසෙන්න.'
            : 'Please sign in to submit server-graded quizzes.'
        );
      }
      return gradeManagedQuizOnServer(user, quizId, answers);
    },
    [user, lang]
  );

  const handleLaunchLab = (lesson: Lesson) => {
    if (!lesson.lab) return;
    const starterTopology = lesson.lab.buildStarterTopology();
    const labProj = createNewProject(
      lesson.lab.title.en,
      lesson.lab.scenario.en,
      starterTopology,
      'local',
      user?.uid,
      user?.email || undefined
    );
    labProj.id = `academy_lab_${lesson.lab.id}`;
    setActiveLabLesson(lesson);
    setActiveLabReport(null);
    setActiveProject(labProj);
    setSaveStatus('idle');
    navigateToView('workspace');
  };

  const handleValidateLab = (lesson: Lesson, topologySnapshot: TopologyState) => {
    if (!lesson.lab) return;
    const report = validateLabTopology(lesson.lab.validatorId, topologySnapshot, lang);
    setActiveLabReport(report);

    if (report.passed) {
      const labAlreadyDone = learningProgress.completedLabs.includes(lesson.lab.id);
      const completedLabs = labAlreadyDone
        ? learningProgress.completedLabs
        : [...learningProgress.completedLabs, lesson.lab.id];
      const tentative: LearningProgress = {
        ...learningProgress,
        completedLabs,
        completedLessons: learningProgress.completedLessons.includes(lesson.id)
          ? learningProgress.completedLessons
          : [...learningProgress.completedLessons, lesson.id],
      };
      const nextProgress = applyLessonCompletionToProgress(
        { ...learningProgress, completedLabs },
        lesson.id,
        computeCompletedCourseIds(tentative),
        labAlreadyDone ? 0 : 75
      );
      persistLearningProgress(nextProgress);
    }
  };

  const handleClaimCertificate = async (course: CourseLevel) => {
    const existing = certificates.find((c) => c.courseId === course.id);
    if (existing) {
      setViewingCertificate(existing);
      return;
    }

    const lessonIds = course.lessons.map((l) => l.id);
    const labIds = course.lessons.filter((l) => Boolean(l.lab)).map((l) => l.lab!.id);
    const check = isCourseEligibleForCertificate(
      lessonIds,
      labIds,
      learningProgress.completedLessons,
      learningProgress.completedLabs
    );
    if (!check.eligible) {
      setCloudError(
        `Complete all requirements first (${check.missingLessons} lesson(s), ${check.missingLabs} lab(s) remaining).`
      );
      return;
    }

    const cert: CertificateRecord = {
      certId: `cert_${course.id}_${Date.now().toString(36)}`,
      uid: user?.uid || 'guest',
      studentName:
        userProfile?.displayName ||
        user?.displayName ||
        user?.email?.split('@')[0] ||
        'PrasaTek NetLab Student',
      courseId: course.id,
      courseTitle: lang === 'si' ? course.certificateTitle.si : course.certificateTitle.en,
      verificationCode: generateVerificationCode(user?.uid || 'guest', course.id),
      issuedAt: Date.now(),
    };

    if (user) {
      try {
        await saveCloudCertificate(user.uid, cert, lang);
      } catch (err) {
        setCloudError(formatFirestoreError(err, lang));
      }
    } else {
      saveGuestCertificate(cert);
    }

    setCertificates((prev) => [cert, ...prev]);
    setViewingCertificate(cert);
  };

  // ---------- Virtual IT World Handlers ----------

  const handleSaveOfficeProject = async (
    proj: VirtualOfficeProject,
    scopes: OfficeSaveScope[] = ['full'],
    context?: OfficeSaveContext
  ): Promise<VirtualOfficeProject> => {
    const normalized = normalizeOfficeProject(proj);
    if (user) {
      const saved = normalizeOfficeProject(
        await saveCloudOfficeProjectComponent(user.uid, normalized, scopes, context)
      );
      if (activeOfficeProjectRef.current.id !== saved.id) {
        activeOfficeProjectRef.current = saved;
      } else if ((activeOfficeProjectRef.current.updatedAt || 0) > (normalized.updatedAt || 0)) {
        activeOfficeProjectRef.current = {
          ...activeOfficeProjectRef.current,
          ownerId: saved.ownerId,
          storageType: saved.storageType,
          version: saved.version,
          lastSavedAt: saved.lastSavedAt,
        };
      } else {
        activeOfficeProjectRef.current = saved;
      }
      setActiveOfficeProject(activeOfficeProjectRef.current);
      setOfficeProjects((prev) => {
        const next = [saved, ...prev.filter((p) => p.id !== saved.id)];
        officeProjectsRef.current = next;
        return next;
      });
      return saved;
    } else {
      const saved = normalizeOfficeProject(saveGuestOfficeProjectComponent(normalized, scopes));
      if (activeOfficeProjectRef.current.id !== saved.id) {
        activeOfficeProjectRef.current = saved;
      } else if ((activeOfficeProjectRef.current.updatedAt || 0) > (normalized.updatedAt || 0)) {
        activeOfficeProjectRef.current = {
          ...activeOfficeProjectRef.current,
          storageType: saved.storageType,
          version: saved.version,
          lastSavedAt: saved.lastSavedAt,
        };
      } else {
        activeOfficeProjectRef.current = saved;
      }
      setActiveOfficeProject(activeOfficeProjectRef.current);
      const next = loadGuestOfficeProjects().map(normalizeOfficeProject);
      officeProjectsRef.current = next;
      setOfficeProjects(next);
      return saved;
    }
  };

  const handleDeleteOfficeProject = async (projectId: string) => {
    if (user) {
      await deleteCloudOfficeProject(user.uid, projectId);
      const remaining = officeProjects.filter((p) => p.id !== projectId);
      setOfficeProjects(remaining);
      setActiveOfficeProject(remaining[0] || createFourFloorStarterProject());
    } else {
      deleteGuestOfficeProject(projectId);
      const remaining = loadGuestOfficeProjects().map(normalizeOfficeProject);
      setOfficeProjects(remaining);
      setActiveOfficeProject(remaining[0] || createFourFloorStarterProject());
    }
  };

  const handleRecordChallengeResult = async (record: ChallengeCompletionRecord) => {
    setChallengeResults((prev) => {
      const existing = prev[record.challengeId];
      return {
        ...prev,
        [record.challengeId]: {
          ...record,
          completed: Boolean(existing?.completed || record.completed),
          score: Math.max(existing?.score || 0, record.score),
          attempts: (existing?.attempts || 0) + 1,
        },
      };
    });
    if (user) {
      saveCloudChallengeResult(user.uid, record).catch(() => {});
    } else {
      saveGuestChallengeResult(record);
    }
  };

  const handleRecordCareerProgress = async (record: CareerJobProgress) => {
    setCareerProgress((prev) => {
      const existing = prev[record.jobId];
      return {
        ...prev,
        [record.jobId]: {
          ...record,
          status: existing?.status === 'completed' ? 'completed' : record.status,
          xpEarned: Math.max(existing?.xpEarned || 0, record.xpEarned),
        },
      };
    });
    if (user) {
      saveCloudCareerProgress(user.uid, record).catch(() => {});
    } else {
      saveGuestCareerProgress(record);
    }
  };

  const handleLaunchChallenge = (challenge: NetworkChallenge) => {
    setActiveChallengeId(challenge.id);
    setActiveLabLesson(null);
    setActiveLabReport(null);
    if (challenge.mode === 'cctv' && challenge.buildStarterCctv) {
      const proj = createNewProject(
        `Challenge: ${challenge.title.en}`,
        challenge.objective.en,
        { devices: [], connections: [], groups: [] },
        'local',
        user?.uid,
        user?.email || undefined,
        'cctv',
        challenge.buildStarterCctv()
      );
      proj.id = `challenge_${challenge.id}`;
      setActiveProject(proj);
      navigateToView('cctv');
    } else if (challenge.buildStarterNetwork) {
      const proj = createNewProject(
        `Challenge: ${challenge.title.en}`,
        challenge.objective.en,
        challenge.buildStarterNetwork(),
        'local',
        user?.uid,
        user?.email || undefined,
        'network'
      );
      proj.id = `challenge_${challenge.id}`;
      setActiveProject(proj);
      navigateToView('workspace');
    }
  };

  const handleLaunchCareerJob = (job: CareerJob) => {
    setActiveLabLesson(null);
    setActiveLabReport(null);
    if (job.mode === 'office') {
      navigateToView('office');
      return;
    }
    if (job.mode === 'cctv' && job.buildStarterCctv) {
      const proj = createNewProject(
        `${job.ticketNumber}: ${job.title.en}`,
        job.description.en,
        { devices: [], connections: [], groups: [] },
        'local',
        user?.uid,
        user?.email || undefined,
        'cctv',
        job.buildStarterCctv()
      );
      proj.id = `career_${job.id}`;
      setActiveProject(proj);
      navigateToView('cctv');
    } else if (job.buildStarterNetwork) {
      const proj = createNewProject(
        `${job.ticketNumber}: ${job.title.en}`,
        job.description.en,
        job.buildStarterNetwork(),
        'local',
        user?.uid,
        user?.email || undefined,
        'network'
      );
      proj.id = `career_${job.id}`;
      setActiveProject(proj);
      navigateToView('workspace');
    }
  };

  const sharedNetTopology: TopologyState =
    activeProject && activeProject.projectType !== 'cctv'
      ? activeProject.topology
      : activeOfficeProject.networkTopology;
  const sharedCctvTopology: CctvTopologyState =
    activeProject?.projectType === 'cctv' && activeProject.cctvTopology
      ? activeProject.cctvTopology
      : activeOfficeProject.cctvTopology;
  const sharedSourceLabel = activeProject
    ? `${activeProject.name} (${activeProject.projectType === 'cctv' ? 'CCTV Lab' : 'Network Simulator'})`
    : `${activeOfficeProject.name} (Virtual IT Office)`;

  const handleUpdateSharedNetTopology = (nextNet: TopologyState) => {
    if (activeProject && activeProject.projectType !== 'cctv') {
      setActiveProject({ ...activeProject, topology: nextNet });
    } else {
      setActiveOfficeProject((prev) => ({ ...prev, networkTopology: nextNet }));
    }
  };

  const handleUpdateSharedCctvTopology = (nextCctv: CctvTopologyState) => {
    if (activeProject?.projectType === 'cctv') {
      setActiveProject({ ...activeProject, cctvTopology: nextCctv });
    } else {
      setActiveOfficeProject((prev) => ({ ...prev, cctvTopology: nextCctv }));
    }
  };

  const totalChallengePoints = useMemo(
    () =>
      Object.values(challengeResults).reduce((sum, r) => sum + (r.completed ? r.score : 0), 0),
    [challengeResults]
  );
  const totalCareerPoints = useMemo(
    () => Object.values(careerProgress).reduce((sum, j) => sum + (j.xpEarned || 0), 0),
    [careerProgress]
  );
  const combinedTotalPoints =
    (learningProgress.totalPoints || 0) + totalChallengePoints + totalCareerPoints;

  const activeLessonMatch = activeLessonId ? getLessonById(activeLessonId, courses) : undefined;
  const adjacentLessons = activeLessonId ? getAdjacentLessons(activeLessonId, courses) : {};
  const activeLessonManagedQuiz = useMemo(
    () =>
      activeLessonId
        ? publishedQuizzes.find((q) => q.lessonId === activeLessonId && q.published)
        : undefined,
    [activeLessonId, publishedQuizzes]
  );

  const isActiveReadOnly = Boolean(
    activeProject &&
      activeProject.storageType === 'cloud' &&
      user &&
      activeProject.ownerId &&
      activeProject.ownerId !== user.uid &&
      activeProject.shareAccess !== 'edit' &&
      !activeProject.sharedWith?.some(
        (s) => s.email.toLowerCase() === (user.email || '').toLowerCase() && s.role === 'editor'
      )
  );

  return (
    <div className="h-screen flex flex-col bg-[var(--nl-bg-app)] overflow-hidden">
      <Navbar
        key={userRev}
        currentView={currentView}
        onNavigate={(v) => navigateToView(v)}
        hasActiveProject={Boolean(activeProject)}
        activeProjectIsCctv={activeProject?.projectType === 'cctv'}
        user={user}
        isAdmin={authClaims.isAdmin}
        isSuperAdmin={authClaims.isSuperAdmin}
        lang={lang}
        onToggleLang={handleChangeLanguage}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenTools={() => navigateToView('tools')}
        onOpenAdmin={() => navigateToView('admin', 'overview')}
        onOpenProfile={() => setProfileModalOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      {!authReady ? (
        <div className="flex-1 flex items-center justify-center text-sm text-[var(--nl-text-muted)]">
          Initializing PrasaTek NetLab &amp; verifying Firebase session...
        </div>
      ) : currentView === 'admin' && authClaims.isAdmin && user ? (
        <AdminDashboard
          user={user}
          isAdmin={authClaims.isAdmin}
          isSuperAdmin={authClaims.isSuperAdmin}
          activeSection={adminSection}
          onSelectSection={(section) => navigateToView('admin', section)}
          onBackToStudentDashboard={() => navigateToView('dashboard')}
          lang={lang}
          courses={courses}
          managedCourses={managedCourses}
          managedLessons={managedLessons}
          managedQuizzes={adminQuizzes}
          announcements={announcements}
          systemSettings={systemSettings}
          onRefreshAcademyContent={() =>
            refreshAcademyCatalogAndSettings(authClaims.isAdmin, user)
          }
        />
      ) : currentView === 'cctv' ? (
        activeProject?.projectType === 'cctv' ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <CctvLabWorkspace
              project={activeProject}
              lang={lang}
              readOnly={isActiveReadOnly}
              saveStatus={saveStatus}
              saveError={saveError}
              isOnline={isOnline}
              officeFloorPlan={activeOfficeCctvContext}
              onReturnToOfficeBuilder={
                activeProject.id === `office_cctv_${activeOfficeProject.id}`
                  ? async (latestSnap) => {
                      await handleSaveProject(latestSnap);
                      navigateToView('office');
                    }
                  : undefined
              }
              onSaveProject={handleSaveProject}
              onExportProject={exportProjectToJson}
              onExportSvg={exportTopologyAsSvg}
              onExportPng={exportTopologyAsPng}
              onExitToStartup={() => setActiveProject(null)}
              onBackToDashboard={() => navigateToView('dashboard')}
            />
          </div>
        ) : (
          <CctvStartupScreen
            lang={lang}
            isAuthenticated={Boolean(user)}
            cloudProjects={cloudProjects}
            guestProjects={guestProjects}
            lastCctvProject={
              [...(user ? cloudProjects : []), ...guestProjects].find(
                (p) => p.projectType === 'cctv'
              ) || null
            }
            onResumeProject={handleOpenProject}
            onOpenSampleTemplate={handleOpenSampleCctvTemplate}
            onCreateBlankProject={handleCreateBlankCctvProject}
            onOpenSavedProject={handleOpenProject}
            onRenameProject={handleRenameProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onBackToDashboard={() => navigateToView('dashboard')}
          />
        )
      ) : currentView === 'workspace' && activeProject ? (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <Workspace
            project={activeProject}
            lang={lang}
            readOnly={isActiveReadOnly}
            saveStatus={saveStatus}
            saveError={saveError}
            isOnline={isOnline}
            officeFloorPlan={activeOfficeNetContext}
            onReturnToOfficeBuilder={
              activeProject.id === `office_net_${activeOfficeProject.id}`
                ? async (latestSnap) => {
                    await handleSaveProject(latestSnap);
                    navigateToView('office');
                  }
                : undefined
            }
            activeLabLesson={activeLabLesson}
            activeLabReport={activeLabReport}
            onValidateLab={handleValidateLab}
            onReturnToLesson={() => {
              if (activeLabLesson) setActiveLessonId(activeLabLesson.id);
              navigateToView('academy');
            }}
            onRetrySave={handleSaveProject}
            onSaveProject={handleSaveProject}
            onSaveAsProject={handleSaveAsProject}
            onExportProject={exportProjectToJson}
            onExportSvg={exportTopologyAsSvg}
            onExportPng={exportTopologyAsPng}
            onOpenTools={() => setToolsModalOpen(true)}
            onBackToDashboard={() => navigateToView('dashboard')}
          />
        </div>
      ) : currentView === 'academy' ? (
        activeLessonMatch ? (
          <LessonView
            course={activeLessonMatch.course}
            lesson={activeLessonMatch.lesson}
            prevLesson={adjacentLessons.prev}
            nextLesson={adjacentLessons.next}
            uid={user?.uid || 'guest'}
            lang={lang}
            progress={learningProgress}
            onChangeLang={handleChangeLanguage}
            onBackToCatalog={() => setActiveLessonId(null)}
            onOpenLesson={handleOpenLesson}
            onToggleBookmark={handleToggleBookmark}
            onSaveNote={handleSaveNote}
            onMarkLessonComplete={handleMarkLessonComplete}
            managedQuiz={activeLessonManagedQuiz}
            onServerGradeQuiz={handleServerGradeQuiz}
            onQuizAttempt={handleQuizAttempt}
            onLaunchLab={handleLaunchLab}
          />
        ) : (
          <AcademyHome
            courses={courses}
            lang={lang}
            uid={user?.uid || 'guest'}
            progress={learningProgress}
            certificates={certificates}
            managedQuizzes={publishedQuizzes}
            onServerGradeQuiz={handleServerGradeQuiz}
            onQuizAttempt={handleQuizAttempt}
            onOpenLesson={handleOpenLesson}
            onLaunchLab={handleLaunchLab}
            onClaimCertificate={handleClaimCertificate}
            onViewCertificate={(cert) => setViewingCertificate(cert)}
          />
        )
      ) : currentView === 'office' ? (
        <VirtualOfficeBuilderView
          lang={lang}
          project={activeOfficeProject}
          savedProjects={officeProjects}
          initialFloorId={
            officeReturnContext?.officeProjectId === activeOfficeProject.id
              ? officeReturnContext.floorId
              : undefined
          }
          initialDepartmentId={
            officeReturnContext?.officeProjectId === activeOfficeProject.id
              ? officeReturnContext.departmentId
              : undefined
          }
          initialSubView={
            officeReturnContext?.officeProjectId === activeOfficeProject.id
              ? officeReturnContext.subView
              : undefined
          }
          onSaveProject={async (proj, scopes) => {
            await handleSaveOfficeProject(proj, scopes);
          }}
          onDeleteProject={handleDeleteOfficeProject}
          onSelectProject={(proj) => setActiveOfficeProject(normalizeOfficeProject(proj))}
          onNewProject={() => setActiveOfficeProject(createFourFloorStarterProject())}
          onUpdateProject={(proj) => setActiveOfficeProject(proj)}
          onOpenNetworkSimulator={(ctx) => {
            const currentOffice = activeOfficeProjectRef.current;
            const netCtx = buildValidatedOfficeSimulatorContext(
              currentOffice,
              ctx?.floorId,
              ctx?.departmentId,
              'network'
            );
            const nextReturnCtx = {
              officeProjectId: currentOffice.id,
              floorId: netCtx?.floorId ?? ctx?.floorId,
              departmentId: netCtx?.departmentId ?? ctx?.departmentId,
              subView: ctx?.subView || ('network' as const),
            };
            officeReturnContextRef.current = nextReturnCtx;
            setOfficeReturnContext(nextReturnCtx);
            const deptTopology = netCtx
              ? extractDepartmentNetworkTopology(currentOffice, netCtx.departmentId)
              : currentOffice.networkTopology;
            const netProj = createNewProject(
              netCtx
                ? `${netCtx.departmentName} — Network`
                : `${currentOffice.name} — Network`,
              currentOffice.description,
              deptTopology,
              user ? 'cloud' : 'local',
              user?.uid,
              user?.email || undefined,
              'network'
            );
            netProj.id = `office_net_${currentOffice.id}`;
            netProj.projectId = netProj.id;
            netProj.updatedAt = currentOffice.lastSavedAt || currentOffice.updatedAt;
            setSaveStatus('idle');
            setSaveError(null);
            setActiveProject(netProj);
            navigateToView('workspace');
          }}
          onOpenCctvLab={(ctx) => {
            const currentOffice = activeOfficeProjectRef.current;
            const cctvCtx = buildValidatedOfficeSimulatorContext(
              currentOffice,
              ctx?.floorId,
              ctx?.departmentId,
              'cctv'
            );
            const nextReturnCtx = {
              officeProjectId: currentOffice.id,
              floorId: cctvCtx?.floorId ?? ctx?.floorId,
              departmentId: cctvCtx?.departmentId ?? ctx?.departmentId,
              subView: ctx?.subView || ('cctv' as const),
            };
            officeReturnContextRef.current = nextReturnCtx;
            setOfficeReturnContext(nextReturnCtx);
            const deptCctv = cctvCtx
              ? extractDepartmentCctvTopology(currentOffice, cctvCtx.departmentId)
              : currentOffice.cctvTopology;
            const cctvProj = createNewProject(
              cctvCtx
                ? `${cctvCtx.departmentName} — CCTV`
                : `${currentOffice.name} — CCTV`,
              currentOffice.description,
              { devices: [], connections: [], groups: [] },
              user ? 'cloud' : 'local',
              user?.uid,
              user?.email || undefined,
              'cctv',
              deptCctv
            );
            cctvProj.id = `office_cctv_${currentOffice.id}`;
            cctvProj.projectId = cctvProj.id;
            cctvProj.updatedAt = currentOffice.lastSavedAt || currentOffice.updatedAt;
            setSaveStatus('idle');
            setSaveError(null);
            setActiveProject(cctvProj);
            navigateToView('cctv');
          }}
          onOpenControlRoom={() => navigateToView('cctv-control')}
          onOpenHowToUse={() => navigateToView('guide')}
          onOpenChallenges={() => navigateToView('challenges')}
          onOpenCareer={() => navigateToView('career')}
          onOpenAchievements={() => navigateToView('achievements')}
        />
      ) : currentView === 'guide' ? (
        <OfficeHowToUseView
          lang={lang}
          onChangeLang={handleChangeLanguage}
          onOpenOfficeBuilder={() => navigateToView('office')}
          onNavigate={(v) => navigateToView(v)}
        />
      ) : currentView === 'virtual-pc' ? (
        <VirtualWindowsPcView
          lang={lang}
          topology={sharedNetTopology}
          onUpdateTopology={handleUpdateSharedNetTopology}
        />
      ) : currentView === 'traffic' ? (
        <TrafficMonitorView
          lang={lang}
          topology={sharedNetTopology}
          sourceLabel={sharedSourceLabel}
        />
      ) : currentView === 'ai-engineer' ? (
        <AiNetworkEngineerView
          lang={lang}
          networkTopology={sharedNetTopology}
          cctvTopology={sharedCctvTopology}
          sourceLabel={sharedSourceLabel}
        />
      ) : currentView === 'cctv-control' ? (
        <CctvControlRoomView
          lang={lang}
          topology={sharedCctvTopology}
          sourceLabel={sharedSourceLabel}
          onUpdateTopology={handleUpdateSharedCctvTopology}
          onOpenCctvLab={() => navigateToView('cctv')}
        />
      ) : currentView === 'challenges' ? (
        <ChallengeModeView
          lang={lang}
          results={challengeResults}
          activeNetworkTopology={sharedNetTopology}
          activeCctvTopology={sharedCctvTopology}
          activeChallengeId={activeChallengeId}
          onLaunchChallenge={handleLaunchChallenge}
          onRecordResult={handleRecordChallengeResult}
        />
      ) : currentView === 'career' ? (
        <CareerModeView
          lang={lang}
          progress={careerProgress}
          activeNetworkTopology={sharedNetTopology}
          activeCctvTopology={sharedCctvTopology}
          hasSavedOfficeProject={officeProjects.length > 0}
          onLaunchJob={handleLaunchCareerJob}
          onRecordJobProgress={handleRecordCareerProgress}
        />
      ) : currentView === 'tools' ? (
        <ItToolsCenterView
          lang={lang}
          networkTopology={sharedNetTopology}
          cctvTopology={sharedCctvTopology}
          sourceLabel={sharedSourceLabel}
        />
      ) : currentView === 'achievements' ? (
        <AchievementsView
          lang={lang}
          user={user}
          displayName={
            userProfile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Student'
          }
          courses={courses}
          learningProgress={learningProgress}
          certificates={certificates}
          completedChallengesCount={
            Object.values(challengeResults).filter((r) => r.completed).length
          }
          completedJobsCount={
            Object.values(careerProgress).filter((j) => j.status === 'completed').length
          }
          savedOfficeCount={officeProjects.length}
          totalPoints={combinedTotalPoints}
          onClaimCertificate={handleClaimCertificate}
          onViewCertificate={(cert) => setViewingCertificate(cert)}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      ) : currentView === 'not-found' ? (
        <ErrorPage mode="404" onGoHome={() => navigateToView('dashboard')} />
      ) : (
        <Dashboard
          user={user}
          lang={lang}
          isOnline={isOnline}
          cloudProjects={cloudProjects}
          sharedProjects={sharedProjects}
          guestProjects={guestProjects}
          loadingCloud={loadingCloud}
          cloudError={cloudError}
          announcements={announcements.filter((a) => a.published)}
          systemSettings={systemSettings}
          onRetryCloudSync={() => {
            if (user) hydrateAccountData(user, undefined, undefined, true);
          }}
          onOpenAcademy={() => navigateToView('academy')}
          onCreateProject={handleCreateProject}
          onOpenProject={handleOpenProject}
          onRenameProject={handleRenameProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onExportProject={exportProjectToJson}
          onImportProjectFile={handleImportProjectFile}
          onTransferGuestToCloud={handleTransferGuestToCloud}
          migrationItems={migrationItems}
          onOpenShareModal={(proj) => setShareModalProject(proj)}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        initialEmail={authModalEmail}
        allowRegistrations={systemSettings.allowNewRegistrations}
        lang={lang}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthModalMode('login');
          setAuthModalEmail('');
        }}
        onSuccess={async (signedInUser, profile, claims) => {
          setAuthClaims(claims);
          await hydrateAccountData(signedInUser, profile, claims, true);
          if (claims.isSuperAdmin || claims.isAdmin) {
            setAdminSection('overview');
            setCurrentView('admin');
            pushUrlPath('/admin');
          } else {
            setCurrentView('dashboard');
            pushUrlPath('/');
          }
        }}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        user={user}
        userProfile={userProfile}
        lang={lang}
        cloudCount={cloudProjects.length}
        guestCount={guestProjects.length}
        onChangeLang={handleChangeLanguage}
        onClose={() => setProfileModalOpen(false)}
        onOpenPasswordReset={(userEmail) => {
          setAuthModalMode('reset');
          setAuthModalEmail(userEmail);
          setAuthModalOpen(true);
        }}
        onUpdated={(newName, nextLang) => {
          setUserRev((r) => r + 1);
          if (userProfile) {
            setUserProfile({
              ...userProfile,
              displayName: newName,
              preferredLanguage: nextLang,
            });
          }
        }}
      />

      <NetworkToolsModal
        isOpen={toolsModalOpen}
        project={activeProject}
        lang={lang}
        onClose={() => setToolsModalOpen(false)}
      />

      <CertificateModal
        certificate={viewingCertificate}
        lang={lang}
        onClose={() => setViewingCertificate(null)}
      />

      <ShareProjectModal
        key={shareModalProject?.id || 'share-none'}
        isOpen={Boolean(shareModalProject)}
        project={shareModalProject}
        currentUserId={user?.uid}
        onClose={() => setShareModalProject(null)}
        onSaveSharing={handleSaveSharing}
      />
    </div>
  );
}
