import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  Flame,
  Lock,
  RefreshCw,
  Share2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ACHIEVEMENT_BADGES,
  evaluateUnlockedBadges,
  isCourseEligibleForCertificate,
} from '../../data/achievements';
import { loadLeaderboard, publishLeaderboardEntry } from '../../services/itWorldService';
import type {
  CertificateRecord,
  CourseLevel,
  LanguageCode,
  LearningProgress,
} from '../../types/academy';
import type {
  PublicLeaderboardEntry,
  StudentAchievementStats,
} from '../../types/itWorld';

interface AchievementsViewProps {
  lang: LanguageCode;
  user: User | null;
  displayName: string;
  courses: CourseLevel[];
  learningProgress: LearningProgress;
  certificates: CertificateRecord[];
  completedChallengesCount: number;
  completedJobsCount: number;
  savedOfficeCount: number;
  totalPoints: number;
  onClaimCertificate: (course: CourseLevel) => void;
  onViewCertificate: (cert: CertificateRecord) => void;
  onOpenAuth: () => void;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  lang,
  user,
  displayName,
  courses,
  learningProgress,
  certificates,
  completedChallengesCount,
  completedJobsCount,
  savedOfficeCount,
  totalPoints,
  onClaimCertificate,
  onViewCertificate,
  onOpenAuth,
}) => {
  const [lbMode, setLbMode] = useState<'global' | 'weekly'>('global');
  const [entries, setEntries] = useState<PublicLeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishMessage, setPublishMessage] = useState<string | null>(null);

  const stats: StudentAchievementStats = useMemo(
    () => ({
      completedLessons: learningProgress.completedLessons.length,
      completedCourses: learningProgress.completedCourses.length,
      completedLabs: learningProgress.completedLabs.length,
      completedChallenges: completedChallengesCount,
      completedJobs: completedJobsCount,
      savedOfficeProjects: savedOfficeCount,
      totalPoints,
      streakDays: learningProgress.streakDays || 0,
    }),
    [learningProgress, completedChallengesCount, completedJobsCount, savedOfficeCount, totalPoints]
  );

  const unlockedBadges = useMemo(() => evaluateUnlockedBadges(stats), [stats]);
  const unlockedIds = new Set(unlockedBadges.map((b) => b.id));

  const fetchBoard = async (mode: 'global' | 'weekly') => {
    setLbLoading(true);
    setLbError(null);
    try {
      const rows = await loadLeaderboard(mode, 25);
      setEntries(rows);
    } catch (err) {
      setLbError((err as Error).message || 'Could not load public leaderboard.');
      setEntries([]);
    } finally {
      setLbLoading(false);
    }
  };

  useEffect(() => {
    fetchBoard(lbMode);
  }, [lbMode]);

  const handlePublishScore = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setPublishing(true);
    setPublishMessage(null);
    try {
      await publishLeaderboardEntry({
        uid: user.uid,
        displayName: displayName || 'NetLab Student',
        totalXp: totalPoints,
        weeklyXp: Math.round(totalPoints),
        completedLessons: stats.completedLessons,
        completedChallenges: stats.completedChallenges,
        completedJobs: stats.completedJobs,
        streakDays: stats.streakDays,
        badgeCount: unlockedBadges.length,
        updatedAt: Date.now(),
      });
      setPublishMessage('Your display name and XP (no email/PII) are published to the leaderboard!');
      await fetchBoard(lbMode);
    } catch (err) {
      setPublishMessage(`Publish failed: ${(err as Error).message}`);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)] p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[var(--nl-border)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="w-6 h-6 text-amber-500" />
              <h1 className="text-xl sm:text-2xl font-display font-semibold">
                {lang === 'si' ? 'ප්‍රමුඛ පුවරුව, Badges & සහතික' : 'Leaderboard, Badges & Certificates'}
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[var(--nl-text-muted)] mt-1">
              Opt-in public leaderboard (zero emails/PII), verified achievement badges, and strict
              completion-gated course certificates.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePublishScore}
              disabled={publishing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold"
            >
              <Share2 className="w-3.5 h-3.5" />
              {publishing ? 'Publishing...' : user ? 'Publish My XP (Opt-In)' : 'Sign In to Rank'}
            </button>
          </div>
        </div>

        {publishMessage && (
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs">
            {publishMessage}
          </div>
        )}

        {/* My Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-3.5">
            <div className="text-xs text-[var(--nl-text-muted)]">Total XP</div>
            <div className="text-2xl font-bold mt-0.5 text-amber-500">{totalPoints}</div>
          </div>
          <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-3.5">
            <div className="text-xs text-[var(--nl-text-muted)]">Learning Streak</div>
            <div className="text-2xl font-bold mt-0.5 flex items-center gap-1">
              <Flame className="w-5 h-5 text-orange-500" />
              {stats.streakDays}d
            </div>
          </div>
          <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-3.5">
            <div className="text-xs text-[var(--nl-text-muted)]">Badges Unlocked</div>
            <div className="text-2xl font-bold mt-0.5">
              {unlockedBadges.length}/{ACHIEVEMENT_BADGES.length}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-3.5">
            <div className="text-xs text-[var(--nl-text-muted)]">Challenges &amp; Jobs</div>
            <div className="text-2xl font-bold mt-0.5">
              {stats.completedChallenges + stats.completedJobs}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Leaderboard */}
          <section className="xl:col-span-7 rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Users className="w-4 h-4 text-sky-500" />
                {lbMode === 'global' ? 'Global Leaderboard' : 'Weekly Leaderboard'}
              </h2>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setLbMode('global')}
                    className={`px-2.5 py-1 rounded font-semibold ${
                      lbMode === 'global' ? 'bg-sky-600 text-white' : 'text-[var(--nl-text-muted)]'
                    }`}
                  >
                    Global
                  </button>
                  <button
                    type="button"
                    onClick={() => setLbMode('weekly')}
                    className={`px-2.5 py-1 rounded font-semibold ${
                      lbMode === 'weekly' ? 'bg-sky-600 text-white' : 'text-[var(--nl-text-muted)]'
                    }`}
                  >
                    Weekly
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => fetchBoard(lbMode)}
                  className="p-1.5 rounded border border-[var(--nl-border)] hover:border-sky-500"
                  title="Refresh leaderboard"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${lbLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {lbError ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                {lbError} (Ensure Firestore rules include the opt-in <code>publicLeaderboard</code> collection.)
              </div>
            ) : entries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--nl-border)] p-6 text-center text-xs text-[var(--nl-text-muted)]">
                No opted-in students have published scores yet. Sign in and click{' '}
                <strong>Publish My XP (Opt-In)</strong> to appear first!
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-[var(--nl-text-muted)] border-b border-[var(--nl-border)]">
                    <tr>
                      <th className="text-left py-2">#</th>
                      <th className="text-left py-2">Student</th>
                      <th className="text-right py-2">XP</th>
                      <th className="text-right py-2">Lessons</th>
                      <th className="text-right py-2">Badges</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((row, idx) => (
                      <tr
                        key={row.uid}
                        className={`border-b border-[var(--nl-border)]/50 ${
                          user?.uid === row.uid ? 'bg-sky-500/10 font-semibold' : ''
                        }`}
                      >
                        <td className="py-2 font-mono">{idx + 1}</td>
                        <td className="py-2">{row.displayName}</td>
                        <td className="py-2 text-right font-mono text-amber-500">
                          {lbMode === 'weekly' ? row.weeklyXp : row.totalXp}
                        </td>
                        <td className="py-2 text-right font-mono">{row.completedLessons}</td>
                        <td className="py-2 text-right font-mono">{row.badgeCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Badges */}
          <section className="xl:col-span-5 rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              Achievement Badges
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {ACHIEVEMENT_BADGES.map((badge) => {
                const earned = unlockedIds.has(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`rounded-lg border p-2.5 text-xs space-y-1 ${
                      earned
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : 'border-[var(--nl-border)] bg-[var(--nl-bg-app)] opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg">{badge.icon}</span>
                      <span className="text-[10px] font-mono text-[var(--nl-text-muted)]">
                        +{badge.xpBonus} XP
                      </span>
                    </div>
                    <div className="font-semibold">
                      {lang === 'si' ? badge.title.si : badge.title.en}
                    </div>
                    <div className="text-[11px] text-[var(--nl-text-muted)]">
                      {lang === 'si' ? badge.description.si : badge.description.en}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Certificate Eligibility Gate */}
        <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-500" />
            Course Certificates (Strict Completion Verification)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {courses.map((course) => {
              const lessonIds = course.lessons.map((l) => l.id);
              const labIds = course.lessons.filter((l) => Boolean(l.lab)).map((l) => l.lab!.id);
              const eligibility = isCourseEligibleForCertificate(
                lessonIds,
                labIds,
                learningProgress.completedLessons,
                learningProgress.completedLabs
              );
              const existingCert = certificates.find((c) => c.courseId === course.id);
              return (
                <div
                  key={course.id}
                  className="rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-3 flex flex-col justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold">
                      {lang === 'si' ? course.title.si : course.title.en}
                    </div>
                    <div className="text-[11px] text-[var(--nl-text-muted)] mt-1">
                      {eligibility.eligible
                        ? 'All lessons & labs completed — ready to issue!'
                        : `Remaining: ${eligibility.missingLessons} lesson(s), ${eligibility.missingLabs} lab(s)`}
                    </div>
                  </div>
                  {existingCert ? (
                    <button
                      type="button"
                      onClick={() => onViewCertificate(existingCert)}
                      className="px-3 py-1.5 rounded bg-emerald-600 text-white font-semibold"
                    >
                      View Certificate
                    </button>
                  ) : eligibility.eligible ? (
                    <button
                      type="button"
                      onClick={() => onClaimCertificate(course)}
                      className="px-3 py-1.5 rounded bg-sky-600 text-white font-semibold"
                    >
                      Claim Certificate
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--nl-text-muted)]">
                      <Lock className="w-3 h-3" /> Complete all requirements to unlock
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
