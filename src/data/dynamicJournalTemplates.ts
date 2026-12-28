import type { Difficulty, JournalQuestion } from '../types';

const V = '1.5.0';
const YEAR = 2027;

const opts = (...extra: string[]) =>
  Array.from(
    new Set([
      ...extra,
      '現金',
      '普通預金',
      '当座預金',
      '売掛金',
      '買掛金',
      '仕入',
      '売上',
    ])
  );

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  const rng = createSeededRandom(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function fmt(n: number): string {
  return n.toLocaleString('ja-JP');
}

export interface DynamicJournalTemplate {
  id: string;
  topic: string;
  difficulty: Difficulty;
  label: string;
  generate: (rng: () => number, instanceId: string) => JournalQuestion;
}

/**
 * 数値・月数・利率が毎回ランダムに変わる動的バリエーション16種。
 * シードを問題ID（例：dyn-07~481293）に含めるため、中断再開・復習・振り返りでも
 * 同じ問題文・同じ正答が完全に再現される。
 */
export const DYNAMIC_JOURNAL_TEMPLATES: DynamicJournalTemplate[] = [
  {
    id: 'dyn-01',
    topic: '商品売買',
    difficulty: 'basic',
    label: '一部現金・一部掛け仕入',
    generate: (rng, instanceId) => {
      const total = pick(rng, [80000, 100000, 120000, 150000, 180000, 220000, 250000, 320000]);
      const cashRatio = pick(rng, [0.2, 0.25, 0.4, 0.5]);
      const cash = Math.round(total * cashRatio);
      const credit = total - cash;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '商品売買',
        difficulty: 'basic',
        patternTag: '数値ランダム：仕入複合',
        prompt: `商品¥${fmt(total)}を仕入れ、代金のうち¥${fmt(cash)}は現金で支払い、残額は掛けとした。`,
        debit: [{ account: '仕入', amount: total }],
        credit: [
          { account: '現金', amount: cash },
          { account: '買掛金', amount: credit },
        ],
        accountOptions: opts('前払金', '支払手形', '未払金', '繰越商品'),
        summary: '三分法による商品仕入（現金＋買掛金）の基本複合仕訳です。',
        explanationSteps: [
          `商品総額を借方「仕入 ${fmt(total)}」。`,
          `現金支払分を貸方「現金 ${fmt(cash)}」。`,
          `残額 ${fmt(total)} − ${fmt(cash)} = ${fmt(credit)} を貸方「買掛金 ${fmt(credit)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-02',
    topic: '商品売買',
    difficulty: 'standard',
    label: 'クレジット売掛金（料率変動）',
    generate: (rng, instanceId) => {
      const sales = pick(rng, [100000, 150000, 200000, 250000, 300000, 400000, 500000]);
      const ratePct = pick(rng, [2, 3, 4, 5, 6]);
      const fee = Math.round((sales * ratePct) / 100);
      const net = sales - fee;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '商品売買',
        difficulty: 'standard',
        patternTag: '数値ランダム：クレジット売上',
        prompt: `商品¥${fmt(sales)}をクレジットカード払いで販売した。信販会社への決済手数料は販売代金の${ratePct}%であり、販売時に計上する。`,
        debit: [
          { account: 'クレジット売掛金', amount: net },
          { account: '支払手数料', amount: fee },
        ],
        credit: [{ account: '売上', amount: sales }],
        accountOptions: opts('クレジット売掛金', '支払手数料', '未収入金', '受取手数料'),
        summary: '販売時に手数料を差し引いて「クレジット売掛金」を計上します。',
        explanationSteps: [
          `売上総額を貸方「売上 ${fmt(sales)}」。`,
          `手数料：${fmt(sales)} × ${ratePct}% = ${fmt(fee)}（借方「支払手数料」）。`,
          `差額 ${fmt(sales)} − ${fmt(fee)} = ${fmt(net)}（借方「クレジット売掛金」）。`,
        ],
        examTip: '売上高から手数料を引かないこと！総額が貸方「売上」です。',
        points: 3,
      };
    },
  },
  {
    id: 'dyn-03',
    topic: '現金預金',
    difficulty: 'standard',
    label: '売掛金回収と振込手数料',
    generate: (rng, instanceId) => {
      const ar = pick(rng, [80000, 120000, 160000, 200000, 240000, 350000, 420000]);
      const fee = pick(rng, [220, 330, 440, 550, 660, 770, 880]);
      const received = ar - fee;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '現金預金',
        difficulty: 'standard',
        patternTag: '数値ランダム：振込手数料',
        prompt: `売掛金¥${fmt(ar)}の回収にあたり、振込手数料¥${fmt(fee)}（当社負担）を差し引かれた残額が当座預金口座に振り込まれた。`,
        debit: [
          { account: '当座預金', amount: received },
          { account: '支払手数料', amount: fee },
        ],
        credit: [{ account: '売掛金', amount: ar }],
        accountOptions: opts('支払手数料', '受取手数料', '発送費', '雑損'),
        summary: '当社負担の振込手数料は「支払手数料」として計上します。',
        explanationSteps: [
          `回収対象の売掛金全額を貸方「売掛金 ${fmt(ar)}」。`,
          `当社負担の手数料を借方「支払手数料 ${fmt(fee)}」。`,
          `実入金 ${fmt(ar)} − ${fmt(fee)} = ${fmt(received)} を借方「当座預金」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-04',
    topic: '現金預金',
    difficulty: 'standard',
    label: '当座借越の決算振替',
    generate: (rng, instanceId) => {
      const balance = pick(rng, [40000, 50000, 60000, 80000, 90000, 120000]);
      const over = pick(rng, [30000, 40000, 50000, 70000, 80000, 100000]);
      const pay = balance + over;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '現金預金',
        difficulty: 'standard',
        patternTag: '数値ランダム：当座借越（決算振替）',
        prompt: `決算日を迎えた。当座預金勘定に借方残高¥${fmt(balance)}の状態で小切手¥${fmt(pay)}を振り出した（当座借越契約あり）まま、その後の入出金はなかった。なお、記帳は、期中は残高を超えて引き出しても当座預金勘定だけで行い、決算日に当座預金勘定の貸方残高を当座借越勘定へ振り替えることとする。決算日における振替仕訳を行いなさい。`,
        debit: [{ account: '当座預金', amount: over }],
        credit: [{ account: '当座借越', amount: over }],
        accountOptions: opts('当座借越', '借入金', '支払手形', '未払金'),
        summary: '決算日に残った当座預金勘定の貸方残高（残高超過分）を「当座借越」へ振り替えます。',
        explanationSteps: [
          `当座預金勘定の貸方残高：${fmt(pay)} − ${fmt(balance)} = ${fmt(over)}円。`,
          `借方「当座預金 ${fmt(over)}」で貸方残高を解消。`,
          `貸方「当座借越 ${fmt(over)}」として負債に振り替えます。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-05',
    topic: '手形・電子記録債権',
    difficulty: 'standard',
    label: '手形貸付金・利息天引き',
    generate: (rng, instanceId) => {
      const principal = pick(rng, [300000, 400000, 500000, 600000, 800000, 1000000]);
      const ratePct = pick(rng, [2, 3, 4, 6]);
      const months = pick(rng, [3, 6, 9, 12]);
      const interest = Math.round((principal * ratePct * months) / (100 * 12));
      const net = principal - interest;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '手形・電子記録債権',
        difficulty: 'standard',
        patternTag: '数値ランダム：手形貸付',
        prompt: `取引先に¥${fmt(principal)}を約束手形を受け取って貸し付け（期間${months}か月・年利率${ratePct}%）、利息を差し引いた残額を普通預金から振り込んだ。`,
        debit: [{ account: '貸付金', amount: principal }],
        credit: [
          { account: '普通預金', amount: net },
          { account: '受取利息', amount: interest },
        ],
        accountOptions: opts('貸付金', '受取利息', '受取手形', '支払利息'),
        summary: '金銭の貸付で受け取った約束手形は「貸付金」で処理し、天引き利息は「受取利息」とします。',
        explanationSteps: [
          `利息：${fmt(principal)} × ${ratePct}% × ${months} ÷ 12 = ${fmt(interest)}円。`,
          `貸付元本を借方「貸付金 ${fmt(principal)}」。`,
          `貸方「受取利息 ${fmt(interest)}」「普通預金 ${fmt(net)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-06',
    topic: '債権・債務',
    difficulty: 'standard',
    label: '給料支給と源泉・社保控除',
    generate: (rng, instanceId) => {
      const gross = pick(rng, [240000, 280000, 300000, 340000, 380000, 420000]);
      const tax = pick(rng, [12000, 15000, 18000, 21000, 24000]);
      const soc = pick(rng, [24000, 28000, 32000, 36000, 40000]);
      const net = gross - tax - soc;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '債権・債務',
        difficulty: 'standard',
        patternTag: '数値ランダム：給料支給',
        prompt: `従業員の給料¥${fmt(gross)}を支給するにあたり、源泉所得税¥${fmt(tax)}と社会保険料の従業員負担分¥${fmt(soc)}を差し引き、残額を普通預金から振り込んだ。`,
        debit: [{ account: '給料', amount: gross }],
        credit: [
          { account: '所得税預り金', amount: tax },
          { account: '社会保険料預り金', amount: soc },
          { account: '普通預金', amount: net },
        ],
        accountOptions: opts('給料', '所得税預り金', '社会保険料預り金', '法定福利費'),
        summary: '天引き分を各預り金に分けて記帳し、給料は総支給額で費用計上します。',
        explanationSteps: [
          `総支給額：借方「給料 ${fmt(gross)}」。`,
          `控除分：貸方「所得税預り金 ${fmt(tax)}」「社会保険料預り金 ${fmt(soc)}」。`,
          `振込額：${fmt(gross)} − ${fmt(tax)} − ${fmt(soc)} = ${fmt(net)}（貸方「普通預金」）。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-07',
    topic: '固定資産',
    difficulty: 'standard',
    label: '期中取得の減価償却（月割計算）',
    generate: (rng, instanceId) => {
      const years = pick(rng, [4, 5, 6, 8]);
      const annual = pick(rng, [60000, 90000, 120000, 150000, 180000, 240000]);
      const cost = annual * years;
      const startMonthInfo = pick(rng, [
        { month: 5, count: 11 },
        { month: 6, count: 10 },
        { month: 7, count: 9 },
        { month: 8, count: 8 },
        { month: 9, count: 7 },
        { month: 10, count: 6 },
        { month: 11, count: 5 },
        { month: 12, count: 4 },
        { month: 1, count: 3 },
      ]);
      const dep = (annual * startMonthInfo.count) / 12;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '固定資産',
        difficulty: 'standard',
        patternTag: '数値ランダム：月割減価償却',
        prompt: `当期首は4月1日である。${startMonthInfo.month}月1日に取得した備品（取得原価¥${fmt(cost)}、耐用年数${years}年、残存価額ゼロ、定額法・間接法）の決算整理仕訳を行いなさい。なお、資産別の減価償却累計額勘定を用いること。`,
        debit: [{ account: '減価償却費', amount: dep }],
        credit: [{ account: '備品減価償却累計額', amount: dep }],
        accountOptions: opts('減価償却費', '備品減価償却累計額', '備品', '減価償却累計額'),
        summary: `期中取得した固定資産は取得月から3月末までの${startMonthInfo.count}か月分で月割り計算します。`,
        explanationSteps: [
          `年間償却額：${fmt(cost)} ÷ ${years}年 = ${fmt(annual)}円。`,
          `${startMonthInfo.month}月〜3月は${startMonthInfo.count}か月分。`,
          `${fmt(annual)} × ${startMonthInfo.count} ÷ 12 = ${fmt(dep)}円。`,
        ],
        examTip: '月数は必ず「取得月の1日〜決算月末」まで指差し確認しましょう。',
        points: 3,
      };
    },
  },
  {
    id: 'dyn-08',
    topic: '固定資産',
    difficulty: 'advanced',
    label: '固定資産の期中売却（損益計算）',
    generate: (rng, instanceId) => {
      const years = pick(rng, [4, 5, 6]);
      const annual = pick(rng, [120000, 180000, 240000]);
      const cost = annual * years;
      const usedYears = pick(rng, [1, 2]);
      const accum = annual * usedYears;
      const months = pick(rng, [3, 6, 9]);
      const curDep = (annual * months) / 12;
      const bv = cost - accum - curDep;
      const diff = pick(rng, [-50000, -30000, -20000, 20000, 30000, 40000]);
      const price = bv + diff;
      const isGain = diff > 0;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '固定資産',
        difficulty: 'advanced',
        patternTag: '数値ランダム：固定資産期中売却',
        prompt: `取得原価¥${fmt(cost)}、前期末までの減価償却累計額¥${fmt(accum)}の備品を、当期首から${months}か月経過後に¥${fmt(price)}で売却し、代金は翌月末に受け取ることとした（耐用年数${years}年、残存価額ゼロ、定額法・間接法）。当期の減価償却費は月割で計上する。`,
        debit: isGain
          ? [
              { account: '備品減価償却累計額', amount: accum },
              { account: '減価償却費', amount: curDep },
              { account: '未収入金', amount: price },
            ]
          : [
              { account: '備品減価償却累計額', amount: accum },
              { account: '減価償却費', amount: curDep },
              { account: '未収入金', amount: price },
              { account: '固定資産売却損', amount: Math.abs(diff) },
            ],
        credit: isGain
          ? [
              { account: '備品', amount: cost },
              { account: '固定資産売却益', amount: diff },
            ]
          : [{ account: '備品', amount: cost }],
        accountOptions: opts(
          '備品減価償却累計額',
          '減価償却費',
          '未収入金',
          '備品',
          '固定資産売却益',
          '固定資産売却損'
        ),
        summary: `売却時の帳簿価額（¥${fmt(bv)}）と売却額（¥${fmt(price)}）の差額を${isGain ? '売却益' : '売却損'}として計上します。`,
        explanationSteps: [
          `当期${months}か月分の償却費：(${fmt(cost)} ÷ ${years}) × ${months} ÷ 12 = ${fmt(curDep)}円。`,
          `売却時帳簿価額：${fmt(cost)} − ${fmt(accum)} − ${fmt(curDep)} = ${fmt(bv)}円。`,
          `差額：${fmt(price)} − ${fmt(bv)} = ${isGain ? `売却益 ${fmt(diff)}` : `売却損 ${fmt(Math.abs(diff))}`}円。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-09',
    topic: '貸倒引当金',
    difficulty: 'standard',
    label: '貸倒引当金（差額補充法）',
    generate: (rng, instanceId) => {
      const ar = pick(rng, [800000, 1000000, 1200000, 1500000, 1800000, 2400000]);
      const ratePct = pick(rng, [1, 2, 3]);
      const target = Math.round((ar * ratePct) / 100);
      const before = pick(rng, [4000, 6000, 8000, 10000]).valueOf();
      const safeBefore = before >= target ? Math.round(target / 4) : before;
      const add = target - safeBefore;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '貸倒引当金',
        difficulty: 'standard',
        patternTag: '数値ランダム：差額補充法',
        prompt: `決算において、売掛金および受取手形の期末残高合計¥${fmt(ar)}に対し${ratePct}%の貸倒引当金を設定する。なお、貸倒引当金の決算整理前残高は¥${fmt(safeBefore)}である（差額補充法）。`,
        debit: [{ account: '貸倒引当金繰入', amount: add }],
        credit: [{ account: '貸倒引当金', amount: add }],
        accountOptions: opts('貸倒引当金繰入', '貸倒引当金', '貸倒損失', '貸倒引当金戻入'),
        summary: '目標設定額から決算整理前残高を差し引いた不足額を繰り入れます。',
        explanationSteps: [
          `目標設定額：${fmt(ar)} × ${ratePct}% = ${fmt(target)}円。`,
          `補充額：${fmt(target)} − ${fmt(safeBefore)} = ${fmt(add)}円。`,
          `借方「貸倒引当金繰入 ${fmt(add)}」・貸方「貸倒引当金 ${fmt(add)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-10',
    topic: '経過勘定・再振替',
    difficulty: 'standard',
    label: '前払保険料の繰延（月割）',
    generate: (rng, instanceId) => {
      const monthly = pick(rng, [6000, 8000, 10000, 12000, 15000, 20000]);
      const annual = monthly * 12;
      const info = pick(rng, [
        { payMonth: 5, nextMonths: 1 },
        { payMonth: 6, nextMonths: 2 },
        { payMonth: 7, nextMonths: 3 },
        { payMonth: 8, nextMonths: 4 },
        { payMonth: 9, nextMonths: 5 },
        { payMonth: 10, nextMonths: 6 },
        { payMonth: 11, nextMonths: 7 },
        { payMonth: 12, nextMonths: 8 },
        { payMonth: 1, nextMonths: 9 },
        { payMonth: 2, nextMonths: 10 },
      ]);
      const prepaid = monthly * info.nextMonths;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '経過勘定・再振替',
        difficulty: 'standard',
        patternTag: '数値ランダム：前払保険料',
        prompt: `決算（3月31日）において、${info.payMonth}月1日に向こう1年分の保険料¥${fmt(annual)}を支払い、全額を支払保険料として処理していた。翌期分の繰延仕訳を行いなさい。`,
        debit: [{ account: '前払保険料', amount: prepaid }],
        credit: [{ account: '支払保険料', amount: prepaid }],
        accountOptions: opts('前払保険料', '支払保険料', '未払保険料', '前受収益'),
        summary: `翌期に属する${info.nextMonths}か月分を資産「前払保険料」へ繰り延べます。`,
        explanationSteps: [
          `1か月分：${fmt(annual)} ÷ 12 = ${fmt(monthly)}円。`,
          `翌期分は4月以降${info.nextMonths}か月分：${fmt(monthly)} × ${info.nextMonths} = ${fmt(prepaid)}円。`,
          `借方「前払保険料 ${fmt(prepaid)}」・貸方「支払保険料 ${fmt(prepaid)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-11',
    topic: '経過勘定・再振替',
    difficulty: 'standard',
    label: '未払利息の見越（利率・月数変動）',
    generate: (rng, instanceId) => {
      const principal = pick(rng, [600000, 1200000, 1800000, 2400000, 3000000]);
      const ratePct = pick(rng, [1, 2, 3, 4]);
      const months = pick(rng, [2, 3, 4, 5, 6, 8, 9]);
      const lastPayMonth = ((3 - months + 12) % 12) || 12;
      const interest = Math.round((principal * ratePct * months) / (100 * 12));
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '経過勘定・再振替',
        difficulty: 'standard',
        patternTag: '数値ランダム：未払利息',
        prompt: `決算（3月31日）において、借入金（元本¥${fmt(principal)}、年利${ratePct}%、直前の利払日は${lastPayMonth}月末・後払い）の当期分利息を見越計上する。なお、利息は月割りで計算する。`,
        debit: [{ account: '支払利息', amount: interest }],
        credit: [{ account: '未払利息', amount: interest }],
        accountOptions: opts('未払利息', '支払利息', '未収利息', '前払費用'),
        summary: `直前利払日の翌月から3月末までの${months}か月分を見越計上します。`,
        explanationSteps: [
          `年利：${fmt(principal)} × ${ratePct}% = ${fmt(Math.round((principal * ratePct) / 100))}円。`,
          `未払月数は${months}か月分。`,
          `見越額：${fmt(interest)}円（借方「支払利息」・貸方「未払利息」）。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-12',
    topic: '経過勘定・再振替',
    difficulty: 'standard',
    label: '前受家賃の繰延',
    generate: (rng, instanceId) => {
      const monthly = pick(rng, [25000, 30000, 40000, 45000, 50000, 60000]);
      const totalMonths = pick(rng, [6, 12]);
      const total = monthly * totalMonths;
      const nextMonths = totalMonths === 6 ? pick(rng, [1, 2, 3, 4]) : pick(rng, [2, 3, 5, 7, 8]);
      const curMonths = totalMonths - nextMonths;
      const startMonth = ((4 - curMonths + 12) % 12) || 12;
      const deferred = monthly * nextMonths;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '経過勘定・再振替',
        difficulty: 'standard',
        patternTag: '数値ランダム：前受家賃',
        prompt: `決算（3月31日）において、${startMonth}月1日に向こう${totalMonths}か月分の家賃¥${fmt(total)}を受け取っていた。翌期分の繰延仕訳を行いなさい。`,
        debit: [{ account: '受取家賃', amount: deferred }],
        credit: [{ account: '前受家賃', amount: deferred }],
        accountOptions: opts('前受家賃', '受取家賃', '未収家賃', '前払家賃'),
        summary: `当期分（${curMonths}か月）を超えた翌期分（${nextMonths}か月）を「前受家賃」へ繰り延べます。`,
        explanationSteps: [
          `1か月分：${fmt(total)} ÷ ${totalMonths} = ${fmt(monthly)}円。`,
          `翌期分 ${nextMonths}か月：${fmt(monthly)} × ${nextMonths} = ${fmt(deferred)}円。`,
          `借方「受取家賃 ${fmt(deferred)}」・貸方「前受家賃 ${fmt(deferred)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-13',
    topic: '消費税',
    difficulty: 'standard',
    label: '消費税の決算確定（納付／還付）',
    generate: (rng, instanceId) => {
      const receivedTax = pick(rng, [180000, 220000, 260000, 310000, 350000, 420000]);
      const delta = pick(rng, [-90000, -55000, -35000, 40000, 65000, 85000, 120000]);
      const paidTax = receivedTax - delta;
      const isPayable = delta > 0;
      const diff = Math.abs(delta);
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '消費税',
        difficulty: 'standard',
        patternTag: '数値ランダム：消費税決算',
        prompt: `決算において、仮受消費税¥${fmt(receivedTax)}と仮払消費税¥${fmt(paidTax)}を相殺し、${isPayable ? '納付すべき消費税額' : '還付を受ける消費税額'}を確定した（税抜方式）。`,
        debit: isPayable
          ? [{ account: '仮受消費税', amount: receivedTax }]
          : [
              { account: '仮受消費税', amount: receivedTax },
              { account: '未収入金', amount: diff },
            ],
        credit: isPayable
          ? [
              { account: '仮払消費税', amount: paidTax },
              { account: '未払消費税', amount: diff },
            ]
          : [{ account: '仮払消費税', amount: paidTax }],
        accountOptions: opts('仮受消費税', '仮払消費税', '未払消費税', '未収入金', '租税公課'),
        summary: isPayable
          ? '仮受消費税＞仮払消費税のため、差額を「未払消費税」（負債）とします。'
          : '仮払消費税＞仮受消費税のため、差額を「未収入金」（資産）とします。',
        explanationSteps: [
          `借方「仮受消費税 ${fmt(receivedTax)}」、貸方「仮払消費税 ${fmt(paidTax)}」で相殺。`,
          isPayable
            ? `差額 ${fmt(diff)} を貸方「未払消費税 ${fmt(diff)}」。`
            : `差額 ${fmt(diff)} を借方「未収入金 ${fmt(diff)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-14',
    topic: '税金・純資産',
    difficulty: 'advanced',
    label: '法人税等の決算確定（中間納付控除）',
    generate: (rng, instanceId) => {
      const annual = pick(rng, [240000, 280000, 340000, 420000, 500000, 640000]);
      const interim = pick(rng, [100000, 120000, 150000, 180000, 200000]);
      const remain = annual - interim;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '税金・純資産',
        difficulty: 'advanced',
        patternTag: '数値ランダム：法人税確定',
        prompt: `決算において、当期の法人税、住民税及び事業税の年税額が¥${fmt(annual)}と確定した。すでに中間納付額¥${fmt(interim)}を仮払法人税等として処理している。`,
        debit: [{ account: '法人税、住民税及び事業税', amount: annual }],
        credit: [
          { account: '仮払法人税等', amount: interim },
          { account: '未払法人税等', amount: remain },
        ],
        accountOptions: opts('法人税、住民税及び事業税', '仮払法人税等', '未払法人税等', '租税公課'),
        summary: '年税額を費用計上し、仮払法人税等を差し引いた残額を「未払法人税等」とします。',
        explanationSteps: [
          `借方「法人税、住民税及び事業税 ${fmt(annual)}」。`,
          `中間納付済みの貸方「仮払法人税等 ${fmt(interim)}」。`,
          `残額 ${fmt(annual)} − ${fmt(interim)} = ${fmt(remain)} を貸方「未払法人税等」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-15',
    topic: '税金・純資産',
    difficulty: 'advanced',
    label: '剰余金配当・利益準備金（上限判定）',
    generate: (rng, instanceId) => {
      const dividend = pick(rng, [200000, 300000, 400000, 500000, 600000]);
      const tenth = dividend / 10;
      const capLimit = pick(rng, [1000000, 1500000, 2000000]);
      const capital = capLimit * 4;
      const hitCap = rng() < 0.45;
      const room = hitCap ? Math.max(10000, tenth - pick(rng, [10000, 20000])) : capLimit - 200000;
      const existingReserve = capLimit - room;
      const reserve = Math.min(tenth, room);
      const total = dividend + reserve;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '税金・純資産',
        difficulty: 'advanced',
        patternTag: '数値ランダム：利益準備金',
        prompt: `株主総会で、繰越利益剰余金から配当金¥${fmt(dividend)}を支払うこと、および会社法の規定に基づく最低限の利益準備金を積み立てることが決議された（資本金¥${fmt(capital)}、既存の準備金合計¥${fmt(existingReserve)}）。`,
        debit: [{ account: '繰越利益剰余金', amount: total }],
        credit: [
          { account: '未払配当金', amount: dividend },
          { account: '利益準備金', amount: reserve },
        ],
        accountOptions: opts('繰越利益剰余金', '未払配当金', '利益準備金', '資本金'),
        summary: '①配当額の1/10 と ②資本金の1/4 − 既存準備金 の小さい方を積み立てます。',
        explanationSteps: [
          `① 配当額×1/10 ＝ ${fmt(tenth)}円。`,
          `② 上限残枠：${fmt(capLimit)} − ${fmt(existingReserve)} = ${fmt(room)}円。`,
          `小さい方 ${fmt(reserve)}円を貸方「利益準備金」、合計 ${fmt(total)}円を借方「繰越利益剰余金」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-16',
    topic: '訂正仕訳',
    difficulty: 'advanced',
    label: '訂正仕訳（科目＆金額の誤記帳）',
    generate: (rng, instanceId) => {
      const rightAmt = pick(rng, [24000, 32000, 38000, 46000, 54000]);
      const extra = pick(rng, [10000, 12000, 15000, 18000]);
      const wrongAmt = rightAmt + extra;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '訂正仕訳',
        difficulty: 'advanced',
        patternTag: '数値ランダム：訂正仕訳',
        prompt: `広告宣伝費¥${fmt(rightAmt)}を普通預金から支払った際、誤って「通信費 ${fmt(wrongAmt)} / 普通預金 ${fmt(wrongAmt)}」と記帳していたことが判明した。訂正仕訳を行いなさい。なお、訂正にあたっては、記録の誤りのみを部分的に修正する方法（相殺後の純額）によること。`,
        debit: [
          { account: '広告宣伝費', amount: rightAmt },
          { account: '普通預金', amount: extra },
        ],
        credit: [{ account: '通信費', amount: wrongAmt }],
        accountOptions: opts('広告宣伝費', '通信費', '消耗品費', '雑損'),
        summary: '「誤仕訳の逆仕訳 ＋ 正しい仕訳」を合算して訂正仕訳を作ります。',
        explanationSteps: [
          `逆仕訳：借方「普通預金 ${fmt(wrongAmt)}」・貸方「通信費 ${fmt(wrongAmt)}」。`,
          `正仕訳：借方「広告宣伝費 ${fmt(rightAmt)}」・貸方「普通預金 ${fmt(rightAmt)}」。`,
          `相殺して借方「広告宣伝費 ${fmt(rightAmt)}」「普通預金 ${fmt(extra)}」・貸方「通信費 ${fmt(wrongAmt)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-17',
    topic: '決算整理',
    difficulty: 'advanced',
    label: '売上原価算定（期首・期末2行）',
    generate: (rng, instanceId) => {
      const beg = pick(rng, [95000, 110000, 125000, 140000, 165000, 180000, 210000]);
      const end = pick(rng, [85000, 105000, 130000, 155000, 175000, 195000, 230000]);
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '決算整理',
        difficulty: 'advanced',
        patternTag: '数値ランダム：売上原価算定',
        prompt: `決算において、期首商品棚卸高¥${fmt(beg)}、期末商品棚卸高¥${fmt(end)}について、仕入勘定で売上原価を算定するための振替仕訳をまとめて行いなさい。`,
        debit: [
          { account: '仕入', amount: beg },
          { account: '繰越商品', amount: end },
        ],
        credit: [
          { account: '繰越商品', amount: beg },
          { account: '仕入', amount: end },
        ],
        accountOptions: opts('繰越商品', '仕入', '売上', '損益'),
        summary: 'し・くり・くり・しの2行を同時に行う売上原価算定仕訳です。',
        explanationSteps: [
          `期首振替：借方「仕入 ${fmt(beg)}」・貸方「繰越商品 ${fmt(beg)}」。`,
          `期末振替：借方「繰越商品 ${fmt(end)}」・貸方「仕入 ${fmt(end)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-18',
    topic: '決算整理',
    difficulty: 'standard',
    label: '貯蔵品への振替（切手＋印紙）',
    generate: (rng, instanceId) => {
      const stamps = pick(rng, [1200, 1800, 2400, 3200, 4500]);
      const revenueStamps = pick(rng, [2000, 3000, 4000, 5000, 6000]);
      const total = stamps + revenueStamps;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '決算整理',
        difficulty: 'standard',
        patternTag: '数値ランダム：貯蔵品振替',
        prompt: `決算にあたり、期中に費用計上していた郵便切手の未使用分¥${fmt(stamps)}と収入印紙の未使用分¥${fmt(revenueStamps)}を貯蔵品勘定に振り替える。`,
        debit: [{ account: '貯蔵品', amount: total }],
        credit: [
          { account: '通信費', amount: stamps },
          { account: '租税公課', amount: revenueStamps },
        ],
        accountOptions: opts('貯蔵品', '通信費', '租税公課', '消耗品費'),
        summary: '未使用の切手は通信費、収入印紙は租税公課を減らして貯蔵品（資産）へ振り替えます。',
        explanationSteps: [
          `合計 ${fmt(stamps)} ＋ ${fmt(revenueStamps)} = ${fmt(total)} を借方「貯蔵品」。`,
          `貸方「通信費 ${fmt(stamps)}」「租税公課 ${fmt(revenueStamps)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-19',
    topic: '商品売買',
    difficulty: 'standard',
    label: '仕入＋当社負担引取運賃',
    generate: (rng, instanceId) => {
      const goods = pick(rng, [120000, 150000, 180000, 220000, 250000, 320000]);
      const freight = pick(rng, [2500, 3000, 4500, 5000, 6000, 8000]);
      const total = goods + freight;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '商品売買',
        difficulty: 'standard',
        patternTag: '数値ランダム：仕入諸掛（当社負担）',
        prompt: `商品¥${fmt(goods)}を掛けで仕入れ、当社負担の引取運賃¥${fmt(freight)}を現金で支払った。`,
        debit: [{ account: '仕入', amount: total }],
        credit: [
          { account: '買掛金', amount: goods },
          { account: '現金', amount: freight },
        ],
        accountOptions: opts('発送費', '立替金', '前払金', '支払手数料'),
        summary: '当社負担の仕入諸掛（引取運賃）は「仕入」勘定の金額に含めます。',
        explanationSteps: [
          `仕入原価：${fmt(goods)} ＋ ${fmt(freight)} = ${fmt(total)}円（借方「仕入」）。`,
          `商品代金は掛け：貸方「買掛金 ${fmt(goods)}」。`,
          `運賃の現金支払：貸方「現金 ${fmt(freight)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-20',
    topic: '商品売買',
    difficulty: 'standard',
    label: '前払金充当＋掛け仕入',
    generate: (rng, instanceId) => {
      const total = pick(rng, [240000, 300000, 360000, 420000, 500000]);
      const deposit = pick(rng, [50000, 60000, 80000, 100000, 120000]);
      const creditAmt = total - deposit;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '商品売買',
        difficulty: 'standard',
        patternTag: '数値ランダム：前払金充当仕入',
        prompt: `かねて注文していた商品¥${fmt(total)}を仕入れ、注文時に支払っていた手付金¥${fmt(deposit)}を充当し、残額は掛けとした。`,
        debit: [{ account: '仕入', amount: total }],
        credit: [
          { account: '前払金', amount: deposit },
          { account: '買掛金', amount: creditAmt },
        ],
        accountOptions: opts('前払金', '前受金', '仮払金', '支払手形'),
        summary: '仕入総額を借方「仕入」、手付金を貸方「前払金」、残額を「買掛金」とします。',
        explanationSteps: [
          `借方「仕入 ${fmt(total)}」。`,
          `手付金の充当：貸方「前払金 ${fmt(deposit)}」。`,
          `残額 ${fmt(total)} − ${fmt(deposit)} = ${fmt(creditAmt)} を貸方「買掛金」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-21',
    topic: '消費税',
    difficulty: 'standard',
    label: '消費税・税抜方式（仕入／売上）',
    generate: (rng, instanceId) => {
      const isSale = rng() >= 0.5;
      const base = pick(rng, [80000, 100000, 120000, 150000, 200000, 250000]);
      const tax = Math.round(base * 0.1);
      const gross = base + tax;
      if (isSale) {
        return {
          id: instanceId,
          targetYear: YEAR,
          version: V,
          section: 'q1',
          topic: '消費税',
          difficulty: 'standard',
          patternTag: '数値ランダム：消費税・税抜売上',
          prompt: `税抜方式を採用している当社は、商品¥${fmt(base)}（税抜・消費税率10%）を売り上げ、代金（税込）は掛けとした。`,
          debit: [{ account: '売掛金', amount: gross }],
          credit: [
            { account: '売上', amount: base },
            { account: '仮受消費税', amount: tax },
          ],
          accountOptions: opts('仮受消費税', '仮払消費税', '租税公課', '未払消費税'),
          summary: '税抜方式の売上は本体価格を「売上」、10%の消費税を「仮受消費税」に分けます。',
          explanationSteps: [
            `消費税額：${fmt(base)} × 10% = ${fmt(tax)}円。`,
            `税込売掛金：${fmt(gross)}円（借方「売掛金」）。`,
            `貸方「売上 ${fmt(base)}」「仮受消費税 ${fmt(tax)}」。`,
          ],
          points: 3,
        };
      }
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '消費税',
        difficulty: 'standard',
        patternTag: '数値ランダム：消費税・税抜仕入',
        prompt: `税抜方式を採用している当社は、商品¥${fmt(base)}（税抜・消費税率10%）を仕入れ、代金（税込）は掛けとした。`,
        debit: [
          { account: '仕入', amount: base },
          { account: '仮払消費税', amount: tax },
        ],
        credit: [{ account: '買掛金', amount: gross }],
        accountOptions: opts('仮払消費税', '仮受消費税', '租税公課', '未払消費税'),
        summary: '税抜方式の仕入は本体価格を「仕入」、10%の消費税を「仮払消費税」に分けます。',
        explanationSteps: [
          `消費税額：${fmt(base)} × 10% = ${fmt(tax)}円。`,
          `借方「仕入 ${fmt(base)}」「仮払消費税 ${fmt(tax)}」。`,
          `税込買掛金：${fmt(gross)}円（貸方「買掛金」）。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-22',
    topic: '債権・債務',
    difficulty: 'standard',
    label: '仮払金の精算（返金／追加支給）',
    generate: (rng, instanceId) => {
      const advance = pick(rng, [30000, 40000, 50000, 60000, 80000]);
      const diff = pick(rng, [3000, 4500, 6000, 8000, 12000]);
      const isRefund = rng() >= 0.5;
      const actual = isRefund ? advance - diff : advance + diff;
      if (isRefund) {
        return {
          id: instanceId,
          targetYear: YEAR,
          version: V,
          section: 'q1',
          topic: '債権・債務',
          difficulty: 'standard',
          patternTag: '数値ランダム：仮払金精算（返金）',
          prompt: `出張から帰社した従業員から、旅費の実費が¥${fmt(actual)}であった旨の報告を受けた。先に¥${fmt(advance)}を仮払いしており、残額¥${fmt(diff)}を現金で受け取った。`,
          debit: [
            { account: '旅費交通費', amount: actual },
            { account: '現金', amount: diff },
          ],
          credit: [{ account: '仮払金', amount: advance }],
          accountOptions: opts('仮払金', '旅費交通費', '立替金', '仮受金'),
          summary: '実費を「旅費交通費」、返還額を「現金」とし、仮払金を全額取り崩します。',
          explanationSteps: [
            `借方「旅費交通費 ${fmt(actual)}」「現金 ${fmt(diff)}」。`,
            `仮払金の解消：貸方「仮払金 ${fmt(advance)}」。`,
          ],
          points: 3,
        };
      }
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '債権・債務',
        difficulty: 'standard',
        patternTag: '数値ランダム：仮払金精算（追加支給）',
        prompt: `出張から帰社した従業員から、旅費の実費が¥${fmt(actual)}であった旨の報告を受けた。先に¥${fmt(advance)}を仮払いしており、不足分¥${fmt(diff)}を現金で支給した。`,
        debit: [{ account: '旅費交通費', amount: actual }],
        credit: [
          { account: '仮払金', amount: advance },
          { account: '現金', amount: diff },
        ],
        accountOptions: opts('仮払金', '旅費交通費', '立替金', '未払金'),
        summary: '実費全額を「旅費交通費」に計上し、仮払金を取り崩したうえで不足分を現金支給します。',
        explanationSteps: [
          `借方「旅費交通費 ${fmt(actual)}」。`,
          `仮払金の解消：貸方「仮払金 ${fmt(advance)}」。`,
          `不足分の支給：貸方「現金 ${fmt(diff)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-23',
    topic: '商品売買',
    difficulty: 'standard',
    label: '前受金充当＋掛け売上',
    generate: (rng, instanceId) => {
      const total = pick(rng, [240000, 300000, 360000, 450000, 520000]);
      const deposit = pick(rng, [60000, 80000, 100000, 120000]);
      const ar = total - deposit;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '商品売買',
        difficulty: 'standard',
        patternTag: '数値ランダム：前受金充当売上',
        prompt: `商品¥${fmt(total)}を売り上げ、注文時に受け取っていた内金¥${fmt(deposit)}を充当し、残額は掛けとした。`,
        debit: [
          { account: '前受金', amount: deposit },
          { account: '売掛金', amount: ar },
        ],
        credit: [{ account: '売上', amount: total }],
        accountOptions: opts('前受金', '前払金', '仮受金', '受取手形'),
        summary: '内金（前受金）を取り崩し、残額を売掛金として計上します。',
        explanationSteps: [
          `売上総額：貸方「売上 ${fmt(total)}」。`,
          `内金の充当：借方「前受金 ${fmt(deposit)}」。`,
          `残額 ${fmt(total)} − ${fmt(deposit)} = ${fmt(ar)} を借方「売掛金」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-24',
    topic: '固定資産',
    difficulty: 'standard',
    label: '備品購入＋付随費用（未払金）',
    generate: (rng, instanceId) => {
      const price = pick(rng, [180000, 240000, 320000, 450000]);
      const fee = pick(rng, [12000, 15000, 20000, 30000]);
      const total = price + fee;
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '固定資産',
        difficulty: 'standard',
        patternTag: '数値ランダム：備品購入・付随費用',
        prompt: `事務用の備品¥${fmt(price)}を購入し、据付・搬入費¥${fmt(fee)}とともに翌月末に支払うこととした。`,
        debit: [{ account: '備品', amount: total }],
        credit: [{ account: '未払金', amount: total }],
        accountOptions: opts('備品', '未払金', '支払手数料', '消耗品費'),
        summary: '据付・搬入費は取得原価に含め、商品以外の後払いは「未払金」とします。',
        explanationSteps: [
          `取得原価：${fmt(price)} ＋ ${fmt(fee)} = ${fmt(total)}円（借方「備品」）。`,
          `商品以外の掛購入：貸方「未払金 ${fmt(total)}」。`,
        ],
        points: 3,
      };
    },
  },
  {
    id: 'dyn-25',
    topic: '現金預金',
    difficulty: 'standard',
    label: '小口現金の報告（同時／後日補給）',
    generate: (rng, instanceId) => {
      const travel = pick(rng, [2400, 3200, 4500, 5600]);
      const post = pick(rng, [1200, 1800, 2500, 3000]);
      const supply = pick(rng, [1500, 2000, 3400, 4200]);
      const total = travel + post + supply;
      const immediate = rng() >= 0.5;
      const creditAcc = immediate ? '当座預金' : '小口現金';
      return {
        id: instanceId,
        targetYear: YEAR,
        version: V,
        section: 'q1',
        topic: '現金預金',
        difficulty: 'standard',
        patternTag: immediate ? '数値ランダム：小口現金（同時補給）' : '数値ランダム：小口現金（後日補給）',
        prompt: immediate
          ? `定額資金前渡法を採用している当社において、小口現金係から電車代¥${fmt(travel)}・郵便切手代¥${fmt(post)}・事務用文具代¥${fmt(supply)}の支払報告を受け、ただちに同額を小切手を振り出して補給した（切手は通信費、文具は購入時に消耗品費として処理）。`
          : `定額資金前渡法を採用している当社において、小口現金係から電車代¥${fmt(travel)}・郵便切手代¥${fmt(post)}・事務用文具代¥${fmt(supply)}の支払報告を受けた（補給は後日行う。切手は通信費、文具は購入時に消耗品費として処理）。`,
        debit: [
          { account: '旅費交通費', amount: travel },
          { account: '通信費', amount: post },
          { account: '消耗品費', amount: supply },
        ],
        credit: [{ account: creditAcc, amount: total }],
        accountOptions: opts('小口現金', '旅費交通費', '通信費', '消耗品費'),
        summary: immediate
          ? '報告と補給を同時に行ったため、貸方は小切手振出の「当座預金」とします。'
          : '報告のみで補給は後日行うため、貸方は「小口現金」とします。',
        explanationSteps: [
          `借方：旅費交通費 ${fmt(travel)}、通信費 ${fmt(post)}、消耗品費 ${fmt(supply)}。`,
          immediate
            ? `ただちに小切手で補給したため、貸方「当座預金 ${fmt(total)}」。`
            : `補給は後日のため、貸方「小口現金 ${fmt(total)}」。`,
        ],
        points: 3,
      };
    },
  },
];

export function isDynamicQuestionId(id: string): boolean {
  return id.startsWith('dyn-');
}

export function createDynamicInstanceId(templateId: string): string {
  const seed = Math.floor(Math.random() * 900000) + 100000;
  return `${templateId}~${seed}`;
}

export function resolveDynamicQuestion(id: string): JournalQuestion | undefined {
  const [templateId, seedPart] = id.split('~');
  const template = DYNAMIC_JOURNAL_TEMPLATES.find((t) => t.id === templateId);
  if (!template) return undefined;
  const seedNum = seedPart && /^\d+$/.test(seedPart) ? Number(seedPart) : hashString(id);
  const rng = createSeededRandom(seedNum);
  const q = template.generate(rng, id);
  return {
    ...q,
    accountOptions: shuffleWithSeed(q.accountOptions, hashString(`dyn-opts:${id}`)),
  };
}

export function buildRandomDynamicQueue(count = 10): { section: 'q1'; id: string }[] {
  const shuffled = shuffleWithSeed(DYNAMIC_JOURNAL_TEMPLATES, Date.now());
  const result: { section: 'q1'; id: string }[] = [];
  for (let i = 0; i < count; i++) {
    const tpl = shuffled[i % shuffled.length];
    result.push({ section: 'q1', id: createDynamicInstanceId(tpl.id) });
  }
  return result;
}
