import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { AuthModal } from './components/AuthModal';
import { Dashboard } from './components/Dashboard';
import { Navbar } from './components/Navbar';
import { ProfileModal } from './components/ProfileModal';
import { Workspace } from './components/Workspace';
import { NetworkToolsModal } from './components/modals/NetworkToolsModal';
import { ShareProjectModal } from './components/modals/ShareProjectModal';
import { STARTER_TEMPLATES } from './models/starterTopologies';
import { logoutUser, subscribeToAuth } from './services/authService';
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
} from './services/projectService';
import type { NetLabProject, ProjectShareEntry } from './types/network';

const THEME_KEY = 'prasatek_netlab_theme';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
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

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [currentView, setCurrentView] = useState<'dashboard' | 'workspace'>('dashboard');
  const [guestProjects, setGuestProjects] = useState<NetLabProject[]>(() => loadGuestProjects());
  const [cloudProjects, setCloudProjects] = useState<NetLabProject[]>([]);
  const [sharedProjects, setSharedProjects] = useState<NetLabProject[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [activeProject, setActiveProject] = useState<NetLabProject | null>(null);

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
      // Ignore storage quota errors
    }
  }, [theme]);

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

  const refreshCloudProjects = useCallback(async (uid: string, email?: string | null) => {
    setLoadingCloud(true);
    setCloudError(null);
    try {
      const [owned, shared] = await Promise.all([
        loadCloudProjects(uid),
        email ? loadSharedWithMeProjects(email) : Promise.resolve([]),
      ]);
      setCloudProjects(owned);
      setSharedProjects(shared.filter((s) => s.ownerId !== uid));
    } catch (err) {
      setCloudError(formatFirestoreError(err));
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        refreshCloudProjects(firebaseUser.uid, firebaseUser.email);
      } else {
        setCloudProjects([]);
        setSharedProjects([]);
        setCloudError(null);
      }
    });
    return unsubscribe;
  }, [refreshCloudProjects]);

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

  const handleCreateProject = async (
    name: string,
    description: string,
    templateId: string
  ) => {
    const template =
      STARTER_TEMPLATES.find((t) => t.id === templateId) || STARTER_TEMPLATES[0];
    const topology = template.build();

    if (user) {
      const draft = createNewProject(
        name,
        description,
        topology,
        'cloud',
        user.uid,
        user.email || undefined
      );
      try {
        const saved = await saveCloudProject(user.uid, draft, 'Initial project creation');
        setCloudProjects((prev) => [saved, ...prev]);
        setActiveProject(saved);
        setCurrentView('workspace');
      } catch (err) {
        setCloudError(formatFirestoreError(err));
        throw new Error(formatFirestoreError(err));
      }
    } else {
      const draft = createNewProject(name, description, topology, 'local');
      const saved = saveGuestProject(draft, 'Initial project creation');
      setGuestProjects(loadGuestProjects());
      setActiveProject(saved);
      setCurrentView('workspace');
    }
  };

  const handleOpenProject = (project: NetLabProject) => {
    const autoDraft = loadAutoSaveDraft(project.id);
    if (autoDraft && autoDraft.updatedAt > (project.updatedAt || 0)) {
      setActiveProject({
        ...project,
        topology: autoDraft.topology,
      });
    } else {
      setActiveProject(project);
    }
    setCurrentView('workspace');
  };

  const handleSaveProject = async (updatedProject: NetLabProject) => {
    if (updatedProject.storageType === 'cloud' && user) {
      try {
        const targetUid = updatedProject.ownerId || user.uid;
        const saved = await saveCloudProject(
          targetUid,
          updatedProject,
          'Updated topology configuration'
        );
        if (targetUid === user.uid) {
          setCloudProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
        } else {
          setSharedProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
        }
        setActiveProject(saved);
      } catch (err) {
        throw new Error(formatFirestoreError(err));
      }
    } else {
      const saved = saveGuestProject(updatedProject, 'Updated topology configuration');
      setGuestProjects(loadGuestProjects());
      setActiveProject(saved);
    }
  };

  const handleSaveAsProject = async (sourceProject: NetLabProject, newName: string) => {
    if (user) {
      const draft = createNewProject(
        newName,
        sourceProject.description,
        sourceProject.topology,
        'cloud',
        user.uid,
        user.email || undefined
      );
      const saved = await saveCloudProject(user.uid, draft, `Saved copy from "${sourceProject.name}"`);
      setCloudProjects((prev) => [saved, ...prev]);
      setActiveProject(saved);
    } else {
      const draft = createNewProject(
        newName,
        sourceProject.description,
        sourceProject.topology,
        'local'
      );
      const saved = saveGuestProject(draft, `Saved copy from "${sourceProject.name}"`);
      setGuestProjects(loadGuestProjects());
      setActiveProject(saved);
    }
  };

  const handleDuplicateProject = async (project: NetLabProject) => {
    await handleSaveAsProject(project, `${project.name} (Copy)`);
  };

  const handleRenameProject = async (project: NetLabProject, newName: string) => {
    const updated = { ...project, name: newName };
    if (project.storageType === 'cloud' && user) {
      try {
        const saved = await saveCloudProject(user.uid, updated, `Renamed to "${newName}"`);
        setCloudProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
        if (activeProject?.id === saved.id) setActiveProject(saved);
      } catch (err) {
        setCloudError(formatFirestoreError(err));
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
        setCloudError(formatFirestoreError(err));
        return;
      }
    } else {
      deleteGuestProject(project.id);
      setGuestProjects(loadGuestProjects());
    }

    if (activeProject?.id === project.id) {
      setActiveProject(null);
      setCurrentView('dashboard');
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
    if (user) {
      try {
        const saved = await saveCloudProject(user.uid, imported, 'Imported JSON topology');
        setCloudProjects((prev) => [saved, ...prev]);
        setActiveProject(saved);
        setCurrentView('workspace');
      } catch (err) {
        throw new Error(formatFirestoreError(err));
      }
    } else {
      const saved = saveGuestProject(imported, 'Imported JSON topology');
      setGuestProjects(loadGuestProjects());
      setActiveProject(saved);
      setCurrentView('workspace');
    }
  };

  const handleTransferGuestToCloud = async () => {
    if (!user) return;
    try {
      const transferred = await transferGuestProjectsToCloud(
        user.uid,
        user.email || undefined
      );
      setGuestProjects(loadGuestProjects());
      setCloudProjects((prev) => [...transferred, ...prev]);
    } catch (err) {
      throw new Error(formatFirestoreError(err));
    }
  };

  const handleSaveSharing = async (
    project: NetLabProject,
    shareAccess: 'private' | 'view' | 'edit',
    sharedWith: ProjectShareEntry[]
  ) => {
    if (!user) return;
    const updated = await updateProjectSharing(user.uid, project, shareAccess, sharedWith);
    setCloudProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (activeProject?.id === updated.id) setActiveProject(updated);
  };

  const handleLogout = async () => {
    await logoutUser();
    if (activeProject?.storageType === 'cloud') {
      setActiveProject(null);
      setCurrentView('dashboard');
    }
  };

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
        onNavigate={setCurrentView}
        hasActiveProject={Boolean(activeProject)}
        user={user}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenTools={() => setToolsModalOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      {!authReady ? (
        <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
          Initializing PrasaTek NetLab...
        </div>
      ) : currentView === 'workspace' && activeProject ? (
        <Workspace
          project={activeProject}
          readOnly={isActiveReadOnly}
          onSaveProject={handleSaveProject}
          onSaveAsProject={handleSaveAsProject}
          onExportProject={exportProjectToJson}
          onExportSvg={exportTopologyAsSvg}
          onExportPng={exportTopologyAsPng}
          onOpenTools={() => setToolsModalOpen(true)}
          onBackToDashboard={() => setCurrentView('dashboard')}
        />
      ) : (
        <Dashboard
          user={user}
          isOnline={isOnline}
          cloudProjects={cloudProjects}
          sharedProjects={sharedProjects}
          guestProjects={guestProjects}
          loadingCloud={loadingCloud}
          cloudError={cloudError}
          onCreateProject={handleCreateProject}
          onOpenProject={handleOpenProject}
          onRenameProject={handleRenameProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onExportProject={exportProjectToJson}
          onImportProjectFile={handleImportProjectFile}
          onTransferGuestToCloud={handleTransferGuestToCloud}
          onOpenShareModal={(proj) => setShareModalProject(proj)}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          if (user) refreshCloudProjects(user.uid, user.email);
        }}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        user={user}
        cloudCount={cloudProjects.length}
        guestCount={guestProjects.length}
        onClose={() => setProfileModalOpen(false)}
        onUpdated={() => setUserRev((r) => r + 1)}
      />

      <NetworkToolsModal
        isOpen={toolsModalOpen}
        project={activeProject}
        onClose={() => setToolsModalOpen(false)}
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
