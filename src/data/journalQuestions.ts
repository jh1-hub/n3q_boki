import type { JournalQuestion } from '../types';
import { JOURNAL_QUESTIONS_EXTRA } from './journalQuestionsExtra';
import { JOURNAL_QUESTIONS_MORE } from './journalQuestionsMore';
import { JOURNAL_QUESTIONS_PACK4 } from './journalQuestionsPack4';
import { JOURNAL_QUESTIONS_PACK5 } from './journalQuestionsPack5';
import { JOURNAL_QUESTIONS_PACK6 } from './journalQuestionsPack6';
import { JOURNAL_QUESTIONS_PACK7 } from './journalQuestionsPack7';
import { JOURNAL_QUESTIONS_PACK8 } from './journalQuestionsPack8';
import { JOURNAL_QUESTIONS_PACK9 } from './journalQuestionsPack9';
import { JOURNAL_QUESTIONS_PACK10 } from './journalQuestionsPack10';
import { JOURNAL_QUESTIONS_PACK11 } from './journalQuestionsPack11';
import { JOURNAL_QUESTIONS_PACK12 } from './journalQuestionsPack12';
import { isDynamicQuestionId, resolveDynamicQuestion } from './dynamicJournalTemplates';

const V = '1.0.0';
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

const JOURNAL_QUESTIONS_BASE: JournalQuestion[] = [
  // === 基礎 (basic) 15問 ===
  {
    id: 'j-01',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '商品売買',
    difficulty: 'basic',
    prompt: '商品¥120,000を仕入れ、代金のうち¥50,000は現金で支払い、残額は掛けとした。',
    debit: [{ account: '仕入', amount: 120000 }],
    credit: [
      { account: '現金', amount: 50000 },
      { account: '買掛金', amount: 70000 },
    ],
    accountOptions: opts('前払金', '支払手形', '未払金', '繰越商品'),
    summary: '三分法による商品仕入（一部現金・一部掛け）の複合仕訳です。',
    explanationSteps: [
      '商品の仕入は費用として借方に「仕入 120,000」と計上します。',
      '現金で支払った分は資産の減少として貸方に「現金 50,000」。',
      '残額 120,000 − 50,000 = 70,000 は掛けなので貸方に「買掛金 70,000」と記録します。',
    ],
    points: 3,
  },
  {
    id: 'j-02',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '商品売買',
    difficulty: 'basic',
    prompt: '商品¥200,000を売り上げ、代金は掛けとした。なお、当社負担の発送費¥3,500を現金で支払った。',
    debit: [
      { account: '売掛金', amount: 200000 },
      { account: '発送費', amount: 3500 },
    ],
    credit: [
      { account: '売上', amount: 200000 },
      { account: '現金', amount: 3500 },
    ],
    accountOptions: opts('発送費', '支払手数料', '立替金', '通信費'),
    summary: '売上諸掛り（当社負担）は「発送費」として別建てで費用計上します。',
    explanationSteps: [
      '掛け売上なので、借方に「売掛金 200,000」、貸方に「売上 200,000」。',
      '当社負担の送料は費用として借方に「発送費 3,500」、支払った現金を貸方に「現金 3,500」とします。',
    ],
    points: 3,
  },
  {
    id: 'j-03',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '商品売買',
    difficulty: 'basic',
    prompt: '先に掛けで仕入れた商品のうち¥15,000を品違いのため返品した。',
    debit: [{ account: '買掛金', amount: 15000 }],
    credit: [{ account: '仕入', amount: 15000 }],
    accountOptions: opts('繰越商品', '前払金', '未払金', '支払手形'),
    summary: '仕入戻しは仕入時の逆仕訳を行います。',
    explanationSteps: [
      '返品した分だけ買掛金が減るので、借方に「買掛金 15,000」。',
      '仕入費用も取り消すため、貸方に「仕入 15,000」とします。',
    ],
    points: 3,
  },
  {
    id: 'j-04',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '現金預金',
    difficulty: 'basic',
    prompt: '普通預金口座から現金¥80,000を引き出した。',
    debit: [{ account: '現金', amount: 80000 }],
    credit: [{ account: '普通預金', amount: 80000 }],
    accountOptions: opts('小口現金', '定期預金', '当座借越', '仮払金'),
    summary: '資産同士の振替仕訳です。',
    explanationSteps: [
      '手許現金が増えるため、借方に「現金 80,000」。',
      '普通預金が減るため、貸方に「普通預金 80,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-05',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '現金預金',
    difficulty: 'basic',
    prompt: '売掛金¥95,000を得意先振出の小切手で受け取り、ただちに当座預金口座に預け入れた。',
    debit: [{ account: '当座預金', amount: 95000 }],
    credit: [{ account: '売掛金', amount: 95000 }],
    accountOptions: opts('受取手形', '電子記録債権', '前受金', '未収入金'),
    summary: '他人振出小切手を直ちに当座預金に預け入れた場合は「当座預金」で処理します。',
    explanationSteps: [
      '直ちに預け入れたので、借方は現金ではなく「当座預金 95,000」。',
      '売掛金が回収されたため、貸方に「売掛金 95,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-06',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '手形・電子記録債権',
    difficulty: 'basic',
    prompt: '買掛金¥150,000の支払いのため、約束手形を振り出して仕入先に交付した。',
    debit: [{ account: '買掛金', amount: 150000 }],
    credit: [{ account: '支払手形', amount: 150000 }],
    accountOptions: opts('支払手形', '受取手形', '電子記録債務', '未払金'),
    summary: '買掛金の決済として約束手形を振り出すと「支払手形（負債）」が増えます。',
    explanationSteps: [
      '買掛金の減少として、借方に「買掛金 150,000」。',
      '手形債務の発生として、貸方に「支払手形 150,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-07',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '商品売買',
    difficulty: 'basic',
    prompt: '商品¥300,000を仕入れる注文を行い、手付金として¥60,000を普通預金から振り込んだ。',
    debit: [{ account: '前払金', amount: 60000 }],
    credit: [{ account: '普通預金', amount: 60000 }],
    accountOptions: opts('前払金', '前受金', '仮払金', '差入保証金'),
    summary: '商品の注文時の手付金（内金）は資産の「前払金」で処理します。',
    explanationSteps: [
      'まだ商品を受け取っていないため、借方は「仕入」ではなく「前払金 60,000」。',
      '普通預金から振り込んだため、貸方に「普通預金 60,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-08',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '債権・債務',
    difficulty: 'basic',
    prompt: '事務用のパソコン（備品）¥180,000を購入し、代金は月末に支払うこととした。',
    debit: [{ account: '備品', amount: 180000 }],
    credit: [{ account: '未払金', amount: 180000 }],
    accountOptions: opts('備品', '消耗品費', '未払金', '支払手形'),
    summary: '商品以外の固定資産を後日払いで購入した場合は「未払金」を用います。',
    explanationSteps: [
      '耐用年数1年以上で金額も大きい事務用PCは資産の「備品 180,000」。',
      '商品以外の掛取引は買掛金ではなく「未払金 180,000」とします。',
    ],
    points: 3,
  },
  {
    id: 'j-09',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '債権・債務',
    difficulty: 'basic',
    prompt: '従業員の出張に際し、旅費の概算額として現金¥40,000を手渡した。',
    debit: [{ account: '仮払金', amount: 40000 }],
    credit: [{ account: '現金', amount: 40000 }],
    accountOptions: opts('仮払金', '立替金', '旅費交通費', '前払金'),
    summary: '金額や用途が未確定の概算払いは「仮払金」で処理します。',
    explanationSteps: [
      '精算前で正確な旅費が確定していないため、借方に「仮払金 40,000」。',
      '現金を支出したので貸方に「現金 40,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-10',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '現金預金',
    difficulty: 'basic',
    prompt: '小口現金係に、前渡定額資金として現金¥50,000を小切手を振り出して渡した。',
    debit: [{ account: '小口現金', amount: 50000 }],
    credit: [{ account: '当座預金', amount: 50000 }],
    accountOptions: opts('小口現金', '仮払金', '立替金', '現金過不足'),
    summary: '小口現金への資金前渡は小切手振出なら「当座預金」が減少します。',
    explanationSteps: [
      '小口現金係に資金を渡したため、借方に「小口現金 50,000」。',
      '当社振出小切手で渡したため、貸方に「当座預金 50,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-11',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '商品売買',
    difficulty: 'basic',
    prompt: '得意先から注文を受け、手付金¥30,000が普通預金に振り込まれた。',
    debit: [{ account: '普通預金', amount: 30000 }],
    credit: [{ account: '前受金', amount: 30000 }],
    accountOptions: opts('前受金', '仮受金', '前払金', '受取手数料'),
    summary: '商品引渡し前に受け取った手付金は負債の「前受金」です。',
    explanationSteps: [
      '普通預金が増加したので、借方に「普通預金 30,000」。',
      '将来商品を引き渡す義務があるため、貸方に「前受金 30,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-12',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '税金・その他',
    difficulty: 'basic',
    prompt: '固定資産税¥45,000を現金で納付した。',
    debit: [{ account: '租税公課', amount: 45000 }],
    credit: [{ account: '現金', amount: 45000 }],
    accountOptions: opts('租税公課', '法人税等', '未払法人税等', '支払手数料'),
    summary: '固定資産税・印紙税・自動車税などは「租税公課」で処理します。',
    explanationSteps: [
      '法人税等以外の税金は費用として借方に「租税公課 45,000」。',
      '現金で支払ったので貸方に「現金 45,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-13',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '純資産',
    difficulty: 'basic',
    prompt: '会社設立にあたり、株式100株を1株あたり¥50,000で発行し、全額の払込みを受けて当座預金に預け入れた。',
    debit: [{ account: '当座預金', amount: 5000000 }],
    credit: [{ account: '資本金', amount: 5000000 }],
    accountOptions: opts('資本金', '利益準備金', '繰越利益剰余金', '借入金'),
    summary: '新株発行による払込金額は全額「資本金」として処理します（3級範囲）。',
    explanationSteps: [
      '払込金額 = 100株 × 50,000円 = 5,000,000円。',
      '当座預金に預け入れたので借方「当座預金 5,000,000」、貸方「資本金 5,000,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-14',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '債権・債務',
    difficulty: 'basic',
    prompt: '従業員に対する給料¥280,000から源泉所得税¥18,000を差し引き、残額を普通預金から振り込んだ。なお、天引き分は「所得税預り金」勘定で処理すること。',
    debit: [{ account: '給料', amount: 280000 }],
    credit: [
      { account: '所得税預り金', amount: 18000 },
      { account: '普通預金', amount: 262000 },
    ],
    accountOptions: opts('給料', '所得税預り金', '預り金', '法定福利費'),
    summary: '源泉徴収した所得税は一時的に「所得税預り金（または預り金）」として負債計上します。',
    explanationSteps: [
      '給料の総額を借方に「給料 280,000」。',
      '天引きした所得税は貸方に「所得税預り金 18,000」。',
      '振込額 280,000 − 18,000 = 262,000 を貸方に「普通預金 262,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-15',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '商品売買',
    difficulty: 'basic',
    prompt: '商品¥100,000をクレジットカード払いの条件で販売した。なお、信販会社への手数料は販売代金の3%とし、販売時に計上する。',
    debit: [
      { account: 'クレジット売掛金', amount: 97000 },
      { account: '支払手数料', amount: 3000 },
    ],
    credit: [{ account: '売上', amount: 100000 }],
    accountOptions: opts('クレジット売掛金', '支払手数料', '受取手数料', '未収入金'),
    summary: '信販会社への手数料を控除した金額が「クレジット売掛金」になります。',
    explanationSteps: [
      '手数料 = 100,000 × 3% = 3,000円（借方「支払手数料 3,000」）。',
      '残額 100,000 − 3,000 = 97,000円 を借方「クレジット売掛金 97,000」。',
      '売上は総額で貸方「売上 100,000」。',
    ],
    points: 3,
  },

  // === 標準 (standard) 18問 ===
  {
    id: 'j-16',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '商品売買',
    difficulty: 'standard',
    prompt: '商品¥180,000を仕入れ、代金は掛けとした。なお、先方負担の引取運賃¥4,000を現金で立て替えて支払った（立替金勘定で処理すること）。',
    debit: [
      { account: '仕入', amount: 180000 },
      { account: '立替金', amount: 4000 },
    ],
    credit: [
      { account: '買掛金', amount: 180000 },
      { account: '現金', amount: 4000 },
    ],
    accountOptions: opts('立替金', '発送費', '前払金', '仮払金'),
    summary: '先方負担の諸掛りを立て替えて支払った場合は「立替金」で処理します（買掛金と相殺も許容）。',
    explanationSteps: [
      '商品本体の仕入として借方「仕入 180,000」・貸方「買掛金 180,000」。',
      '先方が負担すべき運賃を現金で立て替えたため、借方「立替金 4,000」・貸方「現金 4,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-17',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '商品売買',
    difficulty: 'standard',
    prompt: '商品¥160,000を売り上げ、注文時に受け取っていた手付金¥40,000を充当し、残額は掛けとした。',
    debit: [
      { account: '前受金', amount: 40000 },
      { account: '売掛金', amount: 120000 },
    ],
    credit: [{ account: '売上', amount: 160000 }],
    accountOptions: opts('前受金', '前払金', '仮受金', '受取手形'),
    summary: '手付金（前受金）を取り崩して売上代金に充当する複合仕訳です。',
    explanationSteps: [
      '売上総額を貸方に「売上 160,000」。',
      '受け取っていた手付金を取り崩すため借方に「前受金 40,000」。',
      '残額 160,000 − 40,000 = 120,000 を借方に「売掛金 120,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-18',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '手形・電子記録債権',
    difficulty: 'standard',
    prompt: '売掛金¥220,000の決済として、得意先から電子記録債権の発生記録を受けた。',
    debit: [{ account: '電子記録債権', amount: 220000 }],
    credit: [{ account: '売掛金', amount: 220000 }],
    accountOptions: opts('電子記録債権', '電子記録債務', '受取手形', '支払手形'),
    summary: '売掛金を電子記録債権に切り替えた場合の仕訳です。',
    explanationSteps: [
      '電子記録債権が発生（資産の増加）するため借方に「電子記録債権 220,000」。',
      '売掛金が消滅（資産の減少）するため貸方に「売掛金 220,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-19',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '手形・電子記録債権',
    difficulty: 'standard',
    prompt: '買掛金¥130,000の支払いのため、取引銀行を通じて電子記録債務の発生記録を行った。',
    debit: [{ account: '買掛金', amount: 130000 }],
    credit: [{ account: '電子記録債務', amount: 130000 }],
    accountOptions: opts('電子記録債務', '電子記録債権', '支払手形', '未払金'),
    summary: '買掛金を電子記録債務に切り替えた場合の仕訳です。',
    explanationSteps: [
      '買掛金の減少として借方に「買掛金 130,000」。',
      '電子記録債務の発生（負債の増加）として貸方に「電子記録債務 130,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-20',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '現金預金',
    difficulty: 'standard',
    prompt: '小口現金係から、旅費交通費¥5,400、通信費¥3,200、消耗品費¥2,400の支払報告を受け、ただちに小切手を振り出して同額を補給した。',
    debit: [
      { account: '旅費交通費', amount: 5400 },
      { account: '通信費', amount: 3200 },
      { account: '消耗品費', amount: 2400 },
    ],
    credit: [{ account: '当座預金', amount: 11000 }],
    accountOptions: opts('小口現金', '旅費交通費', '通信費', '消耗品費'),
    summary: '報告と同時に補給する取引では、小口現金を相殺して直接「当座預金」を貸方に記帳できます。',
    explanationSteps: [
      '支払報告の合計は 5,400 + 3,200 + 2,400 = 11,000円。',
      '借方に各費用（旅費交通費・通信費・消耗品費）を計上。',
      '小切手を振り出して即補給しているため、貸方に「当座預金 11,000」とします。',
    ],
    points: 3,
  },
  {
    id: 'j-21',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '現金預金',
    difficulty: 'standard',
    prompt: '現金の実際有高を調べたところ、帳簿残高より¥2,800不足していた。原因は不明のため仮の勘定で処理した。',
    debit: [{ account: '現金過不足', amount: 2800 }],
    credit: [{ account: '現金', amount: 2800 }],
    accountOptions: opts('現金過不足', '雑損', '雑益', '仮払金'),
    summary: '帳簿残高を実際有高に合わせるため現金を減らし、相手科目に「現金過不足」を使います。',
    explanationSteps: [
      '実際有高が帳簿より少ないので、現金を ¥2,800 減らします（貸方「現金 2,800」）。',
      '原因不明なので、借方に「現金過不足 2,800」とします（期中処理）。',
    ],
    points: 3,
  },
  {
    id: 'j-22',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '固定資産',
    difficulty: 'standard',
    prompt: '建物の外壁塗装を行い、¥150,000を小切手で支払った。なお、これは通常の維持管理のための修繕である。',
    debit: [{ account: '修繕費', amount: 150000 }],
    credit: [{ account: '当座預金', amount: 150000 }],
    accountOptions: opts('修繕費', '建物', '消耗品費', '雑費'),
    summary: '原状回復・通常の維持管理（収益的支出）は「修繕費」として費用処理します。',
    explanationSteps: [
      '通常の維持管理は資産の価値を増やす資本的支出ではないため、借方「修繕費 150,000」。',
      '小切手で支払ったため、貸方「当座預金 150,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-23',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '固定資産',
    difficulty: 'standard',
    prompt: '土地¥3,000,000を購入し、仲介手数料¥120,000と合わせて普通預金から振り込んだ。',
    debit: [{ account: '土地', amount: 3120000 }],
    credit: [{ account: '普通預金', amount: 3120000 }],
    accountOptions: opts('土地', '支払手数料', '建物', '租税公課'),
    summary: '固定資産の取得に付随する費用（仲介手数料など）は取得原価に含めます。',
    explanationSteps: [
      '取得原価 = 本体 3,000,000 + 仲介手数料 120,000 = 3,120,000円。',
      '借方「土地 3,120,000」、貸方「普通預金 3,120,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-24',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '債権・債務',
    difficulty: 'standard',
    prompt: '出張していた従業員が帰社し、旅費¥34,000を使用した旨の報告を受け、概算払額¥40,000との差額を現金で受け取った。',
    debit: [
      { account: '旅費交通費', amount: 34000 },
      { account: '現金', amount: 6000 },
    ],
    credit: [{ account: '仮払金', amount: 40000 }],
    accountOptions: opts('仮払金', '旅費交通費', '立替金', '雑費'),
    summary: '仮払金の精算仕訳です。返金分は現金の増加として借方に記入します。',
    explanationSteps: [
      '精算のため仮払金を全額消去（貸方「仮払金 40,000」）。',
      '実際にかかった旅費を借方「旅費交通費 34,000」。',
      '余った現金 40,000 − 34,000 = 6,000 を借方「現金 6,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-25',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '債権・債務',
    difficulty: 'standard',
    prompt: '以前、原因不明で仮受金としていた入金¥65,000が、得意先からの売掛金の回収であることが判明した。',
    debit: [{ account: '仮受金', amount: 65000 }],
    credit: [{ account: '売掛金', amount: 65000 }],
    accountOptions: opts('仮受金', '前受金', '仮払金', '雑益'),
    summary: '内容が判明した仮受金を取り崩し、本来の勘定科目に振り替えます。',
    explanationSteps: [
      '仮受金（負債）を取り消すため借方「仮受金 65,000」。',
      '売掛金の回収として貸方「売掛金 65,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-26',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '債権・債務',
    difficulty: 'standard',
    prompt: '社会保険料（会社負担分¥28,000、従業員預り分¥28,000）を合わせて普通預金から納付した。',
    debit: [
      { account: '法定福利費', amount: 28000 },
      { account: '社会保険料預り金', amount: 28000 },
    ],
    credit: [{ account: '普通預金', amount: 56000 }],
    accountOptions: opts('法定福利費', '社会保険料預り金', '給料', '租税公課'),
    summary: '会社負担分は「法定福利費（費用）」、従業員分は「社会保険料預り金（負債減少）」です。',
    explanationSteps: [
      '会社負担分は借方「法定福利費 28,000」。',
      '預かっていた従業員分を納付するため借方「社会保険料預り金 28,000」。',
      '合計 ¥56,000 を普通預金から納付（貸方「普通預金 56,000」）。',
    ],
    points: 3,
  },
  {
    id: 'j-27',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '債権・債務',
    difficulty: 'standard',
    prompt: '新店舗を賃借するにあたり、敷金（退去時に返還予定）¥300,000と当月分家賃¥100,000を普通預金から振り込んだ。',
    debit: [
      { account: '差入保証金', amount: 300000 },
      { account: '支払家賃', amount: 100000 },
    ],
    credit: [{ account: '普通預金', amount: 400000 }],
    accountOptions: opts('差入保証金', '支払家賃', '前払家賃', '前払金'),
    summary: '返還予定の敷金・保証金は資産の「差入保証金」で処理します。',
    explanationSteps: [
      '敷金は資産として借方「差入保証金 300,000」。',
      '当月分の家賃は費用として借方「支払家賃 100,000」。',
      '合計 ¥400,000 を貸方「普通預金 400,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-28',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '貸倒引当金',
    difficulty: 'standard',
    prompt: '前期に発生した売掛金¥50,000が得意先の倒産により回収不能となった。なお、貸倒引当金の残高は¥30,000である。',
    debit: [
      { account: '貸倒引当金', amount: 30000 },
      { account: '貸倒損失', amount: 20000 },
    ],
    credit: [{ account: '売掛金', amount: 50000 }],
    accountOptions: opts('貸倒引当金', '貸倒損失', '貸倒引当金繰入', '雑損'),
    summary: '前期発生債権の貸倒れは、まず貸倒引当金を取り崩し、不足額を「貸倒損失」とします。',
    explanationSteps: [
      '売掛金が消滅するので貸方「売掛金 50,000」。',
      '既存の貸倒引当金 ¥30,000 を優先して取り崩します（借方「貸倒引当金 30,000」）。',
      '不足額 50,000 − 30,000 = 20,000 を借方「貸倒損失 20,000」とします。',
    ],
    points: 3,
  },
  {
    id: 'j-29',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '決算整理',
    difficulty: 'standard',
    prompt: '決算にあたり、売掛金期末残高¥600,000に対して2%の貸倒引当金を設定する。なお、決算整理前の貸倒引当金残高は¥5,000である（差額補充法）。',
    debit: [{ account: '貸倒引当金繰入', amount: 7000 }],
    credit: [{ account: '貸倒引当金', amount: 7000 }],
    accountOptions: opts('貸倒引当金繰入', '貸倒引当金', '貸倒引当金戻入', '貸倒損失'),
    summary: '差額補充法では、必要設定額と既存残高の差額のみを繰り入れます。',
    explanationSteps: [
      '必要額 = 600,000 × 2% = 12,000円。',
      '既存残高 ¥5,000 を差し引く → 繰入額 = 12,000 − 5,000 = 7,000円。',
      '借方「貸倒引当金繰入 7,000」、貸方「貸倒引当金 7,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-30',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '決算整理',
    difficulty: 'standard',
    prompt: '決算日において、切手¥4,500と収入印紙¥3,000が未使用のまま残っているため、貯蔵品へ振り替える。なお、購入時はそれぞれ通信費・租税公課で処理している。',
    debit: [{ account: '貯蔵品', amount: 7500 }],
    credit: [
      { account: '通信費', amount: 4500 },
      { account: '租税公課', amount: 3000 },
    ],
    accountOptions: opts('貯蔵品', '通信費', '租税公課', '消耗品'),
    summary: '未使用の切手・印紙は決算時に「貯蔵品（資産）」に振り替えて費用を減額します。',
    explanationSteps: [
      '未使用切手 4,500 + 収入印紙 3,000 = 7,500円 を借方「貯蔵品 7,500」。',
      '購入時の費用科目を減らすため貸方「通信費 4,500」「租税公課 3,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-31',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '決算整理',
    difficulty: 'standard',
    prompt: '決算にあたり、期首に備品（取得原価¥500,000、残存価額¥0、耐用年数5年、定額法・間接法）について当期分の減価償却費を計上する。なお、資産別の減価償却累計額勘定を用いること。',
    debit: [{ account: '減価償却費', amount: 100000 }],
    credit: [{ account: '備品減価償却累計額', amount: 100000 }],
    accountOptions: opts('減価償却費', '備品減価償却累計額', '備品', '減価償却累計額'),
    summary: '定額法・間接法による減価償却費の計上仕訳です。',
    explanationSteps: [
      '年間減価償却費 = (500,000 − 0) ÷ 5年 = 100,000円。',
      '借方「減価償却費 100,000」、貸方「備品減価償却累計額 100,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-32',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '経過勘定',
    difficulty: 'standard',
    prompt: '決算日（×7年3月31日）にあたり、×6年12月1日に向こう1年分の火災保険料¥120,000を支払い済みの分について、前払保険料を計上する。',
    debit: [{ account: '前払保険料', amount: 80000 }],
    credit: [{ account: '支払保険料', amount: 80000 }],
    accountOptions: opts('前払保険料', '支払保険料', '未払保険料', '前受収益'),
    summary: '翌期分（×7年4月〜11月の8か月分）を費用から繰り延べます。',
    explanationSteps: [
      '当期分は×6年12月〜×7年3月の4か月。翌期分は残りの8か月。',
      '前払保険料 = 120,000 × 8 ÷ 12 = 80,000円。',
      '借方「前払保険料 80,000」、貸方「支払保険料 80,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-33',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '経過勘定',
    difficulty: 'standard',
    prompt: '決算日（×7年3月31日）にあたり、×7年1月1日に借り入れた¥1,000,000（年利率3.6%、利息は半年ごとに後払い）の未払利息を見越計上する。なお、利息は月割りで計算する。',
    debit: [{ account: '支払利息', amount: 9000 }],
    credit: [{ account: '未払利息', amount: 9000 }],
    accountOptions: opts('支払利息', '未払利息', '前払費用', '未収利息'),
    summary: '1〜3月の3か月分の経過利息を見越計上します。',
    explanationSteps: [
      '年間利息 = 1,000,000 × 3.6% = 36,000円。',
      '当期経過分（1〜3月の3か月）= 36,000 × 3 ÷ 12 = 9,000円。',
      '借方「支払利息 9,000」、貸方「未払利息 9,000」。',
    ],
    points: 3,
  },

  // === 応用 (advanced) 12問 ===
  {
    id: 'j-34',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '固定資産',
    difficulty: 'advanced',
    prompt: '×6年9月30日に、期首（×6年4月1日）における減価償却累計額が¥360,000の車両運搬具（取得原価¥900,000、残存価額¥0、耐用年数5年、定額法・間接法）を¥420,000で売却し、代金は月末受け取りとした。なお、会計期間は4月1日〜3月31日であり、当期首から売却日までの減価償却費は月割で計上する。',
    debit: [
      { account: '車両運搬具減価償却累計額', amount: 360000 },
      { account: '減価償却費', amount: 90000 },
      { account: '未収入金', amount: 420000 },
      { account: '固定資産売却損', amount: 30000 },
    ],
    credit: [{ account: '車両運搬具', amount: 900000 }],
    accountOptions: opts(
      '車両運搬具',
      '車両運搬具減価償却累計額',
      '減価償却費',
      '未収入金',
      '固定資産売却損',
      '固定資産売却益'
    ),
    summary: '期中売却では、期首から売却日までの当期減価償却費も計上して帳簿価額と売却額の差額を求めます。',
    explanationSteps: [
      '年間償却費 = 900,000 ÷ 5 = 180,000円。6か月分 = 180,000 × 6/12 = 90,000円。',
      '売却時の帳簿価額 = 900,000 − 360,000 − 90,000 = 450,000円。',
      '売却額 ¥420,000 との差額 = 450,000 − 420,000 = 30,000円 の売却損。',
    ],
    points: 3,
  },
  {
    id: 'j-35',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '税金・その他',
    difficulty: 'advanced',
    prompt: '決算にあたり、当期の法人税、住民税及び事業税が¥185,000と算定された。なお、期中に中間納付した仮払法人税等が¥90,000計上されている。',
    debit: [{ account: '法人税、住民税及び事業税', amount: 185000 }],
    credit: [
      { account: '仮払法人税等', amount: 90000 },
      { account: '未払法人税等', amount: 95000 },
    ],
    accountOptions: opts(
      '法人税、住民税及び事業税',
      '法人税等',
      '仮払法人税等',
      '未払法人税等',
      '租税公課'
    ),
    summary: '確定税額から仮払法人税等を控除した残額を「未払法人税等」とします。',
    explanationSteps: [
      '借方に確定税額「法人税、住民税及び事業税 185,000」。',
      '中間納付済みの「仮払法人税等 90,000」を貸方で消去。',
      '差額 185,000 − 90,000 = 95,000 を貸方「未払法人税等 95,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-36',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '税金・その他',
    difficulty: 'advanced',
    prompt: '決算にあたり、仮払消費税¥42,000と仮受消費税¥68,000を相殺し、納付額を未払消費税に計上した。',
    debit: [{ account: '仮受消費税', amount: 68000 }],
    credit: [
      { account: '仮払消費税', amount: 42000 },
      { account: '未払消費税', amount: 26000 },
    ],
    accountOptions: opts('仮受消費税', '仮払消費税', '未払消費税', '租税公課'),
    summary: '税抜方式の決算時は、仮受消費税と仮払消費税を相殺して差額を未払消費税とします。',
    explanationSteps: [
      '仮受消費税（負債）を借方で全額消去「68,000」。',
      '仮払消費税（資産）を貸方で全額消去「42,000」。',
      '差額 68,000 − 42,000 = 26,000 を貸方「未払消費税 26,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-37',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '純資産',
    difficulty: 'advanced',
    prompt: '株主総会において、繰越利益剰余金から株主への配当金¥200,000を支払い、これに伴い利益準備金¥20,000を積み立てることを決議した。',
    debit: [{ account: '繰越利益剰余金', amount: 220000 }],
    credit: [
      { account: '未払配当金', amount: 200000 },
      { account: '利益準備金', amount: 20000 },
    ],
    accountOptions: opts('繰越利益剰余金', '未払配当金', '利益準備金', '資本金'),
    summary: '配当金決議時は、配当金の1/10（資本金1/4に達するまで）を利益準備金に積み立てます。',
    explanationSteps: [
      '配当金 200,000 + 利益準備金 20,000 = 220,000 を借方「繰越利益剰余金 220,000」。',
      'まだ支払っていない配当金は貸方「未払配当金 200,000」。',
      '法定積立額は貸方「利益準備金 20,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-38',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '経過勘定',
    difficulty: 'advanced',
    prompt: '決算日（×7年3月31日）に、×6年11月1日に向こう6か月分の家賃¥180,000を受け取っていた分について、前受家賃を計上する。',
    debit: [{ account: '受取家賃', amount: 30000 }],
    credit: [{ account: '前受家賃', amount: 30000 }],
    accountOptions: opts('受取家賃', '前受家賃', '前受収益', '未収家賃'),
    summary: '翌期分（×7年4月の1か月分）の受取家賃を繰り延べます。',
    explanationSteps: [
      '6か月分で ¥180,000 なので1か月あたり ¥30,000。',
      '当期分は×6年11月〜×7年3月の5か月。翌期分は×7年4月の1か月。',
      '借方「受取家賃 30,000」、貸方「前受家賃 30,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-39',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '経過勘定',
    difficulty: 'advanced',
    prompt: '決算日（×7年3月31日）にあたり、×6年10月1日に貸し付けた¥800,000（年利率2.4%、利息は1年後に一括受取）の未収利息を見越計上する。なお、利息は月割りで計算する。',
    debit: [{ account: '未収利息', amount: 9600 }],
    credit: [{ account: '受取利息', amount: 9600 }],
    accountOptions: opts('未収利息', '受取利息', '未収収益', '前受収益'),
    summary: '当期に属する経過利息（6か月分）を収益に見越計上します。',
    explanationSteps: [
      '年間利息 = 800,000 × 2.4% = 19,200円。',
      '×6年10月〜×7年3月の6か月分 = 19,200 × 6 ÷ 12 = 9,600円。',
      '借方「未収利息 9,600」、貸方「受取利息 9,600」。',
    ],
    points: 3,
  },
  {
    id: 'j-40',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '訂正仕訳',
    difficulty: 'advanced',
    prompt: '売掛金¥48,000の回収を現金で受け取った際、誤って借方「現金 48,000」・貸方「売上 48,000」と仕訳していたことが判明した。正しい訂正仕訳を行いなさい。なお、訂正にあたっては、記録の誤りのみを部分的に修正する方法（相殺後の純額）によること。',
    debit: [{ account: '売上', amount: 48000 }],
    credit: [{ account: '売掛金', amount: 48000 }],
    accountOptions: opts('売上', '売掛金', '現金', '前受金'),
    summary: '誤仕訳の貸方「売上」を借方で取り消し、正しい貸方「売掛金」を立てます。',
    explanationSteps: [
      '誤仕訳: 現金 48,000 / 売上 48,000。',
      '正仕訳: 現金 48,000 / 売掛金 48,000。',
      '借方の現金は合っているため、訂正仕訳は「売上 48,000 / 売掛金 48,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-41',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '貸倒引当金',
    difficulty: 'advanced',
    prompt: '前期に貸倒損失として処理済みの売掛金¥35,000を、当期に現金で回収した。',
    debit: [{ account: '現金', amount: 35000 }],
    credit: [{ account: '償却債権取立益', amount: 35000 }],
    accountOptions: opts('償却債権取立益', '貸倒引当金', '雑益', '売掛金'),
    summary: '前期以前に貸倒処理した債権を回収したときは「償却債権取立益（収益）」とします。',
    explanationSteps: [
      '現金が増えるので借方「現金 35,000」。',
      '前期以前に消滅済みの債権回収なので、売掛金ではなく貸方「償却債権取立益 35,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-42',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '固定資産',
    difficulty: 'advanced',
    prompt: '決算にあたり、期首に車両運搬具の購入代金¥2,400,000と同時購入したもののうち、×6年7月1日に取得した備品（¥480,000、残存価額0、耐用年数4年、定額法・間接法）について当期（×6年4月1日〜×7年3月31日）分の減価償却費を計上する。',
    debit: [{ account: '減価償却費', amount: 90000 }],
    credit: [{ account: '備品減価償却累計額', amount: 90000 }],
    accountOptions: opts('減価償却費', '備品減価償却累計額', '備品', '車両運搬具減価償却累計額'),
    summary: '期中取得の固定資産は、取得月から決算月までの月割計算を行います。',
    explanationSteps: [
      '年間償却費 = 480,000 ÷ 4年 = 120,000円。',
      '×6年7月〜×7年3月の9か月分 = 120,000 × 9 ÷ 12 = 90,000円。',
      '借方「減価償却費 90,000」、貸方「備品減価償却累計額 90,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-43',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '決算整理',
    difficulty: 'advanced',
    prompt: '決算において、当期純利益¥320,000が算出されたため、損益勘定から繰越利益剰余金勘定へ振り替える仕訳を行いなさい。',
    debit: [{ account: '損益', amount: 320000 }],
    credit: [{ account: '繰越利益剰余金', amount: 320000 }],
    accountOptions: opts('損益', '繰越利益剰余金', '資本金', '利益準備金'),
    summary: '決算振替仕訳では、損益勘定の貸方残高（当期純利益）を繰越利益剰余金へ振り替えます。',
    explanationSteps: [
      '当期純利益は損益勘定の貸方残高として生じています。',
      '損益勘定を締め切るため借方「損益 320,000」、純資産増加のため貸方「繰越利益剰余金 320,000」。',
    ],
    points: 3,
  },
  {
    id: 'j-44',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '手形・電子記録債権',
    difficulty: 'advanced',
    prompt: '得意先が振り出した当社宛の約束手形¥200,000が満期を迎え、取引銀行から取立手数料¥500を差し引かれた残額が当座預金に入金された旨の通知を受けた。',
    debit: [
      { account: '当座預金', amount: 199500 },
      { account: '支払手数料', amount: 500 },
    ],
    credit: [{ account: '受取手形', amount: 200000 }],
    accountOptions: opts('当座預金', '支払手数料', '受取手形', '受取手数料'),
    summary: '手形取立時の手数料は「支払手数料」として費用計上し、差額が当座預金に入金されます。',
    explanationSteps: [
      '受取手形を貸方で全額消去「200,000」。',
      '取立手数料を借方「支払手数料 500」。',
      '入金額 200,000 − 500 = 199,500 を借方「当座預金 199,500」。',
    ],
    points: 3,
  },
  {
    id: 'j-45',
    targetYear: YEAR,
    version: V,
    section: 'q1',
    topic: '商品売買',
    difficulty: 'advanced',
    patternTag: '売上原価算定（期首振替）',
    prompt: '決算にあたり、期首商品棚卸高¥140,000を「繰越商品」勘定から「仕入」勘定へ振り替える仕訳を行いなさい（売上原価は「仕入」の行で算定）。',
    debit: [{ account: '仕入', amount: 140000 }],
    credit: [{ account: '繰越商品', amount: 140000 }],
    accountOptions: opts('仕入', '繰越商品', '売上', '損益'),
    summary: '売上原価算定（し・くり・くり・し）のうち、期首分を仕入へ振り替える仕訳です。',
    explanationSteps: [
      '期首の繰越商品（資産）を当期の費用（仕入）に振り替えるため、借方「仕入 140,000」・貸方「繰越商品 140,000」。',
      '※期末商品棚卸高の振替は逆に「繰越商品 / 仕入」となります。',
    ],
    examTip: '「期首＝仕入 / 繰越商品」「期末＝繰越商品 / 仕入」の順で必ず確認しましょう。',
    points: 3,
  },
];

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

function shuffleAccountOptions(questionId: string, options: string[]): string[] {
  const unique = Array.from(new Set(options));
  const rng = createSeededRandom(hashString(`acct-opts:${questionId}`));
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return unique;
}

export const Q1_TOPIC_ORDER = [
  '商品売買',
  '現金預金',
  '手形・電子記録債権',
  '債権・債務',
  '固定資産',
  '貸倒引当金',
  '経過勘定・再振替',
  '決算整理',
  '消費税',
  '税金・純資産',
  '訂正仕訳',
] as const;

export function normalizeQ1Topic(rawTopic: string): string {
  switch (rawTopic) {
    case '経過勘定':
    case '決算整理（経過勘定）':
      return '経過勘定・再振替';
    case '決算整理':
    case '決算整理（その他）':
      return '決算整理';
    case '税金・その他':
    case '税金・純資産':
    case '純資産':
      return '税金・純資産';
    default:
      return rawTopic;
  }
}

export const JOURNAL_QUESTIONS: JournalQuestion[] = [
  ...JOURNAL_QUESTIONS_BASE,
  ...JOURNAL_QUESTIONS_EXTRA,
  ...JOURNAL_QUESTIONS_MORE,
  ...JOURNAL_QUESTIONS_PACK4,
  ...JOURNAL_QUESTIONS_PACK5,
  ...JOURNAL_QUESTIONS_PACK6,
  ...JOURNAL_QUESTIONS_PACK7,
  ...JOURNAL_QUESTIONS_PACK8,
  ...JOURNAL_QUESTIONS_PACK9,
  ...JOURNAL_QUESTIONS_PACK10,
  ...JOURNAL_QUESTIONS_PACK11,
  ...JOURNAL_QUESTIONS_PACK12,
].map((q) => ({
  ...q,
  topic: normalizeQ1Topic(q.topic),
  accountOptions: shuffleAccountOptions(q.id, q.accountOptions),
}));

const STATIC_JOURNAL_MAP = new Map<string, JournalQuestion>(
  JOURNAL_QUESTIONS.map((q) => [q.id, q])
);

export function resolveJournalQuestion(id: string): JournalQuestion | undefined {
  if (isDynamicQuestionId(id)) {
    return resolveDynamicQuestion(id);
  }
  return STATIC_JOURNAL_MAP.get(id);
}
