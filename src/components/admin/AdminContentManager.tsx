import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileQuestion,
  Layers,
  Loader2,
  Megaphone,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { LessonDiagram } from '../academy/LessonDiagram';
import { ACADEMY_COURSES } from '../../data/curriculum';
import { AdminConfirmModal, type AdminConfirmConfig } from './AdminConfirmModal';
import {
  deleteAnnouncement,
  deleteManagedCourse,
  deleteManagedLesson,
  deleteManagedQuiz,
  saveAnnouncement,
  saveManagedCourse,
  saveManagedLesson,
  saveManagedQuiz,
} from '../../services/adminService';
import type {
  AnnouncementRecord,
  CourseLevel,
  LabDiagramKind,
  LanguageCode,
  ManagedCourseRecord,
  ManagedLessonRecord,
  ManagedQuizWithKeys,
  PublicQuizQuestion,
  QuizAnswerKeyEntry,
  QuizQuestionType,
} from '../../types/academy';

const DIAGRAM_KINDS: LabDiagramKind[] = [
  'fundamentals-lan',
  'topology-types',
  'osi-layers',
  'tcp-ip-stack',
  'ipv4-binary',
  'subnet-cidr',
  'vlsm-tree',
  'switch-mac-vlan',
  'stp-loop-guard',
  'router-static-ospf',
  'dhcp-dora',
  'dns-http-flow',
  'wireless-ap-wpa2',
  'firewall-acl-nat',
  'enterprise-campus',
];

interface AdminContentManagerProps {
  section: 'courses' | 'lessons' | 'quizzes' | 'announcements';
  user: User;
  isSuperAdmin: boolean;
  lang: LanguageCode;
  courses: CourseLevel[];
  managedCourses: ManagedCourseRecord[];
  managedLessons: ManagedLessonRecord[];
  managedQuizzes: ManagedQuizWithKeys[];
  announcements: AnnouncementRecord[];
  onRefreshContent: () => Promise<void>;
}

