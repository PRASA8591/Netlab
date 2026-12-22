import React, { useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Flame,
  FlaskConical,
  Network,
  NotebookPen,
  Play,
  Search,
  Trophy,
} from 'lucide-react';
import { getLessonById, searchAcademyLessons } from '../../data/curriculum';
import { UI_TRANSLATIONS, pickText } from '../../i18n/translations';
import type { ServerQuizGradeResponse } from '../../services/adminService';
import type {
  CertificateRecord,
  CourseLevel,
  LanguageCode,
  LearningProgress,
  Lesson,
  ManagedQuizRecord,
  QuizAttempt,
} from '../../types/academy';
import { QuizRunner } from './QuizRunner';

interface AcademyHomeProps {
  courses: CourseLevel[];
  lang: LanguageCode;
  uid?: string;
  progress: LearningProgress;
  certificates: CertificateRecord[];
  managedQuizzes?: ManagedQuizRecord[];
  onServerGradeQuiz?: (
    quizId: string,
    answers: Record<string, string | number>
  ) => Promise<ServerQuizGradeResponse>;
  onQuizAttempt?: (attempt: QuizAttempt) => void;
  onOpenLesson: (lessonId: string) => void;
  onLaunchLab: (lesson: Lesson) => void;
  onClaimCertificate: (course: CourseLevel) => void;
  onViewCertificate: (cert: CertificateRecord) => void;
}

