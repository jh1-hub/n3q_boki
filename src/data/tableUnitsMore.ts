import type { TableCell, TableRow, TableUnit } from '../types';

type Val = number | string | { blankId: string } | null | undefined;
const fmt = (n: number) => n.toLocaleString('en-US');

function cell(
  v: Val,
  align: 'left' | 'right' | 'center' = 'left',
  bold = false
): TableCell {
  if (v === null || v === undefined || v === '') return { text: '', align };
  if (typeof v === 'object') return { blankId: v.blankId, align };
  return { text: typeof v === 'number' ? fmt(v) : v, align, bold };
}

function banner(title: string, colSpan: number): TableRow {
  return {
    highlight: 'header',
    cells: [{ text: title, colSpan, align: 'center', bold: true }],
  };
}

function tHead(colSpanPerSide: number, left = '借方', right = '貸方'): TableRow {
  return {
    highlight: 'subtotal',
    cells: [
      { text: left, colSpan: colSpanPerSide, align: 'center', bold: true },
      { text: right, colSpan: colSpanPerSide, align: 'center', bold: true },
    ],
  };
}

const WS_COLS: TableUnit['columns'] = [
  { label: '勘定科目', align: 'left', width: '132px' },
  { label: '試算表(借)', align: 'right', width: '88px' },
  { label: '試算表(貸)', align: 'right', width: '88px' },
  { label: '修正(借)', align: 'right', width: '82px' },
  { label: '修正(貸)', align: 'right', width: '82px' },
  { label: 'P/L(借)', align: 'right', width: '92px' },
  { label: 'P/L(貸)', align: 'right', width: '92px' },
  { label: 'B/S(借)', align: 'right', width: '92px' },
  { label: 'B/S(貸)', align: 'right', width: '92px' },
];

function wsRow(r: [Val, Val, Val, Val, Val, Val, Val, Val, Val], highlight?: TableRow['highlight']): TableRow {
  const bold = highlight === 'total' || highlight === 'subtotal';
  return {
    highlight,
    cells: [
      cell(r[0], 'left', bold),
      cell(r[1], 'right', bold),
      cell(r[2], 'right', bold),
      cell(r[3], 'right', bold),
      cell(r[4], 'right', bold),
      cell(r[5], 'right', bold),
      cell(r[6], 'right', bold),
      cell(r[7], 'right', bold),
      cell(r[8], 'right', bold),
    ],
  };
}

const PETTY_COLS: TableUnit['columns'] = [
  { label: '日付', align: 'center', width: '58px' },
  { label: '摘要（内訳）', align: 'left', width: '140px' },
  { label: '金額（円）', align: 'right', width: '92px' },
  { label: '日付', align: 'center', width: '58px' },
  { label: '摘要（内訳）', align: 'left', width: '140px' },
  { label: '金額（円）', align: 'right', width: '92px' },
];

function p6Row(r: [Val, Val, Val, Val, Val, Val], highlight?: TableRow['highlight']): TableRow {
  const b = highlight === 'total' || highlight === 'subtotal';
  return {
    highlight,
    cells: [
      cell(r[0], 'center', b),
      cell(r[1], 'left', b),
      cell(r[2], 'right', b),
      cell(r[3], 'center', b),
      cell(r[4], 'left', b),
      cell(r[5], 'right', b),
    ],
  };
}

