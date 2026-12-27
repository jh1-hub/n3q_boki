import type {
  AppSettings,
  AttemptRecord,
  BackupPayload,
  CardOwnedRecord,
  JournalUserAnswer,
  MockExamRecord,
  ReviewItem,
  ScoringScheme,
  SectionType,
  TableUserAnswer,
} from '../types';

const DB_NAME = 'boki3_db';
const DB_VERSION = 1;

const STORE_ATTEMPTS = 'attempts';
const STORE_REVIEW = 'reviewQueue';
const STORE_MOCK_EXAMS = 'mockExams';
const STORE_META = 'meta';

export const DEFAULT_SETTINGS: AppSettings = {
  hideCalcInExam: false,
  lastBackupAt: null,
  questionFontSize: 'md',
  soundEnabled: true,
  examDate: null,
  quickCorrectCount: 0,
};

export interface MockExamDraft {
  setId: string;
  title: string;
  kind: 'fixed' | 'random';
  q1Ids: string[];
  q2Id: string;
  q3Id: string;
  q1Answers: Record<string, JournalUserAnswer>;
  q2Answer: TableUserAnswer;
  q3Answer: TableUserAnswer;
  flagged: Record<string, boolean>;
  remainingSec: number;
  startedAt: number;
  endAt?: number;
  paused?: boolean;
  scoringScheme?: ScoringScheme;
  sectionTimeSec?: { q1: number; q2: number; q3: number };
}

export interface DailyJournalDraft {
  sessionKey: string;
  dateKey: string;
  title: string;
  queue: { section: 'q1'; id: string }[];
  index: number;
  journalAnswers: Record<string, JournalUserAnswer>;
  gradedMap: Record<string, boolean>;
  results: { id: string; isCorrect: boolean; earned: number; max: number }[];
  updatedAt: number;
}

export interface StudySessionDraft {
  sessionKey: string;
  title: string;
  mode: 'quick' | 'topic' | 'review';
  queue: { section: SectionType; id: string }[];
  index: number;
  journalAnswers: Record<string, JournalUserAnswer>;
  tableAnswers: Record<string, TableUserAnswer>;
  gradedMap: Record<string, boolean>;
  results: { id: string; isCorrect: boolean; earned: number; max: number }[];
  updatedAt: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ATTEMPTS)) {
        const s = db.createObjectStore(STORE_ATTEMPTS, { keyPath: 'id' });
        s.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_REVIEW)) {
        db.createObjectStore(STORE_REVIEW, { keyPath: 'questionId' });
      }
      if (!db.objectStoreNames.contains(STORE_MOCK_EXAMS)) {
        db.createObjectStore(STORE_MOCK_EXAMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function txGetAll<T>(storeName: string): Promise<T[]> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as T[]) ?? []);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      })
  );
}

function txPut<T>(storeName: string, value: T): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(value);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      })
  );
}

function txDelete(storeName: string, key: IDBValidKey): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      })
  );
}

function txGetMeta<T>(key: string): Promise<T | null> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_META, 'readonly');
        const req = tx.objectStore(STORE_META).get(key);
        req.onsuccess = () => {
          const rec = req.result as { key: string; value: T } | undefined;
          resolve(rec ? rec.value : null);
        };
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      })
  );
}

export async function loadAllData(): Promise<{
  attempts: AttemptRecord[];
  reviewQueue: ReviewItem[];
  mockExams: MockExamRecord[];
  settings: AppSettings;
  examDraft: MockExamDraft | null;
  dailyDraft: DailyJournalDraft | null;
  studyDraft: StudySessionDraft | null;
  cardCollection: Record<string, CardOwnedRecord>;
}> {
  try {
    const [
      attempts,
      reviewQueue,
      mockExams,
      settings,
      examDraft,
      dailyDraft,
      studyDraft,
      cardCollection,
    ] = await Promise.all([
      txGetAll<AttemptRecord>(STORE_ATTEMPTS),
      txGetAll<ReviewItem>(STORE_REVIEW),
      txGetAll<MockExamRecord>(STORE_MOCK_EXAMS),
      txGetMeta<AppSettings>('settings'),
      txGetMeta<MockExamDraft>('examDraft'),
      txGetMeta<DailyJournalDraft>('dailyDraft'),
      txGetMeta<StudySessionDraft>('studyDraft'),
      txGetMeta<Record<string, CardOwnedRecord>>('cardCollection'),
    ]);
    attempts.sort((a, b) => a.timestamp - b.timestamp);
    mockExams.sort((a, b) => b.completedAt - a.completedAt);
    return {
      attempts,
      reviewQueue,
      mockExams,
      settings: { ...DEFAULT_SETTINGS, ...(settings ?? {}) },
      examDraft,
      dailyDraft,
      studyDraft,
      cardCollection: cardCollection ?? {},
    };
  } catch {
    return {
      attempts: [],
      reviewQueue: [],
      mockExams: [],
      settings: { ...DEFAULT_SETTINGS },
      examDraft: null,
      dailyDraft: null,
      studyDraft: null,
      cardCollection: {},
    };
  }
}

