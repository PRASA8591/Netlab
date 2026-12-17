import React, { useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, RotateCcw, Shuffle, XCircle } from 'lucide-react';
import { UI_TRANSLATIONS, pickText } from '../../i18n/translations';
import type { LanguageCode, QuizAttempt, QuizQuestion } from '../../types/academy';

interface QuizRunnerProps {
  courseId: string;
  lessonId?: string;
  uid: string;
  questions: QuizQuestion[];
  passingScorePercent: number;
  lang: LanguageCode;
  singleCheckMode?: boolean;
  onAttemptCompleted?: (attempt: QuizAttempt) => void;
}

function normalizeAnswer(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

export const QuizRunner: React.FC<QuizRunnerProps> = ({
  courseId,
  lessonId,
  uid,
  questions,
  passingScorePercent,
  lang,
  singleCheckMode = false,
  onAttemptCompleted,
}) => {
  const t = UI_TRANSLATIONS[lang].academy;
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [submitted, setSubmitted] = useState(false);

  const orderedQuestions = useMemo(() => {
    if (shuffleSeed === 0 || questions.length <= 1) return questions;
    const copy = [...questions];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = (shuffleSeed * 17 + i * 31) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [questions, shuffleSeed]);

  const checkQuestionCorrect = (q: QuizQuestion, val: string | number | undefined): boolean => {
    if (val === undefined || val === '') return false;
    if (q.type === 'mcq' || q.type === 'true-false') {
      return Number(val) === Number(q.correctAnswer);
    }
    const clean = normalizeAnswer(String(val));
    if (q.acceptedAnswers && q.acceptedAnswers.length > 0) {
      return q.acceptedAnswers.some((a) => normalizeAnswer(a) === clean);
    }
    return normalizeAnswer(String(q.correctAnswer)) === clean;
  };

  const results = useMemo(() => {
    let score = 0;
    let maxScore = 0;
    const perQuestion: Record<string, boolean> = {};
    for (const q of orderedQuestions) {
      const pts = q.points || 10;
      maxScore += pts;
      const ok = checkQuestionCorrect(q, answers[q.id]);
      perQuestion[q.id] = ok;
      if (ok) score += pts;
    }
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const passed = percentage >= passingScorePercent;
    return { score, maxScore, percentage, passed, perQuestion };
  }, [orderedQuestions, answers, passingScorePercent]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!singleCheckMode && onAttemptCompleted) {
      onAttemptCompleted({
        resultId: `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        uid: uid || 'guest',
        courseId,
        lessonId,
        score: results.score,
        maxScore: results.maxScore,
        percentage: results.percentage,
        passed: results.passed,
        completedAt: Date.now(),
      });
    }
  };

  const handleRetry = (randomize: boolean) => {
    setAnswers({});
    setSubmitted(false);
    if (randomize) setShuffleSeed((s) => s + 1);
  };

  if (questions.length === 0) return null;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!singleCheckMode && questions.length > 1 && (
        <div className="flex items-center justify-between text-xs text-[var(--nl-text-muted)]">
          <span>
            {lang === 'si'
              ? `ප්‍රශ්න ${questions.length} · සමත් වීමට ${passingScorePercent}%+`
              : `${questions.length} Questions · Pass threshold ${passingScorePercent}%`}
          </span>
          <button
            type="button"
            onClick={() => handleRetry(true)}
            className="inline-flex items-center gap-1 text-sky-500 hover:text-sky-400 font-medium"
          >
            <Shuffle className="w-3.5 h-3.5" />
            {lang === 'si' ? 'ප්‍රශ්න අහඹු ලෙස මාරු කරන්න' : 'Shuffle Questions'}
          </button>
        </div>
      )}

      {orderedQuestions.map((q, qIndex) => {
        const userVal = answers[q.id];
        const isCorrect = results.perQuestion[q.id];

        return (
          <div
            key={q.id}
            className="p-4 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-medium text-[var(--nl-text-primary)] leading-relaxed">
                {!singleCheckMode && (
                  <span className="text-sky-500 font-semibold mr-1.5">Q{qIndex + 1}.</span>
                )}
                {pickText(q.prompt, lang)}
              </p>
              <span className="text-[11px] font-mono text-[var(--nl-text-muted)] shrink-0">
                {q.points} pts
              </span>
            </div>

            {q.options && (q.type === 'mcq' || q.type === 'true-false') ? (
              <div className="grid grid-cols-1 gap-2">
                {q.options.map((opt, idx) => {
                  const selected = Number(userVal) === idx;
                  const showCorrect = submitted && idx === Number(q.correctAnswer);
                  const showWrong = submitted && selected && idx !== Number(q.correctAnswer);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                      className={`text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors flex items-center gap-2.5 ${
                        showCorrect
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500 dark:text-emerald-300 font-medium'
                          : showWrong
                          ? 'border-rose-500 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                          : selected
                          ? 'border-sky-500 bg-sky-500/10 text-[var(--nl-text-primary)] font-medium'
                          : 'border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-[var(--nl-text-secondary)] hover:border-sky-500/50'
                      }`}
                    >
                      <span className="w-5 h-5 rounded border border-current flex items-center justify-center text-[10px] font-mono shrink-0">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="flex-1">{pickText(opt, lang)}</span>
                      {showCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                      {showWrong && <XCircle className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div>
                <input
                  type="text"
                  disabled={submitted}
                  value={userVal !== undefined ? String(userVal) : ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder={
                    lang === 'si'
                      ? 'නිවැරදි පිළිතුර (IP, අගය හෝ පදය) ටයිප් කරන්න...'
                      : 'Enter answer (IP, CIDR, number, or keyword)...'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-sm font-mono text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
                />
                {submitted && !isCorrect && (
                  <p className="mt-1.5 text-xs font-mono text-emerald-500">
                    {lang === 'si' ? 'නිවැරදි පිළිතුර:' : 'Accepted Answer:'}{' '}
                    {q.acceptedAnswers?.[0] || String(q.correctAnswer)}
                  </p>
                )}
              </div>
            )}

            {submitted && (
              <div
                className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
                  isCorrect
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                }`}
              >
                {isCorrect ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div>{pickText(q.explanation, lang)}</div>
              </div>
            )}
          </div>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {!submitted ? (
          <button
            type="submit"
            disabled={Object.keys(answers).length === 0}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-medium rounded-lg transition-colors"
          >
            {singleCheckMode ? (lang === 'si' ? 'පිළිතුර පරීක්ෂා කරන්න' : 'Check Answer') : t.submitQuiz}
          </button>
        ) : (
          <>
            <div className="flex items-center gap-3 text-xs">
              <span
                className={`font-semibold ${
                  results.passed ? 'text-emerald-500' : 'text-amber-500'
                }`}
              >
                {results.score}/{results.maxScore} ({results.percentage}%) —{' '}
                {results.passed ? t.quizPassed : t.quizFailed}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleRetry(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[var(--nl-border)] hover:border-sky-500 rounded-lg text-xs font-medium text-[var(--nl-text-primary)]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.retryQuiz}
            </button>
          </>
        )}
      </div>
    </form>
  );
};
