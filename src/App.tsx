import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  ClipboardCheck,
  Home,
  Layers,
} from 'lucide-react';
import { CalculatorOverlay, INITIAL_CALC_STATE } from './components/CalculatorOverlay';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import {
  type ExamFinishPayload,
  MockExamActiveView,
  MockResultView,
  MockSelectView,
} from './components/MockExamView';
import { OfflineIndicator } from './components/PWAControls';
import { type StudySession, StudyRunnerView } from './components/StudyRunnerView';
import { TopicsView } from './components/TopicsView';
import { Q2_FULL_SETS, Q3_FULL_SETS } from './data/tableUnits';
import type {
  AppSettings,
  AppView,
  AttemptRecord,
  BackupPayload,
  CalcState,
  MockExamRecord,
  MockExamSet,
  ReviewItem,
  SectionType,
} from './types';
import {
  clearAllUserData,
  DEFAULT_SETTINGS,
  loadAllData,
  type MockExamDraft,
  restoreFromBackup,
  saveAttempt,
  saveExamDraft,
  saveMockExam,
  saveReviewItem,
  saveSettings,
} from './utils/db';
import { emptyTableAnswer } from './utils/scoring';
import { buildDailyTenQueue, computeNextReviewItem } from './utils/studyEngine';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [hydrated, setHydrated] = useState(false);

  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [reviewQueue, setReviewQueue] = useState<ReviewItem[]>([]);
  const [mockExams, setMockExams] = useState<MockExamRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [examDraft, setExamDraft] = useState<MockExamDraft | null>(null);

  const [studySession, setStudySession] = useState<StudySession | null>(null);
  const [examResult, setExamResult] = useState<ExamFinishPayload | null>(null);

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

  const handleStartDaily = useCallback(() => {
    const queue = buildDailyTenQueue(attempts, reviewQueue);
    setStudySession({
      title: '今日の10問（仕訳5・帳簿2・決算3）',
      mode: 'today',
      queue,
    });
    setView('study');
    window.scrollTo({ top: 0 });
  }, [attempts, reviewQueue]);

  const handleStartReview = useCallback(() => {
    const now = Date.now();
    const due = reviewQueue
      .filter((r) => r.nextReviewAt <= now)
      .sort((a, b) => a.nextReviewAt - b.nextReviewAt)
      .map((r) => ({ section: r.section, id: r.questionId }));
    if (due.length === 0) return;
    setStudySession({
      title: '間隔復習セッション',
      mode: 'review',
      queue: due,
    });
    setView('study');
    window.scrollTo({ top: 0 });
  }, [reviewQueue]);

  const handleStartTopicQueue = useCallback(
    (title: string, mode: 'topic', queue: { section: SectionType; id: string }[]) => {
      setStudySession({ title, mode, queue });
      setView('study');
      window.scrollTo({ top: 0 });
    },
    []
  );

  const handleStartMockExam = useCallback((set: MockExamSet, kind: 'fixed' | 'random') => {
    const q2Unit = Q2_FULL_SETS.find((u) => u.id === set.q2Id)!;
    const q3Unit = Q3_FULL_SETS.find((u) => u.id === set.q3Id)!;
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
      startedAt: Date.now(),
    };
    setExamDraft(draft);
    saveExamDraft(draft).catch(() => {});
    setCalcOpen(false);
    setView('mock-exam');
    window.scrollTo({ top: 0 });
  }, []);

  const handleSaveDraft = useCallback((next: MockExamDraft) => {
    setExamDraft(next);
    saveExamDraft(next).catch(() => {});
  }, []);

  const handleFinishMockExam = useCallback((payload: ExamFinishPayload) => {
    setExamDraft(null);
    saveExamDraft(null).catch(() => {});
    setMockExams((prev) => [payload.record, ...prev]);
    saveMockExam(payload.record).catch(() => {});
    setExamResult(payload);
    setCalcOpen(false);
    setView('mock-result');
    window.scrollTo({ top: 0 });
  }, []);

  const handleRestoreBackup = useCallback(async (payload: BackupPayload) => {
    await restoreFromBackup(payload);
    setAttempts(payload.attempts);
    setReviewQueue(payload.reviewQueue);
    setMockExams(payload.mockExams);
    setSettings(payload.settings);
  }, []);

  const handleResetAll = useCallback(async () => {
    await clearAllUserData();
    setAttempts([]);
    setReviewQueue([]);
    setMockExams([]);
    setSettings(DEFAULT_SETTINGS);
    setExamDraft(null);
  }, []);

  const navigate = (next: AppView) => {
    calcTargetRef.current = null;
    setCalcTargetLabel(null);
    if (next === 'today') {
      handleStartDaily();
      return;
    }
    setView(next);
    window.scrollTo({ top: 0 });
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
        <MockExamActiveView
          draft={examDraft}
          hideCalc={settings.hideCalcInExam}
          onSaveDraft={handleSaveDraft}
          onFinish={handleFinishMockExam}
          onFocusAmount={handleFocusAmount}
          onOpenCalc={() => setCalcOpen(true)}
        />
        {!settings.hideCalcInExam && (
          <CalculatorOverlay
            open={calcOpen}
            onClose={() => setCalcOpen(false)}
            state={calcState}
            setState={setCalcState}
            canPaste={calcTargetLabel !== null}
            pasteLabel={calcTargetLabel ?? undefined}
            onPaste={handlePasteFromCalc}
          />
        )}
        <OfflineIndicator />
      </>
    );
  }

  const navActive = (tab: 'home' | 'topics' | 'mock-select' | 'history') => {
    if (tab === 'home') return view === 'home';
    if (tab === 'topics') return view === 'topics' || view === 'study';
    if (tab === 'mock-select') return view === 'mock-select' || view === 'mock-result';
    return view === 'history';
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900">
      {/* Top Bar: 3-zone contract on desktop, compact sticky header on mobile */}
      <header className="sticky top-0 z-30 h-13 lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 lg:px-8">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="text-lg font-bold tracking-tight text-[#1E3A8A] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            BOKI 3
          </button>

          {/* Zone 2: Desktop concise single-line nav links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                view === 'home' ? 'border-[#1E3A8A] text-slate-900' : 'border-transparent'
              }`}
            >
              ホーム
            </button>
            <button
              type="button"
              onClick={handleStartDaily}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent"
            >
              今日の10問
            </button>
            <button
              type="button"
              onClick={() => navigate('topics')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                navActive('topics') ? 'border-[#1E3A8A] text-slate-900' : 'border-transparent'
              }`}
            >
              分野別
            </button>
            <button
              type="button"
              onClick={() => navigate('mock-select')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                navActive('mock-select') ? 'border-[#1E3A8A] text-slate-900' : 'border-transparent'
              }`}
            >
              CBT模試
            </button>
            <button
              type="button"
              onClick={() => navigate('history')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                navActive('history') ? 'border-[#1E3A8A] text-slate-900' : 'border-transparent'
              }`}
            >
              履歴・復習
            </button>
          </nav>

          {/* Zone 3: 1 primary utility action (Calculator) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setCalcOpen((v) => !v)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                calcOpen
                  ? 'bg-[#1E3A8A] text-white'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Calculator className="w-4 h-4" />
              <span>電卓</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 py-5 lg:py-8 pb-24 lg:pb-12">
        {view === 'home' && (
          <HomeView
            attempts={attempts}
            reviewQueue={reviewQueue}
            mockExams={mockExams}
            hasExamDraft={examDraft !== null}
            onStartDaily={handleStartDaily}
            onStartReview={handleStartReview}
            onResumeExam={() => setView('mock-exam')}
            onNavigate={navigate}
          />
        )}

        {view === 'topics' && (
          <TopicsView attempts={attempts} onStartQueue={handleStartTopicQueue} />
        )}

        {view === 'study' && studySession && (
          <StudyRunnerView
            session={studySession}
            onRecordAttempt={handleRecordAttempt}
            onExit={() => navigate('home')}
            onFocusAmount={handleFocusAmount}
            onOpenCalc={() => setCalcOpen(true)}
          />
        )}

        {view === 'mock-select' && (
          <MockSelectView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            hasDraft={examDraft !== null}
            onResumeDraft={() => setView('mock-exam')}
            onStartExam={handleStartMockExam}
          />
        )}

        {view === 'mock-result' && examResult && (
          <MockResultView
            payload={examResult}
            onBackHome={() => navigate('home')}
            onViewHistory={() => navigate('history')}
          />
        )}

        {view === 'history' && (
          <HistoryView
            attempts={attempts}
            reviewQueue={reviewQueue}
            mockExams={mockExams}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onStartReview={handleStartReview}
            onRestoreBackup={handleRestoreBackup}
            onResetAll={handleResetAll}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="メインナビゲーション"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {[
            { id: 'home' as const, label: 'ホーム', Icon: Home, onClick: () => navigate('home') },
            { id: 'today' as const, label: '今日の10問', Icon: BookOpen, onClick: handleStartDaily },
            { id: 'topics' as const, label: '分野別', Icon: Layers, onClick: () => navigate('topics') },
            { id: 'mock-select' as const, label: '模試', Icon: ClipboardCheck, onClick: () => navigate('mock-select') },
            { id: 'history' as const, label: '履歴', Icon: BarChart3, onClick: () => navigate('history') },
          ].map(({ id, label, Icon, onClick }) => {
            const active =
              id === 'today'
                ? view === 'study' && studySession?.mode === 'today'
                : navActive(id);
            return (
              <button
                key={id}
                type="button"
                onClick={onClick}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#1E3A8A]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <CalculatorOverlay
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        state={calcState}
        setState={setCalcState}
        canPaste={calcTargetLabel !== null}
        pasteLabel={calcTargetLabel ?? undefined}
        onPaste={handlePasteFromCalc}
      />
      <OfflineIndicator />
    </div>
  );
}
