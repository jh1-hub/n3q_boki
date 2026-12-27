import type {
  JournalLine,
  JournalQuestion,
  JournalUserAnswer,
  TableUnit,
  TableUserAnswer,
} from '../types';

export function parseNumericInput(raw: string): number | null {
  const cleaned = raw
    .replace(/,/g, '')
    .replace(/¥/g, '')
    .replace(/円/g, '')
    .replace(/\s+/g, '')
    .trim();
  if (cleaned === '' || cleaned === '-') return null;
  // Convert full-width digits
  const half = cleaned.replace(/[０-９]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
  );
  const num = Number(half);
  if (!Number.isFinite(num)) return null;
  return num;
}

export function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const num = typeof value === 'number' ? value : parseNumericInput(value);
  if (num === null) return String(value);
  return num.toLocaleString('ja-JP');
}

export function emptyJournalAnswer(_q?: JournalQuestion): JournalUserAnswer {
  return {
    debit: [{ account: '', amount: '' }],
    credit: [{ account: '', amount: '' }],
  };
}

export function emptyTableAnswer(unit: TableUnit): TableUserAnswer {
  const blanks: Record<string, string> = {};
  for (const b of unit.blanks) blanks[b.id] = '';
  return { blanks };
}

function normalizeAccount(name: string): string {
  const trimmed = name.trim();
  // Minor accepted aliases in Japanese Bookkeeping Level 3
  if (trimmed === '法人税等') return '法人税、住民税及び事業税';
  return trimmed;
}

function linesMatch(
  userLines: { account: string; amount: string }[],
  expected: JournalLine[]
): boolean {
  const filledUser = userLines.filter(
    (l) => l.account.trim() !== '' || l.amount.trim() !== ''
  );
  if (filledUser.length !== expected.length) return false;

  const parsedUser = filledUser.map((l) => {
    const amt = parseNumericInput(l.amount);
    return {
      account: normalizeAccount(l.account),
      amount: amt,
    };
  });
  if (parsedUser.some((l) => !l.account || l.amount === null || l.amount <= 0)) {
    return false;
  }

  // Order-independent multiset comparison
  const pool = expected.map((e) => ({
    account: normalizeAccount(e.account),
    amount: e.amount,
    used: false,
  }));

  for (const u of parsedUser) {
    const idx = pool.findIndex(
      (p) => !p.used && p.account === u.account && p.amount === u.amount
    );
    if (idx === -1) return false;
    pool[idx].used = true;
  }
  return pool.every((p) => p.used);
}

export function gradeJournalQuestion(
  q: JournalQuestion,
  ans: JournalUserAnswer | undefined
): { isCorrect: boolean; earnedPoints: number; maxPoints: number; debitOk: boolean; creditOk: boolean } {
  const safe = ans ?? { debit: [], credit: [] };
  const debitOk = linesMatch(safe.debit, q.debit);
  const creditOk = linesMatch(safe.credit, q.credit);
  const isCorrect = debitOk && creditOk;
  return {
    isCorrect,
    earnedPoints: isCorrect ? q.points : 0,
    maxPoints: q.points,
    debitOk,
    creditOk,
  };
}

export function isJournalAnswered(ans: JournalUserAnswer | undefined): boolean {
  if (!ans) return false;
  const hasDebit = ans.debit.some((l) => l.account.trim() !== '' && l.amount.trim() !== '');
  const hasCredit = ans.credit.some((l) => l.account.trim() !== '' && l.amount.trim() !== '');
  return hasDebit && hasCredit;
}

export function getJournalIncompleteIssues(ans: JournalUserAnswer | undefined): string[] {
  if (!ans) return ['借方・貸方が未入力です'];
  const issues: string[] = [];
  const hasCompleteDebit = ans.debit.some(
    (l) => l.account.trim() !== '' && l.amount.trim() !== ''
  );
  const hasCompleteCredit = ans.credit.some(
    (l) => l.account.trim() !== '' && l.amount.trim() !== ''
  );
  const hasPartialDebit = ans.debit.some(
    (l) => (l.account.trim() !== '') !== (l.amount.trim() !== '')
  );
  const hasPartialCredit = ans.credit.some(
    (l) => (l.account.trim() !== '') !== (l.amount.trim() !== '')
  );
  if (!hasCompleteDebit) issues.push('借方が未入力です');
  else if (hasPartialDebit) issues.push('借方に科目または金額が空欄の行があります');
  if (!hasCompleteCredit) issues.push('貸方が未入力です');
  else if (hasPartialCredit) issues.push('貸方に科目または金額が空欄の行があります');
  return issues;
}

export function gradeTableUnit(
  unit: TableUnit,
  ans: TableUserAnswer | undefined
): {
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
  blankResults: Record<string, { isCorrect: boolean; expected: string | number; userValue: string }>;
} {
  const blanks = ans?.blanks ?? {};
  let earnedPoints = 0;
  let allCorrect = true;
  const blankResults: Record<
    string,
    { isCorrect: boolean; expected: string | number; userValue: string }
  > = {};

  for (const b of unit.blanks) {
    const raw = (blanks[b.id] ?? '').trim();
    let ok = false;
    if (b.inputType === 'number') {
      const parsed = parseNumericInput(raw);
      ok = parsed !== null && parsed === Number(b.answer);
    } else {
      ok = raw === String(b.answer);
    }
    if (ok) {
      earnedPoints += b.points;
    } else {
      allCorrect = false;
    }
    blankResults[b.id] = {
      isCorrect: ok,
      expected: b.answer,
      userValue: raw,
    };
  }

  return {
    isCorrect: allCorrect,
    earnedPoints,
    maxPoints: unit.totalPoints,
    blankResults,
  };
}
