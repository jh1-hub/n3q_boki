import type { SectionType, TableUnit } from '../types';

interface DynamicTableTemplate {
  key: string;
  section: 'q2' | 'q3';
  topic: string;
  build: (seed: number, id: string) => TableUnit;
}

const V = '1.0.0';
const YEAR = 2027;

/** Deterministic PRNG (Mulberry32) so any generated id resolves identically every time. */
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function fmt(n: number): string {
  return n.toLocaleString('ja-JP');
}

export const DYNAMIC_TABLE_TEMPLATES: DynamicTableTemplate[] = [
  /* ===================== 第2問（帳簿・台帳・純資産） ===================== */
  {
    key: 'dt2-avg',
    section: 'q2',
    topic: '商品有高帳',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const q1 = pick(rng, [10, 20, 30, 40]);
      const p1 = pick(rng, [100, 120, 140, 160, 180]);
      const q2 = q1; // equal qty guarantees exact integer average unit price
      const diff = pick(rng, [20, 40, 60]);
      const p2 = p1 + diff;
      const avg = (p1 + p2) / 2;
      const sell = pick(rng, [q1 - 5, q1, q1 + 5]).valueOf();
      const sellSafe = Math.max(5, Math.min(q1 + q2 - 5, sell));
      const sellAmt = sellSafe * avg;
      const remQty = q1 + q2 - sellSafe;
      const remAmt = remQty * avg;
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q2',
        topic: '商品有高帳',
        difficulty: 'standard',
        isFullSet: false,
        title: '【数値変動】商品有高帳（移動平均法）',
        prompt: '移動平均法による商品有高帳の空欄［ア］〜［ウ］に当てはまる数値を入力しなさい。',
        notes: [
          `4/1 前月繰越: ${q1}個 @¥${fmt(p1)}`,
          `4/10 仕入: ${q2}個 @¥${fmt(p2)}`,
          `4/20 売上: ${sellSafe}個（払出）`,
        ],
        columns: [
          { label: '日付', align: 'center', width: '56px' },
          { label: '摘要', align: 'left', width: '80px' },
          { label: '数量', align: 'right', width: '64px' },
          { label: '単価', align: 'right', width: '84px' },
          { label: '金額（円）', align: 'right', width: '104px' },
        ],
        rows: [
          { cells: [{ text: '4/1', align: 'center' }, { text: '前月繰越' }, { text: `${q1}`, align: 'right' }, { text: `${fmt(p1)}`, align: 'right' }, { text: `${fmt(q1 * p1)}`, align: 'right' }] },
          { cells: [{ text: '4/10', align: 'center' }, { text: '仕入' }, { text: `${q2}`, align: 'right' }, { text: `${fmt(p2)}`, align: 'right' }, { text: `${fmt(q2 * p2)}`, align: 'right' }] },
          { cells: [{ text: '4/20', align: 'center' }, { text: '売上（払出）' }, { text: `${sellSafe}`, align: 'right' }, { blankId: 'b1' }, { blankId: 'b2' }] },
          { highlight: 'subtotal', cells: [{ text: '4/30', align: 'center', bold: true }, { text: '次月繰越', bold: true }, { text: `${remQty}`, align: 'right', bold: true }, { text: `${fmt(avg)}`, align: 'right', bold: true }, { blankId: 'b3' }] },
        ],
        blanks: [
          { id: 'b1', label: '［ア］払出単価', prompt: '4/20の払出単価（円）', inputType: 'number', answer: avg, unit: '円', points: 1, explanation: `(${fmt(q1 * p1)} + ${fmt(q2 * p2)}) ÷ ${q1 + q2}個 = ${fmt(avg)}円。` },
          { id: 'b2', label: '［イ］払出金額', prompt: '4/20の払出金額（円）', inputType: 'number', answer: sellAmt, unit: '円', points: 1, explanation: `${sellSafe}個 × ${fmt(avg)}円 = ${fmt(sellAmt)}円。` },
          { id: 'b3', label: '［ウ］次月繰越額', prompt: '4/30の残高金額（円）', inputType: 'number', answer: remAmt, unit: '円', points: 1, explanation: `${remQty}個 × ${fmt(avg)}円 = ${fmt(remAmt)}円。` },
        ],
        summary: '移動平均法では仕入のたびに「合計金額 ÷ 合計数量」で新しい平均単価を算出します。',
        explanationSteps: [
          `仕入直後の平均単価 = (${fmt(q1 * p1)} + ${fmt(q2 * p2)}) ÷ (${q1} + ${q2}) = ${fmt(avg)}円。`,
          `払出金額 = ${sellSafe} × ${fmt(avg)} = ${fmt(sellAmt)}円。`,
          `残高 = ${remQty} × ${fmt(avg)} = ${fmt(remAmt)}円。`,
        ],
        totalPoints: 3,
      };
    },
  },
  {
    key: 'dt2-fifo',
    section: 'q2',
    topic: '先入先出法',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const q1 = pick(rng, [10, 15, 20, 25]);
      const p1 = pick(rng, [200, 250, 300, 350]);
      const q2 = pick(rng, [20, 30, 40]);
      const p2 = p1 + pick(rng, [30, 50, 80]);
      const sellFrom2 = pick(rng, [5, 10, 15]);
      const sellTotal = q1 + sellFrom2;
      const cogs = q1 * p1 + sellFrom2 * p2;
      const remQty = q2 - sellFrom2;
      const remAmt = remQty * p2;
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q2',
        topic: '先入先出法',
        difficulty: 'standard',
        isFullSet: false,
        title: '【数値変動】商品有高帳（先入先出法）',
        prompt: `先入先出法で4/20に${sellTotal}個を売り上げたときの売上原価（払出合計）と月末残高を求めなさい。`,
        notes: [
          `4/1 前月繰越: ${q1}個 @¥${fmt(p1)}`,
          `4/10 仕入: ${q2}個 @¥${fmt(p2)}`,
          `4/20 売上: ${sellTotal}個（古い単価から先に払い出す）`,
        ],
        columns: [
          { label: '項目', align: 'left', width: '160px' },
          { label: '数量', align: 'right', width: '80px' },
          { label: '金額（円）', align: 'right', width: '120px' },
        ],
        rows: [
          { cells: [{ text: '4/20 売上原価（払出計）' }, { text: `${sellTotal}`, align: 'right' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: '4/30 月末在庫残高', bold: true }, { text: `${remQty}`, align: 'right', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: '売上原価（払出計）', prompt: '払出金額の合計（円）', inputType: 'number', answer: cogs, unit: '円', points: 1, explanation: `${q1}×${fmt(p1)} + ${sellFrom2}×${fmt(p2)} = ${fmt(cogs)}円。` },
          { id: 'b2', label: '月末在庫残高', prompt: '月末に残る在庫金額（円）', inputType: 'number', answer: remAmt, unit: '円', points: 1, explanation: `残 ${remQty}個 × @${fmt(p2)} = ${fmt(remAmt)}円。` },
        ],
        summary: '先入先出法では「古いロットを使い切ってから、新しいロットへ進む」順番を守ります。',
        explanationSteps: [
          `先出分: ${q1}個 × ${fmt(p1)} = ${fmt(q1 * p1)}円。`,
          `次出分: ${sellFrom2}個 × ${fmt(p2)} = ${fmt(sellFrom2 * p2)}円。合計 ${fmt(cogs)}円。`,
          `残高: (${q2} − ${sellFrom2})個 × ${fmt(p2)} = ${fmt(remAmt)}円。`,
        ],
        totalPoints: 2,
      };
    },
  },
  {
    key: 'dt2-petty',
    section: 'q2',
    topic: '小口現金出納帳',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const fund = pick(rng, [30000, 40000, 50000, 60000]);
      const e1 = randInt(rng, 2, 6) * 1000;
      const e2 = randInt(rng, 3, 7) * 1000;
      const e3 = randInt(rng, 2, 8) * 1000;
      const total = e1 + e2 + e3;
      const rem = fund - total;
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q2',
        topic: '小口現金出納帳',
        difficulty: 'basic',
        isFullSet: false,
        title: '【数値変動】小口現金出納帳（定額資金前渡法）',
        prompt: `定額資金前渡額 ¥${fmt(fund)} の小口現金について、支払報告に基づく週末の残高と補給額を求めなさい。`,
        notes: [
          `交通費: ¥${fmt(e1)} / 通信費: ¥${fmt(e2)} / 消耗品費: ¥${fmt(e3)}`,
          '補給は小切手を振り出して支払合計と同額を補充する（インプレスト・システム）。',
        ],
        columns: [
          { label: '項目', align: 'left', width: '170px' },
          { label: '金額（円）', align: 'right', width: '130px' },
        ],
        rows: [
          { cells: [{ text: '支払合計額' }, { text: `${fmt(total)}`, align: 'right' }] },
          { cells: [{ text: '補給前の残高' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: '週末の補給額', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: '補給前の残高', prompt: '支払報告後の小口現金残高（円）', inputType: 'number', answer: rem, unit: '円', points: 1, explanation: `${fmt(fund)} − ${fmt(total)} = ${fmt(rem)}円。` },
          { id: 'b2', label: '補給額', prompt: '定額に戻すための補給額（円）', inputType: 'number', answer: total, unit: '円', points: 1, explanation: '定額資金前渡法では「支払合計額＝補給額」となります。' },
        ],
        summary: '定額資金前渡法（インプレスト・システム）では、報告された支払合計と同額を補給します。',
        explanationSteps: [
          `支払合計 = ${fmt(e1)} + ${fmt(e2)} + ${fmt(e3)} = ${fmt(total)}円。`,
          `残高 = ${fmt(fund)} − ${fmt(total)} = ${fmt(rem)}円。`,
          `補給額 = ${fmt(total)}円（補給後残高が再び ${fmt(fund)}円）。`,
        ],
        totalPoints: 2,
      };
    },
  },
  {
    key: 'dt2-overdraft',
    section: 'q2',
    topic: '当座預金出納帳',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const start = randInt(rng, 10, 30) * 10000;
      const dep = randInt(rng, 5, 15) * 10000;
      const wd = start + dep + randInt(rng, 3, 12) * 10000;
      const overdraft = wd - (start + dep);
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q2',
        topic: '当座預金出納帳',
        difficulty: 'standard',
        isFullSet: false,
        title: '【数値変動】当座預金出納帳（当座借越残）',
        prompt: '当座借越契約（一勘定制・限度額50万円）の下で、引出後の借/貸区分と残高（正の数）を求めなさい。',
        notes: [
          `前月繰越（借方）: ¥${fmt(start)}`,
          `預入（売掛金入金）: ¥${fmt(dep)}`,
          `引出（小切手振出）: ¥${fmt(wd)}`,
        ],
        columns: [
          { label: '項目', align: 'left', width: '160px' },
          { label: '解答', align: 'right', width: '130px' },
        ],
        rows: [
          { cells: [{ text: '引出後の借/貸区分' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: '引出後の残高（円）', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: '借/貸区分', prompt: '残高の区分（借または貸）', inputType: 'select', options: ['借', '貸'], answer: '貸', points: 1, explanation: `残高 ${fmt(start + dep)}円を超えて引き出したため貸方残高（当座借越）です。` },
          { id: 'b2', label: '引出後残高', prompt: '残高金額（正の数・円）', inputType: 'number', answer: overdraft, unit: '円', points: 1, explanation: `${fmt(wd)} − ${fmt(start + dep)} = ${fmt(overdraft)}円。` },
        ],
        summary: '預入後の残高より引出額が大きい場合、差額が貸方残高（当座借越）となります。',
        explanationSteps: [
          `入金後残高 = ${fmt(start)} + ${fmt(dep)} = ${fmt(start + dep)}円（借）。`,
          `引出後 = ${fmt(wd)} − ${fmt(start + dep)} = ${fmt(overdraft)}円（貸）。`,
        ],
        totalPoints: 2,
      };
    },
  },
  {
    key: 'dt2-fixed-asset',
    section: 'q2',
    topic: '固定資産台帳',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const years = pick(rng, [4, 5, 8, 10]);
      const annual = pick(rng, [60000, 90000, 120000, 180000]);
      const cost = annual * years;
      const elapsedYears = randInt(rng, 1, Math.min(3, years - 1));
      const months = pick(rng, [4, 6, 8]); // months used in current year before sale
      const curDep = (annual * months) / 12;
      const totalDep = annual * elapsedYears + curDep;
      const bv = cost - totalDep;
      const candidates = [-30000, -15000, 10000, 25000].filter((g) => bv + g >= 1);
      const gainLoss = pick(rng, candidates);
      const salePrice = bv + gainLoss;
      const isGain = gainLoss > 0;
      const diffAccount = isGain ? '固定資産売却益' : '固定資産売却損';
      const diffAmount = Math.abs(gainLoss);
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q2',
        topic: '固定資産台帳',
        difficulty: 'advanced',
        isFullSet: false,
        title: '【数値変動】固定資産台帳（期中売却）',
        prompt: `取得原価 ¥${fmt(cost)}（耐用年数${years}年・残存0・定額法）の備品を、期首累計 ¥${fmt(annual * elapsedYears)} の状態で当期${months}か月使用後に ¥${fmt(salePrice)} で売却した。`,
        notes: [
          '売却日の月割減価償却費、売却直前の帳簿価額、売却損益の勘定科目（固定資産売却益／固定資産売却損）、および売却損益の金額（正の数）を入力しなさい。',
        ],
        columns: [
          { label: '項目', align: 'left', width: '175px' },
          { label: '金額・科目', align: 'right', width: '150px' },
        ],
        rows: [
          { cells: [{ text: '当期売却までの減価償却費' }, { blankId: 'b1' }] },
          { cells: [{ text: '売却直前の帳簿価額' }, { blankId: 'b2' }] },
          { cells: [{ text: '売却損益の勘定科目' }, { blankId: 'b3' }] },
          { highlight: 'subtotal', cells: [{ text: '売却損益の金額（正の数）', bold: true }, { blankId: 'b4' }] },
        ],
        blanks: [
          { id: 'b1', label: '当期減価償却費', prompt: '売却までの月割償却費（円）', inputType: 'number', answer: curDep, unit: '円', points: 1, explanation: `${fmt(annual)} × ${months}/12 = ${fmt(curDep)}円。` },
          { id: 'b2', label: '売却直前の帳簿価額', prompt: '取得原価から累計額（期首＋当期）を引いた金額（円）', inputType: 'number', answer: bv, unit: '円', points: 1, explanation: `${fmt(cost)} − (${fmt(annual * elapsedYears)} + ${fmt(curDep)}) = ${fmt(bv)}円。` },
          {
            id: 'b3',
            label: '売却損益の勘定科目',
            prompt: '売却価額と帳簿価額の差額に用いる勘定科目',
            inputType: 'select',
            options: ['固定資産売却益', '固定資産売却損'],
            answer: diffAccount,
            points: 1,
            explanation: `売却価額 ${fmt(salePrice)}円 が帳簿価額 ${fmt(bv)}円 を${isGain ? '上回るため「固定資産売却益」' : '下回るため「固定資産売却損」'}です。`,
          },
          { id: 'b4', label: '売却損益の金額', prompt: '売却損益の金額（正の数・円）', inputType: 'number', answer: diffAmount, unit: '円', points: 1, explanation: `|${fmt(salePrice)} − ${fmt(bv)}| = ${fmt(diffAmount)}円（${diffAccount}）。` },
        ],
        summary: '期中売却は「期首からの月割償却 → 売却時帳簿価額 → 売却価額との差額（益か損かを判定）」の3ステップです。',
        explanationSteps: [
          `年間償却額 = ${fmt(cost)} ÷ ${years} = ${fmt(annual)}円。`,
          `当期${months}か月分 = ${fmt(curDep)}円。`,
          `売却時帳簿価額 = ${fmt(cost)} − ${fmt(totalDep)} = ${fmt(bv)}円 → 売却価額 ${fmt(salePrice)}円との差額は ${diffAccount} ${fmt(diffAmount)}円。`,
        ],
        totalPoints: 4,
      };
    },
  },
  {
    key: 'dt2-dividend',
    section: 'q2',
    topic: '純資産・剰余金配当',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const cap = pick(rng, [1000000, 2000000, 4000000]);
      const capLimit = cap / 4;
      const room = pick(rng, [10000, 15000, 40000, 80000]);
      const existingTotal = capLimit - room;
      const div = pick(rng, [100000, 200000, 300000, 500000]);
      const tenth = div / 10;
      const reserve = Math.min(tenth, room);
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q2',
        topic: '純資産・剰余金配当',
        difficulty: 'standard',
        isFullSet: false,
        title: '【数値変動】剰余金の配当と利益準備金上限',
        prompt: `資本金 ¥${fmt(cap)}、既存の資本準備金＋利益準備金合計 ¥${fmt(existingTotal)} の会社が、配当 ¥${fmt(div)} を決議した。`,
        notes: [
          '会社法の規定（「配当の1/10」と「資本金の1/4 −（資本準備金＋利益準備金）」のいずれか小さい額）に基づき計算しなさい。',
        ],
        columns: [
          { label: '項目', align: 'left', width: '185px' },
          { label: '金額（円）', align: 'right', width: '130px' },
        ],
        rows: [
          { cells: [{ text: '利益準備金の積立額' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: '繰越利益剰余金の減少合計', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: '利益準備金積立額', prompt: '今回積み立てる利益準備金（円）', inputType: 'number', answer: reserve, unit: '円', points: 1, explanation: `配当の1/10(${fmt(tenth)}) と 上限差額(${fmt(room)}) の小さい方 = ${fmt(reserve)}円。` },
          { id: 'b2', label: '繰越利益剰余金減少合計', prompt: '配当金＋準備金積立額（円）', inputType: 'number', answer: div + reserve, unit: '円', points: 1, explanation: `${fmt(div)} + ${fmt(reserve)} = ${fmt(div + reserve)}円。` },
        ],
        summary: '準備金の積立額は「配当の1/10」と「資本金の1/4 − 既存準備金合計」の小さい方を選びます。',
        explanationSteps: [
          `積立上限差額 = ${fmt(capLimit)} − ${fmt(existingTotal)} = ${fmt(room)}円。`,
          `配当の1/10 = ${fmt(tenth)}円 → 積立額は ${fmt(reserve)}円。`,
        ],
        totalPoints: 2,
      };
    },
  },

  /* ===================== 第3問（決算整理単独・数値変動） ===================== */
  {
    key: 'dt3-cogs',
    section: 'q3',
    topic: '売上原価',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const beg = randInt(rng, 8, 25) * 10000;
      const pur = randInt(rng, 120, 260) * 10000;
      const end = randInt(rng, 10, 30) * 10000;
      const cogs = beg + pur - end;
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q3',
        topic: '売上原価',
        difficulty: 'basic',
        isFullSet: false,
        title: '【数値変動】売上原価とB/S商品（し・くり・くり・し）',
        prompt: '次の商品資料から、P/L売上原価とB/S繰越商品（商品）を求めなさい。',
        notes: [
          `期首商品棚卸高: ¥${fmt(beg)}`,
          `当期商品仕入高: ¥${fmt(pur)}`,
          `期末商品棚卸高: ¥${fmt(end)}`,
        ],
        columns: [
          { label: '項目', align: 'left', width: '175px' },
          { label: '金額（円）', align: 'right', width: '130px' },
        ],
        rows: [
          { cells: [{ text: 'P/L 売上原価' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: 'B/S 商品（繰越商品）', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: '売上原価', prompt: 'P/Lの売上原価（円）', inputType: 'number', answer: cogs, unit: '円', points: 1, explanation: `${fmt(beg)} + ${fmt(pur)} − ${fmt(end)} = ${fmt(cogs)}円。` },
          { id: 'b2', label: 'B/S 商品', prompt: 'B/Sに表示する商品（円）', inputType: 'number', answer: end, unit: '円', points: 1, explanation: 'B/Sには期末商品棚卸高をそのまま表示します。' },
        ],
        summary: '売上原価 ＝ 期首商品 ＋ 当期仕入 − 期末商品。',
        explanationSteps: [
          `し・くり・くり・し: 期首 ${fmt(beg)} を仕入へ振替、期末 ${fmt(end)} を仕入から控除。`,
          `結果: 売上原価 ${fmt(cogs)}円、B/S商品 ${fmt(end)}円。`,
        ],
        totalPoints: 2,
      };
    },
  },
  {
    key: 'dt3-allowance-add',
    section: 'q3',
    topic: '貸倒引当金',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const ar = randInt(rng, 30, 80) * 10000;
      const notes = randInt(rng, 10, 40) * 10000;
      const rate = pick(rng, [2, 3]);
      const target = ((ar + notes) * rate) / 100;
      const cur = Math.max(1000, Math.floor(target * pick(rng, [0.3, 0.4, 0.5]) / 1000) * 1000);
      const add = target - cur;
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q3',
        topic: '貸倒引当金',
        difficulty: 'standard',
        isFullSet: false,
        title: '【数値変動】貸倒引当金（差額補充法・繰入）',
        prompt: `売掛金 ¥${fmt(ar)}・受取手形 ¥${fmt(notes)} の合計に ${rate}% の貸倒引当金を設定する（整理前残高 ¥${fmt(cur)}）。`,
        notes: ['目標設定額と貸倒引当金繰入額を求めなさい。'],
        columns: [
          { label: '項目', align: 'left', width: '175px' },
          { label: '金額（円）', align: 'right', width: '130px' },
        ],
        rows: [
          { cells: [{ text: '貸倒引当金 目標額' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: '貸倒引当金繰入額', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: '目標額', prompt: '期末の貸倒引当金残高（円）', inputType: 'number', answer: target, unit: '円', points: 1, explanation: `(${fmt(ar)} + ${fmt(notes)}) × ${rate}% = ${fmt(target)}円。` },
          { id: 'b2', label: '繰入額', prompt: '差額補充の繰入額（円）', inputType: 'number', answer: add, unit: '円', points: 1, explanation: `${fmt(target)} − ${fmt(cur)} = ${fmt(add)}円。` },
        ],
        summary: '売掛金＋受取手形の合計に率を掛け、整理前残高を引いた不足額を繰り入れます。',
        explanationSteps: [
          `対象債権計 = ${fmt(ar + notes)}円 × ${rate}% = ${fmt(target)}円。`,
          `繰入額 = ${fmt(target)} − ${fmt(cur)} = ${fmt(add)}円。`,
        ],
        totalPoints: 2,
      };
    },
  },
  {
    key: 'dt3-allowance-rev',
    section: 'q3',
    topic: '貸倒引当金',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const ar = randInt(rng, 25, 65) * 10000;
      const rate = pick(rng, [2, 3]);
      const target = (ar * rate) / 100;
      const excess = pick(rng, [2000, 3500, 5000, 6500]);
      const cur = target + excess;
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q3',
        topic: '貸倒引当金',
        difficulty: 'standard',
        isFullSet: false,
        title: '【数値変動】貸倒引当金（戻入パターン）',
        prompt: `売掛金 ¥${fmt(ar)} に ${rate}% の貸倒引当金を設定する（整理前残高 ¥${fmt(cur)}・差額補充法）。`,
        notes: ['目標額と貸倒引当金戻入額（収益・正の数）を求めなさい。'],
        columns: [
          { label: '項目', align: 'left', width: '175px' },
          { label: '金額（円）', align: 'right', width: '130px' },
        ],
        rows: [
          { cells: [{ text: '貸倒引当金 目標額' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: '貸倒引当金戻入額', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: '目標額', prompt: '期末の貸倒引当金残高（円）', inputType: 'number', answer: target, unit: '円', points: 1, explanation: `${fmt(ar)} × ${rate}% = ${fmt(target)}円。` },
          { id: 'b2', label: '戻入額', prompt: '貸倒引当金戻入額（円）', inputType: 'number', answer: excess, unit: '円', points: 1, explanation: `${fmt(cur)} − ${fmt(target)} = ${fmt(excess)}円（収益）。` },
        ],
        summary: '整理前残高＞目標額のときは、超過分を「貸倒引当金戻入（収益）」とします。',
        explanationSteps: [
          `仕訳: 貸倒引当金 ${fmt(excess)} / 貸倒引当金戻入 ${fmt(excess)}。`,
          `精算表・P/Lでは「貸方（収益）」欄に記入します。`,
        ],
        totalPoints: 2,
      };
    },
  },
  {
    key: 'dt3-depr',
    section: 'q3',
    topic: '減価償却',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const years = pick(rng, [5, 10, 20, 25]);
      const dep = pick(rng, [40000, 60000, 80000, 120000]);
      const cost = dep * years;
      const oldYears = randInt(rng, 1, Math.min(4, years - 1));
      const oldAcc = dep * oldYears;
      const newAcc = oldAcc + dep;
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q3',
        topic: '減価償却',
        difficulty: 'basic',
        isFullSet: false,
        title: '【数値変動】減価償却費と整理後累計額',
        prompt: `取得原価 ¥${fmt(cost)}（耐用年数${years}年・残存0・定額法・間接法）の整理前累計額が ¥${fmt(oldAcc)} のとき、決算後の金額を求めなさい。`,
        notes: ['当期減価償却費と、整理後の減価償却累計額を入力しなさい。'],
        columns: [
          { label: '項目', align: 'left', width: '175px' },
          { label: '金額（円）', align: 'right', width: '130px' },
        ],
        rows: [
          { cells: [{ text: '当期 減価償却費' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: '整理後 減価償却累計額', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: '減価償却費', prompt: '当期の減価償却費（円）', inputType: 'number', answer: dep, unit: '円', points: 1, explanation: `${fmt(cost)} ÷ ${years}年 = ${fmt(dep)}円。` },
          { id: 'b2', label: '整理後累計額', prompt: '決算後の減価償却累計額（円）', inputType: 'number', answer: newAcc, unit: '円', points: 1, explanation: `${fmt(oldAcc)} + ${fmt(dep)} = ${fmt(newAcc)}円。` },
        ],
        summary: '間接法では、整理前累計額に当期償却費を足した額がB/Sの控除項目となります。',
        explanationSteps: [
          `当期償却費 = ${fmt(cost)} ÷ ${years} = ${fmt(dep)}円。`,
          `整理後累計額 = ${fmt(oldAcc)} + ${fmt(dep)} = ${fmt(newAcc)}円。`,
        ],
        totalPoints: 2,
      };
    },
  },
  {
    key: 'dt3-accrual',
    section: 'q3',
    topic: '経過勘定',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const monthly = pick(rng, [4000, 5000, 6000, 8000, 10000, 12000]);
      const annual = monthly * 12;
      const startMonth = pick(rng, [7, 8, 9, 10, 11, 12, 1]);
      // Fiscal year ends 3/31
      const currentMonths = startMonth >= 4 ? 16 - startMonth : 4 - startMonth;
      const prepaidMonths = 12 - currentMonths;
      const currentExp = monthly * currentMonths;
      const prepaidAmt = monthly * prepaidMonths;
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q3',
        topic: '経過勘定',
        difficulty: 'standard',
        isFullSet: false,
        title: '【数値変動】前払保険料（月割計算）',
        prompt: `決算日3月31日。当期${startMonth}月1日に向こう1年分の保険料 ¥${fmt(annual)} を支払い、支払保険料で処理している。`,
        notes: ['月割計算で当期のP/L支払保険料と、B/Sの前払費用を求めなさい。'],
        columns: [
          { label: '項目', align: 'left', width: '175px' },
          { label: '金額（円）', align: 'right', width: '130px' },
        ],
        rows: [
          { cells: [{ text: 'P/L 支払保険料（当期分）' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: 'B/S 前払費用（翌期分）', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: 'P/L 支払保険料', prompt: `当期${currentMonths}か月分の費用（円）`, inputType: 'number', answer: currentExp, unit: '円', points: 1, explanation: `${fmt(annual)} × ${currentMonths}/12 = ${fmt(currentExp)}円。` },
          { id: 'b2', label: 'B/S 前払費用', prompt: `翌期${prepaidMonths}か月分の繰延額（円）`, inputType: 'number', answer: prepaidAmt, unit: '円', points: 1, explanation: `${fmt(annual)} × ${prepaidMonths}/12 = ${fmt(prepaidAmt)}円。` },
        ],
        summary: '決算日3/31までを「当期分（P/L）」、4/1以降を「翌期分（前払費用・B/S）」と数えます。',
        explanationSteps: [
          `当期分: ${startMonth}月〜3月の ${currentMonths}か月 × @${fmt(monthly)} = ${fmt(currentExp)}円。`,
          `翌期分: 4月以降の ${prepaidMonths}か月 × @${fmt(monthly)} = ${fmt(prepaidAmt)}円。`,
        ],
        totalPoints: 2,
      };
    },
  },
  {
    key: 'dt3-tax',
    section: 'q3',
    topic: '法人税等',
    build: (seed, id) => {
      const rng = makeRng(seed);
      const preTaxProfit = randInt(rng, 25, 60) * 10000;
      const tax = randInt(rng, 6, 15) * 10000;
      const interim = randInt(rng, 2, 5) * 10000;
      const unpaid = tax - interim;
      const netProfit = preTaxProfit - tax;
      return {
        id,
        targetYear: YEAR,
        version: V,
        section: 'q3',
        topic: '法人税等',
        difficulty: 'standard',
        isFullSet: false,
        title: '【数値変動】法人税等の確定と未払法人税等',
        prompt: `税引前当期純利益 ¥${fmt(preTaxProfit)}、中間納付（仮払法人税等）¥${fmt(interim)}。法人税等を ¥${fmt(tax)} と確定計上した。`,
        notes: ['B/Sの未払法人税等と、P/Lの税引後当期純利益を求めなさい。'],
        columns: [
          { label: '項目', align: 'left', width: '175px' },
          { label: '金額（円）', align: 'right', width: '130px' },
        ],
        rows: [
          { cells: [{ text: 'B/S 未払法人税等' }, { blankId: 'b1' }] },
          { highlight: 'subtotal', cells: [{ text: 'P/L 当期純利益（税引後）', bold: true }, { blankId: 'b2' }] },
        ],
        blanks: [
          { id: 'b1', label: '未払法人税等', prompt: '仮払充当後の未払額（円）', inputType: 'number', answer: unpaid, unit: '円', points: 1, explanation: `確定 ${fmt(tax)} − 仮払 ${fmt(interim)} = ${fmt(unpaid)}円。` },
          { id: 'b2', label: '当期純利益', prompt: '税引後当期純利益（円）', inputType: 'number', answer: netProfit, unit: '円', points: 1, explanation: `${fmt(preTaxProfit)} − ${fmt(tax)} = ${fmt(netProfit)}円。` },
        ],
        summary: '未払法人税等＝確定額−仮払額、税引後純利益＝税引前利益−確定額（仮払額は引きません）。',
        explanationSteps: [
          `仕訳: 法人税、住民税及び事業税 ${fmt(tax)} / 仮払法人税等 ${fmt(interim)}・未払法人税等 ${fmt(unpaid)}。`,
          `当期純利益 = ${fmt(preTaxProfit)} − ${fmt(tax)} = ${fmt(netProfit)}円。`,
        ],
        totalPoints: 2,
      };
    },
  },
];