export const AdminContentManager: React.FC<AdminContentManagerProps> = ({
  section,
  user,
  isSuperAdmin,
  lang,
  courses,
  managedCourses,
  managedLessons,
  managedQuizzes,
  announcements,
  onRefreshContent,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmConfig, setConfirmConfig] = useState<AdminConfirmConfig | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Course editor state
  const [editingCourse, setEditingCourse] = useState<Omit<ManagedCourseRecord, 'updatedAt'> | null>(
    null
  );

  // Lesson editor & preview state
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || 'level-1');
  const [editingLesson, setEditingLesson] = useState<Omit<ManagedLessonRecord, 'updatedAt'> | null>(
    null
  );
  const [keyTermsText, setKeyTermsText] = useState('');
  const [previewLesson, setPreviewLesson] = useState<Omit<ManagedLessonRecord, 'updatedAt'> | null>(
    null
  );
  const [previewLang, setPreviewLang] = useState<LanguageCode>(lang);

  // Quiz editor state
  const [editingQuiz, setEditingQuiz] = useState<Omit<ManagedQuizWithKeys, 'updatedAt'> | null>(
    null
  );

  // Announcement editor state
  const [editingAnnouncement, setEditingAnnouncement] = useState<{
    id: string;
    titleEn: string;
    titleSi: string;
    bodyEn: string;
    bodySi: string;
    severity: 'info' | 'important' | 'maintenance';
    published: boolean;
    expiresDate: string;
    createdAt?: number;
  } | null>(null);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0],
    [courses, selectedCourseId]
  );

  const clearFeedback = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const builtInCourseIds = useMemo(() => new Set(ACADEMY_COURSES.map((c) => c.id)), []);
  const builtInLessonIds = useMemo(
    () => new Set(ACADEMY_COURSES.flatMap((c) => c.lessons.map((l) => l.id))),
    []
  );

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

  const getLessonMissingFields = (lesson: CourseLevel['lessons'][number]): string[] => {
    const missing: string[] = [];
    if (!lesson.title.en?.trim()) missing.push('EN title');
    if (!lesson.title.si?.trim()) missing.push('SI title');
    if (!lesson.explanationEn?.trim() || lesson.explanationEn.trim().length < 80) missing.push('EN body');
    if (!lesson.explanationSi?.trim() || lesson.explanationSi.trim().length < 60) missing.push('SI body');
    if (!lesson.practicalDemo.en?.trim()) missing.push('exercise');
    if (!lesson.summary.en?.trim()) missing.push('summary');
    if (!lesson.quiz || lesson.quiz.length === 0) missing.push('quiz');
    return missing;
  };

  const incompleteLessonsCount = useMemo(() => {
    if (!selectedCourse) return 0;
    return selectedCourse.lessons.filter((l) => getLessonMissingFields(l).length > 0).length;
  }, [selectedCourse]);

  // ---------- Course Handlers ----------

  const openCourseEditor = (course?: CourseLevel) => {
    clearFeedback();
    if (course) {
      const ov = managedCourses.find((m) => m.courseId === course.id);
      setEditingCourse({
        courseId: course.id,
        level: ov?.level ?? course.level,
        titleEn: ov?.titleEn || course.title.en,
        titleSi: ov?.titleSi || course.title.si,
        subtitleEn: ov?.subtitleEn || course.subtitle.en,
        subtitleSi: ov?.subtitleSi || course.subtitle.si,
        descriptionEn: ov?.descriptionEn || course.description.en,
        descriptionSi: ov?.descriptionSi || course.description.si,
        illustrationKind: ov?.illustrationKind || course.illustrationKind || 'fundamentals-lan',
        illustrationUrl: ov?.illustrationUrl || course.illustrationUrl || '',
        prerequisites: ov?.prerequisites || course.prerequisites || [],
        estimatedHours: ov?.estimatedHours ?? course.estimatedHours,
        passingScorePercent: ov?.passingScorePercent ?? course.passingScorePercent,
        published: ov?.published ?? course.published,
        category: ov?.category || course.category || 'networking',
      });
    } else {
      const nextNum = courses.length + 1;
      setEditingCourse({
        courseId: `custom-level-${Date.now().toString(36)}`,
        level: nextNum,
        titleEn: '',
        titleSi: '',
        subtitleEn: '',
        subtitleSi: '',
        descriptionEn: '',
        descriptionSi: '',
        illustrationKind: 'fundamentals-lan',
        illustrationUrl: '',
        prerequisites: [],
        estimatedHours: 3,
        passingScorePercent: 70,
        published: false,
        category: 'networking',
      });
    }
  };

  const executeSaveCourse = async (draft: Omit<ManagedCourseRecord, 'updatedAt'>) => {
    clearFeedback();
    setBusyId(draft.courseId);
    try {
      await saveManagedCourse(user, draft, lang);
      await onRefreshContent();
      setSuccessMsg(`Saved course "${draft.titleEn || draft.courseId}" to /courses/${draft.courseId}.`);
      setEditingCourse(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save course.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;
    const isBuiltIn = builtInCourseIds.has(editingCourse.courseId);
    const displayName = editingCourse.titleEn || editingCourse.courseId;
    setConfirmConfig({
      variant: 'edit',
      title: 'Confirm Changes',
      message: `Are you sure you want to save these changes to "${displayName}"?`,
      itemName: `${displayName} (courses/${editingCourse.courseId})`,
      warning: isBuiltIn
        ? 'This writes a Firestore metadata override for a built-in course. Original lesson files remain safely preserved in the codebase.'
        : 'This course will be saved to Firestore under /courses and updated in the Academy catalog.',
      confirmLabel: 'Confirm Changes',
      onConfirm: () => executeSaveCourse(editingCourse),
    });
  };

  const executeToggleCoursePublish = async (course: CourseLevel) => {
    clearFeedback();
    setBusyId(course.id);
    try {
      const ov = managedCourses.find((m) => m.courseId === course.id);
      await saveManagedCourse(
        user,
        {
          courseId: course.id,
          level: ov?.level ?? course.level,
          titleEn: ov?.titleEn || course.title.en,
          titleSi: ov?.titleSi || course.title.si,
          subtitleEn: ov?.subtitleEn || course.subtitle.en,
          subtitleSi: ov?.subtitleSi || course.subtitle.si,
          descriptionEn: ov?.descriptionEn || course.description.en,
          descriptionSi: ov?.descriptionSi || course.description.si,
          illustrationKind: ov?.illustrationKind || course.illustrationKind || 'fundamentals-lan',
          illustrationUrl: ov?.illustrationUrl || course.illustrationUrl,
          prerequisites: ov?.prerequisites || course.prerequisites || [],
          estimatedHours: ov?.estimatedHours ?? course.estimatedHours,
          passingScorePercent: ov?.passingScorePercent ?? course.passingScorePercent,
          published: !course.published,
          category: ov?.category || course.category || 'networking',
        },
        lang
      );
      await onRefreshContent();
      setSuccessMsg(
        `Course "${course.title.en}" is now ${!course.published ? 'Published' : 'Unpublished (Draft)'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to toggle publish.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCoursePublish = (course: CourseLevel) => {
    const nextAction = course.published ? 'unpublish' : 'publish';
    setConfirmConfig({
      variant: 'change',
      title: 'Confirm Change',
      message: `Are you sure you want to ${nextAction} "${course.title.en}"?`,
      itemName: `${course.title.en} (${course.id})`,
      warning: course.published
        ? 'Unpublishing hides this course from students immediately without deleting lessons or progress.'
        : 'Publishing makes this course and its published lessons visible to all students.',
      confirmLabel: 'Confirm Change',
      onConfirm: () => executeToggleCoursePublish(course),
    });
  };

  const executeDeleteCustomCourse = async (courseId: string, displayName: string, isBuiltIn: boolean) => {
    clearFeedback();
    setBusyId(courseId);
    try {
      await deleteManagedCourse(user, courseId, lang);
      await onRefreshContent();
      setSuccessMsg(
        isBuiltIn
          ? `Removed Firestore override at courses/${courseId}. Built-in "${displayName}" and its original lessons remain intact and are restored to default.`
          : `Permanently deleted custom course "${displayName}" (courses/${courseId}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete course.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCustomCourse = (course: CourseLevel) => {
    const isBuiltIn = builtInCourseIds.has(course.id);
    setConfirmConfig({
      variant: 'delete',
      title: isBuiltIn ? 'Remove Firestore Override?' : 'Are you sure you want to delete?',
      message: isBuiltIn
        ? `Are you sure you want to remove the Firestore override for "${course.title.en}"? The built-in course and all original lessons will remain safe and revert to default values.`
        : `Are you sure you want to delete "${course.title.en}"? This action may permanently remove this custom course from Firestore.`,
      itemName: `${course.title.en} (courses/${course.id})`,
      warning: isBuiltIn
        ? 'Only the Firestore override document is removed — no built-in lessons or student progress records are deleted.'
        : 'Custom Firestore course metadata will be removed immediately.',
      confirmLabel: isBuiltIn ? 'Remove Override' : 'Confirm Delete',
      onConfirm: () => executeDeleteCustomCourse(course.id, course.title.en, isBuiltIn),
    });
  };

  // ---------- Lesson Handlers ----------

  const openLessonEditor = (course: CourseLevel, lessonId?: string) => {
    clearFeedback();
    const existing = lessonId ? course.lessons.find((l) => l.id === lessonId) : undefined;
    const ml = lessonId ? managedLessons.find((m) => m.lessonId === lessonId) : undefined;
    if (existing || ml) {
      const terms =
        ml?.keyTerms ||
        existing?.keyTerms.map((k) => ({
          term: k.term,
          definitionEn: k.definition.en,
          definitionSi: k.definition.si,
        })) ||
        [];
      setKeyTermsText(
        terms.map((t) => `${t.term} | ${t.definitionEn} | ${t.definitionSi}`).join('\n')
      );
      setEditingLesson({
        lessonId: ml?.lessonId || existing!.id,
        courseId: ml?.courseId || course.id,
        order: ml?.order ?? existing!.order,
        titleEn: ml?.titleEn || existing!.title.en,
        titleSi: ml?.titleSi || existing!.title.si,
        introEn: ml?.introEn || existing!.intro.en,
        introSi: ml?.introSi || existing!.intro.si,
        explanationEn: ml?.explanationEn || existing!.explanationEn,
        explanationSi: ml?.explanationSi || existing!.explanationSi,
        diagramKind: ml?.diagramKind || existing!.diagramKind,
        realWorldEn: ml?.realWorldEn || existing!.realWorldExample.en,
        realWorldSi: ml?.realWorldSi || existing!.realWorldExample.si,
        practicalExerciseEn: ml?.practicalExerciseEn || existing!.practicalDemo.en,
        practicalExerciseSi: ml?.practicalExerciseSi || existing!.practicalDemo.si,
        commonMistakesEn: ml?.commonMistakesEn || existing?.commonMistakes?.en || '',
        commonMistakesSi: ml?.commonMistakesSi || existing?.commonMistakes?.si || '',
        troubleshootingTipsEn: ml?.troubleshootingTipsEn || existing?.troubleshootingTips?.en || '',
        troubleshootingTipsSi: ml?.troubleshootingTipsSi || existing?.troubleshootingTips?.si || '',
        summaryEn: ml?.summaryEn || existing!.summary.en,
        summarySi: ml?.summarySi || existing!.summary.si,
        keyTerms: terms,
        published: ml?.published ?? true,
      });
    } else {
      const nextOrder = course.lessons.length + 1;
      setKeyTermsText('IPv4 | 32-bit network address | බිටු 32 ජාල ලිපිනය');
      setEditingLesson({
        lessonId: `${course.id}-l${nextOrder}-${Date.now().toString(36).slice(-4)}`,
        courseId: course.id,
        order: nextOrder,
        titleEn: '',
        titleSi: '',
        introEn: '',
        introSi: '',
        explanationEn: '',
        explanationSi: '',
        diagramKind: course.illustrationKind || 'fundamentals-lan',
        realWorldEn: '',
        realWorldSi: '',
        practicalExerciseEn: '',
        practicalExerciseSi: '',
        commonMistakesEn: '',
        commonMistakesSi: '',
        troubleshootingTipsEn: '',
        troubleshootingTipsSi: '',
        summaryEn: '',
        summarySi: '',
        keyTerms: [],
        published: true,
      });
    }
  };

  const buildLessonToPreview = (
    course: CourseLevel,
    lesson: CourseLevel['lessons'][number]
  ): Omit<ManagedLessonRecord, 'updatedAt'> => {
    const ml = managedLessons.find((m) => m.lessonId === lesson.id);
    return {
      lessonId: lesson.id,
      courseId: course.id,
      order: lesson.order,
      titleEn: lesson.title.en,
      titleSi: lesson.title.si,
      introEn: lesson.intro.en,
      introSi: lesson.intro.si,
      explanationEn: lesson.explanationEn,
      explanationSi: lesson.explanationSi,
      diagramKind: lesson.diagramKind,
      realWorldEn: lesson.realWorldExample.en,
      realWorldSi: lesson.realWorldExample.si,
      practicalExerciseEn: lesson.practicalDemo.en,
      practicalExerciseSi: lesson.practicalDemo.si,
      commonMistakesEn: lesson.commonMistakes?.en || ml?.commonMistakesEn || '',
      commonMistakesSi: lesson.commonMistakes?.si || ml?.commonMistakesSi || '',
      troubleshootingTipsEn: lesson.troubleshootingTips?.en || ml?.troubleshootingTipsEn || '',
      troubleshootingTipsSi: lesson.troubleshootingTips?.si || ml?.troubleshootingTipsSi || '',
      summaryEn: lesson.summary.en,
      summarySi: lesson.summary.si,
      keyTerms: lesson.keyTerms.map((k) => ({
        term: k.term,
        definitionEn: k.definition.en,
        definitionSi: k.definition.si,
      })),
      published: ml ? ml.published : true,
    };
  };

  const executeSaveLesson = async (draft: Omit<ManagedLessonRecord, 'updatedAt'>, rawTerms: string) => {
    clearFeedback();
    setBusyId(draft.lessonId);
    try {
      const parsedTerms = rawTerms
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [term = '', defEn = '', defSi = ''] = line.split('|').map((s) => s.trim());
          return { term, definitionEn: defEn, definitionSi: defSi || defEn };
        })
        .filter((k) => k.term.length > 0);

      await saveManagedLesson(user, { ...draft, keyTerms: parsedTerms }, lang);
      await onRefreshContent();
      setSuccessMsg(`Saved lesson "${draft.titleEn || draft.lessonId}" to /lessons/${draft.lessonId}.`);
      setEditingLesson(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save lesson.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson) return;
    const displayName = editingLesson.titleEn || editingLesson.lessonId;
    setConfirmConfig({
      variant: 'edit',
      title: 'Confirm Changes',
      message: `Are you sure you want to save these changes to lesson "${displayName}"?`,
      itemName: `${displayName} (lessons/${editingLesson.lessonId})`,
      warning: editingLesson.published
        ? 'This lesson will be published and visible to students immediately.'
        : 'This lesson will be saved as a draft (hidden from students).',
      confirmLabel: 'Confirm Changes',
      onConfirm: () => executeSaveLesson(editingLesson, keyTermsText),
    });
  };

  const executeToggleLessonPublish = async (
    course: CourseLevel,
    lesson: CourseLevel['lessons'][number],
    currentlyPublished: boolean
  ) => {
    clearFeedback();
    setBusyId(lesson.id);
    try {
      const patch = buildLessonToPreview(course, lesson);
      await saveManagedLesson(user, { ...patch, published: !currentlyPublished }, lang);
      await onRefreshContent();
      setSuccessMsg(
        `Lesson "${lesson.title.en}" is now ${!currentlyPublished ? 'Published' : 'Unpublished (Hidden)'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update lesson visibility.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleLessonPublish = (
    course: CourseLevel,
    lesson: CourseLevel['lessons'][number],
    currentlyPublished: boolean
  ) => {
    const actionLabel = currentlyPublished ? 'unpublish' : 'publish';
    setConfirmConfig({
      variant: 'change',
      title: 'Confirm Change',
      message: `Are you sure you want to ${actionLabel} "${lesson.title.en}"?`,
      itemName: `${lesson.title.en} (${lesson.id})`,
      warning: currentlyPublished
        ? 'Existing student progress records remain preserved when a lesson is hidden.'
        : 'Students will immediately be able to view this lesson.',
      confirmLabel: 'Confirm Change',
      onConfirm: () => executeToggleLessonPublish(course, lesson, currentlyPublished),
    });
  };

  const executeMoveLessonOrder = async (course: CourseLevel, idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= course.lessons.length) return;
    const current = course.lessons[idx];
    const swapWith = course.lessons[targetIdx];
    clearFeedback();
    setBusyId(current.id);
    try {
      const currentPatch = buildLessonToPreview(course, current);
      const swapPatch = buildLessonToPreview(course, swapWith);
      await Promise.all([
        saveManagedLesson(user, { ...currentPatch, order: swapWith.order }, lang),
        saveManagedLesson(user, { ...swapPatch, order: current.order }, lang),
      ]);
      await onRefreshContent();
      setSuccessMsg(`Reordered "${current.title.en}" with "${swapWith.title.en}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reorder lessons.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveLessonOrder = (course: CourseLevel, idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= course.lessons.length) return;
    const current = course.lessons[idx];
    const swapWith = course.lessons[targetIdx];
    setConfirmConfig({
      variant: 'change',
      title: 'Confirm Change',
      message: `Are you sure you want to reorder "${current.title.en}" (${dir === -1 ? 'move up' : 'move down'} past "${swapWith.title.en}")?`,
      itemName: `${current.title.en} (#${current.order} ↔ #${swapWith.order})`,
      confirmLabel: 'Confirm Change',
      onConfirm: () => executeMoveLessonOrder(course, idx, dir),
    });
  };

  const executeDeleteLesson = async (lessonId: string, titleEn: string, isBuiltIn: boolean) => {
    clearFeedback();
    setBusyId(lessonId);
    try {
      await deleteManagedLesson(user, lessonId, lang);
      await onRefreshContent();
      setSuccessMsg(
        isBuiltIn
          ? `Removed Firestore override for lesson "${titleEn}" (lessons/${lessonId}). Built-in lesson content is restored.`
          : `Deleted custom Firestore lesson "${titleEn}" (lessons/${lessonId}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete lesson.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLesson = (lesson: CourseLevel['lessons'][number]) => {
    const isBuiltIn = builtInLessonIds.has(lesson.id);
    setConfirmConfig({
      variant: 'delete',
      title: isBuiltIn ? 'Remove Lesson Override?' : 'Are you sure you want to delete?',
      message: isBuiltIn
        ? `Are you sure you want to remove the Firestore override for "${lesson.title.en}"? The original built-in lesson will remain intact.`
        : `Are you sure you want to delete "${lesson.title.en}"? This action may permanently remove this lesson.`,
      itemName: `${lesson.title.en} (lessons/${lesson.id})`,
      confirmLabel: isBuiltIn ? 'Remove Override' : 'Confirm Delete',
      onConfirm: () => executeDeleteLesson(lesson.id, lesson.title.en, isBuiltIn),
    });
  };

  // ---------- Quiz Handlers ----------

  const createBlankQuestion = (): {
    question: PublicQuizQuestion;
    answerKey: QuizAnswerKeyEntry;
  } => {
    const qId = `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    return {
      question: {
        id: qId,
        type: 'mcq',
        prompt: { en: '', si: '' },
        options: [
          { en: 'Option A', si: 'විකල්පය A' },
          { en: 'Option B', si: 'විකල්පය B' },
          { en: 'Option C', si: 'විකල්පය C' },
          { en: 'Option D', si: 'විකල්පය D' },
        ],
        points: 10,
      },
      answerKey: {
        questionId: qId,
        type: 'mcq',
        correctAnswer: 0,
        acceptedAnswers: [],
        explanation: { en: '', si: '' },
        points: 10,
      },
    };
  };

  const openQuizEditor = (quiz?: ManagedQuizWithKeys) => {
    clearFeedback();
    if (quiz) {
      setEditingQuiz({
        quizId: quiz.quizId,
        courseId: quiz.courseId,
        lessonId: quiz.lessonId,
        titleEn: quiz.titleEn,
        titleSi: quiz.titleSi,
        passingScorePercent: quiz.passingScorePercent,
        timeLimitMinutes: quiz.timeLimitMinutes,
        published: quiz.published,
        questions: [...quiz.questions],
        answerKeys: { ...quiz.answerKeys },
      });
    } else {
      const initial = createBlankQuestion();
      setEditingQuiz({
        quizId: `quiz_${Date.now().toString(36)}`,
        courseId: courses[0]?.id || 'level-1',
        lessonId: '',
        titleEn: '',
        titleSi: '',
        passingScorePercent: 70,
        timeLimitMinutes: 15,
        published: true,
        questions: [initial.question],
        answerKeys: { [initial.question.id]: initial.answerKey },
      });
    }
  };

  const executeSaveQuiz = async (draft: Omit<ManagedQuizWithKeys, 'updatedAt'>) => {
    clearFeedback();
    setBusyId(draft.quizId);
    try {
      await saveManagedQuiz(user, draft, lang);
      await onRefreshContent();
      setSuccessMsg(
        `Saved quiz "${draft.titleEn || draft.quizId}" (public prompts in /quizzes, answer keys secured in /quizKeys).`
      );
      setEditingQuiz(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save quiz.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuiz) return;
    const displayName = editingQuiz.titleEn || editingQuiz.quizId;
    setConfirmConfig({
      variant: 'edit',
      title: 'Confirm Changes',
      message: `Are you sure you want to save quiz "${displayName}" and its protected answer keys?`,
      itemName: `${displayName} (${editingQuiz.questions.length} questions)`,
      warning: 'Public prompts are stored in /quizzes; answer keys are stored securely in Admin-only /quizKeys.',
      confirmLabel: 'Confirm Changes',
      onConfirm: () => executeSaveQuiz(editingQuiz),
    });
  };

  const executeDeleteQuiz = async (quizId: string, titleEn: string) => {
    clearFeedback();
    setBusyId(quizId);
    try {
      await deleteManagedQuiz(user, quizId, lang);
      await onRefreshContent();
      setSuccessMsg(`Deleted quiz "${titleEn}" and its answer keys.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete quiz.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteQuiz = (quiz: ManagedQuizWithKeys) => {
    setConfirmConfig({
      variant: 'delete',
      title: 'Are you sure you want to delete?',
      message: `Are you sure you want to delete "${quiz.titleEn || quiz.quizId}"? This action will permanently remove both the quiz and its answer keys.`,
      itemName: `${quiz.titleEn || quiz.quizId} (quizzes/${quiz.quizId})`,
      confirmLabel: 'Confirm Delete',
      onConfirm: () => executeDeleteQuiz(quiz.quizId, quiz.titleEn || quiz.quizId),
    });
  };

  // ---------- Announcement Handlers ----------

  const openAnnouncementEditor = (ann?: AnnouncementRecord) => {
    clearFeedback();
    if (ann) {
      setEditingAnnouncement({
        id: ann.id,
        titleEn: ann.titleEn,
        titleSi: ann.titleSi,
        bodyEn: ann.bodyEn,
        bodySi: ann.bodySi,
        severity: ann.severity,
        published: ann.published,
        expiresDate: ann.expiresAt ? new Date(ann.expiresAt).toISOString().slice(0, 10) : '',
        createdAt: ann.createdAt,
      });
    } else {
      setEditingAnnouncement({
        id: `ann_${Date.now().toString(36)}`,
        titleEn: '',
        titleSi: '',
        bodyEn: '',
        bodySi: '',
        severity: 'info',
        published: true,
        expiresDate: '',
      });
    }
  };

  const executeSaveAnnouncement = async (draft: NonNullable<typeof editingAnnouncement>) => {
    clearFeedback();
    setBusyId(draft.id);
    try {
      const expiresAt = draft.expiresDate
        ? new Date(`${draft.expiresDate}T23:59:59`).getTime()
        : null;
      await saveAnnouncement(
        user,
        {
          id: draft.id,
          titleEn: draft.titleEn,
          titleSi: draft.titleSi,
          bodyEn: draft.bodyEn,
          bodySi: draft.bodySi,
          severity: draft.severity,
          published: draft.published,
          expiresAt,
          createdAt: draft.createdAt,
        },
        lang
      );
      await onRefreshContent();
      setSuccessMsg(`Saved announcement "${draft.titleEn || draft.id}".`);
      setEditingAnnouncement(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save announcement.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnnouncement) return;
    const displayName = editingAnnouncement.titleEn || editingAnnouncement.id;
    setConfirmConfig({
      variant: 'apply',
      title: 'Confirm Action',
      message: `Are you sure you want to save and apply announcement "${displayName}"?`,
      itemName: `${displayName} (${editingAnnouncement.severity} · ${editingAnnouncement.published ? 'Published' : 'Draft'})`,
      confirmLabel: 'Confirm',
      onConfirm: () => executeSaveAnnouncement(editingAnnouncement),
    });
  };

  const executeDeleteAnnouncement = async (ann: AnnouncementRecord) => {
    clearFeedback();
    setBusyId(ann.id);
    try {
      await deleteAnnouncement(user, ann.id, lang);
      await onRefreshContent();
      setSuccessMsg(`Deleted announcement "${ann.titleEn || ann.id}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete announcement.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAnnouncement = (ann: AnnouncementRecord) => {
    setConfirmConfig({
      variant: 'delete',
      title: 'Are you sure you want to delete?',
      message: `Are you sure you want to delete "${ann.titleEn || ann.id}"? This action may permanently remove this announcement.`,
      itemName: `${ann.titleEn || ann.id} (announcements/${ann.id})`,
      confirmLabel: 'Confirm Delete',
      onConfirm: () => executeDeleteAnnouncement(ann),
    });
  };

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="p-3 rounded-lg border border-red-300 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-800 dark:text-red-200">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* COURSE MANAGEMENT */}
      {section === 'courses' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[var(--nl-text-primary)]">
                Course Management
              </h2>
              <p className="text-xs text-[var(--nl-text-muted)]">
                Manage the 10 bilingual curriculum levels or create custom PrasaTek Academy courses.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCourseEditor()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Course
            </button>
          </div>

          {editingCourse && (
            <form
              onSubmit={handleSaveCourse}
              className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-sky-500/40 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--nl-text-primary)] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-sky-400" />
                  Course Editor — {editingCourse.courseId}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="text-xs text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Course ID</label>
                  <input
                    type="text"
                    required
                    value={editingCourse.courseId}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, courseId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Level Order</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    required
                    value={editingCourse.level}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, level: Number(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">SVG Illustration</label>
                  <select
                    value={editingCourse.illustrationKind}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        illustrationKind: e.target.value as LabDiagramKind,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  >
                    {DIAGRAM_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Academy Track</label>
                  <select
                    value={editingCourse.category || 'networking'}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        category: e.target.value as 'networking' | 'cctv',
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  >
                    <option value="networking">Networking Track</option>
                    <option value="cctv">CCTV Academy</option>
                  </select>
                </div>
                <div className="md:col-span-1">
                  <label className="block text-[var(--nl-text-muted)] mb-1">Title (English)</label>
                  <input
                    type="text"
                    required
                    value={editingCourse.titleEn}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, titleEn: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Title (Sinhala)</label>
                  <input
                    type="text"
                    value={editingCourse.titleSi}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, titleSi: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">
                    Estimated Hours / Pass %
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={editingCourse.estimatedHours}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          estimatedHours: Number(e.target.value) || 1,
                        })
                      }
                      className="w-1/2 px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                    />
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={editingCourse.passingScorePercent}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          passingScorePercent: Number(e.target.value) || 70,
                        })
                      }
                      className="w-1/2 px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                    />
                  </div>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[var(--nl-text-muted)] mb-1">
                    Description (English)
                  </label>
                  <textarea
                    rows={2}
                    value={editingCourse.descriptionEn}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, descriptionEn: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[var(--nl-text-muted)] mb-1">
                    Description (Sinhala)
                  </label>
                  <textarea
                    rows={2}
                    value={editingCourse.descriptionSi}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, descriptionSi: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[var(--nl-text-muted)] mb-1">
                    Prerequisites (comma-separated course IDs)
                  </label>
                  <input
                    type="text"
                    value={editingCourse.prerequisites.join(', ')}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        prerequisites: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="level-1, level-2"
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingCourse.published}
                      onChange={(e) =>
                        setEditingCourse({ ...editingCourse, published: e.target.checked })
                      }
                    />
                    <span className="font-medium text-[var(--nl-text-primary)]">
                      Published to Students
                    </span>
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={busyId === editingCourse.courseId}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
                >
                  {busyId === editingCourse.courseId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Save Course
                </button>
              </div>
            </form>
          )}

          <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]">
                    <th className="py-3 px-4">Level</th>
                    <th className="py-3 px-4">Course Title (EN / SI)</th>
                    <th className="py-3 px-4 text-right">Lessons</th>
                    <th className="py-3 px-4 text-right">Pass %</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--nl-border)]">
                  {courses.map((c) => {
                    const hasOverride = managedCourses.some((m) => m.courseId === c.id);
                    return (
                      <tr key={c.id} className="hover:bg-slate-500/5">
                        <td className="py-3 px-4 font-mono tabular-nums text-[var(--nl-text-muted)]">
                          L{c.level}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[var(--nl-text-primary)]">
                            {c.title.en}
                          </div>
                          <div className="text-[11px] text-[var(--nl-text-muted)]">{c.title.si}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {c.lessons.length}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {c.passingScorePercent}%
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={c.published ? 'text-emerald-400' : 'text-amber-400'}>
                            {c.published ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openCourseEditor(c)}
                              className="px-2.5 py-1 rounded border border-[var(--nl-border)] hover:border-sky-500 text-[var(--nl-text-primary)]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => handleToggleCoursePublish(c)}
                              className="p-1.5 rounded border border-[var(--nl-border)] hover:border-sky-500 text-[var(--nl-text-muted)]"
                              title={c.published ? 'Unpublish' : 'Publish'}
                            >
                              {c.published ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {hasOverride && (
                              <button
                                type="button"
                                disabled={busyId === c.id}
                                onClick={() => handleDeleteCustomCourse(c)}
                                className="p-1.5 rounded border border-[var(--nl-border)] hover:border-red-500 text-red-400"
                                title={
                                  builtInCourseIds.has(c.id)
                                    ? 'Remove Firestore override (built-in course stays safe)'
                                    : 'Delete custom Firestore course'
                                }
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
        </div>
      )}

      {/* LESSON MANAGEMENT */}
      {section === 'lessons' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[var(--nl-text-primary)]">
                Lesson Management
              </h2>
              <p className="text-xs text-[var(--nl-text-muted)]">
                Edit bilingual English/Sinhala explanations, diagrams, exercises, and lesson order.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedCourse?.id || ''}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    L{c.level} · {c.title.en}
                  </option>
                ))}
              </select>
              {selectedCourse && (
                <button
                  type="button"
                  onClick={() => openLessonEditor(selectedCourse)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Lesson
                </button>
              )}
            </div>
          </div>

          {editingLesson && (
            <form
              onSubmit={handleSaveLesson}
              className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-sky-500/40 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--nl-text-primary)] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-sky-400" />
                  Lesson Editor — {editingLesson.lessonId}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingLesson(null)}
                  className="text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Course</label>
                  <select
                    value={editingLesson.courseId}
                    onChange={(e) =>
                      setEditingLesson({ ...editingLesson, courseId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        L{c.level} · {c.title.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Order</label>
                  <input
                    type="number"
                    min={1}
                    value={editingLesson.order}
                    onChange={(e) =>
                      setEditingLesson({ ...editingLesson, order: Number(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">
                    Visual SVG Diagram
                  </label>
                  <select
                    value={editingLesson.diagramKind}
                    onChange={(e) =>
                      setEditingLesson({
                        ...editingLesson,
                        diagramKind: e.target.value as LabDiagramKind,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  >
                    {DIAGRAM_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Title (English)</label>
                  <input
                    type="text"
                    required
                    value={editingLesson.titleEn}
                    onChange={(e) =>
                      setEditingLesson({ ...editingLesson, titleEn: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Title (Sinhala)</label>
                  <input
                    type="text"
                    value={editingLesson.titleSi}
                    onChange={(e) =>
                      setEditingLesson({ ...editingLesson, titleSi: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingLesson.published}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, published: e.target.checked })
                      }
                    />
                    <span className="font-medium">Published</span>
                  </label>
                </div>
                <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Introduction (EN)
                    </label>
                    <textarea
                      rows={2}
                      value={editingLesson.introEn}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, introEn: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Introduction (SI)
                    </label>
                    <textarea
                      rows={2}
                      value={editingLesson.introSi}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, introSi: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Detailed Explanation (EN)
                    </label>
                    <textarea
                      rows={4}
                      value={editingLesson.explanationEn}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, explanationEn: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Detailed Explanation (SI)
                    </label>
                    <textarea
                      rows={4}
                      value={editingLesson.explanationSi}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, explanationSi: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Practical Exercise / Walkthrough (EN)
                    </label>
                    <textarea
                      rows={2}
                      value={editingLesson.practicalExerciseEn}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, practicalExerciseEn: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Practical Exercise / Walkthrough (SI)
                    </label>
                    <textarea
                      rows={2}
                      value={editingLesson.practicalExerciseSi}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, practicalExerciseSi: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Common Mistakes (EN)
                    </label>
                    <textarea
                      rows={2}
                      value={editingLesson.commonMistakesEn || ''}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, commonMistakesEn: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Common Mistakes (SI)
                    </label>
                    <textarea
                      rows={2}
                      value={editingLesson.commonMistakesSi || ''}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, commonMistakesSi: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Troubleshooting Tips (EN)
                    </label>
                    <textarea
                      rows={2}
                      value={editingLesson.troubleshootingTipsEn || ''}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, troubleshootingTipsEn: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">
                      Troubleshooting Tips (SI)
                    </label>
                    <textarea
                      rows={2}
                      value={editingLesson.troubleshootingTipsSi || ''}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, troubleshootingTipsSi: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">Summary (EN)</label>
                    <input
                      type="text"
                      value={editingLesson.summaryEn}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, summaryEn: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">Summary (SI)</label>
                    <input
                      type="text"
                      value={editingLesson.summarySi}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, summarySi: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                    />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[var(--nl-text-muted)] mb-1">
                    Key Terms (one per line: term | English definition | Sinhala definition)
                  </label>
                  <textarea
                    rows={3}
                    value={keyTermsText}
                    onChange={(e) => setKeyTermsText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                  />
                </div>
                <div>
                  <div className="text-[var(--nl-text-muted)] mb-1">Diagram Preview</div>
                  <div className="p-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] max-h-36 overflow-hidden">
                    <LessonDiagram kind={editingLesson.diagramKind} lang={lang} />
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewLang(lang);
                    setPreviewLesson({
                      ...editingLesson,
                      keyTerms: keyTermsText
                        .split('\n')
                        .map((line) => line.trim())
                        .filter(Boolean)
                        .map((line) => {
                          const [term = '', defEn = '', defSi = ''] = line.split('|').map((s) => s.trim());
                          return { term, definitionEn: defEn, definitionSi: defSi || defEn };
                        })
                        .filter((k) => k.term.length > 0),
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] hover:border-sky-500 text-[var(--nl-text-primary)] font-medium"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview Lesson
                </button>
                <button
                  type="submit"
                  disabled={busyId === editingLesson.lessonId}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
                >
                  {busyId === editingLesson.lessonId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Save Lesson
                </button>
              </div>
            </form>
          )}

          {selectedCourse && incompleteLessonsCount > 0 && (
            <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                Audit notice: <strong>{incompleteLessonsCount}</strong> lesson(s) in this course are missing required bilingual fields or quiz items.
              </span>
            </div>
          )}

          {selectedCourse && (
            <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]">
                      <th className="py-3 px-4">#</th>
                      <th className="py-3 px-4">Lesson Title (EN / SI)</th>
                      <th className="py-3 px-4">Diagram</th>
                      <th className="py-3 px-4">Audit</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--nl-border)]">
                    {selectedCourse.lessons.map((l, idx) => {
                      const override = managedLessons.find((m) => m.lessonId === l.id);
                      const isPublished = override ? override.published : true;
                      const missingFields = getLessonMissingFields(l);
                      return (
                        <tr key={l.id} className="hover:bg-slate-500/5">
                          <td className="py-3 px-4 font-mono tabular-nums text-[var(--nl-text-muted)]">
                            {l.order}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-[var(--nl-text-primary)]">
                              {l.title.en}
                            </div>
                            <div className="text-[11px] text-[var(--nl-text-muted)]">{l.title.si}</div>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[var(--nl-text-muted)]">
                            {l.diagramKind}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {missingFields.length === 0 ? (
                              <span className="text-emerald-500 font-medium">Complete</span>
                            ) : (
                              <span
                                className="text-amber-500 font-medium"
                                title={`Missing: ${missingFields.join(', ')}`}
                              >
                                Missing {missingFields.length}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className={!isPublished ? 'text-amber-400' : 'text-emerald-400'}>
                              {!isPublished ? 'Hidden' : 'Published'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewLang(lang);
                                  setPreviewLesson(buildLessonToPreview(selectedCourse, l));
                                }}
                                className="p-1.5 rounded border border-[var(--nl-border)] hover:border-sky-500 text-[var(--nl-text-muted)]"
                                title="Preview Lesson"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0 || busyId === l.id}
                                onClick={() => handleMoveLessonOrder(selectedCourse, idx, -1)}
                                className="p-1.5 rounded border border-[var(--nl-border)] disabled:opacity-30"
                                title="Move Up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  idx === selectedCourse.lessons.length - 1 || busyId === l.id
                                }
                                onClick={() => handleMoveLessonOrder(selectedCourse, idx, 1)}
                                className="p-1.5 rounded border border-[var(--nl-border)] disabled:opacity-30"
                                title="Move Down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busyId === l.id}
                                onClick={() =>
                                  handleToggleLessonPublish(selectedCourse, l, isPublished)
                                }
                                className="p-1.5 rounded border border-[var(--nl-border)] hover:border-amber-500 text-[var(--nl-text-muted)]"
                                title={isPublished ? 'Unpublish Lesson' : 'Publish Lesson'}
                              >
                                {isPublished ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openLessonEditor(selectedCourse, l.id)}
                                className="px-2.5 py-1 rounded border border-[var(--nl-border)] hover:border-sky-500 text-[var(--nl-text-primary)]"
                              >
                                Edit
                              </button>
                              {override && (
                                <button
                                  type="button"
                                  disabled={busyId === l.id}
                                  onClick={() => handleDeleteLesson(l)}
                                  className="p-1.5 rounded border border-[var(--nl-border)] hover:border-red-500 text-red-400"
                                  title={
                                    builtInLessonIds.has(l.id)
                                      ? 'Remove Firestore override (built-in lesson stays safe)'
                                      : 'Delete Firestore lesson'
                                  }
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
          )}
        </div>
      )}

      {/* QUIZ MANAGEMENT */}
      {section === 'quizzes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[var(--nl-text-primary)]">
                Quiz & Assessment Management
              </h2>
              <p className="text-xs text-[var(--nl-text-muted)]">
                Public questions live in <code className="font-mono">/quizzes</code> while correct
                answers live securely in Admin-only <code className="font-mono">/quizKeys</code> and
                are graded server-side.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openQuizEditor()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Server-Graded Quiz
            </button>
          </div>

          {editingQuiz && (
            <form
              onSubmit={handleSaveQuiz}
              className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-sky-500/40 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--nl-text-primary)] flex items-center gap-2">
                  <FileQuestion className="w-4 h-4 text-sky-400" />
                  Quiz Builder — {editingQuiz.quizId}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingQuiz(null)}
                  className="text-[var(--nl-text-muted)]"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Course</label>
                  <select
                    value={editingQuiz.courseId}
                    onChange={(e) =>
                      setEditingQuiz({ ...editingQuiz, courseId: e.target.value, lessonId: '' })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        L{c.level} · {c.title.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">
                    Attach to Lesson (Optional)
                  </label>
                  <select
                    value={editingQuiz.lessonId || ''}
                    onChange={(e) =>
                      setEditingQuiz({ ...editingQuiz, lessonId: e.target.value || undefined })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  >
                    <option value="">Course-level Assessment</option>
                    {(courses.find((c) => c.id === editingQuiz.courseId)?.lessons || []).map(
                      (l) => (
                        <option key={l.id} value={l.id}>
                          {l.order}. {l.title.en}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="flex gap-2">
                  <div className="w-1/2">
                    <label className="block text-[var(--nl-text-muted)] mb-1">Pass %</label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={editingQuiz.passingScorePercent}
                      onChange={(e) =>
                        setEditingQuiz({
                          ...editingQuiz,
                          passingScorePercent: Number(e.target.value) || 70,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                    />
                  </div>
                  <div className="w-1/2">
                    <label className="block text-[var(--nl-text-muted)] mb-1">Minutes (0=∞)</label>
                    <input
                      type="number"
                      min={0}
                      max={180}
                      value={editingQuiz.timeLimitMinutes}
                      onChange={(e) =>
                        setEditingQuiz({
                          ...editingQuiz,
                          timeLimitMinutes: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Title (English)</label>
                  <input
                    type="text"
                    required
                    value={editingQuiz.titleEn}
                    onChange={(e) => setEditingQuiz({ ...editingQuiz, titleEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Title (Sinhala)</label>
                  <input
                    type="text"
                    value={editingQuiz.titleSi}
                    onChange={(e) => setEditingQuiz({ ...editingQuiz, titleSi: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingQuiz.published}
                      onChange={(e) =>
                        setEditingQuiz({ ...editingQuiz, published: e.target.checked })
                      }
                    />
                    <span className="font-medium">Published</span>
                  </label>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[var(--nl-border)]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--nl-text-primary)]">
                    Questions ({editingQuiz.questions.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = createBlankQuestion();
                      setEditingQuiz({
                        ...editingQuiz,
                        questions: [...editingQuiz.questions, next.question],
                        answerKeys: {
                          ...editingQuiz.answerKeys,
                          [next.question.id]: next.answerKey,
                        },
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sky-500/40 text-sky-400 hover:bg-sky-500/10"
                  >
                    <Plus className="w-3 h-3" /> Add Question
                  </button>
                </div>

                {editingQuiz.questions.map((q, qIdx) => {
                  const key = editingQuiz.answerKeys[q.id] || {
                    questionId: q.id,
                    type: q.type,
                    correctAnswer: 0,
                    acceptedAnswers: [],
                    explanation: { en: '', si: '' },
                    points: q.points || 10,
                  };

                  const updateQ = (patch: Partial<PublicQuizQuestion>) => {
                    setEditingQuiz({
                      ...editingQuiz,
                      questions: editingQuiz.questions.map((item) =>
                        item.id === q.id ? { ...item, ...patch } : item
                      ),
                    });
                  };
                  const updateKey = (patch: Partial<QuizAnswerKeyEntry>) => {
                    setEditingQuiz({
                      ...editingQuiz,
                      answerKeys: {
                        ...editingQuiz.answerKeys,
                        [q.id]: { ...key, ...patch },
                      },
                    });
                  };

                  return (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-sky-400">
                          Question #{qIdx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            value={q.type}
                            onChange={(e) => {
                              const nextType = e.target.value as QuizQuestionType;
                              updateQ({
                                type: nextType,
                                options:
                                  nextType === 'true-false'
                                    ? [
                                        { en: 'True', si: 'සත්‍යයි' },
                                        { en: 'False', si: 'අසත්‍යයි' },
                                      ]
                                    : nextType === 'mcq'
                                    ? q.options || [
                                        { en: 'Option A', si: 'විකල්පය A' },
                                        { en: 'Option B', si: 'විකල්පය B' },
                                      ]
                                    : undefined,
                              });
                              updateKey({
                                type: nextType,
                                correctAnswer:
                                  nextType === 'mcq' || nextType === 'true-false' ? 0 : '',
                              });
                            }}
                            className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                          >
                            <option value="mcq">Multiple Choice</option>
                            <option value="true-false">True / False</option>
                            <option value="subnetting">Subnetting Exercise</option>
                            <option value="ip-addressing">IP Addressing</option>
                            <option value="fill-blank">Fill in the Blank</option>
                          </select>
                          <input
                            type="number"
                            min={1}
                            value={q.points}
                            onChange={(e) => {
                              const pts = Number(e.target.value) || 10;
                              updateQ({ points: pts });
                              updateKey({ points: pts });
                            }}
                            className="w-16 px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono"
                            title="Points"
                          />
                          {editingQuiz.questions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const restKeys = { ...editingQuiz.answerKeys };
                                delete restKeys[q.id];
                                setEditingQuiz({
                                  ...editingQuiz,
                                  questions: editingQuiz.questions.filter((item) => item.id !== q.id),
                                  answerKeys: restKeys,
                                });
                              }}
                              className="p-1 text-red-400 hover:bg-red-500/10 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Question Prompt (English)"
                          value={q.prompt.en}
                          onChange={(e) =>
                            updateQ({ prompt: { ...q.prompt, en: e.target.value } })
                          }
                          className="px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                        />
                        <input
                          type="text"
                          placeholder="Question Prompt (Sinhala)"
                          value={q.prompt.si}
                          onChange={(e) =>
                            updateQ({ prompt: { ...q.prompt, si: e.target.value } })
                          }
                          className="px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                        />
                      </div>

                      {(q.type === 'mcq' || q.type === 'true-false') && q.options ? (
                        <div className="space-y-1.5">
                          {q.options.map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct-${q.id}`}
                                checked={Number(key.correctAnswer) === optIdx}
                                onChange={() => updateKey({ correctAnswer: optIdx })}
                                title="Mark as correct answer"
                              />
                              <input
                                type="text"
                                value={opt.en}
                                onChange={(e) => {
                                  const nextOpts = [...(q.options || [])];
                                  nextOpts[optIdx] = { ...opt, en: e.target.value };
                                  updateQ({ options: nextOpts });
                                }}
                                placeholder={`Option ${optIdx + 1} (EN)`}
                                className="flex-1 px-2.5 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                              />
                              <input
                                type="text"
                                value={opt.si}
                                onChange={(e) => {
                                  const nextOpts = [...(q.options || [])];
                                  nextOpts[optIdx] = { ...opt, si: e.target.value };
                                  updateQ({ options: nextOpts });
                                }}
                                placeholder={`Option ${optIdx + 1} (SI)`}
                                className="flex-1 px-2.5 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            placeholder="Expected Answer (e.g., 192.168.10.0/26)"
                            value={String(key.correctAnswer || '')}
                            onChange={(e) =>
                              updateKey({
                                correctAnswer: e.target.value,
                                acceptedAnswers: e.target.value ? [e.target.value] : [],
                              })
                            }
                            className="px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono"
                          />
                          <input
                            type="text"
                            placeholder="Explanation after submit (EN)"
                            value={key.explanation.en}
                            onChange={(e) =>
                              updateKey({
                                explanation: { ...key.explanation, en: e.target.value },
                              })
                            }
                            className="px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busyId === editingQuiz.quizId}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
                >
                  {busyId === editingQuiz.quizId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Save Quiz & Keys
                </button>
              </div>
            </form>
          )}

          <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl overflow-hidden">
            {managedQuizzes.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--nl-text-muted)]">
                No custom Firestore quizzes created yet. Built-in 90 lesson quizzes remain active;
                create server-graded quizzes here anytime.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]">
                      <th className="py-3 px-4">Quiz Title</th>
                      <th className="py-3 px-4">Target Course / Lesson</th>
                      <th className="py-3 px-4 text-right">Questions</th>
                      <th className="py-3 px-4 text-right">Pass / Time</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--nl-border)]">
                    {managedQuizzes.map((qz) => (
                      <tr key={qz.quizId} className="hover:bg-slate-500/5">
                        <td className="py-3 px-4 font-medium text-[var(--nl-text-primary)]">
                          {qz.titleEn}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-[var(--nl-text-muted)]">
                          {qz.courseId}
                          {qz.lessonId ? ` · ${qz.lessonId}` : ' · Course Exam'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {qz.questions.length}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {qz.passingScorePercent}% ·{' '}
                          {qz.timeLimitMinutes > 0 ? `${qz.timeLimitMinutes}m` : 'Untimed'}
                        </td>
                        <td className="py-3 px-4">
                          <span className={qz.published ? 'text-emerald-400' : 'text-amber-400'}>
                            {qz.published ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openQuizEditor(qz)}
                              className="px-2.5 py-1 rounded border border-[var(--nl-border)] hover:border-sky-500"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyId === qz.quizId}
                              onClick={() => handleDeleteQuiz(qz)}
                              className="p-1.5 rounded border border-[var(--nl-border)] hover:border-red-500 text-red-400"
                              title="Delete quiz and answer keys"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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

      {/* ANNOUNCEMENTS */}
      {section === 'announcements' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[var(--nl-text-primary)]">
                Platform Announcements
              </h2>
              <p className="text-xs text-[var(--nl-text-muted)]">
                Publish notices, new course releases, or maintenance alerts directly to the Student
                Dashboard.
              </p>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => openAnnouncementEditor()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                New Announcement
              </button>
            )}
          </div>

          {!isSuperAdmin && (
            <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
              Read-only view: publishing or editing platform-wide announcements requires the Super
              Admin claim.
            </div>
          )}

          {editingAnnouncement && isSuperAdmin && (
            <form
              onSubmit={handleSaveAnnouncement}
              className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-sky-500/40 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-sky-400" />
                  Announcement Composer
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingAnnouncement(null)}
                  className="text-[var(--nl-text-muted)]"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Title (English)"
                  value={editingAnnouncement.titleEn}
                  onChange={(e) =>
                    setEditingAnnouncement({ ...editingAnnouncement, titleEn: e.target.value })
                  }
                  className="px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                />
                <input
                  type="text"
                  placeholder="Title (Sinhala)"
                  value={editingAnnouncement.titleSi}
                  onChange={(e) =>
                    setEditingAnnouncement({ ...editingAnnouncement, titleSi: e.target.value })
                  }
                  className="px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Message (English)"
                  value={editingAnnouncement.bodyEn}
                  onChange={(e) =>
                    setEditingAnnouncement({ ...editingAnnouncement, bodyEn: e.target.value })
                  }
                  className="px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                />
                <textarea
                  rows={2}
                  placeholder="Message (Sinhala)"
                  value={editingAnnouncement.bodySi}
                  onChange={(e) =>
                    setEditingAnnouncement({ ...editingAnnouncement, bodySi: e.target.value })
                  }
                  className="px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                />
                <div className="flex items-center gap-3">
                  <select
                    value={editingAnnouncement.severity}
                    onChange={(e) =>
                      setEditingAnnouncement({
                        ...editingAnnouncement,
                        severity: e.target.value as 'info' | 'important' | 'maintenance',
                      })
                    }
                    className="px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                  >
                    <option value="info">Info</option>
                    <option value="important">Important</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                  <input
                    type="date"
                    value={editingAnnouncement.expiresDate}
                    onChange={(e) =>
                      setEditingAnnouncement({
                        ...editingAnnouncement,
                        expiresDate: e.target.value,
                      })
                    }
                    className="px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
                    title="Optional expiration date"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingAnnouncement.published}
                      onChange={(e) =>
                        setEditingAnnouncement({
                          ...editingAnnouncement,
                          published: e.target.checked,
                        })
                      }
                    />
                    <span>Published</span>
                  </label>
                  <button
                    type="submit"
                    disabled={busyId === editingAnnouncement.id}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Announcement
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {announcements.length === 0 ? (
              <div className="p-8 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-center text-xs text-[var(--nl-text-muted)]">
                No announcements created yet.
              </div>
            ) : (
              announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-[var(--nl-text-primary)]">
                        {ann.titleEn}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--nl-text-muted)]">
                        · {ann.severity} · {ann.published ? 'Live' : 'Draft'}
                        {ann.expiresAt
                          ? ` · Expires ${new Date(ann.expiresAt).toLocaleDateString()}`
                          : ''}
                      </span>
                    </div>
                    <p className="text-[var(--nl-text-secondary)]">{ann.bodyEn}</p>
                  </div>
                  {isSuperAdmin && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openAnnouncementEditor(ann)}
                        className="px-2.5 py-1 rounded border border-[var(--nl-border)] hover:border-sky-500"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyId === ann.id}
                        onClick={() => handleDeleteAnnouncement(ann)}
                        className="p-1.5 rounded border border-[var(--nl-border)] hover:border-red-500 text-red-400"
                        title="Delete announcement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Lesson Preview Modal */}
      {previewLesson && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewLesson(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl p-5 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--nl-border)]">
              <div className="min-w-0">
                <div className="font-mono text-[11px] text-sky-500">
                  Lesson Preview · {previewLesson.courseId} · #{previewLesson.order}
                </div>
                <h3 className="text-base font-bold text-[var(--nl-text-primary)] truncate">
                  {previewLang === 'si'
                    ? previewLesson.titleSi || previewLesson.titleEn
                    : previewLesson.titleEn}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex rounded-lg border border-[var(--nl-border)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewLang('en')}
                    className={`px-2 py-1 rounded ${previewLang === 'en' ? 'bg-sky-600 text-white' : ''}`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewLang('si')}
                    className={`px-2 py-1 rounded ${previewLang === 'si' ? 'bg-sky-600 text-white' : ''}`}
                  >
                    සිං
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewLesson(null)}
                  className="p-1.5 rounded-md border border-[var(--nl-border)] hover:border-sky-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3 leading-relaxed">
              <div className="p-3 rounded-lg bg-sky-500/5 border border-sky-500/20">
                <div className="font-semibold text-sky-500 mb-1">Beginner Introduction</div>
                <p>{previewLang === 'si' ? previewLesson.introSi || previewLesson.introEn : previewLesson.introEn}</p>
              </div>
              <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] whitespace-pre-line">
                <div className="font-semibold text-[var(--nl-text-primary)] mb-1">Detailed Explanation</div>
                <p>{previewLang === 'si' ? previewLesson.explanationSi || previewLesson.explanationEn : previewLesson.explanationEn}</p>
              </div>
              <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                <LessonDiagram kind={previewLesson.diagramKind} lang={previewLang} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="font-semibold text-amber-500 mb-1">Real-World Example</div>
                  <p>{previewLang === 'si' ? previewLesson.realWorldSi || previewLesson.realWorldEn : previewLesson.realWorldEn}</p>
                </div>
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="font-semibold text-emerald-500 mb-1">Practical Exercise</div>
                  <p>{previewLang === 'si' ? previewLesson.practicalExerciseSi || previewLesson.practicalExerciseEn : previewLesson.practicalExerciseEn}</p>
                </div>
              </div>
              {(previewLesson.commonMistakesEn || previewLesson.troubleshootingTipsEn) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {previewLesson.commonMistakesEn && (
                    <div className="p-3 rounded-lg bg-red-500/5 border border-red-500/20">
                      <div className="font-semibold text-red-400 mb-1">Common Mistakes</div>
                      <p>{previewLang === 'si' ? previewLesson.commonMistakesSi || previewLesson.commonMistakesEn : previewLesson.commonMistakesEn}</p>
                    </div>
                  )}
                  {previewLesson.troubleshootingTipsEn && (
                    <div className="p-3 rounded-lg bg-cyan-500/5 border border-cyan-500/20">
                      <div className="font-semibold text-cyan-400 mb-1">Troubleshooting Tips</div>
                      <p>{previewLang === 'si' ? previewLesson.troubleshootingTipsSi || previewLesson.troubleshootingTipsEn : previewLesson.troubleshootingTipsEn}</p>
                    </div>
                  )}
                </div>
              )}
              <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                <div className="font-semibold text-emerald-500 mb-1">Summary</div>
                <p>{previewLang === 'si' ? previewLesson.summarySi || previewLesson.summaryEn : previewLesson.summaryEn}</p>
              </div>
            </div>
          </div>
        </div>
      )}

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
