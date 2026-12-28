import {
  ALL_TABLE_UNITS,
  Q2_FULL_SETS,
  Q2_MINI_QUESTIONS,
  Q3_FULL_SETS,
  Q3_MINI_QUESTIONS,
} from '../src/data/tableUnits';
import { Q3_ADJUSTING_ENTRIES } from '../src/data/q3AdjustingEntries';
import type { TableCell, TableUnit } from '../src/types';

interface Issue {
  unitId: string;
  check: string;
  detail: string;
}

const errors: Issue[] = [];
const warnings: Issue[] = [];

function fail(unitId: string, check: string, detail: string) {
  errors.push({ unitId, check, detail });
}

function warn(unitId: string, check: string, detail: string) {
  warnings.push({ unitId, check, detail });
}

function parseNumericCell(val: string | number | undefined | null): number | null {
  if (val === undefined || val === null) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const trimmed = val.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || trimmed === '－') return null;
  // Ignore cells containing parens text like (貸方同額) or non-numeric labels
  if (/[^0-9,.\-△▲¥円\s]/.test(trimmed)) return null;
  const negative = trimmed.startsWith('△') || trimmed.startsWith('▲') || trimmed.startsWith('-');
  const cleaned = trimmed.replace(/[△▲¥円,\s\-]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return negative ? -num : num;
}

function resolveCellValue(unit: TableUnit, cell: TableCell): string | number | null {
  if (cell.blankId) {
    const b = unit.blanks.find((x) => x.id === cell.blankId);
    if (!b) return null;
    return b.answer;
  }
  return cell.text ?? null;
}

function parseTBLine(line: string, prefix: string): { account: string; amount: number }[] | null {
  if (!line.startsWith(prefix)) return null;
  const body = line
    .slice(prefix.length)
    .trim()
    .replace(/（計[0-9,]+）\s*$/, '')
    .trim();
  if (!body) return null;
  const items: { account: string; amount: number }[] = [];
  for (const raw of body.split('/')) {
    const token = raw.trim();
    if (!token) continue;
    const m = token.match(/^(.+?)\s*([0-9,]+)(（[^）]+）)?$/);
    if (!m) return null;
    const amount = Number(m[2].replace(/,/g, ''));
    if (!Number.isFinite(amount)) return null;
    items.push({ account: `${m[1].trim()}${m[3] ?? ''}`, amount });
  }
  return items.length > 0 ? items : null;
}

// 1. Unique unit IDs
const seenUnitIds = new Set<string>();
for (const u of ALL_TABLE_UNITS) {
  if (seenUnitIds.has(u.id)) {
    fail(u.id, 'unique-id', `Duplicate unit id: ${u.id}`);
  }
  seenUnitIds.add(u.id);
}

