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

const T6_COLS: TableUnit['columns'] = [
  { label: '日付', align: 'center', width: '58px' },
  { label: '摘要（相手科目）', align: 'left', width: '130px' },
  { label: '金額（円）', align: 'right', width: '92px' },
  { label: '日付', align: 'center', width: '58px' },
  { label: '摘要（相手科目）', align: 'left', width: '130px' },
  { label: '金額（円）', align: 'right', width: '92px' },
];

type T6Tuple = [Val, Val, Val, Val, Val, Val];
function t6Row(r: T6Tuple, highlight?: TableRow['highlight']): TableRow {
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

const ARIDAKA_COLS: TableUnit['columns'] = [
  { label: '日付', align: 'center', width: '52px' },
  { label: '摘要', align: 'left', width: '78px' },
  { label: '受入数', align: 'right', width: '56px' },
  { label: '受入単価', align: 'right', width: '68px' },
  { label: '受入金額', align: 'right', width: '78px' },
  { label: '払出数', align: 'right', width: '56px' },
  { label: '払出単価', align: 'right', width: '68px' },
  { label: '払出金額', align: 'right', width: '82px' },
  { label: '残高数', align: 'right', width: '60px' },
  { label: '残高単価', align: 'right', width: '68px' },
  { label: '残高金額', align: 'right', width: '82px' },
];

function aridakaRow(vals: Val[], highlight?: TableRow['highlight']): TableRow {
  const b = highlight === 'total' || highlight === 'subtotal';
  return {
    highlight,
    cells: vals.map((v, i) =>
      cell(v, i === 0 ? 'center' : i === 1 ? 'left' : 'right', b)
    ),
  };
}

const Q2_TABLE_OVERRIDES: Record<
  string,
  { columns: TableUnit['columns']; rows: TableRow[] }
> = {
  // ===== 商品有高帳（移動平均法）=====
  'q2-set-1': {
    columns: ARIDAKA_COLS,
    rows: [
      aridakaRow(['4/1', '前月繰越', 100, 200, 20000, '', '', '', 100, 200, 20000]),
      aridakaRow(['4/5', '仕入', 150, 250, 37500, '', '', '', 250, { blankId: 'b1' }, 57500]),
      aridakaRow(['4/12', '売上', '', '', '', 180, 230, { blankId: 'b2' }, { blankId: 'b3' }, 230, { blankId: 'b4' }]),
      aridakaRow(['4/20', '仕入', 130, 270, 35100, '', '', '', 200, { blankId: 'b5' }, 51200]),
      aridakaRow(['4/26', '売上', '', '', '', 120, 256, 30720, 80, 256, { blankId: 'b6' }]),
      aridakaRow(['4/30', '売上原価合計', '', '', '', '', '', { blankId: 'b7' }, 80, 256, 20480], 'total'),
    ],
  },

  // ===== 商品有高帳（先入先出法）=====
  'q2-set-5': {
    columns: ARIDAKA_COLS,
    rows: [
      aridakaRow(['7/1', '前月繰越', 60, 200, 12000, '', '', '', 60, 200, 12000]),
      aridakaRow(['7/6', '仕入', 90, 220, 19800, '', '', '', 150, '—', 31800]),
      aridakaRow(['7/14', '売上', '', '', '', 100, '先入先出', { blankId: 'b1' }, 50, 220, { blankId: 'b2' }]),
      aridakaRow(['7/20', '仕入', 80, 250, 20000, '', '', '', { blankId: 'b3' }, '—', 31000]),
      aridakaRow(['7/28', '売上', '', '', '', 90, '先入先出', { blankId: 'b4' }, { blankId: 'b5' }, 250, { blankId: 'b6' }]),
      aridakaRow(['7/31', '売上原価合計', '', '', '', '', '', { blankId: 'b7' }, 40, 250, 10000], 'total'),
    ],
  },

  // ===== 売掛金・買掛金 T勘定 ＋ 補助簿 =====
  'q2-set-2': {
    columns: T6_COLS,
    rows: [
      banner('売掛金勘定（Tフォーム）', 6),
      tHead(3),
      t6Row(['5/1', '前月繰越', 180000, '5/15', { blankId: 'b1' }, 150000]),
      t6Row(['5/8・22', '売上（2口合計）', 330000, '5/24', '売上（返品）', 10000]),
      t6Row(['', '', '', '5/31', '次月繰越', { blankId: 'b2' }]),
      t6Row(['', '合計', { blankId: 'b3' }, '', '合計', '—'], 'subtotal'),

      banner('買掛金勘定（Tフォーム）', 6),
      tHead(3),
      t6Row(['5/18', '当座預金', 140000, '5/1・6', '前月繰越＋仕入', 320000]),
      t6Row(['5/25', { blankId: 'b4' }, 50000, '', '', '']),
      t6Row(['5/31', '次月繰越', { blankId: 'b5' }, '', '', '']),
      t6Row(['', '合計', 320000, '', '合計', 320000], 'subtotal'),

      banner('補助簿の選択', 6),
      {
        cells: [
          { text: '補助簿①：得意先別の売掛金残高を管理する帳簿', colSpan: 3, align: 'left' },
          { blankId: 'b6', colSpan: 3, align: 'left' },
        ],
      },
      {
        cells: [
          { text: '補助簿②：商品の受入・払出・残高数量を管理する帳簿', colSpan: 3, align: 'left' },
          { blankId: 'b7', colSpan: 3, align: 'left' },
        ],
      },
    ],
  },

  // ===== 支払家賃・前払家賃 T勘定 =====
  'q2-set-7': {
    columns: T6_COLS,
    rows: [
      banner('支払家賃勘定（Tフォーム）', 6),
      tHead(3),
      t6Row(['4/1', { blankId: 'b1' }, { blankId: 'b2' }, '3/31', '前払家賃（繰延）', { blankId: 'b5' }]),
      t6Row(['5/1', '現金（9か月）', { blankId: 'b3' }, '3/31', '損益（当期費用）', { blankId: 'b6' }]),
      t6Row(['2/1', '当座預金（3か月）', { blankId: 'b4' }, '', '', '']),
      t6Row(['', '合計', 535000, '', '合計', 535000], 'subtotal'),

      banner('前払家賃勘定（Tフォーム）', 6),
      tHead(3),
      t6Row(['4/1', '前期繰越', 40000, '4/1', '支払家賃（再振替）', 40000]),
      t6Row(['3/31', '支払家賃（繰延）', 45000, '3/31', '次期繰越', { blankId: 'b7' }]),
      t6Row(['', '合計', 85000, '', '合計', 85000], 'subtotal'),

      banner('翌期首（20X2年4月1日）再振替仕訳', 6),
      {
        cells: [
          { text: '借方科目', align: 'center', bold: true },
          { blankId: 'b8', colSpan: 2, align: 'left' },
          { text: '貸方', align: 'center', bold: true },
          { text: '前払家賃', align: 'left' },
          { text: '45,000', align: 'right' },
        ],
      },
    ],
  },

  // ===== 貸倒引当金 T勘定 ＋ 補助簿 =====
  'q2-set-8': {
    columns: T6_COLS,
    rows: [
      banner('貸倒引当金勘定（Tフォーム）', 6),
      tHead(3),
      t6Row(['6/15', '売掛金（前期分）', { blankId: 'b1' }, '4/1', '前期繰越', 18000]),
      t6Row(['3/31', '次期繰越（目標）', { blankId: 'b2' }, '3/31', '貸倒引当金繰入', { blankId: 'b3' }]),
      t6Row(['', '合計', 32000, '', '合計', 32000], 'subtotal'),

      banner('その他 貸倒関連仕訳の勘定科目', 6),
      {
        cells: [
          { text: '10/20 当期発生分貸倒（借方科目）', colSpan: 3, align: 'left' },
          { blankId: 'b5', colSpan: 2, align: 'left' },
          { text: '8,000', align: 'right' },
        ],
      },
      {
        cells: [
          { text: '12/10 過年度債権回収（貸方科目）', colSpan: 3, align: 'left' },
          { blankId: 'b4', colSpan: 2, align: 'left' },
          { text: '5,000', align: 'right' },
        ],
      },

      banner('（2）補助簿の選択', 6),
      {
        cells: [
          { text: '取引A：売掛金回収のため約束手形を受取', colSpan: 3, align: 'left' },
          { blankId: 'b6', colSpan: 3, align: 'left' },
        ],
      },
      {
        cells: [
          { text: '取引B：従業員への給料を当座預金から振込', colSpan: 3, align: 'left' },
          { blankId: 'b7', colSpan: 3, align: 'left' },
        ],
      },
    ],
  },

  // ===== 純資産（繰越利益剰余金 T勘定 ＋ 期末純資産内訳）=====
  'q2-set-9': {
    columns: T6_COLS,
    rows: [
      banner('繰越利益剰余金勘定（Tフォーム）', 6),
      tHead(3),
      t6Row(['6/25', '未払配当金', 150000, '4/1', '前期繰越', 450000]),
      t6Row(['6/25', '利益準備金', { blankId: 'b1' }, '3/31', '損益（当期純利益）', { blankId: 'b5' }]),
      t6Row(['3/31', '次期繰越', { blankId: 'b6' }, '', '', '']),
      t6Row(['', '合計', 810000, '', '合計', 810000], 'subtotal'),

      banner('3/31 決算整理後の純資産内訳', 6),
      {
        cells: [
          { text: '資本金（9/10増資後）', colSpan: 2, align: 'left' },
          { blankId: 'b3', align: 'right' },
          { text: '資本準備金（増資後）', colSpan: 2, align: 'left' },
          { blankId: 'b4', align: 'right' },
        ],
      },
      {
        cells: [
          { text: '利益準備金（積立後）', colSpan: 2, align: 'left' },
          { text: '175,000', align: 'right' },
          { text: '純資産合計', colSpan: 2, align: 'left', bold: true },
          { blankId: 'b7', align: 'right' },
        ],
        highlight: 'total',
      },
      {
        cells: [
          { text: '6/25 配当決議による繰越利益剰余金の減少合計（参考）', colSpan: 4, align: 'left' },
          { blankId: 'b2', colSpan: 2, align: 'right' },
        ],
      },
    ],
  },
};

export function applyQ2AuthenticTable(unit: TableUnit): TableUnit {
  const ov = Q2_TABLE_OVERRIDES[unit.id];
  if (!ov) return unit;
  return {
    ...unit,
    columns: ov.columns,
    rows: ov.rows,
  };
}

// ===== 新規追加：語群選択（勘定科目）専用 Q2 フルセット & ミニ問題 =====

const ACCOUNT_WORD_BANK = [
  '現金',
  '当座預金',
  '受取手形',
  '支払手形',
  '売掛金',
  '買掛金',
  '前払保険料',
  '未払給料',
  '貸倒引当金繰入',
  '貸倒損失',
  '売上',
  '仕入',
  '支払保険料',
  '損益',
  '繰越利益剰余金',
  '前期繰越',
  '次期繰越',
];

export const Q2_WORD_BANK_FULL_SETS: TableUnit[] = [
  {
    id: 'q2-set-13',
    targetYear: 2027,
    version: '2027.1',
    section: 'q2',
    topic: '勘定記入（語群選択）',
    difficulty: 'standard',
    isFullSet: true,
    title: '勘定記入（語群から勘定科目を選択・8空欄）',
    prompt:
      '次のT勘定（総勘定元帳）の空欄［ア］〜［ク］に入る最も適切な勘定科目・摘要を、選択肢（語群）から選んでください。',
    notes: [
      '取引概要：① 4/5 商品 ¥150,000 を掛けで売上 / ② 4/10 売掛金 ¥200,000 を当座預金への振込みで回収',
      '③ 4/15 商品 ¥180,000 を掛けで仕入 / ④ 4/20 買掛金 ¥120,000 の支払いに約束手形を振出',
      '⑤ 4/25 前期発生の売掛金 ¥10,000 が貸倒れ / ⑥ 10/1 保険料1年分 ¥60,000 を現金支払（決算3/31）',
      '⑦ 決算で収益・費用を損益勘定へ振替し、純利益を純資産へ振替',
    ],
    columns: T6_COLS,
    rows: [
      banner('売掛金勘定', 6),
      tHead(3),
      t6Row(['4/1', '前期繰越', 250000, '4/10', { blankId: 'b1' }, 200000]),
      t6Row(['4/5', { blankId: 'b2' }, 150000, '4/25', '貸倒引当金', 10000]),

      banner('買掛金勘定', 6),
      tHead(3),
      t6Row(['4/20', { blankId: 'b3' }, 120000, '4/1', '前期繰越', 100000]),
      t6Row(['', '', '', '4/15', { blankId: 'b4' }, 180000]),

      banner('支払保険料勘定（決算3/31）', 6),
      tHead(3),
      t6Row(['10/1', '現金', 60000, '3/31', { blankId: 'b5' }, 30000]),
      t6Row(['', '', '', '3/31', { blankId: 'b6' }, 30000]),

      banner('損益勘定（決算振替）', 6),
      tHead(3),
      t6Row(['3/31', '仕入ほか費用計', 2400000, '3/31', { blankId: 'b7' }, 2750000]),
      t6Row(['3/31', { blankId: 'b8' }, 350000, '', '', '']),
    ],
    blanks: [
      {
        id: 'b1',
        label: '［ア］売掛金 4/10 貸方摘要',
        prompt: '売掛金を当座預金への振込みで回収したときの貸方摘要（相手科目）を選んでください。',
        inputType: 'select',
        options: ACCOUNT_WORD_BANK,
        answer: '当座預金',
        points: 3,
        explanation: '借方「当座預金」／貸方「売掛金」のため、売掛金勘定の貸方摘要は「当座預金」です。',
      },
      {
        id: 'b2',
        label: '［イ］売掛金 4/5 借方摘要',
        prompt: '掛けで商品を売り上げたときの売掛金勘定の借方摘要を選んでください。',
        inputType: 'select',
        options: ACCOUNT_WORD_BANK,
        answer: '売上',
        points: 3,
        explanation: '借方「売掛金」／貸方「売上」のため、摘要は「売上」です。',
      },
      {
        id: 'b3',
        label: '［ウ］買掛金 4/20 借方摘要',
        prompt: '買掛金の支払いのため約束手形を振り出したときの借方摘要を選んでください。',
        inputType: 'select',
        options: ACCOUNT_WORD_BANK,
        answer: '支払手形',
        points: 3,
        explanation: '借方「買掛金」／貸方「支払手形」のため、買掛金勘定の借方摘要は「支払手形」です。',
      },
      {
        id: 'b4',
        label: '［エ］買掛金 4/15 貸方摘要',
        prompt: '商品を掛けで仕入れたときの買掛金勘定の貸方摘要を選んでください。',
        inputType: 'select',
        options: ACCOUNT_WORD_BANK,
        answer: '仕入',
        points: 3,
        explanation: '借方「仕入」／貸方「買掛金」のため、貸方摘要は「仕入」です。',
      },
      {
        id: 'b5',
        label: '［オ］支払保険料 3/31 貸方摘要①',
        prompt: '翌期分6か月 ¥30,000 を繰り延べるときの相手科目を選んでください。',
        inputType: 'select',
        options: ACCOUNT_WORD_BANK,
        answer: '前払保険料',
        points: 3,
        explanation: '借方「前払保険料」／貸方「支払保険料」の繰延仕訳のため、相手科目は「前払保険料」です。',
      },
      {
        id: 'b6',
        label: '［カ］支払保険料 3/31 貸方摘要②',
        prompt: '当期分の費用 ¥30,000 を決算振替するときの相手科目を選んでください。',
        inputType: 'select',
        options: ACCOUNT_WORD_BANK,
        answer: '損益',
        points: 3,
        explanation: '費用・収益の勘定残高は決算振替仕訳で「損益」勘定へ振り替えます。',
      },
      {
        id: 'b7',
        label: '［キ］損益 3/31 貸方摘要',
        prompt: '損益勘定の貸方へ振り替えられる主な収益科目を選んでください。',
        inputType: 'select',
        options: ACCOUNT_WORD_BANK,
        answer: '売上',
        points: 3,
        explanation: '収益である「売上」は、損益勘定の貸方へ振り替えられます（借方：売上／貸方：損益）。',
      },
      {
        id: 'b8',
        label: '［ク］損益 3/31 借方摘要（純利益）',
        prompt: '当期純利益 ¥350,000 の最終振替先となる勘定科目を選んでください。',
        inputType: 'select',
        options: ACCOUNT_WORD_BANK,
        answer: '繰越利益剰余金',
        points: 4,
        explanation: '当期純利益は「借方：損益／貸方：繰越利益剰余金」で純資産へ振り替えます。',
      },
    ],
    summary: 'T勘定の摘要には仕訳の相手科目を記入し、決算では「損益」→「繰越利益剰余金」の順に振り替えます。',
    explanationSteps: [
      '総勘定元帳（T勘定）の摘要欄には、常に「反対側（相手）の勘定科目」を書きます。',
      '決算整理（前払保険料の繰延）と決算振替（損益→繰越利益剰余金）の流れをセットで押さえましょう。',
    ],
    totalPoints: 25,
  },
];

export const Q2_WORD_BANK_MINIS: TableUnit[] = [
  {
    id: 'q2-mini-10',
    targetYear: 2027,
    version: '2027.1',
    section: 'q2',
    topic: '勘定記入（語群選択）',
    difficulty: 'basic',
    isFullSet: false,
    title: '売掛金勘定の摘要（相手科目）の選択',
    prompt: '売掛金 ¥180,000 を約束手形で回収しました。売掛金勘定の貸方摘要に入る勘定科目を選んでください。',
    columns: [
      { label: '日付', align: 'center', width: '64px' },
      { label: '貸方摘要', align: 'left', width: '180px' },
      { label: '金額（円）', align: 'right', width: '110px' },
    ],
    rows: [
      { cells: [cell('6/10', 'center'), cell({ blankId: 'b1' }), cell(180000, 'right')] },
    ],
    blanks: [
      {
        id: 'b1',
        label: '売掛金勘定 貸方摘要',
        prompt: '語群から正しい相手科目を選択してください。',
        inputType: 'select',
        options: ['受取手形', '支払手形', '当座預金', '現金', '売上'],
        answer: '受取手形',
        points: 5,
        explanation: '仕訳は「借方：受取手形／貸方：売掛金」のため、売掛金勘定の貸方摘要は「受取手形」です。',
      },
    ],
    summary: '約束手形を受け取った場合は「受取手形」を借方に記入します。',
    explanationSteps: ['売掛金が減少した理由＝相手科目（受取手形）を貸方摘要に書きます。'],
    totalPoints: 5,
  },
  {
    id: 'q2-mini-11',
    targetYear: 2027,
    version: '2027.1',
    section: 'q2',
    topic: '勘定記入（語群選択）',
    difficulty: 'standard',
    isFullSet: false,
    title: '再振替時の勘定科目（語群選択）',
    prompt: '前期末に「未払給料」を計上していました。翌期首（4/1）の未払給料勘定の借方摘要に入る科目を選んでください。',
    columns: [
      { label: '日付', align: 'center', width: '64px' },
      { label: '借方摘要', align: 'left', width: '180px' },
      { label: '金額（円）', align: 'right', width: '110px' },
    ],
    rows: [
      { cells: [cell('4/1', 'center'), cell({ blankId: 'b1' }), cell(50000, 'right')] },
    ],
    blanks: [
      {
        id: 'b1',
        label: '未払給料勘定 借方摘要',
        prompt: '語群から正しい相手科目を選択してください。',
        inputType: 'select',
        options: ['給料', '前払給料', '現金', '損益', '繰越利益剰余金'],
        answer: '給料',
        points: 5,
        explanation: '再振替仕訳は「借方：未払給料／貸方：給料」のため、未払給料勘定の借方摘要は「給料」です。',
      },
    ],
    summary: '経過勘定の再振替は、前期末の決算整理仕訳のちょうど逆仕訳を行います。',
    explanationSteps: ['前期末：給料／未払給料 → 翌期首：未払給料／給料。'],
    totalPoints: 5,
  },
  {
    id: 'q2-mini-12',
    targetYear: 2027,
    version: '2027.1',
    section: 'q2',
    topic: '勘定記入（語群選択）',
    difficulty: 'standard',
    isFullSet: false,
    title: '貸倒引当金勘定の摘要（語群選択）',
    prompt: '決算整理で差額補充法により貸倒引当金を増額しました。貸倒引当金勘定の貸方摘要に入る科目を選んでください。',
    columns: [
      { label: '日付', align: 'center', width: '64px' },
      { label: '貸方摘要', align: 'left', width: '190px' },
      { label: '金額（円）', align: 'right', width: '110px' },
    ],
    rows: [
      { cells: [cell('3/31', 'center'), cell({ blankId: 'b1' }), cell(12000, 'right')] },
    ],
    blanks: [
      {
        id: 'b1',
        label: '貸倒引当金勘定 貸方摘要',
        prompt: '語群から正しい相手科目を選択してください。',
        inputType: 'select',
        options: ['貸倒引当金繰入', '貸倒引当金戻入', '貸倒損失', '償却債権取立益', '売掛金'],
        answer: '貸倒引当金繰入',
        points: 5,
        explanation: '仕訳は「借方：貸倒引当金繰入／貸方：貸倒引当金」のため、貸方摘要は「貸倒引当金繰入」です。',
      },
    ],
    summary: '引当金の補充（増加）は費用「貸倒引当金繰入」、減少は収益「貸倒引当金戻入」です。',
    explanationSteps: ['増額時の仕訳：借方「貸倒引当金繰入」／貸方「貸倒引当金」。'],
    totalPoints: 5,
  },
];