export async function saveAttempt(attempt: AttemptRecord): Promise<void> {
  await txPut(STORE_ATTEMPTS, attempt);
}

export async function saveReviewItem(item: ReviewItem): Promise<void> {
  await txPut(STORE_REVIEW, item);
}

export async function saveMockExam(exam: MockExamRecord): Promise<void> {
  await txPut(STORE_MOCK_EXAMS, exam);
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await txPut(STORE_META, { key: 'settings', value: settings });
}

export async function saveExamDraft(draft: MockExamDraft | null): Promise<void> {
  if (draft === null) {
    await txDelete(STORE_META, 'examDraft');
  } else {
    await txPut(STORE_META, { key: 'examDraft', value: draft });
  }
}

export async function saveDailyDraft(draft: DailyJournalDraft | null): Promise<void> {
  if (draft === null) {
    await txDelete(STORE_META, 'dailyDraft');
  } else {
    await txPut(STORE_META, { key: 'dailyDraft', value: draft });
  }
}

export async function saveStudyDraft(draft: StudySessionDraft | null): Promise<void> {
  if (draft === null) {
    await txDelete(STORE_META, 'studyDraft');
  } else {
    await txPut(STORE_META, { key: 'studyDraft', value: draft });
  }
}

export async function saveCardCollection(
  collection: Record<string, CardOwnedRecord>
): Promise<void> {
  await txPut(STORE_META, { key: 'cardCollection', value: collection });
}

export async function clearAllUserData(): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_ATTEMPTS, STORE_REVIEW, STORE_MOCK_EXAMS, STORE_META],
      'readwrite'
    );
    tx.objectStore(STORE_ATTEMPTS).clear();
    tx.objectStore(STORE_REVIEW).clear();
    tx.objectStore(STORE_MOCK_EXAMS).clear();
    tx.objectStore(STORE_META).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export function buildBackupPayload(data: {
  attempts: AttemptRecord[];
  reviewQueue: ReviewItem[];
  mockExams: MockExamRecord[];
  settings: AppSettings;
  cardCollection?: Record<string, CardOwnedRecord>;
}): BackupPayload {
  return {
    format: 'boki3-backup',
    schemaVersion: 1,
    exportedAt: Date.now(),
    attempts: data.attempts,
    reviewQueue: data.reviewQueue,
    mockExams: data.mockExams,
    settings: { ...data.settings, lastBackupAt: Date.now() },
    cardCollection: data.cardCollection ?? {},
  };
}

