import React, { useState } from 'react';
import { X, Users, Plus, Trash2, Loader2, Lock, Eye, Edit3 } from 'lucide-react';
import type { NetLabProject, ProjectShareEntry } from '../../types/network';

interface ShareProjectModalProps {
  isOpen: boolean;
  project: NetLabProject | null;
  currentUserId?: string;
  onClose: () => void;
  onSaveSharing: (
    project: NetLabProject,
    shareAccess: 'private' | 'view' | 'edit',
    sharedWith: ProjectShareEntry[]
  ) => Promise<void>;
}

export const ShareProjectModal: React.FC<ShareProjectModalProps> = ({
  isOpen,
  project,
  currentUserId,
  onClose,
  onSaveSharing,
}) => {
  const [shareAccess, setShareAccess] = useState<'private' | 'view' | 'edit'>(
    project?.shareAccess || 'private'
  );
  const [collaborators, setCollaborators] = useState<ProjectShareEntry[]>(
    project?.sharedWith || []
  );
  const [emailInput, setEmailInput] = useState('');
  const [roleInput, setRoleInput] = useState<'viewer' | 'editor'>('viewer');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !project) return null;

  const isOwner = !project.ownerId || project.ownerId === currentUserId;

  const addCollaborator = () => {
    const email = emailInput.trim().toLowerCase();
    if (!email || !email.includes('@')) return;
    if (collaborators.some((c) => c.email.toLowerCase() === email)) return;
    setCollaborators((prev) => [...prev, { email, role: roleInput }]);
    setEmailInput('');
  };

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    try {
      await onSaveSharing(project, shareAccess, collaborators);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update sharing settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--nl-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold">Collaboration & Access</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {project.storageType === 'local' ? (
            <p className="text-slate-400 leading-relaxed">
              Collaboration requires saving this project to Cloud Firestore first. Sign in and
              transfer the project to your cloud workspace to invite collaborators.
            </p>
          ) : !isOwner ? (
            <p className="text-slate-400">
              Only the project owner ({project.ownerEmail || 'Owner'}) can modify access
              permissions.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-slate-400 mb-1.5">Project Visibility</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'private' as const, label: 'Private', icon: Lock },
                    { id: 'view' as const, label: 'Read-Only', icon: Eye },
                    { id: 'edit' as const, label: 'Live Edit', icon: Edit3 },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setShareAccess(opt.id)}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border font-medium transition-colors ${
                          shareAccess === opt.id
                            ? 'bg-sky-600/20 border-sky-500 text-sky-400'
                            : 'bg-[var(--nl-bg-app)] border-[var(--nl-border)] text-slate-400'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-slate-400">Invite Collaborators by Email</label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="colleague@prasatek.com"
                    className="flex-1 px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg focus:outline-none focus:border-sky-500"
                  />
                  <select
                    value={roleInput}
                    onChange={(e) => setRoleInput(e.target.value as 'viewer' | 'editor')}
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg"
                  >
                    <option value="viewer">Viewer</option>
                    <option value="editor">Editor</option>
                  </select>
                  <button
                    type="button"
                    onClick={addCollaborator}
                    className="px-2.5 py-1.5 bg-sky-600 text-white rounded-lg"
                    aria-label="Add collaborator"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {collaborators.length > 0 && (
                  <div className="border border-[var(--nl-border)] rounded-lg divide-y divide-[var(--nl-border)]">
                    {collaborators.map((c) => (
                      <div
                        key={c.email}
                        className="px-3 py-2 flex items-center justify-between"
                      >
                        <span>
                          {c.email} · <span className="text-sky-400">{c.role}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCollaborators((prev) =>
                              prev.filter((item) => item.email !== c.email)
                            )
                          }
                          className="text-slate-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {error && <p className="text-red-400">{error}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white font-medium rounded-lg"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Permissions</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
