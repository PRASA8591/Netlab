import type { CourseMetadataOverride } from '../../services/academyService';
import type { CourseLevel, LanguageCode, Lesson } from '../../types/academy';
import { LEVEL_1_COURSE } from './level1';
import { LEVEL_2_COURSE } from './level2';
import { LEVEL_3_COURSE } from './level3';
import { LEVEL_4_COURSE } from './level4';
import { LEVEL_5_COURSE } from './level5';
import { LEVEL_6_COURSE } from './level6';
import { LEVEL_7_COURSE } from './level7';
import { LEVEL_8_COURSE } from './level8';
import { LEVEL_9_COURSE } from './level9';
import { LEVEL_10_COURSE } from './level10';

export const ACADEMY_COURSES: CourseLevel[] = [
  LEVEL_1_COURSE,
  LEVEL_2_COURSE,
  LEVEL_3_COURSE,
  LEVEL_4_COURSE,
  LEVEL_5_COURSE,
  LEVEL_6_COURSE,
  LEVEL_7_COURSE,
  LEVEL_8_COURSE,
  LEVEL_9_COURSE,
  LEVEL_10_COURSE,
];

export const ALL_LESSONS: Lesson[] = ACADEMY_COURSES.flatMap((c) => c.lessons);

export function applyCourseOverrides(
  courses: CourseLevel[],
  overrides: Record<string, CourseMetadataOverride>
): CourseLevel[] {
  return courses.map((course) => {
    const ov = overrides[course.id];
    if (!ov) return course;
    return {
      ...course,
      published: typeof ov.published === 'boolean' ? ov.published : course.published,
      title: {
        en: ov.titleEn || course.title.en,
        si: ov.titleSi || course.title.si,
      },
    };
  });
}

export function getCourseById(
  courseId: string,
  courses: CourseLevel[] = ACADEMY_COURSES
): CourseLevel | undefined {
  return courses.find((c) => c.id === courseId);
}

export function getLessonById(
  lessonId: string,
  courses: CourseLevel[] = ACADEMY_COURSES
): { course: CourseLevel; lesson: Lesson } | undefined {
  for (const course of courses) {
    const lesson = course.lessons.find((l) => l.id === lessonId);
    if (lesson) return { course, lesson };
  }
  return undefined;
}

export function getAdjacentLessons(
  lessonId: string,
  courses: CourseLevel[] = ACADEMY_COURSES
): { prev?: Lesson; next?: Lesson } {
  const flat = courses.filter((c) => c.published).flatMap((c) => c.lessons);
  const idx = flat.findIndex((l) => l.id === lessonId);
  if (idx === -1) return {};
  return {
    prev: idx > 0 ? flat[idx - 1] : undefined,
    next: idx < flat.length - 1 ? flat[idx + 1] : undefined,
  };
}

export function searchAcademyLessons(
  query: string,
  lang: LanguageCode,
  courses: CourseLevel[] = ACADEMY_COURSES
): Array<{ course: CourseLevel; lesson: Lesson }> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches: Array<{ course: CourseLevel; lesson: Lesson }> = [];
  for (const course of courses) {
    if (!course.published) continue;
    for (const lesson of course.lessons) {
      const hay = [
        lesson.title.en,
        lesson.title.si,
        lesson.intro.en,
        lesson.intro.si,
        lang === 'si' ? lesson.explanationSi : lesson.explanationEn,
        lesson.explanationEn,
        ...lesson.keyTerms.map((t) => `${t.term} ${t.definition.en} ${t.definition.si}`),
      ]
        .join(' ')
        .toLowerCase();
      if (hay.includes(q)) {
        matches.push({ course, lesson });
      }
    }
  }
  return matches;
}
