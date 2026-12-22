import type { TopologyState } from './network';

export type LanguageCode = 'en' | 'si';

export type UserRole = 'student' | 'instructor' | 'admin' | 'super_admin';

export type AdminRouteSection =
  | 'overview'
  | 'users'
  | 'courses'
  | 'lessons'
  | 'quizzes'
  | 'students'
  | 'certificates'
  | 'announcements'
  | 'reports'
  | 'roles'
  | 'audit-logs'
  | 'settings';

export interface AuthClaims {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  effectiveRole: 'student' | 'admin' | 'super_admin';
}

export interface BilingualText {
  en: string;
  si: string;
}

export interface LearningProgress {
  completedLessons: string[];
  completedCourses: string[];
  completedLabs: string[];
  currentLessonId: string | null;
  quizScores: Record<string, number>;
  totalPoints: number;
  bookmarks: string[];
  notes: Record<string, string>;
  streakDays: number;
  lastActiveDate: string;
  achievements: string[];
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  learningProgress: LearningProgress;
  disabled?: boolean;
  emailVerified?: boolean;
  projectCount?: number;
  createdAt: number;
  updatedAt: number;
  lastLoginAt?: number;
}

export type QuizQuestionType =
  | 'mcq'
  | 'true-false'
  | 'fill-blank'
  | 'ip-addressing'
  | 'subnetting'
  | 'practical';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  prompt: BilingualText;
  options?: BilingualText[];
  correctAnswer: string | number;
  acceptedAnswers?: string[];
  explanation: BilingualText;
  points: number;
}

export type PublicQuizQuestion = Omit<QuizQuestion, 'correctAnswer' | 'acceptedAnswers' | 'explanation'>;

export interface QuizAnswerKeyEntry {
  questionId: string;
  type: QuizQuestionType;
  correctAnswer: string | number;
  acceptedAnswers?: string[];
  explanation: BilingualText;
  points: number;
}

export interface ManagedCourseRecord {
  courseId: string;
  level: number;
  titleEn: string;
  titleSi: string;
  subtitleEn: string;
  subtitleSi: string;
  descriptionEn: string;
  descriptionSi: string;
  illustrationKind: LabDiagramKind;
  illustrationUrl?: string;
  prerequisites: string[];
  estimatedHours: number;
  passingScorePercent: number;
  published: boolean;
  category?: 'networking' | 'cctv';
  updatedAt: number;
  updatedBy?: string;
}

export interface ManagedLessonRecord {
  lessonId: string;
  courseId: string;
  order: number;
  titleEn: string;
  titleSi: string;
  introEn: string;
  introSi: string;
  explanationEn: string;
  explanationSi: string;
  diagramKind: LabDiagramKind;
  realWorldEn: string;
  realWorldSi: string;
  practicalExerciseEn: string;
  practicalExerciseSi: string;
  commonMistakesEn?: string;
  commonMistakesSi?: string;
  troubleshootingTipsEn?: string;
  troubleshootingTipsSi?: string;
  summaryEn: string;
  summarySi: string;
  keyTerms: Array<{ term: string; definitionEn: string; definitionSi: string }>;
  published: boolean;
  updatedAt: number;
  updatedBy?: string;
}

export interface ManagedQuizRecord {
  quizId: string;
  courseId: string;
  lessonId?: string;
  titleEn: string;
  titleSi: string;
  passingScorePercent: number;
  timeLimitMinutes: number;
  published: boolean;
  questions: PublicQuizQuestion[];
  updatedAt: number;
  updatedBy?: string;
}

export interface ManagedQuizWithKeys extends ManagedQuizRecord {
  answerKeys: Record<string, QuizAnswerKeyEntry>;
}

export interface AnnouncementRecord {
  id: string;
  titleEn: string;
  titleSi: string;
  bodyEn: string;
  bodySi: string;
  severity: 'info' | 'important' | 'maintenance';
  published: boolean;
  expiresAt: number | null;
  createdAt: number;
  updatedAt: number;
  createdBy: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  target: string;
  details?: string;
  timestamp: number;
}