export const Q2_FULL_SETS_MORE: TableUnit[] = [
  {
    id: 'q2-set-14',
    targetYear: 2027,
    version: '2027.1',
    section: 'q2',
    topic: '小口現金・当座預金',
    difficulty: 'standard',
    isFullSet: true,
    title: '小口現金出納帳（インプレスト）と当座預金T勘定',
    prompt:
      '定額資金前渡法（定額 ¥100,000）による6月の小口現金取引と、当座預金勘定の資料をもとに空欄を埋めなさい。',
    notes: [
      '【小口現金】6/1 前月繰越 ¥100,000（定額）。6月支払：交通費 ¥14,000、通信費 ¥11,000、消耗品費 ¥18,000、交際費 ¥9,000。',
      '【補給】6/30に支払合計額の報告を受け、同日ただちに小切手を振り出して補給した。',
      '【当座預金】6/1 前月繰越 ¥420,000。入金：6/10 売掛金 ¥280,000、6/22 売上 ¥150,000。出金：6/14 買掛金 ¥310,000、6/20 給料 ¥220,000、6/30 小口現金補給。',
    ],
    columns: PETTY_COLS,
    rows: [
      banner('小口現金の月次精算（定額 ¥100,000）', 6),
      tHead(3, '受入・残高', '支払内訳'),
      p6Row(['6/1', '前月繰越', 100000, '6/5', '交通費（電車代）', 14000]),
      p6Row(['6/30', '補給（小切手）', { blankId: 'b3' }, '6/12', '通信費（郵送代）', 11000]),
      p6Row(['', '', '', '6/18', '消耗品費（用紙）', 18000]),
      p6Row(['', '', '', '6/25', '交際費（茶菓代）', 9000]),
      p6Row(['', '', '', '6/30', '支払合計', { blankId: 'b1' }], 'subtotal'),
      p6Row(['', '', '', '6/30', '次月繰越', { blankId: 'b2' }]),
      p6Row(['', '合計', 152000, '', '合計', 152000], 'total'),
      {
        cells: [
          { text: '補給時の貸方科目（小切手振出）', colSpan: 3, align: 'left' },
          { blankId: 'b4', colSpan: 3, align: 'left' },
        ],
      },

      banner('当座預金勘定（Tフォーム）', 6),
      tHead(3),
      p6Row(['6/1', '前月繰越', 420000, '6/14', '買掛金', 310000]),
      p6Row(['6/10', '売掛金', 280000, '6/20', '給料', 220000]),
      p6Row(['6/22', '売上', 150000, '6/30', '小口現金', { blankId: 'b6' }]),
      p6Row(['', '', '', '6/30', '次月繰越', { blankId: 'b7' }]),
      p6Row(['', '合計', { blankId: 'b5' }, '', '合計', 850000], 'subtotal'),

      banner('補助簿の選択', 6),
      {
        cells: [
          { text: '小切手振出・当座預金の入出金と残高を管理する帳簿', colSpan: 3, align: 'left' },
          { blankId: 'b8', colSpan: 3, align: 'left' },
        ],
      },
    ],
    blanks: [
      {
        id: 'b1',
        label: '［ア］小口現金 支払合計',
        prompt: '6月中の小口現金支払合計（円）',
        inputType: 'number',
        answer: 52000,
        unit: '円',
        points: 3,
        explanation: '14,000 + 11,000 + 18,000 + 9,000 = 52,000円。',
      },
      {
        id: 'b2',
        label: '［イ］小口現金 次月繰越',
        prompt: '6/30 の次月繰越額（円）',
        inputType: 'number',
        answer: 100000,
        unit: '円',
        points: 3,
        explanation: '100,000 + 52,000 − 52,000 = 100,000円（補給後は定額に戻る）',
      },
      {
        id: 'b3',
        label: '［ウ］小口現金 補給額',
        prompt: '定額へ戻すための補給額（円）',
        inputType: 'number',
        answer: 52000,
        unit: '円',
        points: 3,
        explanation: 'インプレスト・システムでは支払報告額（52,000円）と同額を補給して定額100,000円に戻します。',
      },
      {
        id: 'b4',
        label: '［エ］補給時の貸方科目',
        prompt: '小切手を振り出して補給した際の貸方勘定科目',
        inputType: 'select',
        options: ['当座預金', '現金', '小口現金', '普通預金', '買掛金'],
        answer: '当座預金',
        points: 3,
        explanation: '小切手振出による補給のため、仕訳は「借方：各費用／貸方：当座預金」（または小口現金／当座預金）となります。',
      },
      {
        id: 'b5',
        label: '［オ］当座預金 借方合計',
        prompt: '当座預金勘定の借方合計（円）',
        inputType: 'number',
        answer: 850000,
        unit: '円',
        points: 3,
        explanation: '420,000 + 280,000 + 150,000 = 850,000円。',
      },
      {
        id: 'b6',
        label: '［カ］当座預金 6/30 小口現金',
        prompt: '小口現金補給による出金額（円）',
        inputType: 'number',
        answer: 52000,
        unit: '円',
        points: 3,
        explanation: '小口現金出納帳の補給額と同額の 52,000円を当座預金勘定の貸方へ転記します。',
      },
      {
        id: 'b7',
        label: '［キ］当座預金 次月繰越',
        prompt: '6/30 の当座預金 次月繰越額（円）',
        inputType: 'number',
        answer: 268000,
        unit: '円',
        points: 4,
        explanation: '借方合計 850,000 − (310,000 + 220,000 + 52,000) = 268,000円。',
      },
      {
        id: 'b8',
        label: '［ク］補助簿の選択',
        prompt: '小切手振出・当座預金残高を管理する補助簿',
        inputType: 'select',
        options: ['当座預金出納帳', '現金出納帳', '小口現金出納帳', '売掛金元帳', '仕入帳'],
        answer: '当座預金出納帳',
        points: 3,
        explanation: '当座預金の入出金と残高（小切手振出を含む）を記録する補助簿は「当座預金出納帳」です。',
      },
    ],
    summary: 'インプレスト・システムでは支払報告額と同額を補給して定額を維持し、補給額を当座預金出納帳へも反映させます。',
    explanationSteps: [
      '支払合計 = 14,000 + 11,000 + 18,000 + 9,000 = 52,000円 → 補給額も52,000円。',
      '小口現金の次月繰越 = 100,000 + 52,000 − 52,000 = 100,000円（左右合計 152,000円で一致）。',
      '当座預金 借方合計 = 420,000 + 280,000 + 150,000 = 850,000円。',
      '当座預金 次月繰越 = 850,000 − (310,000 + 220,000 + 52,000) = 268,000円。',
    ],
    totalPoints: 25,
  },
];

