import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Calculator,
  ClipboardCheck,
  Home,
  Layers,
} from 'lucide-react';
import { HomeView } from './components/HomeView';
import type { ExamFinishPayload } from './components/MockExamView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import type { PickerFilterMode, QuestionPickerConfig } from './components/QuestionPickerView';
import type { StudySession } from './components/StudyRunnerView';
import type {
  AppSettings,
  AppView,
  AttemptRecord,
  BackupPayload,
  CalcState,
  CardOwnedRecord,
  MockExamRecord,
  MockExamSet,
  QuestionFontSize,
  ReviewItem,
  SectionType,
} from './types';
import {
  clearAllUserData,
  type DailyJournalDraft,
  DEFAULT_SETTINGS,
  loadAllData,
  type MockExamDraft,
  restoreFromBackup,
  saveAttempt,
  saveCardCollection,
  saveDailyDraft,
  saveExamDraft,
  saveMockExam,
  saveReviewItem,
  saveSettings,
  saveStudyDraft,
  type StudySessionDraft,
} from './utils/db';
import {
  emptyTableAnswer,
  gradeJournalQuestion,
  gradeTableUnit,
} from './utils/scoring';
import { resolveScoringScheme } from './utils/scoringScheme';
import {
  computeNextReviewItem,
  getLocalDateKey,
  isDeprecatedQuestionId,
} from './utils/studyStats';

const INITIAL_CALC_STATE: CalcState = {
  display: '0',
  accumulator: null,
  pendingOp: null,
  resetOnNextDigit: false,
  memory: 0,
  expression: '',
  sizeMode: 'normal',
  dockSide: 'right',
};

const CalculatorOverlay = lazy(() =>
  import('./components/CalculatorOverlay').then((m) => ({ default: m.CalculatorOverlay }))
);
const CardCollectionView = lazy(() =>
  import('./components/CardCollectionView').then((m) => ({ default: m.CardCollectionView }))
);
const HistoryView = lazy(() =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }))
);
const MockSelectView = lazy(() =>
  import('./components/MockExamView').then((m) => ({ default: m.MockSelectView }))
);
const MockExamActiveView = lazy(() =>
  import('./components/MockExamView').then((m) => ({ default: m.MockExamActiveView }))
);
const MockResultView = lazy(() =>
  import('./components/MockExamView').then((m) => ({ default: m.MockResultView }))
);
const StudyRunnerView = lazy(() =>
  import('./components/StudyRunnerView').then((m) => ({ default: m.StudyRunnerView }))
);
const TopicsView = lazy(() =>
  import('./components/TopicsView').then((m) => ({ default: m.TopicsView }))
);
const QuestionPickerView = lazy(() =>
  import('./components/QuestionPickerView').then((m) => ({ default: m.QuestionPickerView }))
);