export function validateAndParseBackup(
  rawText: string
): { ok: true; payload: BackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'JSON形式が正しくありません。別のファイルを選択してください。' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'バックアップデータの構造が無効です。' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== 'boki3-backup') {
    return {
      ok: false,
      error: 'BOKI 3のバックアップファイルではありません（format不一致）。',
    };
  }
  if (obj.schemaVersion !== 1) {
    return {
      ok: false,
      error: `未対応のデータ版数です（版数: ${String(obj.schemaVersion)}）。`,
    };
  }
  if (
    !Array.isArray(obj.attempts) ||
    !Array.isArray(obj.reviewQueue) ||
    !Array.isArray(obj.mockExams)
  ) {
    return {
      ok: false,
      error: '履歴配列データが欠損しているため復元を中止しました。',
    };
  }

  // Validate item shapes strictly
  const validAttempt = (a: unknown): a is AttemptRecord =>
    !!a &&
    typeof a === 'object' &&
    typeof (a as AttemptRecord).id === 'string' &&
    typeof (a as AttemptRecord).questionId === 'string' &&
    typeof (a as AttemptRecord).isCorrect === 'boolean' &&
    typeof (a as AttemptRecord).timestamp === 'number' &&
    ['q1', 'q2', 'q3'].includes((a as AttemptRecord).section);

  const validReview = (r: unknown): r is ReviewItem =>
    !!r &&
    typeof r === 'object' &&
    typeof (r as ReviewItem).questionId === 'string' &&
    typeof (r as ReviewItem).nextReviewAt === 'number' &&
    typeof (r as ReviewItem).intervalDays === 'number';

  const validExam = (e: unknown): e is MockExamRecord =>
    !!e &&
    typeof e === 'object' &&
    typeof (e as MockExamRecord).id === 'string' &&
    typeof (e as MockExamRecord).totalScore === 'number' &&
    typeof (e as MockExamRecord).passed === 'boolean';

  if (
    !obj.attempts.every(validAttempt) ||
    !obj.reviewQueue.every(validReview) ||
    !obj.mockExams.every(validExam)
  ) {
    return {
      ok: false,
      error: '一部のレコードが破損しているか形式が不正なため、安全のため復元を拒否しました。',
    };
  }

  const incomingSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Partial<AppSettings>)
      : {};

  const validCardCollection: Record<string, CardOwnedRecord> = {};
  if (obj.cardCollection && typeof obj.cardCollection === 'object' && !Array.isArray(obj.cardCollection)) {
    for (const [key, value] of Object.entries(obj.cardCollection as Record<string, unknown>)) {
      if (
        value &&
        typeof value === 'object' &&
        typeof (value as CardOwnedRecord).cardId === 'string' &&
        typeof (value as CardOwnedRecord).count === 'number' &&
        typeof (value as CardOwnedRecord).firstObtainedAt === 'number' &&
        typeof (value as CardOwnedRecord).lastObtainedAt === 'number'
      ) {
        validCardCollection[key] = value as CardOwnedRecord;
      }
    }
  }

  return {
    ok: true,
    payload: {
      format: 'boki3-backup',
      schemaVersion: 1,
      exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : Date.now(),
      attempts: obj.attempts,
      reviewQueue: obj.reviewQueue,
      mockExams: obj.mockExams,
      settings: {
        hideCalcInExam: Boolean(incomingSettings.hideCalcInExam),
        lastBackupAt:
          typeof incomingSettings.lastBackupAt === 'number'
            ? incomingSettings.lastBackupAt
            : null,
        questionFontSize:
          incomingSettings.questionFontSize === 'sm' ||
          incomingSettings.questionFontSize === 'md' ||
          incomingSettings.questionFontSize === 'lg'
            ? incomingSettings.questionFontSize
            : 'md',
        soundEnabled:
          typeof incomingSettings.soundEnabled === 'boolean'
            ? incomingSettings.soundEnabled
            : true,
        examDate:
          typeof incomingSettings.examDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(incomingSettings.examDate)
            ? incomingSettings.examDate
            : null,
        quickCorrectCount:
          typeof incomingSettings.quickCorrectCount === 'number' &&
          Number.isFinite(incomingSettings.quickCorrectCount) &&
          incomingSettings.quickCorrectCount >= 0
            ? Math.floor(incomingSettings.quickCorrectCount)
            : 0,
        ...(incomingSettings.scoringScheme === 'current' ||
        incomingSettings.scoringScheme === '2027'
          ? { scoringScheme: incomingSettings.scoringScheme }
          : {}),
      },
      cardCollection: validCardCollection,
    },
  };
}

export async function restoreFromBackup(payload: BackupPayload): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_ATTEMPTS, STORE_REVIEW, STORE_MOCK_EXAMS, STORE_META],
      'readwrite'
    );
    const aStore = tx.objectStore(STORE_ATTEMPTS);
    const rStore = tx.objectStore(STORE_REVIEW);
    const mStore = tx.objectStore(STORE_MOCK_EXAMS);
    const metaStore = tx.objectStore(STORE_META);

    aStore.clear();
    rStore.clear();
    mStore.clear();

    for (const a of payload.attempts) aStore.put(a);
    for (const r of payload.reviewQueue) rStore.put(r);
    for (const m of payload.mockExams) mStore.put(m);
    metaStore.put({ key: 'settings', value: payload.settings });
    if (payload.cardCollection) {
      metaStore.put({ key: 'cardCollection', value: payload.cardCollection });
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