export const Q3_FULL_SETS_MORE: TableUnit[] = [
  {
    id: 'q3-set-12',
    targetYear: 2027,
    version: '2027.1',
    section: 'q3',
    topic: '8桁精算表',
    difficulty: 'standard',
    isFullSet: true,
    title: '8桁精算表（経過勘定・貯蔵品・貸倒・減価償却）',
    prompt:
      '次の決算整理事項にもとづき、8桁精算表の空欄［ア］〜［コ］に当てはまる金額を入力しなさい。',
    notes: [
      '1. 期末商品棚卸高は ¥120,000 である。売上原価は「仕入」の行で計算する。',
      '2. 売掛金の期末残高に対し 2% の貸倒引当金を差額補充法により設定する。',
      '3. 備品（取得原価 ¥300,000、残存価額0円、耐用年数10年）につき定額法で減価償却を行う。',
      '4. 支払家賃のうち ¥10,000 は翌期分（1か月分）の前払額である。',
      '5. 未使用の郵便切手 ¥6,000 を貯蔵品に振り替える（期中は通信費処理）。',
      '6. 借入金の当期分未払利息 ¥5,000 を計上する。',
    ],
    columns: WS_COLS,
    rows: [
      wsRow(['現金', 80000, '', '', '', '', '', 80000, '']),
      wsRow(['普通預金', 420000, '', '', '', '', '', 420000, '']),
      wsRow(['売掛金', 350000, '', '', '', '', '', 350000, '']),
      wsRow(['繰越商品', 100000, '', 120000, 100000, '', '', 120000, '']),
      wsRow(['備品', 300000, '', '', '', '', '', 300000, '']),
      wsRow(['買掛金', '', 210000, '', '', '', '', '', 210000]),
      wsRow(['貸倒引当金', '', 3000, '', 4000, '', '', '', { blankId: 'b3' }]),
      wsRow(['備品減価償却累計額', '', 90000, '', 30000, '', '', '', { blankId: 'b4' }]),
      wsRow(['借入金', '', 300000, '', '', '', '', '', 300000]),
      wsRow(['資本金', '', 450000, '', '', '', '', '', 450000]),
      wsRow(['繰越利益剰余金', '', 82000, '', '', '', '', '', 82000]),
      wsRow(['売上', '', 1500000, '', '', '', 1500000, '', '']),
      wsRow(['仕入', 920000, '', 100000, 120000, { blankId: 'b1' }, '', '', '']),
      wsRow(['給料', 280000, '', '', '', 280000, '', '', '']),
      wsRow(['支払家賃', 130000, '', '', 10000, { blankId: 'b5' }, '', '', '']),
      wsRow(['通信費', 40000, '', '', 6000, { blankId: 'b7' }, '', '', '']),
      wsRow(['支払利息', 15000, '', 5000, '', { blankId: 'b8' }, '', '', '']),
      wsRow(['合計（試算表）', 2635000, 2635000, '', '', '', '', '', ''], 'subtotal'),
      wsRow(['貸倒引当金繰入', '', '', { blankId: 'b2' }, '', 4000, '', '', '']),
      wsRow(['減価償却費', '', '', 30000, '', 30000, '', '', '']),
      wsRow(['前払家賃', '', '', 10000, '', '', '', { blankId: 'b6' }, '']),
      wsRow(['貯蔵品', '', '', 6000, '', '', '', 6000, '']),
      wsRow(['未払利息', '', '', '', 5000, '', '', '', { blankId: 'b9' }]),
      wsRow(['合計（修正記入）', '', '', 275000, 275000, '', '', '', ''], 'subtotal'),
      wsRow(['当期純利益', '', '', '', '', { blankId: 'b10' }, '', '', '(貸方同額)'], 'subtotal'),
      wsRow(['合計', '', '', '', '', '—', '—', '—', '—'], 'total'),
    ],
    blanks: [
      {
        id: 'b1',
        label: '［ア］仕入 P/L(借)（売上原価）',
        prompt: '期首100,000＋仕入920,000−期末120,000 の金額（円）',
        inputType: 'number',
        answer: 900000,
        unit: '円',
        points: 3,
        explanation: '売上原価 = 100,000 + 920,000 − 120,000 = 900,000円。',
      },
      {
        id: 'b2',
        label: '［イ］貸倒引当金繰入 修正(借)',
        prompt: '差額補充法による繰入額（円）',
        inputType: 'number',
        answer: 4000,
        unit: '円',
        points: 3,
        explanation: '目標額 = 350,000 × 2% = 7,000円。残高 3,000円を差し引き 4,000円を繰り入れます。',
      },
      {
        id: 'b3',
        label: '［ウ］貸倒引当金 B/S(貸)',
        prompt: '決算整理後の貸倒引当金残高（円）',
        inputType: 'number',
        answer: 7000,
        unit: '円',
        points: 3,
        explanation: '整理前 3,000 + 繰入 4,000 = 7,000円。',
      },
      {
        id: 'b4',
        label: '［エ］備品減価償却累計額 B/S(貸)',
        prompt: '当期減価償却後の累計額（円）',
        inputType: 'number',
        answer: 120000,
        unit: '円',
        points: 3,
        explanation: '整理前 90,000 + 当期 30,000（300,000 ÷ 10年） = 120,000円。',
      },
      {
        id: 'b5',
        label: '［オ］支払家賃 P/L(借)',
        prompt: '翌期分控除後の当期家賃（円）',
        inputType: 'number',
        answer: 120000,
        unit: '円',
        points: 3,
        explanation: '整理前 130,000 − 前払分 10,000 = 120,000円。',
      },
      {
        id: 'b6',
        label: '［カ］前払家賃 B/S(借)',
        prompt: '資産計上する前払家賃（円）',
        inputType: 'number',
        answer: 10000,
        unit: '円',
        points: 3,
        explanation: '翌期分の前払額 10,000円をB/S借方（資産）へ記入します。',
      },
      {
        id: 'b7',
        label: '［キ］通信費 P/L(借)',
        prompt: '貯蔵品振替後の通信費（円）',
        inputType: 'number',
        answer: 34000,
        unit: '円',
        points: 3,
        explanation: '整理前 40,000 − 未使用切手 6,000 = 34,000円。',
      },
      {
        id: 'b8',
        label: '［ク］支払利息 P/L(借)',
        prompt: '未払利息計上後の支払利息（円）',
        inputType: 'number',
        answer: 20000,
        unit: '円',
        points: 3,
        explanation: '整理前 15,000 + 見越 5,000 = 20,000円。',
      },
      {
        id: 'b9',
        label: '［ケ］未払利息 B/S(貸)',
        prompt: '負債計上する未払利息（円）',
        inputType: 'number',
        answer: 5000,
        unit: '円',
        points: 3,
        explanation: '当期発生の未払額 5,000円をB/S貸方（負債）へ記入します。',
      },
      {
        id: 'b10',
        label: '［コ］当期純利益',
        prompt: '損益計算書の収益合計 − 費用合計（円）',
        inputType: 'number',
        answer: 112000,
        unit: '円',
        points: 3,
        explanation: '収益 1,500,000 − 費用合計 (900,000+280,000+120,000+34,000+20,000+4,000+30,000 = 1,388,000) = 112,000円。',
      },
    ],
    summary: '売上原価・貸倒・減価償却・経過勘定・貯蔵品を整理し、P/L借方とB/S貸方に同じ当期純利益（112,000円）を記入して貸借一致を確認します。',
    explanationSteps: [
      '試算表合計（借＝貸＝2,635,000）、修正記入合計（借＝貸＝275,000）。',
      'P/L：収益 1,500,000 − 費用 1,388,000 ＝ 当期純利益 112,000円。',
      'B/S：借方合計 1,286,000 ＝ 貸方（純利益込） 1,286,000円。',
    ],
    totalPoints: 30,
  },
];

