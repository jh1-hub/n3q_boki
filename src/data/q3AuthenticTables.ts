import type { TableCell, TableRow, TableUnit } from '../types';

type Val = number | string | { blankId: string } | null | undefined;

const fmt = (n: number): string => n.toLocaleString('en-US');

function numCell(v: Val, align: 'left' | 'right' | 'center' = 'right', bold = false): TableCell {
  if (v === null || v === undefined || v === '') return { text: '', align };
  if (typeof v === 'object') return { blankId: v.blankId, align };
  return { text: typeof v === 'number' ? fmt(v) : v, align, bold };
}

function acctCell(v: Val, bold = false): TableCell {
  if (v === null || v === undefined || v === '') return { text: '', align: 'left' };
  if (typeof v === 'object') return { blankId: v.blankId, align: 'left' };
  return { text: String(v), align: 'left', bold };
}

// 9-column authentic 8桁精算表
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

type WsRow = [Val, Val, Val, Val, Val, Val, Val, Val, Val];

function wsRow(r: WsRow, highlight?: TableRow['highlight']): TableRow {
  const bold = highlight === 'total' || highlight === 'subtotal';
  return {
    highlight,
    cells: [
      acctCell(r[0], bold),
      numCell(r[1], 'right', bold),
      numCell(r[2], 'right', bold),
      numCell(r[3], 'right', bold),
      numCell(r[4], 'right', bold),
      numCell(r[5], 'right', bold),
      numCell(r[6], 'right', bold),
      numCell(r[7], 'right', bold),
      numCell(r[8], 'right', bold),
    ],
  };
}

// 4-column authentic 勘定式 財務諸表（P/L + B/S）
const FS_COLS: TableUnit['columns'] = [
  { label: '科目（借方）', align: 'left', width: '170px' },
  { label: '金額（円）', align: 'right', width: '110px' },
  { label: '科目（貸方）', align: 'left', width: '170px' },
  { label: '金額（円）', align: 'right', width: '110px' },
];

type FsSideItem = [Val, Val];

function fsSectionHeader(title: string): TableRow {
  return {
    highlight: 'header',
    cells: [{ text: title, colSpan: 4, align: 'center', bold: true }],
  };
}

function fsSubHeader(leftTitle: string, rightTitle: string): TableRow {
  return {
    highlight: 'subtotal',
    cells: [
      { text: leftTitle, colSpan: 2, align: 'center', bold: true },
      { text: rightTitle, colSpan: 2, align: 'center', bold: true },
    ],
  };
}

function buildFsRows(
  plLeft: FsSideItem[],
  plRight: FsSideItem[],
  plTotal: number,
  bsLeft: FsSideItem[],
  bsRight: FsSideItem[],
  bsTotal: number
): TableRow[] {
  const rows: TableRow[] = [];
  rows.push(fsSectionHeader('損益計算書（P/L）'));
  rows.push(fsSubHeader('費用の部', '収益の部'));
  const plMax = Math.max(plLeft.length, plRight.length);
  for (let i = 0; i < plMax; i += 1) {
    const l = plLeft[i];
    const r = plRight[i];
    rows.push({
      cells: [
        acctCell(l?.[0]),
        numCell(l?.[1]),
        acctCell(r?.[0]),
        numCell(r?.[1]),
      ],
    });
  }
  rows.push({
    highlight: 'total',
    cells: [
      acctCell('合計', true),
      numCell('—', 'right', true),
      acctCell('合計', true),
      numCell('—', 'right', true),
    ],
  });

  rows.push(fsSectionHeader('貸借対照表（B/S）'));
  rows.push(fsSubHeader('資産の部', '負債・純資産の部'));
  const bsMax = Math.max(bsLeft.length, bsRight.length);
  for (let i = 0; i < bsMax; i += 1) {
    const l = bsLeft[i];
    const r = bsRight[i];
    rows.push({
      cells: [
        acctCell(l?.[0]),
        numCell(l?.[1]),
        acctCell(r?.[0]),
        numCell(r?.[1]),
      ],
    });
  }
  rows.push({
    highlight: 'total',
    cells: [
      acctCell('合計', true),
      numCell('—', 'right', true),
      acctCell('合計', true),
      numCell('—', 'right', true),
    ],
  });
  return rows;
}

