import type { CourseMetadataOverride } from '../../services/academyService';
import type {
  CourseLevel,
  LanguageCode,
  Lesson,
  ManagedCourseRecord,
  ManagedLessonRecord,
} from '../../types/academy';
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
import { LEVEL_11_COURSE } from './level11';
import { LEVEL_12_COURSE } from './level12';
import { LEVEL_13_COURSE } from './level13';
import { CCTV_1_COURSE } from './cctv1';
import { CCTV_2_COURSE } from './cctv2';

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
  LEVEL_11_COURSE,
  LEVEL_12_COURSE,
  LEVEL_13_COURSE,
  CCTV_1_COURSE,
  CCTV_2_COURSE,
];

export const ALL_LESSONS: Lesson[] = ACADEMY_COURSES.flatMap((c) => c.lessons);

function managedLessonToLesson(ml: ManagedLessonRecord, courseLevel: number, existing?: Lesson): Lesson {
  return {
    id: ml.lessonId,
    courseId: ml.courseId,
    order: ml.order,
    level: courseLevel,
    title: {
      en: ml.titleEn || existing?.title.en || 'Untitled Lesson',
      si: ml.titleSi || existing?.title.si || ml.titleEn || 'මාතෘකාවක් නැති පාඩම',
    },
    objectives: existing?.objectives || [
      { en: 'Understand core lesson concepts', si: 'මූලික පාඩම් සංකල්ප අවබෝධ කර ගන්න' },
      { en: 'Apply configuration in topology labs', si: 'ජාල සැලසුම් තුළ වින්‍යාසය යොදන්න' },
      { en: 'Verify knowledge with assessment', si: 'ඇගයීම මගින් දැනුම තහවුරු කර ගන්න' },
    ],
    intro: {
      en: ml.introEn || existing?.intro.en || '',
      si: ml.introSi || existing?.intro.si || ml.introEn || '',
    },
    explanationEn: ml.explanationEn || existing?.explanationEn || '',
    explanationSi: ml.explanationSi || existing?.explanationSi || ml.explanationEn || '',
    diagramKind: ml.diagramKind || existing?.diagramKind || 'fundamentals-lan',
    diagramCaption: existing?.diagramCaption || {
      en: `${ml.titleEn || 'Lesson'} Architecture Diagram`,
      si: `${ml.titleSi || ml.titleEn || 'පාඩම'} ජාල සැලසුම් සටහන`,
    },
    realWorldExample: {
      en: ml.realWorldEn || existing?.realWorldExample.en || '',
      si: ml.realWorldSi || existing?.realWorldExample.si || ml.realWorldEn || '',
    },
    technicalExample: existing?.technicalExample || {
      en: 'Use PrasaTek CLI or interface inspector to verify addressing and reachability.',
      si: 'IP ලිපින හා සම්බන්ධතාවය පරීක්ෂා කිරීමට PrasaTek CLI භාවිතා කරන්න.',
    },
    practicalDemo: {
      en: ml.practicalExerciseEn || existing?.practicalDemo.en || '',
      si: ml.practicalExerciseSi || existing?.practicalDemo.si || ml.practicalExerciseEn || '',
    },
    ...(ml.commonMistakesEn || existing?.commonMistakes
      ? {
          commonMistakes: {
            en: ml.commonMistakesEn || existing?.commonMistakes?.en || '',
            si:
              ml.commonMistakesSi ||
              existing?.commonMistakes?.si ||
              ml.commonMistakesEn ||
              existing?.commonMistakes?.en ||
              '',
          },
        }
      : {}),
    ...(ml.troubleshootingTipsEn || existing?.troubleshootingTips
      ? {
          troubleshootingTips: {
            en: ml.troubleshootingTipsEn || existing?.troubleshootingTips?.en || '',
            si:
              ml.troubleshootingTipsSi ||
              existing?.troubleshootingTips?.si ||
              ml.troubleshootingTipsEn ||
              existing?.troubleshootingTips?.en ||
              '',
          },
        }
      : {}),
    keyTerms:
      ml.keyTerms && ml.keyTerms.length > 0
        ? ml.keyTerms.map((k) => ({
            term: k.term,
            definition: { en: k.definitionEn, si: k.definitionSi || k.definitionEn },
          }))
        : existing?.keyTerms || [],
    summary: {
      en: ml.summaryEn || existing?.summary.en || '',
      si: ml.summarySi || existing?.summary.si || ml.summaryEn || '',
    },
    knowledgeCheck: existing?.knowledgeCheck || {
      id: `${ml.lessonId}-kc`,
      type: 'true-false',
      prompt: {
        en: 'Review the key terms above before proceeding to the lesson assessment.',
        si: 'පාඩම් ඇගයීමට පෙර ඉහත ප්‍රධාන පද සමාලෝචනය කරන්න.',
      },
      options: [
        { en: 'Ready to continue', si: 'ඉදිරියට යාමට සූදානම්' },
        { en: 'Need another review', si: 'නැවත සමාලෝචනය අවශ්‍යයි' },
      ],
      correctAnswer: 0,
      explanation: {
        en: 'Proceed to the quiz or practical lab below when ready.',
        si: 'සූදානම් වූ පසු පහත ප්‍රශ්නාවලිය වෙත යන්න.',
      },
      points: 10,
    },
    quiz: existing?.quiz || [],
    lab: existing?.lab,
  };
}