export interface SystemSettingsRecord {
  maintenanceMode: boolean;
  allowNewRegistrations: boolean;
  requireEmailVerificationForCerts: boolean;
  defaultLanguage: LanguageCode;
  maxGuestMigrationBatch: number;
  platformNoticeEn: string;
  platformNoticeSi: string;
  updatedAt: number;
  updatedBy?: string;
}

export interface AdminUserSummary {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  claims: {
    admin: boolean;
    superAdmin: boolean;
  };
  disabled: boolean;
  preferredLanguage: LanguageCode;
  projectCount: number;
  completedLessonsCount: number;
  completedCoursesCount: number;
  totalPoints: number;
  createdAt: number;
  lastSignInTime?: number;
  learningProgress?: LearningProgress;
}

export type LabDiagramKind =
  | 'fundamentals-lan'
  | 'topology-types'
  | 'osi-layers'
  | 'tcp-ip-stack'
  | 'ipv4-binary'
  | 'subnet-cidr'
  | 'vlsm-tree'
  | 'switch-mac-vlan'
  | 'stp-loop-guard'
  | 'router-static-ospf'
  | 'dhcp-dora'
  | 'dns-http-flow'
  | 'wireless-ap-wpa2'
  | 'firewall-acl-nat'
  | 'enterprise-campus';

export interface LabValidationCriterion {
  id: string;
  label: BilingualText;
}

export interface InteractiveLabSpec {
  id: string;
  title: BilingualText;
  scenario: BilingualText;
  criteria: LabValidationCriterion[];
  buildStarterTopology: () => TopologyState;
  validatorId: string;
}

export interface LabCheckDetail {
  id: string;
  label: string;
  passed: boolean;
  actual?: string;
}

export interface LabValidationReport {
  passed: boolean;
  scorePercent: number;
  checks: LabCheckDetail[];
  summary: string;
}

export interface Lesson {
  id: string;
  courseId: string;
  order: number;
  level: number;
  title: BilingualText;
  objectives: BilingualText[];
  intro: BilingualText;
  explanationEn: string;
  explanationSi: string;
  diagramKind: LabDiagramKind;
  diagramCaption: BilingualText;
  realWorldExample: BilingualText;
  technicalExample: BilingualText;
  practicalDemo: BilingualText;
  commonMistakes?: BilingualText;
  troubleshootingTips?: BilingualText;
  keyTerms: Array<{ term: string; definition: BilingualText }>;
  summary: BilingualText;
  knowledgeCheck: QuizQuestion;
  quiz: QuizQuestion[];
  lab?: InteractiveLabSpec;
}

export interface CourseLevel {
  id: string;
  level: number;
  category?: 'networking' | 'cctv';
  title: BilingualText;
  subtitle: BilingualText;
  description: BilingualText;
  estimatedHours: number;
  passingScorePercent: number;
  published: boolean;
  certificateTitle: BilingualText;
  prerequisites?: string[];
  illustrationKind?: LabDiagramKind;
  illustrationUrl?: string;
  lessons: Lesson[];
}

export interface QuizAttempt {
  resultId: string;
  uid: string;
  courseId: string;
  lessonId?: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  serverVerified?: boolean;
  completedAt: number;
}

export interface CertificateRecord {
  certId: string;
  uid: string;
  studentName: string;
  courseId: string;
  courseTitle: string;
  verificationCode: string;
  issuedAt: number;
}

export type SaveSyncStatus = 'idle' | 'saving' | 'saved' | 'error';

export function createEmptyLearningProgress(): LearningProgress {
  return {
    completedLessons: [],
    completedCourses: [],
    completedLabs: [],
    currentLessonId: null,
    quizScores: {},
    totalPoints: 0,
    bookmarks: [],
    notes: {},
    streakDays: 1,
    lastActiveDate: new Date().toISOString().slice(0, 10),
    achievements: [],
  };
}