// 3-column authentic 決算整理後残高試算表
const TB_COLS: TableUnit['columns'] = [
  { label: '勘定科目', align: 'left', width: '190px' },
  { label: '借方（円）', align: 'right', width: '125px' },
  { label: '貸方（円）', align: 'right', width: '125px' },
];

type TbRow = [Val, Val, Val];

function buildTbRows(items: TbRow[], total: number): TableRow[] {
  return [
    ...items.map((r) => ({
      cells: [acctCell(r[0]), numCell(r[1]), numCell(r[2])],
    })),
    {
      highlight: 'total',
      cells: [
        acctCell('合計', true),
        numCell('—', 'right', true),
        numCell('—', 'right', true),
      ],
    },
  ];
}

interface Q3TableOverride {
  columns: TableUnit['columns'];
  rows: TableRow[];
  stripPreTbNotes?: boolean;
  promptOverride?: string;
}

export const Q3_AUTHENTIC_TABLES: Record<string, Q3TableOverride> = {
  // ===== 8桁精算表 (9 columns) =====
  'q3-set-1': {
    columns: WS_COLS,
    rows: [
      wsRow(['現金預金', 400000, '', '', '', '', '', 400000, '']),
      wsRow(['売掛金', 500000, '', '', '', '', '', 500000, '']),
      wsRow(['繰越商品', 120000, '', 150000, 120000, '', '', { blankId: 'b1' }, '']),
      wsRow(['通信費', 30000, '', '', 12000, 18000, '', '', '']),
      wsRow(['備品', 600000, '', '', '', '', '', 600000, '']),
      wsRow(['買掛金', '', 350000, '', '', '', '', '', 350000]),
      wsRow(['貸倒引当金', '', 4000, '', 6000, '', '', '', { blankId: 'b3' }]),
      wsRow(['備品減価償却累計額', '', 180000, '', 60000, '', '', '', { blankId: 'b4' }]),
      wsRow(['資本金', '', 1000000, '', '', '', '', '', 1000000]),
      wsRow(['売上', '', 2466000, '', '', '', 2466000, '', '']),
      wsRow(['仕入', 1400000, '', 120000, 150000, { blankId: 'b5' }, '', '', '']),
      wsRow(['給料', 650000, '', 50000, '', { blankId: 'b6' }, '', '', '']),
      wsRow(['支払保険料', 60000, '', '', 30000, { blankId: 'b7' }, '', '', '']),
      wsRow(['支払家賃', 240000, '', '', '', 240000, '', '', '']),
      wsRow(['試算表 合計', 4000000, 4000000, '', '', '', '', '', ''], 'subtotal'),
      wsRow(['貸倒引当金繰入', '', '', 6000, '', { blankId: 'b8' }, '', '', '']),
      wsRow(['貯蔵品', '', '', 12000, '', '', '', { blankId: 'b2' }, '']),
      wsRow(['減価償却費', '', '', 60000, '', 60000, '', '', '']),
      wsRow(['前払保険料', '', '', 30000, '', '', '', 30000, '']),
      wsRow(['未払給料', '', '', '', 50000, '', '', '', { blankId: 'b9' }]),
      wsRow(['当期純利益', '', '', '', '', { blankId: 'b10' }, '', '', '(貸方同額)'], 'subtotal'),
      wsRow(['合計', '', '', 428000, 428000, '—', '—', '—', '—'], 'total'),
    ],
  },

  'q3-set-4': {
    columns: WS_COLS,
    rows: [
      wsRow(['現金預金', 700000, '', '', '', '', '', 700000, '']),
      wsRow(['売掛金', 400000, '', '', '', '', '', 400000, '']),
      wsRow(['繰越商品', 100000, '', 130000, 100000, '', '', { blankId: 'b1' }, '']),
      wsRow(['通信費', 25000, '', '', 9000, 16000, '', '', '']),
      wsRow(['備品', 400000, '', '', '', '', '', 400000, '']),
      wsRow(['買掛金', '', 300000, '', '', '', '', '', 300000]),
      wsRow(['借入金', '', 200000, '', '', '', '', '', 200000]),
      wsRow(['貸倒引当金', '', 10000, 2000, '', '', '', '', { blankId: 'b2' }]),
      wsRow(['備品減価償却累計額', '', 120000, '', 50000, '', '', '', { blankId: 'b3' }]),
      wsRow(['資本金', '', 800000, '', '', '', '', '', 800000]),
      wsRow(['売上', '', 2005000, '', '', '', 2005000, '', '']),
      wsRow(['受取家賃', '', 120000, 20000, '', '', { blankId: 'b6' }, '', '']),
      wsRow(['仕入', 1200000, '', 100000, 130000, { blankId: 'b4' }, '', '', '']),
      wsRow(['給料', 550000, '', '', '', 550000, '', '', '']),
      wsRow(['支払家賃', 180000, '', '', '', 180000, '', '', '']),
      wsRow(['試算表 合計', 3555000, 3555000, '', '', '', '', '', ''], 'subtotal'),
      wsRow(['貸倒引当金戻入', '', '', '', 2000, '', { blankId: 'b5' }, '', '']),
      wsRow(['貯蔵品', '', '', 9000, '', '', '', 9000, '']),
      wsRow(['減価償却費', '', '', 50000, '', 50000, '', '', '']),
      wsRow(['支払利息', '', '', 15000, '', { blankId: 'b7' }, '', '', '']),
      wsRow(['前受家賃', '', '', '', 20000, '', '', '', { blankId: 'b8' }]),
      wsRow(['未払利息', '', '', '', 15000, '', '', '', { blankId: 'b9' }]),
      wsRow(['当期純利益', '', '', '', '', { blankId: 'b10' }, '', '', '(貸方同額)'], 'subtotal'),
      wsRow(['合計', '', '', 326000, 326000, '—', '—', '—', '—'], 'total'),
    ],
  },

  'q3-set-8': {
    columns: WS_COLS,
    stripPreTbNotes: true,
    promptOverride: '次の決算整理事項に基づき、8桁精算表の空欄を埋めて完成させてください。（単位：円）',
    rows: [
      wsRow(['現金預金', 540000, '', '', '', '', '', 540000, '']),
      wsRow(['売掛金', 450000, '', '', '', '', '', 450000, '']),
      wsRow(['繰越商品', 100000, '', 130000, 100000, '', '', { blankId: 'b2' }, '']),
      wsRow(['建物', 1200000, '', '', '', '', '', 1200000, '']),
      wsRow(['仮払消費税', 140000, '', '', 140000, '', '', '', '']),
      wsRow(['買掛金', '', 250000, '', '', '', '', '', 250000]),
      wsRow(['借入金', '', 300000, '', '', '', '', '', 300000]),
      wsRow(['仮受消費税', '', 220000, 220000, '', '', '', '', '']),
      wsRow(['貸倒引当金', '', 12000, 3000, '', '', '', '', { blankId: 'b3' }]),
      wsRow(['建物減価償却累計額', '', 240000, '', 40000, '', '', '', { blankId: 'b6' }]),
      wsRow(['資本金', '', 800000, '', '', '', '', '', 800000]),
      wsRow(['繰越利益剰余金', '', 178000, '', '', '', '', '', 178000]),
      wsRow(['売上', '', 2300000, '', '', '', 2300000, '', '']),
      wsRow(['仕入', 1400000, '', 100000, 130000, { blankId: 'b1' }, '', '', '']),
      wsRow(['給料', 360000, '', 30000, '', { blankId: 'b8' }, '', '', '']),
      wsRow(['支払保険料', 60000, '', '', 24000, { blankId: 'b7' }, '', '', '']),
      wsRow(['旅費交通費', 50000, '', '', '', 50000, '', '', '']),
      wsRow(['試算表 合計', 4300000, 4300000, '', '', '', '', '', ''], 'subtotal'),
      wsRow(['貸倒引当金戻入', '', '', '', 3000, '', { blankId: 'b4' }, '', '']),
      wsRow(['減価償却費', '', '', 40000, '', { blankId: 'b5' }, '', '', '']),
      wsRow(['前払保険料', '', '', 24000, '', '', '', 24000, '']),
      wsRow(['未払給料', '', '', '', 30000, '', '', '', 30000]),
      wsRow(['未払消費税', '', '', '', 80000, '', '', '', { blankId: 'b9' }]),
      wsRow(['当期純利益', '', '', '', '', { blankId: 'b10' }, '', '', '(貸方同額)'], 'subtotal'),
      wsRow(['合計', '', '', 547000, 547000, '—', '—', '—', '—'], 'total'),
    ],
  },

  'q3-set-9': {
    columns: WS_COLS,
    stripPreTbNotes: true,
    promptOverride: '次の決算整理事項に基づき、8桁精算表の金額欄および追加の勘定科目欄を埋めて完成させてください。（単位：円）',
    rows: [
      wsRow(['現金', 150000, '', '', '', '', '', 150000, '']),
      wsRow(['当座預金', 450000, '', '', '', '', '', 450000, '']),
      wsRow(['売掛金', 400000, '', '', '', '', '', 400000, '']),
      wsRow(['繰越商品', 90000, '', 120000, 90000, '', '', { blankId: 'b2' }, '']),
      wsRow(['備品', 500000, '', '', '', '', '', 500000, '']),
      wsRow(['買掛金', '', 280000, '', '', '', '', '', 280000]),
      wsRow(['借入金', '', 300000, '', '', '', '', '', 300000]),
      wsRow(['貸倒引当金', '', 10000, 2000, '', '', '', '', { blankId: 'b3' }]),
      wsRow(['備品減価償却累計額', '', 150000, '', 50000, '', '', '', { blankId: 'b5' }]),
      wsRow(['資本金', '', 600000, '', '', '', '', '', 600000]),
      wsRow(['繰越利益剰余金', '', 130000, '', '', '', '', '', 130000]),
      wsRow(['売上', '', 2400000, '', '', '', 2400000, '', '']),
      wsRow(['仕入', 1500000, '', 90000, 120000, { blankId: 'b1' }, '', '', '']),
      wsRow(['給料', 480000, '', 30000, '', { blankId: 'b7' }, '', '', '']),
      wsRow(['支払家賃', 260000, '', '', 20000, { blankId: 'b6' }, '', '', '']),
      wsRow(['通信費', 40000, '', '', 15000, 25000, '', '', '']),
      wsRow(['試算表 合計', 3870000, 3870000, '', '', '', '', '', ''], 'subtotal'),
      wsRow([{ blankId: 'b8' }, '', '', '', 2000, '', 2000, '', '']),
      wsRow(['減価償却費', '', '', 50000, '', { blankId: 'b4' }, '', '', '']),
      wsRow([{ blankId: 'b9' }, '', '', 20000, '', '', '', 20000, '']),
      wsRow(['未払給料', '', '', '', 30000, '', '', '', 30000]),
      wsRow(['貯蔵品', '', '', 15000, '', '', '', 15000, '']),
      wsRow(['当期純利益', '', '', '', '', { blankId: 'b10' }, '', '', '(貸方同額)'], 'subtotal'),
      wsRow(['合計', '', '', 327000, 327000, '—', '—', '—', '—'], 'total'),
    ],
  },

  // ===== 勘定式 財務諸表（損益計算書・貸借対照表） =====
  'q3-set-2': {
    columns: FS_COLS,
    promptOverride: '次の決算整理前残高試算表と決算整理事項から、損益計算書（P/L）および貸借対照表（B/S）の空欄を埋めてください。（単位：円）',
    rows: buildFsRows(
      [
        ['売上原価', { blankId: 'b2' }],
        ['給料', 560000],
        ['水道光熱費', 90000],
        ['広告宣伝費', 150000],
        ['貸倒引当金繰入', { blankId: 'b3' }],
        ['減価償却費', { blankId: 'b4' }],
        ['支払利息', { blankId: 'b5' }],
        ['当期純利益', { blankId: 'b6' }],
      ],
      [
        ['売上高', 2680000],
        ['受取手数料', { blankId: 'b1' }],
      ],
      2780000,
      [
        ['現金預金', 700000],
        ['売掛金（控除後）', { blankId: 'b7' }],
        ['商品', 140000],
        ['建物（控除後）', { blankId: 'b8' }],
      ],
      [
        ['買掛金', 380000],
        ['借入金', 300000],
        ['前受手数料', { blankId: 'b9' }],
        ['未払利息', 16000],
        ['資本金', 1000000],
        ['繰越利益剰余金', { blankId: 'b10' }],
      ],
      2128000
    ),
  },

  'q3-set-5': {
    columns: FS_COLS,
    promptOverride: '次の決算整理前残高試算表と決算整理事項から、損益計算書（P/L）および貸借対照表（B/S）の空欄を埋めてください。（単位：円）',
    rows: buildFsRows(
      [
        ['売上原価', { blankId: 'b1' }],
        ['給料', 420000],
        ['支払家賃', 150000],
        ['支払保険料', { blankId: 'b4' }],
        ['貸倒引当金繰入', { blankId: 'b2' }],
        ['減価償却費', { blankId: 'b3' }],
        ['法人税、住民税及び事業税', 98000],
        ['当期純利益', { blankId: 'b9' }],
      ],
      [
        ['売上高', 2500000],
        ['受取利息', { blankId: 'b5' }],
      ],
      2520000,
      [
        ['現金預金', 650000],
        ['売掛金（控除後）', { blankId: 'b6' }],
        ['商品', 140000],
        ['前払費用', 16000],
        ['未収収益', 8000],
        ['建物（控除後）', { blankId: 'b7' }],
      ],
      [
        ['買掛金', 380000],
        ['借入金', 326000],
        ['未払法人税等', { blankId: 'b8' }],
        ['資本金', 900000],
        ['繰越利益剰余金', { blankId: 'b10' }],
      ],
      2059000
    ),
  },

  'q3-set-6': {
    columns: FS_COLS,
    promptOverride: '次の決算整理前残高試算表と決算整理事項から、損益計算書（P/L）および貸借対照表（B/S）の空欄を埋めてください。（単位：円）',
    rows: buildFsRows(
      [
        ['売上原価', { blankId: 'b1' }],
        ['給料', 520000],
        ['支払家賃', { blankId: 'b4' }],
        ['広告宣伝費', 60000],
        ['通信費', 6000],
        ['雑損', 4000],
        ['貸倒引当金繰入', { blankId: 'b2' }],
        ['減価償却費', { blankId: 'b3' }],
        ['法人税、住民税及び事業税', 110000],
        ['当期純利益', { blankId: 'b9' }],
      ],
      [
        ['売上高', 2800000],
        ['受取手数料', { blankId: 'b5' }],
      ],
      2825000,
      [
        ['現金及び預金', 700000],
        ['受取手形・売掛金（控除後）', { blankId: 'b6' }],
        ['商品', 150000],
        ['前払費用', 20000],
        ['未収収益', 5000],
        ['備品（控除後）', { blankId: 'b7' }],
      ],
      [
        ['買掛金', 320000],
        ['借入金', 400000],
        ['未払法人税等', { blankId: 'b8' }],
        ['資本金', 800000],
        ['繰越利益剰余金', { blankId: 'b10' }],
      ],
      1817000
    ),
  },

  'q3-set-10': {
    columns: FS_COLS,
    promptOverride: '次の決算整理前残高試算表と決算整理事項から、損益計算書（P/L）および貸借対照表（B/S）の金額欄・表示科目欄を埋めてください。（単位：円）',
    rows: buildFsRows(
      [
        ['売上原価', { blankId: 'b1' }],
        ['給料', 500000],
        ['支払保険料', { blankId: 'b3' }],
        ['支払利息', 30000],
        ['貸倒引当金繰入', { blankId: 'b2' }],
        ['減価償却費', 50000],
        ['法人税、住民税及び事業税', 80000],
        ['当期純利益', { blankId: 'b7' }],
      ],
      [
        ['売上高', 2700000],
        ['受取家賃', { blankId: 'b4' }],
      ],
      2775000,
      [
        ['現金及び預金', 700000],
        ['受取手形・売掛金（控除後）', 490000],
        ['商品', 140000],
        [{ blankId: 'b8' }, 36000],
        [{ blankId: 'b9' }, 15000],
        ['建物（控除後）', { blankId: 'b5' }],
      ],
      [
        ['買掛金', 300000],
        ['借入金', 600000],
        [{ blankId: 'b10' }, 12000],
        ['未払法人税等', { blankId: 'b6' }],
        ['資本金', 1000000],
        ['繰越利益剰余金', '(前期+純利益)'],
      ],
      2531000
    ),
  },

  // ===== 決算整理後残高試算表 (3 columns) =====
  'q3-set-3': {
    columns: TB_COLS,
    promptOverride: '次の決算整理前残高試算表と決算整理事項から、決算整理後残高試算表の空欄を埋めて完成させてください。（単位：円）',
    rows: buildTbRows(
      [
        ['現金', 250000, ''],
        ['当座預金', 600000, ''],
        ['売掛金', 450000, ''],
        ['繰越商品', { blankId: 'b2' }, ''],
        ['未収家賃', { blankId: 'b3' }, ''],
        ['車両運搬具', 800000, ''],
        ['現金過不足', { blankId: 'b1' }, ''],
        ['買掛金', '', 320000],
        ['未払法人税等', '', { blankId: 'b8' }],
        ['貸倒引当金', '', { blankId: 'b9' }],
        ['車両減価償却累計額', '', 300000],
        ['資本金', '', 1000000],
        ['繰越利益剰余金', '', 175000],
        ['売上', '', 2700000],
        ['受取家賃', '', { blankId: 'b10' }],
        ['仕入', { blankId: 'b4' }, ''],
        ['給料', 540000, ''],
        ['支払家賃', 200000, ''],
        ['水道光熱費', 6000, ''],
        ['雑損', { blankId: 'b5' }, ''],
        ['貸倒引当金繰入', 4000, ''],
        ['減価償却費', { blankId: 'b6' }, ''],
        ['法人税、住民税及び事業税', { blankId: 'b7' }, ''],
      ],
      4664000
    ),
  },

  'q3-set-7': {
    columns: TB_COLS,
    promptOverride: '次の決算整理前残高試算表と決算整理事項から、決算整理後残高試算表の空欄を埋めて完成させてください。（単位：円）',
    rows: buildTbRows(
      [
        ['現金', 690000, ''],
        ['電子記録債権', 150000, ''],
        ['売掛金', 350000, ''],
        ['繰越商品', { blankId: 'b3' }, ''],
        ['貯蔵品', { blankId: 'b2' }, ''],
        ['車両運搬具', 1000000, ''],
        ['当座借越', '', { blankId: 'b1' }],
        ['買掛金', '', 280000],
        ['借入金', '', 500000],
        ['未払利息', '', { blankId: 'b6' }],
        ['未払法人税等', '', { blankId: 'b7' }],
        ['貸倒引当金', '', { blankId: 'b4' }],
        ['車両減価償却累計額', '', { blankId: 'b5' }],
        ['資本金', '', 700000],
        ['繰越利益剰余金', '', 156000],
        ['売上', '', 2800000],
        ['仕入', { blankId: 'b8' }, ''],
        ['給料', 480000, ''],
        ['通信費', { blankId: 'b9' }, ''],
        ['租税公課', { blankId: 'b10' }, ''],
        ['支払利息', 25000, ''],
        ['貸倒引当金繰入', 6000, ''],
        ['減価償却費', 200000, ''],
        ['法人税、住民税及び事業税', 60000, ''],
      ],
      5001000
    ),
  },

  'q3-set-11': {
    columns: TB_COLS,
    promptOverride: '次の決算整理前残高試算表と決算整理事項から、決算整理後残高試算表の空欄を埋めて完成させてください。（単位：円）',
    rows: buildTbRows(
      [
        ['現金', 220000, ''],
        ['当座預金', 580000, ''],
        ['売掛金', 500000, ''],
        ['繰越商品', { blankId: 'b1' }, ''],
        ['車両運搬具', 900000, ''],
        ['買掛金', '', 320000],
        ['借入金', '', 400000],
        ['未払費用', '', { blankId: 'b7' }],
        ['前受家賃', '', { blankId: 'b8' }],
        ['未払消費税', '', { blankId: 'b10' }],
        ['貸倒引当金', '', { blankId: 'b2' }],
        ['車両減価償却累計額', '', { blankId: 'b4' }],
        ['資本金', '', 800000],
        ['繰越利益剰余金', '', 134000],
        ['売上', '', 2300000],
        ['受取家賃', '', { blankId: 'b9' }],
        ['仕入', { blankId: 'b5' }, ''],
        ['給料', 450000, ''],
        ['法定福利費', { blankId: 'b6' }, ''],
        ['広告宣伝費', 80000, ''],
        ['貸倒引当金繰入', { blankId: 'b3' }, ''],
        ['減価償却費', 180000, ''],
      ],
      4714000
    ),
  },
};

export function applyQ3AuthenticTable(unit: TableUnit): TableUnit {
  const override = Q3_AUTHENTIC_TABLES[unit.id];
  if (!override) return unit;
  const notes = override.stripPreTbNotes
    ? (unit.notes ?? []).filter(
        (line) => !line.startsWith('整理前借方:') && !line.startsWith('整理前貸方:')
      )
    : unit.notes;
  return {
    ...unit,
    prompt: override.promptOverride ?? unit.prompt,
    notes,
    columns: override.columns,
    rows: override.rows,
  };
}