export const AcademyHome: React.FC<AcademyHomeProps> = ({
  courses,
  lang,
  uid = 'guest',
  progress,
  certificates,
  managedQuizzes = [],
  onServerGradeQuiz,
  onQuizAttempt,
  onOpenLesson,
  onLaunchLab,
  onClaimCertificate,
  onViewCertificate,
}) => {
  const [activeCourseQuiz, setActiveCourseQuiz] = useState<ManagedQuizRecord | null>(null);
  const t = UI_TRANSLATIONS[lang].academy;
  const [tab, setTab] = useState<'courses' | 'bookmarks' | 'notes' | 'certificates'>('courses');
  const [trackFilter, setTrackFilter] = useState<'all' | 'networking' | 'cctv'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCourseId, setExpandedCourseId] = useState<string>('level-1');

  const publishedCourses = useMemo(
    () => courses.filter((c) => c.published),
    [courses]
  );

  const networkingCoursesCount = useMemo(
    () => publishedCourses.filter((c) => (c.category || 'networking') === 'networking').length,
    [publishedCourses]
  );

  const cctvCoursesCount = useMemo(
    () => publishedCourses.filter((c) => c.category === 'cctv').length,
    [publishedCourses]
  );

  const filteredTrackCourses = useMemo(() => {
    if (trackFilter === 'all') return publishedCourses;
    return publishedCourses.filter((c) => (c.category || 'networking') === trackFilter);
  }, [publishedCourses, trackFilter]);

  const totalLessonsCount = useMemo(
    () => publishedCourses.reduce((acc, c) => acc + c.lessons.length, 0),
    [publishedCourses]
  );

  const totalLabsCount = useMemo(
    () =>
      publishedCourses.reduce(
        (acc, c) => acc + c.lessons.filter((l) => Boolean(l.lab)).length,
        0
      ),
    [publishedCourses]
  );

  const searchResults = useMemo(
    () => searchAcademyLessons(searchQuery, lang, publishedCourses),
    [searchQuery, lang, publishedCourses]
  );

  const bookmarkedLessons = useMemo(
    () =>
      progress.bookmarks
        .map((id) => getLessonById(id, courses))
        .filter((item): item is { course: CourseLevel; lesson: Lesson } => Boolean(item)),
    [progress.bookmarks, courses]
  );

  const noteEntries = useMemo(
    () =>
      Object.entries(progress.notes)
        .filter(([, text]) => text.trim().length > 0)
        .map(([lessonId, text]) => ({
          lessonId,
          text,
          match: getLessonById(lessonId, courses),
        })),
    [progress.notes, courses]
  );

  const resumeLesson = useMemo(() => {
    if (progress.currentLessonId) {
      return getLessonById(progress.currentLessonId, publishedCourses);
    }
    const firstUnfinished = publishedCourses
      .flatMap((c) => c.lessons)
      .find((l) => !progress.completedLessons.includes(l.id));
    return firstUnfinished
      ? getLessonById(firstUnfinished.id, publishedCourses)
      : publishedCourses[0]?.lessons[0]
      ? { course: publishedCourses[0], lesson: publishedCourses[0].lessons[0] }
      : undefined;
  }, [progress.currentLessonId, progress.completedLessons, publishedCourses]);

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Academy Hero Banner */}
        <section className="p-6 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="text-xs font-mono font-semibold text-sky-500">
              {t.heroSubtitle}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--nl-text-primary)] leading-tight">
              {t.heroTitle}
            </h1>
            <p className="text-sm text-[var(--nl-text-secondary)] leading-relaxed">
              {t.heroDesc}
            </p>
          </div>

          {resumeLesson && (
            <button
              type="button"
              onClick={() => onOpenLesson(resumeLesson.lesson.id)}
              className="shrink-0 inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <div className="text-left">
                <div className="text-[11px] opacity-85 font-normal">
                  {progress.currentLessonId
                    ? lang === 'si'
                      ? 'ඉගෙනීම දිගටම කරගෙන යන්න'
                      : 'Continue Learning'
                    : lang === 'si'
                    ? 'පාඨමාලාව අරඹන්න'
                    : 'Start Course'}
                </div>
                <div className="truncate max-w-[220px]">
                  {pickText(resumeLesson.lesson.title, lang)}
                </div>
              </div>
            </button>
          )}
        </section>

        {/* Progress KPI Metrics Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
            <div className="text-xs text-[var(--nl-text-muted)] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-sky-500" />
              <span>{t.lessonsLabel}</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono text-[var(--nl-text-primary)]">
              {progress.completedLessons.length}
              <span className="text-sm font-normal text-[var(--nl-text-muted)]">
                {' '}
                / {totalLessonsCount}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
            <div className="text-xs text-[var(--nl-text-muted)] flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5 text-emerald-500" />
              <span>{t.labsLabel}</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono text-[var(--nl-text-primary)]">
              {progress.completedLabs.length}
              <span className="text-sm font-normal text-[var(--nl-text-muted)]">
                {' '}
                / {totalLabsCount}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
            <div className="text-xs text-[var(--nl-text-muted)] flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>{t.pointsLabel}</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono text-[var(--nl-text-primary)]">
              {progress.totalPoints}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
            <div className="text-xs text-[var(--nl-text-muted)] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              <span>{t.streakLabel}</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono text-[var(--nl-text-primary)]">
              {progress.streakDays || 1}
              <span className="text-xs font-normal text-[var(--nl-text-muted)] ml-1">
                {lang === 'si' ? 'දින' : 'days'}
              </span>
            </div>
          </div>
        </section>

        {/* Navigation Tabs + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-x-auto">
            {[
              { id: 'courses' as const, label: t.allLevels },
              {
                id: 'bookmarks' as const,
                label: `${t.bookmarksTab} (${bookmarkedLessons.length})`,
              },
              { id: 'notes' as const, label: `${t.notesTab} (${noteEntries.length})` },
              {
                id: 'certificates' as const,
                label: `${t.certificatesTab} (${certificates.length})`,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === item.id
                    ? 'bg-sky-600 text-white'
                    : 'text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-80">
            <Search className="w-4 h-4 text-[var(--nl-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchLessons}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Search Results View */}
        {searchQuery.trim().length > 0 && (
          <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--nl-text-muted)]">
              <span>
                {lang === 'si'
                  ? `"${searchQuery}" සඳහා ගැලපෙන පාඩම් ${searchResults.length}`
                  : `${searchResults.length} matching lessons for "${searchQuery}"`}
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-sky-500 hover:underline"
              >
                {lang === 'si' ? 'පැහැදිලි කරන්න' : 'Clear'}
              </button>
            </div>
            {searchResults.length === 0 ? (
              <p className="text-sm text-[var(--nl-text-muted)] py-4 text-center">
                {lang === 'si' ? 'ගැලපෙන පාඩම් කිසිවක් හමු නොවීය.' : 'No matching lessons found.'}
              </p>
            ) : (
              <div className="divide-y divide-[var(--nl-border)]">
                {searchResults.slice(0, 20).map(({ course, lesson }) => (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onOpenLesson(lesson.id)}
                    className="w-full text-left py-3 px-2 hover:bg-[var(--nl-bg-surface-2)] rounded flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-[var(--nl-text-primary)]">
                        {pickText(lesson.title, lang)}
                      </div>
                      <div className="text-xs text-[var(--nl-text-muted)]">
                        {pickText(course.title, lang)}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--nl-text-muted)] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Courses Catalog Tab */}
        {tab === 'courses' && !searchQuery.trim() && (
          <div className="space-y-4">
            {/* Academy Track Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all' as const, label: `${t.allTracks} (${publishedCourses.length})`, icon: BookOpen },
                  { id: 'networking' as const, label: `${t.networkingTrack} (${networkingCoursesCount})`, icon: Network },
                  { id: 'cctv' as const, label: `${t.cctvTrack} (${cctvCoursesCount})`, icon: Camera },
                ]
              ).map((item) => {
                const Icon = item.icon;
                const active = trackFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTrackFilter(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                      active
                        ? item.id === 'cctv'
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-sky-600 text-white border-sky-500'
                        : 'bg-[var(--nl-bg-surface)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:text-[var(--nl-text-primary)] hover:border-sky-500/50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {filteredTrackCourses.map((course) => {
              const completedInCourse = course.lessons.filter((l) =>
                progress.completedLessons.includes(l.id)
              ).length;
              const pct =
                course.lessons.length > 0
                  ? Math.round((completedInCourse / course.lessons.length) * 100)
                  : 0;
              const labsInCourse = course.lessons.filter((l) => Boolean(l.lab));
              const labsCompleted = labsInCourse.filter(
                (l) => l.lab && progress.completedLabs.includes(l.lab.id)
              ).length;
              const courseEligibleForCert =
                completedInCourse === course.lessons.length &&
                labsCompleted === labsInCourse.length;
              const existingCert = certificates.find((c) => c.courseId === course.id);
              const isOpen = expandedCourseId === course.id;

              return (
                <div
                  key={course.id}
                  className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCourseId((prev) => (prev === course.id ? '' : course.id))
                    }
                    className="w-full text-left p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--nl-bg-surface-2)]/60 transition-colors"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div
                        className={`text-xs font-mono font-semibold flex flex-wrap items-center gap-2 ${
                          course.category === 'cctv' ? 'text-emerald-500' : 'text-sky-500'
                        }`}
                      >
                        <span>
                          {course.category === 'cctv' ? 'CCTV Track' : `Level ${course.level}`} ·{' '}
                          {course.lessons.length} {lang === 'si' ? 'පාඩම්' : 'Lessons'} · ~
                          {course.estimatedHours}h
                          {labsInCourse.length > 0 &&
                            ` · ${labsCompleted}/${labsInCourse.length} Labs`}
                        </span>
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-[var(--nl-text-primary)]">
                        {pickText(course.title, lang)}
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--nl-text-secondary)]">
                        {pickText(course.description, lang)}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="w-36 space-y-1">
                        <div className="flex justify-between text-xs font-mono text-[var(--nl-text-muted)]">
                          <span>
                            {completedInCourse}/{course.lessons.length}
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--nl-bg-app)] overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              pct === 100 ? 'bg-emerald-500' : 'bg-sky-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronDown className="w-5 h-5 text-[var(--nl-text-muted)]" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-[var(--nl-text-muted)]" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)]/40 p-4 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {course.lessons.map((lesson) => {
                          const done = progress.completedLessons.includes(lesson.id);
                          const labDone = Boolean(
                            lesson.lab && progress.completedLabs.includes(lesson.lab.id)
                          );
                          return (
                            <div
                              key={lesson.id}
                              className="p-3 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] flex items-center justify-between gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => onOpenLesson(lesson.id)}
                                className="flex-1 text-left min-w-0 flex items-start gap-2.5 group"
                              >
                                <span
                                  className={`w-5 h-5 rounded flex items-center justify-center text-[11px] font-mono shrink-0 mt-0.5 ${
                                    done
                                      ? 'bg-emerald-500/15 text-emerald-500'
                                      : 'bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]'
                                  }`}
                                >
                                  {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : lesson.order}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-sm font-medium text-[var(--nl-text-primary)] group-hover:text-sky-500 truncate">
                                    {pickText(lesson.title, lang)}
                                  </div>
                                  <div className="text-[11px] text-[var(--nl-text-muted)] truncate">
                                    {lesson.quiz.length}{' '}
                                    {lang === 'si' ? 'ප්‍රශ්න' : 'Questions'}
                                    {lesson.lab
                                      ? ` · ${
                                          labDone
                                            ? lang === 'si'
                                              ? 'Lab සත්‍යාපිතයි'
                                              : 'Lab Verified'
                                            : lang === 'si'
                                            ? 'Simulator Lab ඇත'
                                            : 'Has Lab'
                                        }`
                                      : ''}
                                  </div>
                                </div>
                              </button>

                              {lesson.lab && (
                                <button
                                  type="button"
                                  onClick={() => onLaunchLab(lesson)}
                                  className="px-2.5 py-1.5 rounded border border-sky-500/40 text-sky-500 hover:bg-sky-500/10 text-[11px] font-medium shrink-0"
                                >
                                  Lab
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {course.prerequisites && course.prerequisites.length > 0 && (
                        <div className="text-[11px] text-[var(--nl-text-muted)]">
                          {lang === 'si' ? 'පූර්ව අවශ්‍යතා:' : 'Prerequisites:'}{' '}
                          <span className="font-mono">{course.prerequisites.join(', ')}</span>
                        </div>
                      )}

                      {managedQuizzes
                        .filter((mq) => mq.courseId === course.id && !mq.lessonId)
                        .map((mq) => (
                          <div
                            key={mq.quizId}
                            className="p-3 rounded-lg bg-[var(--nl-bg-surface)] border border-sky-500/30 flex items-center justify-between gap-3"
                          >
                            <div className="text-xs">
                              <div className="font-semibold text-[var(--nl-text-primary)]">
                                {lang === 'si' ? mq.titleSi || mq.titleEn : mq.titleEn}
                              </div>
                              <div className="text-[11px] text-[var(--nl-text-muted)]">
                                {mq.questions.length} Questions · {mq.passingScorePercent}% pass
                                {mq.timeLimitMinutes > 0 ? ` · ${mq.timeLimitMinutes} min` : ''}
                              </div>
                            </div>
                            {onServerGradeQuiz && (
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveCourseQuiz((curr) =>
                                    curr?.quizId === mq.quizId ? null : mq
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium shrink-0"
                              >
                                {activeCourseQuiz?.quizId === mq.quizId
                                  ? lang === 'si'
                                    ? 'වසන්න'
                                    : 'Close Quiz'
                                  : lang === 'si'
                                  ? 'ඇගයීම අරඹන්න'
                                  : 'Take Assessment'}
                              </button>
                            )}
                          </div>
                        ))}

                      {activeCourseQuiz &&
                        activeCourseQuiz.courseId === course.id &&
                        onServerGradeQuiz && (
                          <div className="p-4 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                            <QuizRunner
                              key={activeCourseQuiz.quizId}
                              courseId={course.id}
                              uid={uid}
                              questions={activeCourseQuiz.questions}
                              passingScorePercent={activeCourseQuiz.passingScorePercent}
                              timeLimitMinutes={activeCourseQuiz.timeLimitMinutes}
                              managedQuizId={activeCourseQuiz.quizId}
                              onServerGrade={onServerGradeQuiz}
                              onAttemptCompleted={onQuizAttempt}
                              lang={lang}
                            />
                          </div>
                        )}

                      <div className="pt-2 border-t border-[var(--nl-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--nl-text-muted)]">
                          {pickText(course.certificateTitle, lang)}
                        </span>
                        {existingCert ? (
                          <button
                            type="button"
                            onClick={() => onViewCertificate(existingCert)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500/15 text-amber-500 border border-amber-500/40 rounded-lg font-medium"
                          >
                            <Award className="w-3.5 h-3.5" />
                            {lang === 'si' ? 'සහතිකය බලන්න' : 'View Certificate'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!courseEligibleForCert}
                            onClick={() => onClaimCertificate(course)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg font-medium"
                          >
                            <Award className="w-3.5 h-3.5" />
                            {courseEligibleForCert
                              ? t.claimCertificate
                              : lang === 'si'
                              ? 'සියලු පාඩම් හා Labs නිම කළ පසු සහතිකය ලැබේ'
                              : 'Complete all lessons & labs to unlock certificate'}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Bookmarks Tab */}
        {tab === 'bookmarks' && (
          <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
            {bookmarkedLessons.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--nl-text-muted)]">
                <Bookmark className="w-6 h-6 mx-auto mb-2 opacity-60" />
                {lang === 'si'
                  ? 'තවම පාඩම් කිසිවක් Bookmark කර නොමැත.'
                  : 'No bookmarked lessons yet.'}
              </div>
            ) : (
              <div className="divide-y divide-[var(--nl-border)]">
                {bookmarkedLessons.map(({ course, lesson }) => (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onOpenLesson(lesson.id)}
                    className="w-full text-left py-3 px-2 hover:bg-[var(--nl-bg-surface-2)] rounded flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-medium text-[var(--nl-text-primary)]">
                        {pickText(lesson.title, lang)}
                      </div>
                      <div className="text-xs text-[var(--nl-text-muted)]">
                        {pickText(course.title, lang)}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--nl-text-muted)]" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Personal Notes Tab */}
        {tab === 'notes' && (
          <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
            {noteEntries.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--nl-text-muted)]">
                <NotebookPen className="w-6 h-6 mx-auto mb-2 opacity-60" />
                {lang === 'si' ? 'පෞද්ගලික සටහන් කිසිවක් නොමැත.' : 'No study notes saved yet.'}
              </div>
            ) : (
              <div className="space-y-3">
                {noteEntries.map((entry) => (
                  <div
                    key={entry.lessonId}
                    className="p-4 rounded-lg bg-[var(--nl-bg-surface-2)] border border-[var(--nl-border)] space-y-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenLesson(entry.lessonId)}
                      className="text-xs font-semibold text-sky-500 hover:underline"
                    >
                      {entry.match
                        ? pickText(entry.match.lesson.title, lang)
                        : entry.lessonId}
                    </button>
                    <p className="text-sm text-[var(--nl-text-secondary)] whitespace-pre-wrap">
                      {entry.text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Certificates Tab */}
        {tab === 'certificates' && (
          <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-4">
            {certificates.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--nl-text-muted)]">
                <Award className="w-7 h-7 mx-auto mb-2 opacity-60" />
                {lang === 'si'
                  ? 'ඔබ මට්ටමක් සම්පූර්ණ කළ පසු PrasaTek සහතිකපත් මෙහි දිස්වනු ඇත.'
                  : 'Complete any course level and its interactive labs to earn official PrasaTek certificates.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {certificates.map((cert) => (
                  <div
                    key={cert.certId}
                    className="p-4 rounded-xl bg-[var(--nl-bg-surface-2)] border border-sky-500/30 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs font-mono text-sky-500">
                        {cert.verificationCode}
                      </div>
                      <div className="text-sm font-bold text-[var(--nl-text-primary)] truncate">
                        {cert.courseTitle}
                      </div>
                      <div className="text-xs text-[var(--nl-text-muted)]">
                        {new Date(cert.issuedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewCertificate(cert)}
                      className="px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-lg shrink-0"
                    >
                      {lang === 'si' ? 'විවෘත කරන්න' : 'Open'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
