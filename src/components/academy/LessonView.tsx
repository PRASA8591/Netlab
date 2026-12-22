import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Cpu,
  FlaskConical,
  Globe2,
  GraduationCap,
  Lightbulb,
  NotebookPen,
  Play,
  Terminal,
  Wrench,
} from 'lucide-react';
import { UI_TRANSLATIONS, pickText } from '../../i18n/translations';
import type { ServerQuizGradeResponse } from '../../services/adminService';
import type {
  CourseLevel,
  LanguageCode,
  LearningProgress,
  Lesson,
  ManagedQuizRecord,
  QuizAttempt,
} from '../../types/academy';
import { LessonDiagram } from './LessonDiagram';
import { QuizRunner } from './QuizRunner';

interface LessonViewProps {
  course: CourseLevel;
  lesson: Lesson;
  prevLesson?: Lesson;
  nextLesson?: Lesson;
  uid: string;
  lang: LanguageCode;
  progress: LearningProgress;
  onChangeLang: (lang: LanguageCode) => void;
  onBackToCatalog: () => void;
  onOpenLesson: (lessonId: string) => void;
  onToggleBookmark: (lessonId: string) => void;
  onSaveNote: (lessonId: string, note: string) => void;
  onMarkLessonComplete: (lessonId: string) => void;
  managedQuiz?: ManagedQuizRecord;
  onServerGradeQuiz?: (
    quizId: string,
    answers: Record<string, string | number>
  ) => Promise<ServerQuizGradeResponse>;
  onQuizAttempt: (attempt: QuizAttempt) => void;
  onLaunchLab: (lesson: Lesson) => void;
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[var(--nl-text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-[var(--nl-bg-canvas)] border border-[var(--nl-border)] text-sky-500 font-mono text-[0.9em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const LessonView: React.FC<LessonViewProps> = ({
  course,
  lesson,
  prevLesson,
  nextLesson,
  uid,
  lang,
  progress,
  onChangeLang,
  onBackToCatalog,
  onOpenLesson,
  onToggleBookmark,
  onSaveNote,
  onMarkLessonComplete,
  managedQuiz,
  onServerGradeQuiz,
  onQuizAttempt,
  onLaunchLab,
}) => {
  const t = UI_TRANSLATIONS[lang].academy;
  const isCompleted = progress.completedLessons.includes(lesson.id);
  const isBookmarked = progress.bookmarks.includes(lesson.id);
  const isLabVerified = Boolean(lesson.lab && progress.completedLabs.includes(lesson.lab.id));

  const [noteText, setNoteText] = useState(progress.notes[lesson.id] || '');
  const [noteSavedNotice, setNoteSavedNotice] = useState(false);

  useEffect(() => {
    setNoteText(progress.notes[lesson.id] || '');
    setNoteSavedNotice(false);
  }, [lesson.id, progress.notes]);

  const handleSaveNoteClick = () => {
    onSaveNote(lesson.id, noteText);
    setNoteSavedNotice(true);
    setTimeout(() => setNoteSavedNotice(false), 2000);
  };

  const explanationText = lang === 'si' ? lesson.explanationSi : lesson.explanationEn;

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Top Action Breadcrumb Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--nl-border)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToCatalog}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-xs font-medium text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)] hover:border-sky-500/60"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.backToCatalog}
            </button>
            <div className="text-xs text-[var(--nl-text-muted)] truncate">
              {pickText(course.title, lang)} · Lesson {lesson.order}/{course.lessons.length}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Inline Language Toggle preserving current lesson */}
            <div className="inline-flex items-center rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-0.5 text-xs">
              <Globe2 className="w-3.5 h-3.5 text-sky-500 mx-1.5" />
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2 py-1 rounded-md font-medium ${
                  lang === 'en'
                    ? 'bg-sky-600 text-white'
                    : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('si')}
                className={`px-2 py-1 rounded-md font-medium ${
                  lang === 'si'
                    ? 'bg-sky-600 text-white'
                    : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
                }`}
              >
                සිංහල
              </button>
            </div>

            <button
              type="button"
              onClick={() => onToggleBookmark(lesson.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                isBookmarked
                  ? 'border-amber-500/60 bg-amber-500/10 text-amber-500'
                  : 'border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? t.bookmarked : t.bookmarkLesson}
            </button>
          </div>
        </div>

        {/* 1. Title & Status */}
        <header className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono text-sky-500 font-semibold">
              Level {lesson.level} · Lesson {lesson.id.toUpperCase()}
            </span>
            {isCompleted && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
                <CheckCircle2 className="w-4 h-4" />
                {t.lessonCompletedBadge}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--nl-text-primary)] leading-tight">
            {pickText(lesson.title, lang)}
          </h1>
        </header>

        {/* 2. Learning Objectives */}
        <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--nl-text-primary)] flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-sky-500" />
            {t.objectives}
          </h2>
          <ul className="space-y-2 text-sm text-[var(--nl-text-secondary)]">
            {lesson.objectives.map((obj, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="text-sky-500 font-mono text-xs mt-1">{idx + 1}.</span>
                <span>{pickText(obj, lang)}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. Beginner-Friendly Introduction */}
        <section className="p-5 rounded-xl bg-sky-500/5 border border-sky-500/20 space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-sky-500 flex items-center gap-2">
            <Lightbulb className="w-4 h-4" />
            {t.beginnerIntro}
          </h2>
          <p className="text-sm sm:text-base text-[var(--nl-text-primary)] leading-relaxed">
            {pickText(lesson.intro, lang)}
          </p>
        </section>

        {/* 4. Detailed Concept Explanation */}
        <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--nl-text-primary)] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-500" />
            {t.explanationTitle}
          </h2>
          <div className="text-sm sm:text-[15px] text-[var(--nl-text-secondary)] leading-7 whitespace-pre-line">
            {renderFormattedText(explanationText)}
          </div>
        </section>

        {/* 5. Visual Architecture Diagram */}
        <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--nl-text-primary)] flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-500" />
            {t.diagramTitle}
          </h2>
          <LessonDiagram kind={lesson.diagramKind} lang={lang} />
          <p className="text-xs text-[var(--nl-text-muted)] text-center">
            {pickText(lesson.diagramCaption, lang)}
          </p>
        </section>

        {/* 6 & 7. Real-World Example + Technical Example */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-500">
              {t.realWorldExample}
            </h3>
            <p className="text-sm text-[var(--nl-text-secondary)] leading-relaxed">
              {renderFormattedText(pickText(lesson.realWorldExample, lang))}
            </p>
          </section>

          <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-500 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5" />
              {t.technicalExample}
            </h3>
            <p className="text-sm text-[var(--nl-text-secondary)] leading-relaxed font-mono">
              {renderFormattedText(pickText(lesson.technicalExample, lang))}
            </p>
          </section>
        </div>

        {/* 8. Simulator Walkthrough & 9. Key Terms */}
        <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">{t.practicalDemo}</h2>
            <p className="text-sm text-[var(--nl-text-secondary)]">
              {renderFormattedText(pickText(lesson.practicalDemo, lang))}
            </p>
          </div>

          <div className="pt-3 border-t border-[var(--nl-border)] space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--nl-text-muted)]">
              {t.keyTerms}
            </h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {lesson.keyTerms.map((item) => (
                <div
                  key={item.term}
                  className="p-3 rounded-lg bg-[var(--nl-bg-surface-2)] border border-[var(--nl-border)]"
                >
                  <dt className="text-xs font-bold font-mono text-sky-500">{item.term}</dt>
                  <dd className="text-xs text-[var(--nl-text-secondary)] mt-1 leading-relaxed">
                    {pickText(item.definition, lang)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 9b. Common Mistakes & Troubleshooting Tips (12-Section Quality Standard) */}
        {(lesson.commonMistakes || lesson.troubleshootingTips) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {lesson.commonMistakes && (
              <section className="p-5 rounded-xl bg-amber-500/5 border border-amber-500/25 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {t.commonMistakes}
                </h3>
                <p className="text-sm text-[var(--nl-text-secondary)] leading-relaxed">
                  {renderFormattedText(pickText(lesson.commonMistakes, lang))}
                </p>
              </section>
            )}
            {lesson.troubleshootingTips && (
              <section className="p-5 rounded-xl bg-cyan-500/5 border border-cyan-500/25 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-500 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" />
                  {t.troubleshootingTips}
                </h3>
                <p className="text-sm text-[var(--nl-text-secondary)] leading-relaxed">
                  {renderFormattedText(pickText(lesson.troubleshootingTips, lang))}
                </p>
              </section>
            )}
          </div>
        )}

        {/* 10. Lesson Summary */}
        <section className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-500 mb-1">
            {t.summary}
          </h2>
          <p className="text-sm font-medium text-[var(--nl-text-primary)]">
            {pickText(lesson.summary, lang)}
          </p>
        </section>

        {/* Interactive Practical Simulator Lab CTA (if attached to this lesson) */}
        {lesson.lab && (
          <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-sky-500/40 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-mono text-sky-500 font-semibold">
                  <FlaskConical className="w-4 h-4" />
                  <span>{lang === 'si' ? 'ප්‍රායෝගික Simulator Lab' : 'Interactive Simulator Lab'}</span>
                  {isLabVerified && (
                    <span className="text-emerald-500 inline-flex items-center gap-1 ml-2">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {lang === 'si' ? 'සත්‍යාපිතයි' : 'Verified'}
                    </span>
                  )}
                </div>
                <h2 className="text-base font-bold text-[var(--nl-text-primary)]">
                  {pickText(lesson.lab.title, lang)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onLaunchLab(lesson)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg shadow-sm"
              >
                <Play className="w-3.5 h-3.5" />
                {t.launchLab}
              </button>
            </div>

            <p className="text-sm text-[var(--nl-text-secondary)] leading-relaxed">
              {pickText(lesson.lab.scenario, lang)}
            </p>

            <div className="space-y-1.5 text-xs text-[var(--nl-text-secondary)]">
              <div className="font-semibold text-[var(--nl-text-primary)]">
                {lang === 'si' ? 'සමත් වීමේ නිර්ණායක:' : 'Verification Criteria:'}
              </div>
              {lesson.lab.criteria.map((c, idx) => (
                <div key={c.id} className="flex items-center gap-2">
                  <span className="font-mono text-sky-500">{idx + 1}.</span>
                  <span>{pickText(c.label, lang)}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 11. Quick Knowledge Check */}
        <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">
            {t.knowledgeCheck}
          </h2>
          <QuizRunner
            key={`${lesson.id}-kc`}
            courseId={course.id}
            lessonId={lesson.id}
            uid={uid}
            questions={[lesson.knowledgeCheck]}
            passingScorePercent={100}
            lang={lang}
            singleCheckMode
          />
        </section>

        {/* 12. Lesson Quiz */}
        <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">
            {managedQuiz ? (lang === 'si' ? managedQuiz.titleSi || managedQuiz.titleEn : managedQuiz.titleEn) : t.lessonQuiz}
          </h2>
          {managedQuiz && managedQuiz.questions.length > 0 && onServerGradeQuiz ? (
            <QuizRunner
              key={`${lesson.id}-managed-${managedQuiz.quizId}`}
              courseId={course.id}
              lessonId={lesson.id}
              uid={uid}
              questions={managedQuiz.questions}
              passingScorePercent={managedQuiz.passingScorePercent || course.passingScorePercent}
              timeLimitMinutes={managedQuiz.timeLimitMinutes}
              managedQuizId={managedQuiz.quizId}
              onServerGrade={onServerGradeQuiz}
              lang={lang}
              onAttemptCompleted={onQuizAttempt}
            />
          ) : (
            <QuizRunner
              key={`${lesson.id}-quiz`}
              courseId={course.id}
              lessonId={lesson.id}
              uid={uid}
              questions={lesson.quiz}
              passingScorePercent={course.passingScorePercent}
              lang={lang}
              onAttemptCompleted={onQuizAttempt}
            />
          )}
        </section>

        {/* 15. Personal Notes Editor */}
        <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--nl-text-primary)] flex items-center gap-2">
              <NotebookPen className="w-4 h-4 text-amber-500" />
              {t.personalNotes}
            </h2>
            {noteSavedNotice && (
              <span className="text-xs text-emerald-500 font-medium">
                {lang === 'si' ? 'සටහන සුරැකුණා!' : 'Note saved'}
              </span>
            )}
          </div>
          <textarea
            rows={3}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={
              lang === 'si'
                ? 'මෙම පාඩම පිළිබඳ ඔබගේ පෞද්ගලික සටහන් මෙහි ලියන්න...'
                : 'Write your study notes, CLI reminders, or subnetting shortcuts here...'
            }
            className="w-full p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-sm text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveNoteClick}
              className="px-4 py-1.5 bg-[var(--nl-bg-surface-2)] hover:border-sky-500 border border-[var(--nl-border)] rounded-lg text-xs font-medium text-[var(--nl-text-primary)]"
            >
              {t.saveNote}
            </button>
          </div>
        </section>

        {/* 16. Previous / Complete / Next Footer */}
        <footer className="pt-4 pb-8 border-t border-[var(--nl-border)] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={!prevLesson}
            onClick={() => prevLesson && onOpenLesson(prevLesson.id)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-xs font-medium text-[var(--nl-text-primary)] disabled:opacity-40 hover:border-sky-500/60"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t.prevLesson}
          </button>

          <button
            type="button"
            onClick={() => onMarkLessonComplete(lesson.id)}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
              isCompleted
                ? 'bg-emerald-600/20 text-emerald-500 border border-emerald-500/40'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {isCompleted ? t.lessonCompletedBadge : t.markComplete}
          </button>

          <button
            type="button"
            disabled={!nextLesson}
            onClick={() => nextLesson && onOpenLesson(nextLesson.id)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-xs font-medium text-[var(--nl-text-primary)] disabled:opacity-40 hover:border-sky-500/60"
          >
            {t.nextLesson}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </footer>
      </div>
    </div>
  );
};