const DYNAMIC_PREFIX = 'dtab-';

export function isDynamicTableUnitId(id: string): boolean {
  return id.startsWith(DYNAMIC_PREFIX);
}

export function resolveDynamicTableUnit(id: string): TableUnit | undefined {
  if (!isDynamicTableUnitId(id)) return undefined;
  const rest = id.slice(DYNAMIC_PREFIX.length);
  const sep = rest.indexOf('::');
  if (sep === -1) return undefined;
  const key = rest.slice(0, sep);
  const seed = Number(rest.slice(sep + 2));
  if (!Number.isFinite(seed)) return undefined;
  const tpl = DYNAMIC_TABLE_TEMPLATES.find((t) => t.key === key);
  if (!tpl) return undefined;
  return tpl.build(seed, id);
}

export function buildDynamicTableQueue(
  section: 'q2' | 'q3',
  count = 6
): { section: SectionType; id: string }[] {
  const pool = DYNAMIC_TABLE_TEMPLATES.filter((t) => t.section === section);
  const result: { section: SectionType; id: string }[] = [];
  for (let i = 0; i < count; i++) {
    const tpl = pool[i % pool.length];
    const seed = Math.floor(Math.random() * 1_000_000_000);
    result.push({
      section,
      id: `${DYNAMIC_PREFIX}${tpl.key}::${seed}`,
    });
  }
  return result;
}
