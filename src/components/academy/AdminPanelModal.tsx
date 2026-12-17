import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Lock, Save, Shield, X } from 'lucide-react';
import { saveCourseOverride, type CourseMetadataOverride } from '../../services/academyService';
import type { CourseLevel, LanguageCode } from '../../types/academy';

interface AdminPanelModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  courses: CourseLevel[];
  overrides: Record<string, CourseMetadataOverride>;
  lang: LanguageCode;
  onSavedOverride: () => Promise<void>;
  onClose: () => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  isAdmin,
  courses,
  overrides,
  lang,
  onSavedOverride,
  onClose,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleEn, setTitleEn] = useState('');
  const [titleSi, setTitleSi] = useState('');
  const [published, setPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const totalLessons = courses.reduce((s, c) => s + c.lessons.length, 0);
  const totalLabs = courses.reduce(
    (s, c) => s + c.lessons.filter((l) => Boolean(l.lab)).length,
    0
  );

  const startEdit = (course: CourseLevel) => {
    const ov = overrides[course.id];
    setEditingId(course.id);
    setTitleEn(ov?.titleEn || course.title.en);
    setTitleSi(ov?.titleSi || course.title.si);
    setPublished(typeof ov?.published === 'boolean' ? ov.published : course.published);
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleSave = async (course: CourseLevel) => {
    if (!isAdmin) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await saveCourseOverride(
        {
          courseId: course.id,
          level: course.level,
          published,
          titleEn: titleEn.trim() || course.title.en,
          titleSi: titleSi.trim() || course.title.si,
        },
        lang
      );
      await onSavedOverride();
      setEditingId(null);
      setStatusMsg(
        lang === 'si'
          ? `"${course.id}" පාඨමාලා වෙනස්කම් Firestore හි සුරැකුණි.`
          : `Course metadata for "${course.id}" saved to Firestore.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Admin write failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl max-h-[88vh] bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--nl-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">
              {lang === 'si'
                ? 'PrasaTek ඇකඩමි පරිපාලක පුවරුව'
                : 'PrasaTek Academy Admin Console'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {!isAdmin ? (
            <div className="p-8 text-center space-y-3">
              <Lock className="w-8 h-8 text-rose-400 mx-auto" />
              <h3 className="text-base font-semibold text-[var(--nl-text-primary)]">
                Admin Authorization Required
              </h3>
              <p className="text-xs text-[var(--nl-text-muted)] max-w-md mx-auto">
                Only accounts possessing a verified Firebase Auth Custom Claim (
                <code>admin: true</code>) may publish or edit Academy course metadata.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[var(--nl-text-muted)]">Levels</div>
                  <div className="text-xl font-bold font-mono text-[var(--nl-text-primary)] mt-1">
                    {courses.length}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[var(--nl-text-muted)]">Bilingual Lessons</div>
                  <div className="text-xl font-bold font-mono text-[var(--nl-text-primary)] mt-1">
                    {totalLessons}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[var(--nl-text-muted)]">Interactive Labs</div>
                  <div className="text-xl font-bold font-mono text-[var(--nl-text-primary)] mt-1">
                    {totalLabs}
                  </div>
                </div>
              </div>

              {statusMsg && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-2.5">
                <h3 className="font-semibold text-[var(--nl-text-primary)] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-sky-400" />
                  <span>Manage Published Course Metadata (/courses/{'{courseId}'})</span>
                </h3>

                {courses.map((course) => {
                  const isEditing = editingId === course.id;
                  return (
                    <div
                      key={course.id}
                      className="p-3.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--nl-text-primary)] truncate">
                            {course.title.en}
                          </div>
                          <div className="text-[11px] text-[var(--nl-text-muted)] truncate">
                            {course.title.si} · {course.lessons.length} lessons ·{' '}
                            {course.published ? 'Published' : 'Hidden'}
                          </div>
                        </div>
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => startEdit(course)}
                            className="px-3 py-1.5 rounded border border-[var(--nl-border)] hover:border-sky-500 text-[var(--nl-text-primary)] font-medium shrink-0"
                          >
                            Edit
                          </button>
                        )}
                      </div>

                      {isEditing && (
                        <div className="pt-2 border-t border-[var(--nl-border)] space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[var(--nl-text-muted)] mb-1">
                                Title (English)
                              </label>
                              <input
                                type="text"
                                value={titleEn}
                                onChange={(e) => setTitleEn(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-[var(--nl-text-primary)]"
                              />
                            </div>
                            <div>
                              <label className="block text-[var(--nl-text-muted)] mb-1">
                                Title (Sinhala)
                              </label>
                              <input
                                type="text"
                                value={titleSi}
                                onChange={(e) => setTitleSi(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-[var(--nl-text-primary)]"
                              />
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <label className="inline-flex items-center gap-2 text-[var(--nl-text-secondary)]">
                              <input
                                type="checkbox"
                                checked={published}
                                onChange={(e) => setPublished(e.target.checked)}
                              />
                              <span>Visible to Students (Published)</span>
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="px-3 py-1.5 text-[var(--nl-text-muted)]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleSave(course)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-md font-medium"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>{saving ? 'Saving...' : 'Save to Firestore'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
