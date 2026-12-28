export type SectionType = 'q1' | 'q2' | 'q3';
export type Difficulty = 'basic' | 'standard' | 'advanced';
export type ScoringScheme = 'current' | '2027';

export interface JournalLine {
  account: string;
  amount: number;
}

export interface JournalQuestion {
  id: string;
  targetYear: number;
  version: string;
  section: 'q1';
  topic: string;
  difficulty: Difficulty;
  prompt: string;
  debit: JournalLine[];
  credit: JournalLine[];
  accountOptions: string[];
  summary: string;
  explanationSteps: string[];
  examTip?: string;
  patternTag?: string;
  points: number; // default 3 in mock exam
}

export interface TableBlank {
  id: string;
  label: string;
  prompt: string;
  inputType: 'number' | 'select';
  options?: string[];
  answer: number | string;
  unit?: string;
  points: number;
  explanation: string;
}

export interface TableCell {
  text?: string;
  blankId?: string;
  align?: 'left' | 'right' | 'center';
  bold?: boolean;
  colSpan?: number;
  muted?: boolean;
  subHeader?: boolean;
}

export interface TableRow {
  cells: TableCell[];
  highlight?: 'total' | 'subtotal' | 'header';
}

export interface AdjustingEntry {
  label: string;
  debit: { account: string; amount: number }[];
  credit: { account: string; amount: number }[];
}

export interface TableUnit {
  id: string;
  targetYear: number;
  version: string;
  section: 'q2' | 'q3';
  topic: string;
  difficulty: Difficulty;
  isFullSet: boolean; // true = mock exam full 25/30pt unit, false = mini standalone study item
  title: string;
  prompt: string;
  notes?: string[];
  columns: { label: string; align?: 'left' | 'right' | 'center'; width?: string }[];
  rows: TableRow[];
  blanks: TableBlank[];
  summary: string;
  explanationSteps: string[];
  totalPoints: number;
}

export interface MockExamSet {
  id: string;
  title: string;
  description: string;
  difficultyLabel: string;
  category?: 'expected' | 'past_style';
  sourceNote?: string;
  q1Ids: string[]; // 15 items × 3pt = 45pt
  q2Id: string; // 25pt
  q3Id: string; // 30pt
}

export interface JournalUserAnswer {
  debit: { account: string; amount: string }[];
  credit: { account: string; amount: string }[];
}

export interface TableUserAnswer {
  blanks: Record<string, string>;
}

export interface AttemptRecord {
  id: string;
  questionId: string;
  section: SectionType;
  topic: string;
  difficulty: Difficulty;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
  mode: 'today' | 'quick' | 'topic' | 'review' | 'exam';
  timestamp: number;
  durationSec?: number;
  wrongBlankIds?: string[];
}

export interface ReviewItem {
  questionId: string;
  section: SectionType;
  topic: string;
  nextReviewAt: number;
  intervalDays: number;
  consecutiveCorrect: number;
  wrongCount: number;
  lastResult: boolean;
  updatedAt: number;
}

export interface MockExamRecord {
  id: string;
  setId: string;
  title: string;
  kind: 'fixed' | 'random';
  q1Score: number;
  q2Score: number;
  q3Score: number;
  totalScore: number;
  passed: boolean;
  durationSec: number;
  completedAt: number;
  q1Ids: string[];
  q2Id: string;
  q3Id: string;
  sectionTimeSec?: { q1: number; q2: number; q3: number };
  wrongQ1Ids?: string[];
  q2WrongBlankIds?: string[];
  q3WrongBlankIds?: string[];
  scoringScheme?: ScoringScheme;
  rawQ2Score?: number;
  rawQ3Score?: number;
}

export type QuestionFontSize = 'sm' | 'md' | 'lg';

export interface AppSettings {
  hideCalcInExam: boolean;
  lastBackupAt: number | null;
  questionFontSize?: QuestionFontSize;
  soundEnabled?: boolean;
  examDate?: string | null;
  quickCorrectCount?: number;
  scoringScheme?: ScoringScheme;
}

export type CardCategory =
  | 'asset'
  | 'liability'
  | 'equity'
  | 'revenue'
  | 'expense'
  | 'other'
  | 'book'
  | 'closing'
  | 'voucher';

export interface CardDefinition {
  id: string;
  category: CardCategory;
  categoryLabel: string;
  name: string;
  emoji: string;
  description: string;
  flavor: string;
  color: string;
  emojiBg: string;
  aliases?: string[];
  derivedNames?: string[];
}

export interface CardOwnedRecord {
  cardId: string;
  count: number;
  firstObtainedAt: number;
  lastObtainedAt: number;
}

export interface BackupPayload {
  format: 'boki3-backup';
  schemaVersion: 1;
  exportedAt: number;
  attempts: AttemptRecord[];
  reviewQueue: ReviewItem[];
  mockExams: MockExamRecord[];
  settings: AppSettings;
  cardCollection?: Record<string, CardOwnedRecord>;
}

export type CalcSizeMode = 'mini' | 'normal' | 'large';

export interface CalcState {
  display: string;
  accumulator: number | null;
  pendingOp: '+' | '-' | '×' | '÷' | null;
  resetOnNextDigit: boolean;
  memory: number;
  expression: string;
  sizeMode: CalcSizeMode;
  dockSide: 'right' | 'left';
}

export type AppView =
  | 'home'
  | 'today'
  | 'topics'
  | 'study'
  | 'question-picker'
  | 'mock-select'
  | 'mock-exam'
  | 'mock-result'
  | 'history'
  | 'cards';

export type CalcTargetSetter = (value: string) => void;