const ViewLoadingFallback: React.FC = () => (
  <div className="min-h-[40vh] flex items-center justify-center text-slate-500 text-xs">
    読み込み中…
  </div>
);

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [hydrated, setHydrated] = useState(false);

  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [reviewQueue, setReviewQueue] = useState<ReviewItem[]>([]);
  const [mockExams, setMockExams] = useState<MockExamRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [examDraft, setExamDraft] = useState<MockExamDraft | null>(null);
  const [dailyDraft, setDailyDraft] = useState<DailyJournalDraft | null>(null);
  const [studyDraft, setStudyDraft] = useState<StudySessionDraft | null>(null);
  const [cardCollection, setCardCollection] = useState<Record<string, CardOwnedRecord>>({});

  const [studySession, setStudySession] = useState<StudySession | null>(null);
  const [pickerConfig, setPickerConfig] = useState<QuestionPickerConfig | null>(null);
  const [pickerFilter, setPickerFilter] = useState<PickerFilterMode>('all');
  const [studyReturnView, setStudyReturnView] = useState<'home' | 'question-picker'>('home');
  const [examResult, setExamResult] = useState<ExamFinishPayload | null>(null);
  const studyExitGuardRef = useRef<((proceed: () => void) => void) | null>(null);

  // Persistent Calculator state (kept across open/close and views!)
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcState, setCalcState] = useState<CalcState>(INITIAL_CALC_STATE);
  const calcTargetRef = useRef<{ label: string; setter: (val: string) => void } | null>(null);
  const [calcTargetLabel, setCalcTargetLabel] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadAllData().then((data) => {
      if (!active) return;
      setAttempts(data.attempts);
      setReviewQueue(data.reviewQueue);
      setMockExams(data.mockExams);
      setSettings(data.settings);
      setExamDraft(data.examDraft);
      setDailyDraft(data.dailyDraft);
      setStudyDraft(data.studyDraft);
      setCardCollection(data.cardCollection);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleFocusAmount = useCallback((label: string, setter: (val: string) => void) => {
    calcTargetRef.current = { label, setter };
    setCalcTargetLabel(label);
  }, []);

  const handlePasteFromCalc = useCallback((value: string) => {
    calcTargetRef.current?.setter(value);
  }, []);

  const handleRecordAttempt = useCallback((attempt: AttemptRecord) => {
    setAttempts((prev) => [...prev, attempt]);
    saveAttempt(attempt).catch(() => {});

    if (attempt.mode === 'quick' && attempt.isCorrect) {
      setSettings((prev) => {
        const nextCount = (prev.quickCorrectCount ?? 0) + 1;
        const next = { ...prev, quickCorrectCount: nextCount };
        saveSettings(next).catch(() => {});
        return next;
      });
    }

    setReviewQueue((prev) => {
      const existing = prev.find((r) => r.questionId === attempt.questionId);
      const nextItem = computeNextReviewItem(
        existing,
        attempt.questionId,
        attempt.section,
        attempt.topic,
        attempt.isCorrect,
        attempt.timestamp
      );
      saveReviewItem(nextItem).catch(() => {});
      const others = prev.filter((r) => r.questionId !== attempt.questionId);
      return [...others, nextItem];
    });
  }, []);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next).catch(() => {});
  }, []);

  const handleChangeFontSize = useCallback((size: QuestionFontSize) => {
    setSettings((prev) => {
      const next = { ...prev, questionFontSize: size };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, soundEnabled: !(prev.soundEnabled ?? true) };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const handleChangeExamDate = useCallback((nextDate: string | null) => {
    setSettings((prev) => {
      const next = { ...prev, examDate: nextDate };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const handleResetQuickCounter = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, quickCorrectCount: 0 };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const handleSaveDailyDraft = useCallback((next: DailyJournalDraft | null) => {
    setDailyDraft(next);
    saveDailyDraft(next).catch(() => {});
  }, []);

  const handleSaveStudyDraft = useCallback((next: StudySessionDraft | null) => {
    setStudyDraft(next);
    saveStudyDraft(next).catch(() => {});
  }, []);

  const handleRegisterStudyExitGuard = useCallback(
    (fn: ((proceed: () => void) => void) | null) => {
      studyExitGuardRef.current = fn;
    },
    []
  );

  const handleResumeStudyDraft = useCallback(() => {
    if (!studyDraft || studyDraft.queue.length === 0) return;
    setStudySession({
      sessionKey: studyDraft.sessionKey,
      title: studyDraft.title,
      mode: studyDraft.mode,
      queue: studyDraft.queue,
      initialStudyDraft: studyDraft,
    });
    setView('study');
    window.scrollTo({ top: 0 });
  }, [studyDraft]);

  const handleDiscardStudyDraft = useCallback(() => {
    setStudyDraft(null);
    saveStudyDraft(null).catch(() => {});
  }, []);

  const handleAwardCard = useCallback((cardId: string) => {
    const now = Date.now();
    setCardCollection((prev) => {
      const existing = prev[cardId];
      const next: Record<string, CardOwnedRecord> = {
        ...prev,
        [cardId]: existing
          ? {
              ...existing,
              count: existing.count + 1,
              lastObtainedAt: now,
            }
          : {
              cardId,
              count: 1,
              firstObtainedAt: now,
              lastObtainedAt: now,
            },
      };
      saveCardCollection(next).catch(() => {});
      return next;
    });
  }, []);

  const handleStartNewDaily = useCallback(
    async (excludeIds?: string[]) => {
      const { buildDailyFiveJournalQueue } = await import('./utils/studyEngine');
      const now = Date.now();
      const excludeSet = excludeIds && excludeIds.length > 0 ? new Set(excludeIds) : undefined;
      const queue = buildDailyFiveJournalQueue(attempts, reviewQueue, excludeSet);
      const sessionKey = `daily-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const draft: DailyJournalDraft = {
        sessionKey,
        dateKey: getLocalDateKey(now),
        title: '今日の仕訳5題',
        queue,
        index: 0,
        journalAnswers: {},
        gradedMap: {},
        results: [],
        updatedAt: now,
      };
      setDailyDraft(draft);
      saveDailyDraft(draft).catch(() => {});
      setStudySession({
        sessionKey,
        title: '今日の仕訳5題',
        mode: 'today',
        queue,
        initialDraft: draft,
      });
      setView('study');
      window.scrollTo({ top: 0 });
    },
    [attempts, reviewQueue]
  );

  const handleStartDaily = useCallback(() => {
    if (dailyDraft && dailyDraft.queue.length > 0) {
      setStudySession({
        sessionKey: dailyDraft.sessionKey,
        title: dailyDraft.title,
        mode: 'today',
        queue: dailyDraft.queue,
        initialDraft: dailyDraft,
      });
      setView('study');
      window.scrollTo({ top: 0 });
      return;
    }
    handleStartNewDaily();
  }, [dailyDraft, handleStartNewDaily]);

  const handleStartQuick = useCallback(
    async (excludeIds?: string[]) => {
      const { buildQuickOneJournalQueue } = await import('./utils/studyEngine');
      const now = Date.now();
      const excludeSet = excludeIds && excludeIds.length > 0 ? new Set(excludeIds) : undefined;
      const queue = buildQuickOneJournalQueue(attempts, reviewQueue, excludeSet);
      if (queue.length === 0) return;
      setStudySession({
        sessionKey: `quick-${now}-${Math.random().toString(36).slice(2, 6)}`,
        title: 'サクッと一題',
        mode: 'quick',
        queue,
      });
      setView('study');
      window.scrollTo({ top: 0 });
    },
    [attempts, reviewQueue]
  );

  const handleStartReview = useCallback(() => {
    const now = Date.now();
    const due = reviewQueue
      .filter((r) => r.nextReviewAt <= now && !isDeprecatedQuestionId(r.questionId))
      .sort((a, b) => a.nextReviewAt - b.nextReviewAt)
      .map((r) => ({ section: r.section, id: r.questionId }));
    if (due.length === 0) return;
    setStudySession({
      sessionKey: `review-${now}`,
      title: '間隔復習セッション',
      mode: 'review',
      queue: due,
    });
    setView('study');
    window.scrollTo({ top: 0 });
  }, [reviewQueue]);

  const handleStartTopicQueue = useCallback(
    (title: string, mode: 'topic', queue: { section: SectionType; id: string }[]) => {
      setStudySession({ sessionKey: `topic-${Date.now()}`, title, mode, queue });
      setView('study');
      window.scrollTo({ top: 0 });
    },
    []
  );

  const handleStartTargetedFive = useCallback(async () => {
    const { buildTargetedFiveQueue } = await import('./utils/studyEngine');
    const targeted = buildTargetedFiveQueue(attempts, reviewQueue);
    if (targeted.queue.length === 0) return;
    setStudySession({
      sessionKey: `targeted-${Date.now()}`,
      title: targeted.title,
      mode: 'topic',
      queue: targeted.queue,
    });
    setView('study');
    window.scrollTo({ top: 0 });
  }, [attempts, reviewQueue]);

  const handleStartTodayWrongReview = useCallback(() => {
    setPickerFilter('all');
    setPickerConfig({
      kind: 'today-wrong',
      title: '今日の間違い復習',
      subtitle: '「今日の仕訳」「サクッと一題」で当日間違えた問題から、好きな問題を1問ずつ復習できます。正解すると一覧から外れます。',
    });
    setView('question-picker');
    window.scrollTo({ top: 0 });
  }, []);

  const handleOpenTopicPicker = useCallback(
    (dateKey: string, displayDate: string, topic: string) => {
      setPickerFilter('all');
      setPickerConfig({
        kind: 'history-topic',
        title: `${displayDate} ${topic}`,
        subtitle: 'この日に取り組んだ問題です。正解・不正解で絞り込み、好きな問題を選んで挑戦できます。',
        dateKey,
        topic,
      });
      setView('question-picker');
      window.scrollTo({ top: 0 });
    },
    []
  );

  const handleSelectPickerQuestion = useCallback(
    (item: { section: SectionType; id: string }, title: string) => {
      setStudyReturnView('question-picker');
      setStudySession({
        sessionKey: `picker-${Date.now()}-${item.id}`,
        title,
        mode: 'review',
        queue: [item],
      });
      setView('study');
      window.scrollTo({ top: 0 });
    },
    []
  );

  const handleStartMockExam = useCallback(
    async (set: MockExamSet, kind: 'fixed' | 'random') => {
      const { Q2_FULL_SETS, Q3_FULL_SETS } = await import('./data/tableUnits');
      const q2Unit = Q2_FULL_SETS.find((u) => u.id === set.q2Id)!;
      const q3Unit = Q3_FULL_SETS.find((u) => u.id === set.q3Id)!;
      const now = Date.now();
      const scoringScheme = resolveScoringScheme(settings, now);
      const draft: MockExamDraft = {
        setId: set.id,
        title: set.title,
        kind,
        q1Ids: set.q1Ids,
        q2Id: set.q2Id,
        q3Id: set.q3Id,
        q1Answers: {},
        q2Answer: emptyTableAnswer(q2Unit),
        q3Answer: emptyTableAnswer(q3Unit),
        flagged: {},
        remainingSec: 60 * 60,
        startedAt: now,
        endAt: now + 60 * 60 * 1000,
        paused: false,
        scoringScheme,
        sectionTimeSec: { q1: 0, q2: 0, q3: 0 },
      };
      setExamDraft(draft);
      saveExamDraft(draft).catch(() => {});
      setCalcOpen(false);
      setView('mock-exam');
      window.scrollTo({ top: 0 });
    },
    [settings]
  );

  const handleSaveDraft = useCallback((next: MockExamDraft) => {
    setExamDraft(next);
    saveExamDraft(next).catch(() => {});
  }, []);

  const handleFinishMockExam = useCallback(async (payload: ExamFinishPayload) => {
    const [{ JOURNAL_QUESTIONS }, { Q2_FULL_SETS, Q3_FULL_SETS }] = await Promise.all([
      import('./data/journalQuestions'),
      import('./data/tableUnits'),
    ]);
    setExamDraft(null);
    saveExamDraft(null).catch(() => {});
    setMockExams((prev) => [payload.record, ...prev]);
    saveMockExam(payload.record).catch(() => {});

    // Sync Q1/Q2/Q3 results and elapsed time into attempts + spaced review queue
    const { record } = payload;
    const now = record.completedAt;
    const secTime = record.sectionTimeSec;
    const hasSectionTime = secTime && secTime.q1 + secTime.q2 + secTime.q3 > 0;
    const q1TotalSec = hasSectionTime ? secTime.q1 : Math.round(record.durationSec * 0.25);
    const q2TotalSec = hasSectionTime ? secTime.q2 : Math.round(record.durationSec * 0.25);
    const q3TotalSec = hasSectionTime
      ? secTime.q3
      : Math.max(1, record.durationSec - q1TotalSec - q2TotalSec);

    const q1Items = record.q1Ids
      .map((id) => JOURNAL_QUESTIONS.find((q) => q.id === id))
      .filter((q): q is NonNullable<typeof q> => !!q);
    const q1PerSec = q1Items.length > 0 ? Math.max(0, Math.round(q1TotalSec / q1Items.length)) : 0;

    const newAttempts: AttemptRecord[] = q1Items.map((q, idx) => {
      const res = gradeJournalQuestion(q, payload.q1Answers[q.id]);
      return {
        id: `exam-att-${now}-q1-${idx}-${q.id}`,
        questionId: q.id,
        section: 'q1',
        topic: q.topic,
        difficulty: q.difficulty,
        isCorrect: res.isCorrect,
        earnedPoints: res.earnedPoints,
        maxPoints: res.maxPoints,
        mode: 'exam',
        timestamp: now,
        durationSec: idx === q1Items.length - 1
          ? Math.max(0, q1TotalSec - q1PerSec * (q1Items.length - 1))
          : q1PerSec,
      };
    });

    const q2Unit = Q2_FULL_SETS.find((u) => u.id === record.q2Id);
    if (q2Unit) {
      const res = gradeTableUnit(q2Unit, payload.q2Answer);
      const wrongBlankIds = q2Unit.blanks
        .filter((b) => !res.blankResults[b.id]?.isCorrect)
        .map((b) => b.id);
      newAttempts.push({
        id: `exam-att-${now}-q2-${q2Unit.id}`,
        questionId: q2Unit.id,
        section: 'q2',
        topic: q2Unit.topic,
        difficulty: q2Unit.difficulty,
        isCorrect: res.isCorrect,
        earnedPoints: res.earnedPoints,
        maxPoints: res.maxPoints,
        mode: 'exam',
        timestamp: now,
        durationSec: q2TotalSec,
        wrongBlankIds,
      });
    }

    const q3Unit = Q3_FULL_SETS.find((u) => u.id === record.q3Id);
    if (q3Unit) {
      const res = gradeTableUnit(q3Unit, payload.q3Answer);
      const wrongBlankIds = q3Unit.blanks
        .filter((b) => !res.blankResults[b.id]?.isCorrect)
        .map((b) => b.id);
      newAttempts.push({
        id: `exam-att-${now}-q3-${q3Unit.id}`,
        questionId: q3Unit.id,
        section: 'q3',
        topic: q3Unit.topic,
        difficulty: q3Unit.difficulty,
        isCorrect: res.isCorrect,
        earnedPoints: res.earnedPoints,
        maxPoints: res.maxPoints,
        mode: 'exam',
        timestamp: now,
        durationSec: q3TotalSec,
        wrongBlankIds,
      });
    }

    if (newAttempts.length > 0) {
      setAttempts((prev) => [...prev, ...newAttempts]);
      for (const att of newAttempts) {
        saveAttempt(att).catch(() => {});
      }
      setReviewQueue((prev) => {
        const map = new Map(prev.map((r) => [r.questionId, r]));
        for (const att of newAttempts) {
          const nextItem = computeNextReviewItem(
            map.get(att.questionId),
            att.questionId,
            att.section,
            att.topic,
            att.isCorrect,
            att.timestamp
          );
          map.set(att.questionId, nextItem);
          saveReviewItem(nextItem).catch(() => {});
        }
        return Array.from(map.values());
      });
    }

    setExamResult(payload);
    setCalcOpen(false);
    setView('mock-result');
    window.scrollTo({ top: 0 });
  }, []);

  const handleRetryMockWrong = useCallback(
    (queue: { section: SectionType; id: string }[], title = '模試の間違い解き直し') => {
      if (queue.length === 0) return;
      setStudySession({
        sessionKey: `mock-retry-${Date.now()}`,
        title,
        mode: 'review',
        queue,
      });
      setView('study');
      window.scrollTo({ top: 0 });
    },
    []
  );

  const handleRestoreBackup = useCallback(async (payload: BackupPayload) => {
    await restoreFromBackup(payload);
    setAttempts(payload.attempts);
    setReviewQueue(payload.reviewQueue);
    setMockExams(payload.mockExams);
    setSettings(payload.settings);
    if (payload.cardCollection) {
      setCardCollection(payload.cardCollection);
    }
  }, []);

  const handleResetAll = useCallback(async () => {
    await clearAllUserData();
    setAttempts([]);
    setReviewQueue([]);
    setMockExams([]);
    setSettings(DEFAULT_SETTINGS);
    setExamDraft(null);
    setDailyDraft(null);
    setStudyDraft(null);
    setCardCollection({});
  }, []);

  const navigate = (next: AppView) => {
    const perform = () => {
      calcTargetRef.current = null;
      setCalcTargetLabel(null);
      if (next === 'today') {
        setStudyReturnView('home');
        handleStartDaily();
        return;
      }
      if (next !== 'study') {
        setStudyReturnView('home');
      }
      setView(next);
      window.scrollTo({ top: 0 });
    };
    if (view === 'study' && studySession && studySession.mode !== 'today' && studyExitGuardRef.current) {
      studyExitGuardRef.current(perform);
      return;
    }
    perform();
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] text-slate-600 text-sm">
        読み込み中…
      </div>
    );
  }

  // Dedicated full-screen CBT mock exam layout
  if (view === 'mock-exam' && examDraft) {
    return (
      <>
        <Suspense fallback={<ViewLoadingFallback />}>
          <MockExamActiveView
            draft={examDraft}
            hideCalc={settings.hideCalcInExam}
            questionFontSize={settings.questionFontSize ?? 'md'}
            onChangeFontSize={handleChangeFontSize}
            onSaveDraft={handleSaveDraft}
            onFinish={handleFinishMockExam}
            onFocusAmount={handleFocusAmount}
            onOpenCalc={() => setCalcOpen(true)}
          />
        </Suspense>
        {!settings.hideCalcInExam && calcOpen && (
          <Suspense fallback={null}>
            <CalculatorOverlay
              open={calcOpen}
              onClose={() => setCalcOpen(false)}
              state={calcState}
              setState={setCalcState}
              canPaste={calcTargetLabel !== null}
              pasteLabel={calcTargetLabel ?? undefined}
              onPaste={handlePasteFromCalc}
              hasFooterNav={false}
              soundEnabled={settings.soundEnabled ?? true}
            />
          </Suspense>
        )}
        <OfflineIndicator />
      </>
    );
  }

  const navActive = (tab: 'home' | 'topics' | 'mock-select' | 'history') => {
    if (tab === 'home') {
      return (
        view === 'home' ||
        view === 'cards' ||
        (view === 'question-picker' && pickerConfig?.kind === 'today-wrong')
      );
    }
    if (tab === 'topics') return view === 'topics' || view === 'study';
    if (tab === 'mock-select') return view === 'mock-select' || view === 'mock-result';
    return (
      view === 'history' ||
      (view === 'question-picker' && pickerConfig?.kind === 'history-topic')
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900">
      {/* Icon-only PWA install button at top-right (renders null when already installed or unsupported) */}
      <PWAInstallButton iconOnly />
      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 sm:pt-5 pb-20">
        {view === 'home' && (
          <HomeView
            attempts={attempts}
            reviewQueue={reviewQueue}
            mockExams={mockExams}
            cardCollection={cardCollection}
            examDate={settings.examDate ?? null}
            scoringScheme={resolveScoringScheme(settings)}
            hasExamDraft={examDraft !== null}
            dailyDraft={dailyDraft}
            studyDraft={studyDraft}
            onChangeExamDate={handleChangeExamDate}
            onStartQuick={() => {
              void handleStartQuick();
            }}
            onStartDaily={handleStartDaily}
            onStartNewDaily={(excludeIds) => {
              void handleStartNewDaily(excludeIds);
            }}
            onStartTargetedFive={() => {
              void handleStartTargetedFive();
            }}
            onStartTodayWrongReview={handleStartTodayWrongReview}
            onStartReview={handleStartReview}
            onResumeExam={() => setView('mock-exam')}
            onResumeStudyDraft={handleResumeStudyDraft}
            onDiscardStudyDraft={handleDiscardStudyDraft}
            onOpenCards={() => navigate('cards')}
            onNavigate={navigate}
          />
        )}

        {view !== 'home' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            {view === 'cards' && (
              <CardCollectionView
                cardCollection={cardCollection}
                onBack={() => navigate('home')}
              />
            )}

            {view === 'topics' && (
              <TopicsView
                attempts={attempts}
                scoringScheme={resolveScoringScheme(settings)}
                studyDraft={studyDraft}
                onResumeStudyDraft={handleResumeStudyDraft}
                onDiscardStudyDraft={handleDiscardStudyDraft}
                onStartQueue={handleStartTopicQueue}
              />
            )}

            {view === 'question-picker' && pickerConfig && (
              <QuestionPickerView
                config={pickerConfig}
                attempts={attempts}
                filter={pickerFilter}
                onChangeFilter={setPickerFilter}
                onBack={() => {
                  const dest = pickerConfig.kind === 'today-wrong' ? 'home' : 'history';
                  setView(dest);
                  window.scrollTo({ top: 0 });
                }}
                onSelectQuestion={handleSelectPickerQuestion}
              />
            )}

            {view === 'study' && studySession && (
              <StudyRunnerView
                key={studySession.sessionKey}
                session={studySession}
                cardCollection={cardCollection}
                questionFontSize={settings.questionFontSize ?? 'md'}
                onChangeFontSize={handleChangeFontSize}
                soundEnabled={settings.soundEnabled ?? true}
                onToggleSound={handleToggleSound}
                onRecordAttempt={handleRecordAttempt}
                onAwardCard={handleAwardCard}
                onOpenCards={() => navigate('cards')}
                onSaveDailyDraft={handleSaveDailyDraft}
                existingStudyDraft={studyDraft}
                onSaveStudyDraft={handleSaveStudyDraft}
                onRegisterExitGuard={handleRegisterStudyExitGuard}
                onStartNewDaily={(excludeIds) => {
                  void handleStartNewDaily(excludeIds);
                }}
                quickCorrectCount={settings.quickCorrectCount ?? 0}
                onResetQuickCounter={handleResetQuickCounter}
                onStartQuick={(excludeIds) => {
                  void handleStartQuick(excludeIds);
                }}
                exitLabel={studyReturnView === 'question-picker' ? '一覧へ戻る' : undefined}
                onExit={() => {
                  studyExitGuardRef.current = null;
                  const dest = studyReturnView === 'question-picker' && pickerConfig
                    ? 'question-picker'
                    : 'home';
                  setStudyReturnView('home');
                  setView(dest);
                  window.scrollTo({ top: 0 });
                }}
                onFocusAmount={handleFocusAmount}
                onOpenCalc={() => setCalcOpen(true)}
              />
            )}

            {view === 'mock-select' && (
              <MockSelectView
                settings={settings}
                mockExams={mockExams}
                onUpdateSettings={handleUpdateSettings}
                hasDraft={examDraft !== null}
                onResumeDraft={() => setView('mock-exam')}
                onStartExam={(set, kind) => {
                  void handleStartMockExam(set, kind);
                }}
              />
            )}

            {view === 'mock-result' && examResult && (
              <MockResultView
                payload={examResult}
                onBackHome={() => navigate('home')}
                onViewHistory={() => navigate('history')}
                onRetryWrong={handleRetryMockWrong}
              />
            )}

            {view === 'history' && (
              <HistoryView
                attempts={attempts}
                reviewQueue={reviewQueue}
                mockExams={mockExams}
                settings={settings}
                cardCollection={cardCollection}
                onUpdateSettings={handleUpdateSettings}
                onStartReview={handleStartReview}
                onRetryMockWrong={handleRetryMockWrong}
                onOpenTopicPicker={handleOpenTopicPicker}
                onRestoreBackup={handleRestoreBackup}
                onResetAll={handleResetAll}
              />
            )}
          </Suspense>
        )}
      </main>

      {/* Compact Fixed Bottom Navigation Bar (headerless layout keeps maximum content space) */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="メインナビゲーション"
      >
        <div className="max-w-5xl mx-auto grid grid-cols-5 h-13 items-center">
          {[
            { id: 'home' as const, label: 'ホーム', Icon: Home, onClick: () => navigate('home'), active: navActive('home') },
            { id: 'topics' as const, label: '分野別', Icon: Layers, onClick: () => navigate('topics'), active: navActive('topics') },
            { id: 'mock-select' as const, label: '模試', Icon: ClipboardCheck, onClick: () => navigate('mock-select'), active: navActive('mock-select') },
            { id: 'history' as const, label: '履歴', Icon: BarChart3, onClick: () => navigate('history'), active: navActive('history') },
            { id: 'calc' as const, label: '電卓', Icon: Calculator, onClick: () => setCalcOpen((v) => !v), active: calcOpen },
          ].map(({ id, label, Icon, onClick, active }) =>
            active ? (
              <div key={id} className="px-1 py-1 flex items-center justify-center">
                <button
                  type="button"
                  onClick={onClick}
                  className="w-full min-h-[42px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.96] shadow-xs bg-[#0F766E] text-white hover:bg-teal-800"
                >
                  <Icon className="w-[18px] h-[18px]" />
                  <span className="text-[10px] font-bold tracking-tight leading-none">{label}</span>
                </button>
              </div>
            ) : (
              <button
                key={id}
                type="button"
                onClick={onClick}
                className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors text-slate-500 hover:text-slate-800"
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="text-[10px] font-medium tracking-tight leading-none">{label}</span>
              </button>
            )
          )}
        </div>
      </nav>

      {calcOpen && (
        <Suspense fallback={null}>
          <CalculatorOverlay
            open={calcOpen}
            onClose={() => setCalcOpen(false)}
            state={calcState}
            setState={setCalcState}
            canPaste={calcTargetLabel !== null}
            pasteLabel={calcTargetLabel ?? undefined}
            onPaste={handlePasteFromCalc}
            hasFooterNav={true}
            soundEnabled={settings.soundEnabled ?? true}
          />
        </Suspense>
      )}
      <OfflineIndicator />
    </div>
  );
}