export const Q2_MINI_QUESTIONS_MORE: TableUnit[] = [
  {
    id: 'q2-mini-13',
    targetYear: 2027,
    version: '2027.1',
    section: 'q2',
    topic: '小口現金',
    difficulty: 'basic',
    isFullSet: false,
    title: '小口現金の補給額（インプレスト）',
    prompt: '定額資金前渡法（定額 ¥60,000）で、今週の支払が交通費 ¥8,500・通信費 ¥4,200・消耗品費 ¥6,300 だった。定額に戻すための補給額を求めなさい。',
    columns: [
      { label: '項目', align: 'left' },
      { label: '金額（円）', align: 'right' },
    ],
    rows: [
      { cells: [{ text: '交通費' }, { text: '8,500', align: 'right' }] },
      { cells: [{ text: '通信費' }, { text: '4,200', align: 'right' }] },
      { cells: [{ text: '消耗品費' }, { text: '6,300', align: 'right' }] },
      { highlight: 'total', cells: [{ text: '補給額', bold: true }, { blankId: 'b1' }] },
    ],
    blanks: [
      {
        id: 'b1',
        label: '補給額',
        prompt: '今週の支払合計と同額の補給額（円）',
        inputType: 'number',
        answer: 19000,
        unit: '円',
        points: 5,
        explanation: '8,500 + 4,200 + 6,300 = 19,000円。補給後残高は 41,000 + 19,000 = 60,000円に戻ります。',
      },
    ],
    summary: 'インプレスト・システムの補給額は、報告された支払合計額と同額です。',
    explanationSteps: ['8,500 + 4,200 + 6,300 = 19,000円。'],
    totalPoints: 5,
  },
];

