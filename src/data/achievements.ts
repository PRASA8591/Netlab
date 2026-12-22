import type { AchievementBadgeDef, StudentAchievementStats } from '../types/itWorld';

export const ACHIEVEMENT_BADGES: AchievementBadgeDef[] = [
  {
    id: 'first-lesson',
    title: { en: 'First Step', si: 'පළමු පියවර' },
    description: { en: 'Complete your first Academy lesson', si: 'පළමු Academy පාඩම නිම කරන්න' },
    icon: '📘',
    xpBonus: 25,
    check: (s) => s.completedLessons >= 1,
  },
  {
    id: 'ten-lessons',
    title: { en: 'Dedicated Learner', si: 'කැපවූ සිසුවා' },
    description: { en: 'Complete 10 bilingual Academy lessons', si: 'Academy පාඩම් 10ක් නිම කරන්න' },
    icon: '🎓',
    xpBonus: 100,
    check: (s) => s.completedLessons >= 10,
  },
  {
    id: 'course-grad',
    title: { en: 'Course Graduate', si: 'පාඨමාලා උපාධිධාරී' },
    description: { en: 'Finish an entire Academy course level', si: 'සම්පූර්ණ පාඨමාලා මට්ටමක් නිම කරන්න' },
    icon: '🏅',
    xpBonus: 150,
    check: (s) => s.completedCourses >= 1,
  },
  {
    id: 'lab-builder',
    title: { en: 'Hands-On Engineer', si: 'ප්‍රායෝගික ඉංජිනේරු' },
    description: { en: 'Verify 3 interactive Simulator Labs', si: 'Simulator Labs 3ක් සත්‍යාපනය කරන්න' },
    icon: '🧪',
    xpBonus: 150,
    check: (s) => s.completedLabs >= 3,
  },
  {
    id: 'challenger',
    title: { en: 'Problem Solver', si: 'ගැටළු විසඳන්නා' },
    description: { en: 'Pass 3 Network Challenges', si: 'Network Challenges 3ක් සමත් වන්න' },
    icon: '🎯',
    xpBonus: 175,
    check: (s) => s.completedChallenges >= 3,
  },
  {
    id: 'field-tech',
    title: { en: 'Field Technician', si: 'ක්ෂේත්‍ර කාර්මිකයා' },
    description: { en: 'Complete 2 Career Mode customer jobs', si: 'Career Mode පාරිභෝගික රැකියා 2ක් නිම කරන්න' },
    icon: '🧰',
    xpBonus: 200,
    check: (s) => s.completedJobs >= 2,
  },
  {
    id: 'office-architect',
    title: { en: 'IT Architect', si: 'IT සැලසුම්කරු' },
    description: { en: 'Save a Virtual IT Office design project', si: 'Virtual IT Office සැලැස්මක් සුරකින්න' },
    icon: '🏢',
    xpBonus: 120,
    check: (s) => s.savedOfficeProjects >= 1,
  },
  {
    id: 'streak-7',
    title: { en: '7-Day Momentum', si: 'දින 7ක රැල්ල' },
    description: { en: 'Maintain a 7-day learning streak', si: 'දින 7ක අඛණ්ඩ ඉගෙනුම් රැල්ලක් රැක ගන්න' },
    icon: '🔥',
    xpBonus: 150,
    check: (s) => s.streakDays >= 7,
  },
];

export function evaluateUnlockedBadges(stats: StudentAchievementStats) {
  return ACHIEVEMENT_BADGES.filter((b) => b.check(stats));
}

export function isCourseEligibleForCertificate(
  courseLessonIds: string[],
  courseLabIds: string[],
  completedLessonIds: string[],
  completedLabIds: string[]
): { eligible: boolean; missingLessons: number; missingLabs: number } {
  const missingLessons = courseLessonIds.filter((id) => !completedLessonIds.includes(id)).length;
  const missingLabs = courseLabIds.filter((id) => !completedLabIds.includes(id)).length;
  return {
    eligible: courseLessonIds.length > 0 && missingLessons === 0 && missingLabs === 0,
    missingLessons,
    missingLabs,
  };
}