// 2. Per-unit structural & content checks
for (const unit of ALL_TABLE_UNITS) {
  const expectedFullPoints = unit.section === 'q2' ? 25 : 30;
  const pointSum = unit.blanks.reduce((s, b) => s + b.points, 0);

  if (pointSum !== unit.totalPoints) {
    fail(unit.id, 'points-sum', `sum(blank.points)=${pointSum} !== totalPoints=${unit.totalPoints}`);
  }
  if (unit.isFullSet && unit.totalPoints !== expectedFullPoints) {
    fail(
      unit.id,
      'full-set-points',
      `Full ${unit.section.toUpperCase()} set should total ${expectedFullPoints}pt, got ${unit.totalPoints}pt`
    );
  }

  // Blank uniqueness and validity
  const blankIds = new Set<string>();
  for (const b of unit.blanks) {
    if (blankIds.has(b.id)) {
      fail(unit.id, 'blank-unique', `Duplicate blank id: ${b.id}`);
    }
    blankIds.add(b.id);

    if (b.inputType === 'select') {
      if (!b.options || b.options.length === 0) {
        fail(unit.id, 'select-options', `Blank ${b.id} has no options`);
      } else if (!b.options.includes(String(b.answer))) {
        fail(unit.id, 'select-answer', `Blank ${b.id} answer "${b.answer}" not in options`);
      }
    } else if (typeof b.answer !== 'number' || !Number.isFinite(b.answer)) {
      fail(unit.id, 'number-answer', `Blank ${b.id} has non-finite numeric answer: ${b.answer}`);
    }

    if (!b.explanation || b.explanation.trim().length < 3) {
      fail(unit.id, 'blank-explanation', `Blank ${b.id} is missing explanation`);
    }
  }

  // Row colSpan & blank coverage
  const referencedCounts = new Map<string, number>();
  unit.rows.forEach((row, rIdx) => {
    const spanSum = row.cells.reduce((s, c) => s + (c.colSpan ?? 1), 0);
    if (spanSum !== unit.columns.length) {
      fail(
        unit.id,
        'row-colspan',
        `Row ${rIdx} colSpan sum=${spanSum} !== columns.length=${unit.columns.length}`
      );
    }
    for (const c of row.cells) {
      if (c.blankId) {
        if (!blankIds.has(c.blankId)) {
          fail(unit.id, 'unknown-blank-ref', `Row ${rIdx} references unknown blankId "${c.blankId}"`);
        }
        referencedCounts.set(c.blankId, (referencedCounts.get(c.blankId) ?? 0) + 1);
      }
    }
  });

  for (const b of unit.blanks) {
    const count = referencedCounts.get(b.id) ?? 0;
    if (count !== 1) {
      fail(unit.id, 'blank-coverage', `Blank "${b.id}" referenced ${count} times in rows (expected 1)`);
    }
  }

  // 3. Pre-closing TB lines balance check (if present in notes)
  if (unit.notes && unit.notes.length > 0) {
    const dLine = unit.notes.find((l) => l.startsWith('整理前借方:'));
    const cLine = unit.notes.find((l) => l.startsWith('整理前貸方:'));
    if (dLine && cLine) {
      const dItems = parseTBLine(dLine, '整理前借方:');
      const cItems = parseTBLine(cLine, '整理前貸方:');
      if (!dItems || !cItems) {
        warn(unit.id, 'pre-tb-parse', 'Could not parse 整理前借方/貸方 lines');
      } else {
        const dSum = dItems.reduce((s, x) => s + x.amount, 0);
        const cSum = cItems.reduce((s, x) => s + x.amount, 0);
        if (dSum !== cSum) {
          fail(unit.id, 'pre-tb-balance', `Pre-closing TB debit=${dSum} !== credit=${cSum}`);
        }
      }
    }
  }

  // 4. 8桁精算表 balance checks (9 columns)
  if (unit.columns.length === 9 && unit.topic.includes('精算表')) {
    let tbD = 0;
    let tbC = 0;
    let adjD = 0;
    let adjC = 0;
    let plD = 0;
    let plC = 0;
    let bsD = 0;
    let bsC = 0;
    let printedTbD: number | null = null;
    let printedTbC: number | null = null;
    let printedAdjD: number | null = null;
    let printedAdjC: number | null = null;
    let netIncomeOnPL: number | null = null;

    for (const row of unit.rows) {
      if (row.cells.length !== 9) continue;
      const label = String(resolveCellValue(unit, row.cells[0]) ?? '');
      const vals = row.cells.map((c) => parseNumericCell(resolveCellValue(unit, c)));

      if (label.includes('合計（試算表）') || (row.highlight === 'subtotal' && label === '合計' && vals[1] !== null)) {
        printedTbD = vals[1];
        printedTbC = vals[2];
        continue;
      }
      if (label.includes('合計（修正記入）')) {
        printedAdjD = vals[3];
        printedAdjC = vals[4];
        continue;
      }
      if (label.includes('当期純利益') || label.includes('当期純損失')) {
        if (vals[5] !== null) netIncomeOnPL = vals[5];
        else if (vals[6] !== null) netIncomeOnPL = -vals[6];
        continue;
      }
      if (row.highlight === 'total' || row.highlight === 'header' || label.includes('合計')) {
        continue;
      }

      tbD += vals[1] ?? 0;
      tbC += vals[2] ?? 0;
      adjD += vals[3] ?? 0;
      adjC += vals[4] ?? 0;
      plD += vals[5] ?? 0;
      plC += vals[6] ?? 0;
      bsD += vals[7] ?? 0;
      bsC += vals[8] ?? 0;
    }

    if (tbD !== tbC) {
      fail(unit.id, 'ws-tb-balance', `Worksheet TB debit=${tbD} !== credit=${tbC}`);
    }
    if (printedTbD !== null && printedTbD !== tbD) {
      fail(unit.id, 'ws-tb-printed-d', `Printed TB debit=${printedTbD} !== summed=${tbD}`);
    }
    if (printedTbC !== null && printedTbC !== tbC) {
      fail(unit.id, 'ws-tb-printed-c', `Printed TB credit=${printedTbC} !== summed=${tbC}`);
    }
    if (adjD !== adjC) {
      fail(unit.id, 'ws-adj-balance', `Worksheet adj debit=${adjD} !== credit=${adjC}`);
    }
    if (printedAdjD !== null && printedAdjD !== adjD) {
      fail(unit.id, 'ws-adj-printed-d', `Printed adj debit=${printedAdjD} !== summed=${adjD}`);
    }
    if (printedAdjC !== null && printedAdjC !== adjC) {
      fail(unit.id, 'ws-adj-printed-c', `Printed adj credit=${printedAdjC} !== summed=${adjC}`);
    }
    const plDiff = plC - plD;
    const bsDiff = bsD - bsC;
    if (plDiff !== bsDiff) {
      fail(unit.id, 'ws-pl-bs-diff', `P/L net (${plDiff}) !== B/S net (${bsDiff})`);
    }
    if (netIncomeOnPL !== null && netIncomeOnPL !== plDiff) {
      fail(
        unit.id,
        'ws-net-income',
        `Net income blank/row (${netIncomeOnPL}) !== P/L(貸-借)=${plDiff}`
      );
    }
  }

  // 5. Generic T-account / 6-column petty cash & bank reconciliation balance checks
  if (unit.columns.length === 6) {
    // Check each banner-delimited section where rows contain numeric left/right sums and a '合計' row
    let sectionLeftSum = 0;
    let sectionRightSum = 0;
    let inSection = false;
    let sectionTitle = '';
    for (const row of unit.rows) {
      if (row.highlight === 'header') {
        sectionTitle = String(row.cells[0]?.text ?? '');
        sectionLeftSum = 0;
        sectionRightSum = 0;
        inSection = true;
        continue;
      }
      if (!inSection || row.cells.length !== 6) {
        continue;
      }
      const lLabel = String(resolveCellValue(unit, row.cells[1]) ?? '');
      const rLabel = String(resolveCellValue(unit, row.cells[4]) ?? '');
      const lAmt = parseNumericCell(resolveCellValue(unit, row.cells[2]));
      const rAmt = parseNumericCell(resolveCellValue(unit, row.cells[5]));

      if (lLabel === '合計' || rLabel === '合計') {
        if (lLabel === '合計' && lAmt !== null && sectionLeftSum > 0 && lAmt !== sectionLeftSum) {
          fail(
            unit.id,
            't-left-sum',
            `Section "${sectionTitle}" left sum=${sectionLeftSum} !== printed 合計=${lAmt}`
          );
        }
        if (rLabel === '合計' && rAmt !== null && sectionRightSum > 0 && rAmt !== sectionRightSum) {
          fail(
            unit.id,
            't-right-sum',
            `Section "${sectionTitle}" right sum=${sectionRightSum} !== printed 合計=${rAmt}`
          );
        }
        if (lLabel === '合計' && rLabel === '合計' && lAmt !== null && rAmt !== null && lAmt !== rAmt) {
          fail(
            unit.id,
            't-balance',
            `Section "${sectionTitle}" left 合計=${lAmt} !== right 合計=${rAmt}`
          );
        }
        sectionLeftSum = 0;
        sectionRightSum = 0;
        continue;
      }

      if (row.highlight === 'subtotal') continue;
      if (lAmt !== null && !lLabel.includes('残高') && !lLabel.includes('摘要')) {
        sectionLeftSum += lAmt;
      }
      if (rAmt !== null && !rLabel.includes('残高') && !rLabel.includes('摘要')) {
        sectionRightSum += rAmt;
      }
    }
  }

  // 5b. 4-column 勘定式 財務諸表 (P/L・B/S) section balance checks
  if (unit.columns.length === 4 && unit.topic.includes('財務諸表')) {
    let sectionTitle = '';
    let leftSum = 0;
    let rightSum = 0;
    let inSection = false;
    let lastNetIncome = 0;
    const preCreditLine = unit.notes?.find((l) => l.startsWith('整理前貸方:'));
    const preCreditItems = preCreditLine ? parseTBLine(preCreditLine, '整理前貸方:') : null;
    const preRetainedEarnings =
      preCreditItems?.find((x) => x.account.startsWith('繰越利益剰余金'))?.amount ?? null;
    for (const row of unit.rows) {
      if (row.highlight === 'header') {
        sectionTitle = String(row.cells[0]?.text ?? '');
        leftSum = 0;
        rightSum = 0;
        inSection = true;
        continue;
      }
      if (!inSection || row.highlight === 'subtotal') continue;
      if (row.cells.length !== 4) continue;
      const lLabel = String(resolveCellValue(unit, row.cells[0]) ?? '');
      const lRaw = resolveCellValue(unit, row.cells[1]);
      const rRaw = resolveCellValue(unit, row.cells[3]);
      const lAmt = parseNumericCell(lRaw);
      let rAmt = parseNumericCell(rRaw);
      if (lLabel.includes('当期純利益') && lAmt !== null) {
        lastNetIncome = lAmt;
      }
      if (
        rAmt === null &&
        typeof rRaw === 'string' &&
        rRaw.includes('前期+純利益') &&
        preRetainedEarnings !== null
      ) {
        rAmt = preRetainedEarnings + lastNetIncome;
      }
      if (row.highlight === 'total') {
        if (lAmt !== null && lAmt !== leftSum) {
          fail(unit.id, 'fs-left-total', `${sectionTitle} left sum=${leftSum} !== total=${lAmt}`);
        }
        if (rAmt !== null && rAmt !== rightSum) {
          fail(unit.id, 'fs-right-total', `${sectionTitle} right sum=${rightSum} !== total=${rAmt}`);
        }
        if (leftSum !== rightSum) {
          fail(unit.id, 'fs-balance', `${sectionTitle} left=${leftSum} !== right=${rightSum}`);
        }
        inSection = false;
        continue;
      }
      leftSum += lAmt ?? 0;
      rightSum += rAmt ?? 0;
    }
  }

  // 5c. 3-column 決算整理後残高試算表 balance checks
  if (unit.columns.length === 3 && unit.topic.includes('試算表')) {
    let dSum = 0;
    let cSum = 0;
    for (const row of unit.rows) {
      if (row.cells.length !== 3 || row.highlight === 'header' || row.highlight === 'subtotal') continue;
      const d = parseNumericCell(resolveCellValue(unit, row.cells[1]));
      const c = parseNumericCell(resolveCellValue(unit, row.cells[2]));
      if (row.highlight === 'total') {
        if (d !== null && d !== dSum) {
          fail(unit.id, 'tb-total-d', `Printed debit total=${d} !== summed=${dSum}`);
        }
        if (c !== null && c !== cSum) {
          fail(unit.id, 'tb-total-c', `Printed credit total=${c} !== summed=${cSum}`);
        }
        continue;
      }
      dSum += d ?? 0;
      cSum += c ?? 0;
    }
    if (dSum !== cSum) {
      fail(unit.id, 'tb-balance', `Post-closing TB debit=${dSum} !== credit=${cSum}`);
    }
  }

  // 5d. 11-column 商品有高帳 balance checks
  if (unit.columns.length === 11 && unit.topic.includes('商品有高帳')) {
    let prevBalQty = 0;
    let prevBalAmt = 0;
    let outAmtTotal = 0;
    let hasFirst = false;
    for (const row of unit.rows) {
      if (row.cells.length !== 11 || row.highlight === 'header' || row.highlight === 'subtotal') continue;
      const v = row.cells.map((c) => parseNumericCell(resolveCellValue(unit, c)));
      const [inQ, inP, inA, outQ, outP, outA, balQ, , balA] = [
        v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9], v[10],
      ];
      if (row.highlight === 'total') {
        if (outA !== null && outA !== outAmtTotal) {
          fail(unit.id, 'inv-cogs-total', `Printed COGS=${outA} !== sum(outAmt)=${outAmtTotal}`);
        }
        if (balQ !== null && balQ !== prevBalQty) {
          fail(unit.id, 'inv-end-qty', `Total row end qty=${balQ} !== ${prevBalQty}`);
        }
        if (balA !== null && balA !== prevBalAmt) {
          fail(unit.id, 'inv-end-amt', `Total row end amt=${balA} !== ${prevBalAmt}`);
        }
        continue;
      }
      if (inQ !== null && inP !== null && inA !== null && inQ * inP !== inA) {
        fail(unit.id, 'inv-in-mul', `${inQ} * ${inP} !== ${inA}`);
      }
      if (outQ !== null && outP !== null && outA !== null && outQ * outP !== outA) {
        fail(unit.id, 'inv-out-mul', `${outQ} * ${outP} !== ${outA}`);
      }
      const desc = String(resolveCellValue(unit, row.cells[1]) ?? '');
      if (!hasFirst && desc.includes('前月繰越')) {
        prevBalQty = balQ ?? inQ ?? 0;
        prevBalAmt = balA ?? inA ?? 0;
        hasFirst = true;
        continue;
      }
      const expQty = prevBalQty + (inQ ?? 0) - (outQ ?? 0);
      const expAmt = prevBalAmt + (inA ?? 0) - (outA ?? 0);
      if (balQ !== null && balQ !== expQty) {
        fail(unit.id, 'inv-bal-qty', `${desc}: expected balQty=${expQty}, got ${balQ}`);
      }
      if (balA !== null && balA !== expAmt) {
        fail(unit.id, 'inv-bal-amt', `${desc}: expected balAmt=${expAmt}, got ${balA}`);
      }
      prevBalQty = balQ ?? expQty;
      prevBalAmt = balA ?? expAmt;
      outAmtTotal += outA ?? 0;
      hasFirst = true;
    }
  }
}