export const Q3_MINI_QUESTIONS_MORE: TableUnit[] = [
  {
    id: 'q3-mini-13',
    targetYear: 2027,
    version: '2027.1',
    section: 'q3',
    topic: '貸倒引当金',
    difficulty: 'standard',
    isFullSet: false,
    title: '貸倒引当金戻入の金額算定',
    prompt: '売掛金残高 ¥400,000 に対し 2% の貸倒引当金を設定する。整理前残高が ¥11,000 のとき、貸倒引当金戻入の金額を求めなさい。',
    columns: [
      { label: '項目', align: 'left' },
      { label: '金額（円）', align: 'right' },
    ],
    rows: [
      { cells: [{ text: '売掛金残高（2%設定）' }, { text: '400,000', align: 'right' }] },
      { cells: [{ text: '整理前 貸倒引当金' }, { text: '11,000', align: 'right' }] },
      { highlight: 'total', cells: [{ text: '貸倒引当金戻入', bold: true }, { blankId: 'b1' }] },
    ],
    blanks: [
      {
        id: 'b1',
        label: '貸倒引当金戻入',
        prompt: '戻入額（円）',
        inputType: 'number',
        answer: 3000,
        unit: '円',
        points: 1,
        explanation: '目標額 = 400,000 × 2% = 8,000円。整理前残高 11,000円が目標額を上回るため、差額 3,000円を戻し入れます。',
      },
    ],
    summary: '整理前残高 ＞ 目標額のときは、差額を「貸倒引当金／貸倒引当金戻入（収益）」で処理します。',
    explanationSteps: ['目標額 = 400,000 × 2% = 8,000円。', '戻入額 = 11,000 − 8,000 = 3,000円。'],
    totalPoints: 1,
  },
];
