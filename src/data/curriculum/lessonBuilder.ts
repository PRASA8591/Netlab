import { buildLabTopology } from '../../engine/labValidator';
import type {
  BilingualText,
  InteractiveLabSpec,
  LabDiagramKind,
  Lesson,
  QuizQuestion,
} from '../../types/academy';

export interface LessonDraft {
  id: string;
  order: number;
  titleEn: string;
  titleSi: string;
  objEn: [string, string, string];
  objSi: [string, string, string];
  introEn: string;
  introSi: string;
  expEn: string;
  expSi: string;
  diagram: LabDiagramKind;
  diagramCapEn: string;
  diagramCapSi: string;
  realEn: string;
  realSi: string;
  techEn: string;
  techSi: string;
  demoEn: string;
  demoSi: string;
  commonMistakesEn?: string;
  commonMistakesSi?: string;
  troubleshootingTipsEn?: string;
  troubleshootingTipsSi?: string;
  terms: Array<{ term: string; defEn: string; defSi: string }>;
  sumEn: string;
  sumSi: string;
  kc: {
    promptEn: string;
    promptSi: string;
    optionsEn: [string, string, string, string];
    optionsSi: [string, string, string, string];
    correctIdx: number;
    expEn: string;
    expSi: string;
  };
  quizExtra: QuizQuestion[];
  lab?: InteractiveLabSpec;
}

export function buildLesson(courseId: string, level: number, d: LessonDraft): Lesson {
  const kcQuestion: QuizQuestion = {
    id: `${d.id}-kc`,
    type: 'mcq',
    prompt: { en: d.kc.promptEn, si: d.kc.promptSi },
    options: d.kc.optionsEn.map((en, idx) => ({
      en,
      si: d.kc.optionsSi[idx] || en,
    })),
    correctAnswer: d.kc.correctIdx,
    explanation: { en: d.kc.expEn, si: d.kc.expSi },
    points: 10,
  };

  return {
    id: d.id,
    courseId,
    order: d.order,
    level,
    title: { en: d.titleEn, si: d.titleSi },
    objectives: d.objEn.map((en, i): BilingualText => ({ en, si: d.objSi[i] || en })),
    intro: { en: d.introEn, si: d.introSi },
    explanationEn: d.expEn,
    explanationSi: d.expSi,
    diagramKind: d.diagram,
    diagramCaption: { en: d.diagramCapEn, si: d.diagramCapSi },
    realWorldExample: { en: d.realEn, si: d.realSi },
    technicalExample: { en: d.techEn, si: d.techSi },
    practicalDemo: { en: d.demoEn, si: d.demoSi },
    ...(d.commonMistakesEn
      ? { commonMistakes: { en: d.commonMistakesEn, si: d.commonMistakesSi || d.commonMistakesEn } }
      : {}),
    ...(d.troubleshootingTipsEn
      ? {
          troubleshootingTips: {
            en: d.troubleshootingTipsEn,
            si: d.troubleshootingTipsSi || d.troubleshootingTipsEn,
          },
        }
      : {}),
    keyTerms: d.terms.map((t) => ({
      term: t.term,
      definition: { en: t.defEn, si: t.defSi },
    })),
    summary: { en: d.sumEn, si: d.sumSi },
    knowledgeCheck: kcQuestion,
    quiz: [kcQuestion, ...d.quizExtra],
    lab: d.lab,
  };
}

export function makeLabSpec(
  id: string,
  validatorId: string,
  titleEn: string,
  titleSi: string,
  scenarioEn: string,
  scenarioSi: string,
  criteria: Array<{ id: string; en: string; si: string }>
): InteractiveLabSpec {
  return {
    id,
    validatorId,
    title: { en: titleEn, si: titleSi },
    scenario: { en: scenarioEn, si: scenarioSi },
    criteria: criteria.map((c) => ({ id: c.id, label: { en: c.en, si: c.si } })),
    buildStarterTopology: () => buildLabTopology(id),
  };
}