export function mergeAcademyCatalog(
  baseCourses: CourseLevel[],
  managedCourses: ManagedCourseRecord[],
  managedLessons: ManagedLessonRecord[],
  includeUnpublished = false
): CourseLevel[] {
  const courseMap = new Map<string, CourseLevel>();

  for (const c of baseCourses) {
    courseMap.set(c.id, { ...c, lessons: [...c.lessons] });
  }

  for (const mc of managedCourses) {
    const existing = courseMap.get(mc.courseId);
    if (existing) {
      courseMap.set(mc.courseId, {
        ...existing,
        level: mc.level || existing.level,
        category: mc.category || existing.category || 'networking',
        title: {
          en: mc.titleEn || existing.title.en,
          si: mc.titleSi || existing.title.si,
        },
        subtitle: {
          en: mc.subtitleEn || existing.subtitle.en,
          si: mc.subtitleSi || existing.subtitle.si,
        },
        description: {
          en: mc.descriptionEn || existing.description.en,
          si: mc.descriptionSi || existing.description.si,
        },
        estimatedHours: mc.estimatedHours || existing.estimatedHours,
        passingScorePercent: mc.passingScorePercent || existing.passingScorePercent,
        published: mc.published,
        prerequisites: mc.prerequisites,
        illustrationKind: mc.illustrationKind || existing.illustrationKind,
        illustrationUrl: mc.illustrationUrl || existing.illustrationUrl,
      });
    } else {
      courseMap.set(mc.courseId, {
        id: mc.courseId,
        level: mc.level || courseMap.size + 1,
        category: mc.category || (mc.courseId.toLowerCase().includes('cctv') ? 'cctv' : 'networking'),
        title: { en: mc.titleEn || mc.courseId, si: mc.titleSi || mc.titleEn || mc.courseId },
        subtitle: {
          en: mc.subtitleEn || 'Custom Academy Module',
          si: mc.subtitleSi || mc.subtitleEn || 'අභිරුචි ඇකඩමි මට්ටම',
        },
        description: {
          en: mc.descriptionEn || '',
          si: mc.descriptionSi || mc.descriptionEn || '',
        },
        estimatedHours: mc.estimatedHours || 2,
        passingScorePercent: mc.passingScorePercent || 70,
        published: mc.published,
        certificateTitle: {
          en: `PrasaTek NetLab — ${mc.titleEn || mc.courseId}`,
          si: `PrasaTek NetLab — ${mc.titleSi || mc.titleEn || mc.courseId}`,
        },
        prerequisites: mc.prerequisites || [],
        illustrationKind: mc.illustrationKind || 'fundamentals-lan',
        illustrationUrl: mc.illustrationUrl,
        lessons: [],
      });
    }
  }

  for (const ml of managedLessons) {
    const parent = courseMap.get(ml.courseId);
    if (!parent) continue;
    const idx = parent.lessons.findIndex((l) => l.id === ml.lessonId);
    if (!ml.published && !includeUnpublished) {
      if (idx >= 0) {
        parent.lessons.splice(idx, 1);
      }
      continue;
    }
    const existing = idx >= 0 ? parent.lessons[idx] : undefined;
    const mergedLesson = managedLessonToLesson(ml, parent.level, existing);
    if (idx >= 0) {
      parent.lessons[idx] = mergedLesson;
    } else {
      parent.lessons.push(mergedLesson);
    }
  }

  return Array.from(courseMap.values())
    .map((c) => ({
      ...c,
      lessons: [...c.lessons].sort((a, b) => a.order - b.order),
    }))
    .sort((a, b) => a.level - b.level);
}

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