// 6. Q3 Adjusting Entries balance checks
for (const q3 of Q3_FULL_SETS) {
  const entries = Q3_ADJUSTING_ENTRIES[q3.id];
  if (!entries || entries.length === 0) {
    fail(q3.id, 'adj-entries-present', `Missing Q3_ADJUSTING_ENTRIES for ${q3.id}`);
    continue;
  }
  for (const e of entries) {
    const dSum = e.debit.reduce((s, l) => s + l.amount, 0);
    const cSum = e.credit.reduce((s, l) => s + l.amount, 0);
    if (dSum <= 0 || cSum <= 0) {
      fail(q3.id, 'adj-entry-positive', `Adjusting entry "${e.label}" has non-positive total`);
    }
    if (dSum !== cSum) {
      fail(q3.id, 'adj-entry-balance', `Adjusting entry "${e.label}" debit=${dSum} !== credit=${cSum}`);
    }
  }
}

console.log(
  `Audited ${ALL_TABLE_UNITS.length} table units ` +
    `(Q2 full: ${Q2_FULL_SETS.length}, Q3 full: ${Q3_FULL_SETS.length}, ` +
    `Q2 mini: ${Q2_MINI_QUESTIONS.length}, Q3 mini: ${Q3_MINI_QUESTIONS.length})`
);
console.log(`Checked ${Object.keys(Q3_ADJUSTING_ENTRIES).length} Q3 adjusting-entry sets`);

if (warnings.length > 0) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) {
    console.log(`  [WARN] ${w.unitId} (${w.check}): ${w.detail}`);
  }
}

if (errors.length > 0) {
  console.error(`\nFAILED with ${errors.length} error(s):`);
  for (const e of errors) {
    console.error(`  [ERR] ${e.unitId} (${e.check}): ${e.detail}`);
  }
  process.exit(1);
}

console.log('\nPASS: All Q2/Q3 structural, points, TB, worksheet, T-account, and adjusting-entry checks passed.');
