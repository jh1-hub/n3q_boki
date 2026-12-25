import type { CardCategory, CardDefinition } from '../types';

export interface CardCategoryMeta {
  key: CardCategory;
  shortLabel: string;
  fullLabel: string;
  color: string;
  emojiBg: string;
  total: number;
}

export const CARD_CATEGORIES: CardCategoryMeta[] = [
  { key: 'asset', shortLabel: '資産', fullLabel: '勘定科目・資産', color: '#2873B8', emojiBg: '#edf5fc', total: 33 },
  { key: 'liability', shortLabel: '負債', fullLabel: '勘定科目・負債', color: '#C45A59', emojiBg: '#fdf0f0', total: 19 },
  { key: 'equity', shortLabel: '純資産', fullLabel: '勘定科目・純資産', color: '#8362B5', emojiBg: '#f4f0fa', total: 3 },
  { key: 'revenue', shortLabel: '収益', fullLabel: '勘定科目・収益', color: '#369A73', emojiBg: '#ecf8f3', total: 9 },
  { key: 'expense', shortLabel: '費用', fullLabel: '勘定科目・費用', color: '#C98736', emojiBg: '#fcf4e9', total: 27 },
  { key: 'other', shortLabel: 'その他', fullLabel: '勘定科目・その他', color: '#687486', emojiBg: '#f1f3f6', total: 2 },
  { key: 'book', shortLabel: '帳簿', fullLabel: '帳簿', color: '#27875C', emojiBg: '#eaf6f0', total: 10 },
  { key: 'closing', shortLabel: '決算・集計', fullLabel: '決算・集計', color: '#7956A6', emojiBg: '#f3eff8', total: 7 },
  { key: 'voucher', shortLabel: '証憑・伝票', fullLabel: '証憑・伝票', color: '#B77929', emojiBg: '#faf3e8', total: 6 },
];

export const CARD_CATEGORY_MAP: Record<CardCategory, CardCategoryMeta> = CARD_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<CardCategory, CardCategoryMeta>
);

type RawCardTuple = readonly [
  id: string,
  category: CardCategory,
  name: string,
  emoji: string,
  description: string,
  flavor: string,
  aliases?: readonly string[],
  derivedNames?: readonly string[],
];

const RAW_CARDS: readonly RawCardTuple[] = [
  // 資産 (33)
  ['c-asset-01', 'asset', '現金', '💴', '紙幣・硬貨などの現金を記録する。増加は借方。', '信用も大切だが、こちらは数えれば済む。'],
  ['c-asset-02', 'asset', '小口現金', '🪙', '日常の少額支払い用に前渡しした資金。', '小さな出費ほど、数が集まると大きな顔をする。'],
  ['c-asset-03', 'asset', '普通預金', '🏦', '普通預金口座の入出金を記録する。', '普通という名前だが、残高まで普通とは限らない。', undefined, ['普通預金○○銀行']],
  ['c-asset-04', 'asset', '当座預金', '🏦💳', '小切手などの決済に使う当座預金を記録する。', '残高不足には、銀行も冗談を言わない。', undefined, ['当座預金○○銀行']],
  ['c-asset-05', 'asset', '定期預金', '🏦🔒', '一定期間預ける定期預金を記録する。', '動かさない決意だけは、預けた日に固い。', undefined, ['定期預金○○銀行']],
  ['c-asset-06', 'asset', '売掛金', '🛍️⏳', '商品を掛けで売った代金を後で受け取る権利。', '売上は確定した。入金は相手の良心に委ねられた。'],
  ['c-asset-07', 'asset', 'クレジット売掛金', '💳💰', 'カード決済等による販売代金の未回収額。', '売れた瞬間は華やかだ。手数料は冷静だ。'],
  ['c-asset-08', 'asset', '電子記録債権', '💻📥', '電子記録によって管理する金銭債権。', '紙をなくしても、回収の心配は消えない。'],
  ['c-asset-09', 'asset', '貸倒引当金', '🛡️💸', '売掛金などの貸倒れに備える資産の評価勘定。増加は貸方。', '信用はする。帳簿には保険をかける。'],
  ['c-asset-10', 'asset', '繰越商品', '📦📅', '三分法で期末・期首の商品在庫を記録する。', '売れ残りとは呼ばない。来期への繰越だ。'],
  ['c-asset-11', 'asset', '商品', '🛍️', '商品在庫を記録する。売上原価対立法などで使う。', '棚にあるうちは資産。売れてからが本番だ。'],
  ['c-asset-12', 'asset', '貸付金', '💸🤝', '貸した金銭を返してもらう権利。', '友情は無期限でも、返済には期日がある。'],
  ['c-asset-13', 'asset', '従業員貸付金', '👷💸', '従業員に貸した金銭を記録する。', '給料日前の救世主。返済日には別の顔になる。'],
  ['c-asset-14', 'asset', '役員貸付金', '👔💸', '役員に貸した金銭を記録する。', '肩書きが立派でも、貸付金は貸付金だ。'],
  ['c-asset-15', 'asset', '立替金', '🤝💴', '他者が負担すべき金額を一時的に支払ったもの。', '親切に払った。帳簿は返してもらう気満々だ。'],
  ['c-asset-16', 'asset', '従業員立替金', '👷🤝', '従業員の負担分を会社が立て替えたもの。', '会社の優しさには、精算という続きがある。'],
  ['c-asset-17', 'asset', '前払金', '💰➡️', '商品などの引渡し前に支払う手付金・内金。', '商品はまだ来ない。お金だけ先に出勤した。'],
  ['c-asset-18', 'asset', '未収入金', '⏳💰', '商品以外の資産売却代金などの未回収額。', '売ったものは去った。代金は道に迷っている。'],
  ['c-asset-19', 'asset', '仮払金', '💵❓', '使途や金額が未確定の支払いを一時処理する。', '理由は後で聞く。先にお金が出ていった。'],
  ['c-asset-20', 'asset', '受取商品券', '🎟️', '受け取った他店発行の商品券などを記録する。', '現金ではないが、現金のような顔でやって来る。'],
  ['c-asset-21', 'asset', '差入保証金', '🔐💰', '敷金など返還が見込まれる保証金。', '預けたお金だ。帰宅予定日は契約書に聞こう。'],
  ['c-asset-22', 'asset', '貯蔵品', '📦🔒', '未使用の切手や収入印紙などを資産計上する。', '使わなかっただけで、費用から資産に昇格した。'],
  ['c-asset-23', 'asset', '仮払消費税', '🧾➡️', '税抜方式で仕入等に伴い支払った消費税。', '支払った税まで、決算まで仮住まいだ。'],
  ['c-asset-24', 'asset', '仮払法人税等', '🏛️➡️', '法人税等の中間納付額を一時的に記録する。', '税金は先払い。感謝状は届かない。'],
  ['c-asset-25', 'asset', '前払保険料', '🛡️⏩', '支払済み保険料のうち翌期以降に属する額。', '安心を先払いした。費用は来期まで待機する。', undefined, ['前払家賃', '前払費用']],
  ['c-asset-26', 'asset', '未収利息', '📈⏳', '当期に発生したが未受領の利息。', '利息は発生した。現金はまだその話を知らない。', undefined, ['未収家賃', '未収地代', '未収収益']],
  ['c-asset-27', 'asset', '建物', '🏢', '事業に使う建物の取得原価を記録する。', '会社の顔だが、帳簿では年々年を取る。'],
  ['c-asset-28', 'asset', '建物減価償却累計額', '🏢📉', '建物の減価償却費の累計を示す資産控除科目。', '建物は立っている。帳簿価額は座っていく。'],
  ['c-asset-29', 'asset', '備品', '🖥️', '机・パソコンなど長期使用する器具備品。', '買った日は最新型。翌年にはもう先輩だ。'],
  ['c-asset-30', 'asset', '備品減価償却累計額', '🖥️📉', '備品の減価償却費の累計を示す資産控除科目。', '愛着は増える。帳簿価額は反対方向だ。'],
  ['c-asset-31', 'asset', '車両運搬具', '🚚', '営業用車両などの取得原価を記録する。', '走行距離は伸びる。価値は同じ道を戻らない。'],
  ['c-asset-32', 'asset', '車両運搬具減価償却累計額', '🚚📉', '車両運搬具の減価償却累計を示す資産控除科目。', 'メーターは前進。帳簿価額は後退。'],
  ['c-asset-33', 'asset', '土地', '🏞️', '事業用土地の取得原価。通常は減価償却しない。', '建物が老けても、土地は減価償却を拒む。'],

  // 負債 (19)
  ['c-liability-01', 'liability', '買掛金', '🛒⏳', '商品を掛けで仕入れた未払代金。', '仕入れた喜びは今日。支払いの現実は後日。'],
  ['c-liability-02', 'liability', '電子記録債務', '💻📤', '電子記録によって管理する金銭債務。', 'デジタル化しても、支払義務は軽くならない。'],
  ['c-liability-03', 'liability', '前受金', '💰⬅️', '商品引渡し前に受け取った手付金・内金。', 'お金は来た。仕事はこれからだ。'],
  ['c-liability-04', 'liability', '借入金', '🏦💸', '金融機関などから借りた返済義務。', '資金繰りの味方。返済日には厳しい上司だ。'],
  ['c-liability-05', 'liability', '役員借入金', '👔💰', '役員から会社が借りた金銭。', '身内から借りても、帳簿は身内びいきしない。'],
  ['c-liability-06', 'liability', '当座借越', '💳⚠️', '当座預金の残高を超えて借り越した金額。', '残高がなくても支払いは進む。安心は進まない。'],
  ['c-liability-07', 'liability', '未払金', '📅💸', '商品以外の購入代金などの未払額。', '買った記憶は薄れても、債務は鮮明だ。'],
  ['c-liability-08', 'liability', '仮受金', '💰❓', '内容が未確定の入金を一時的に記録する。', '入金は確認した。送り主は推理小説の中だ。'],
  ['c-liability-09', 'liability', '未払利息', '📉⏳', '当期に発生したが未払いの利息。', 'まだ払っていない。だから費用でないとは言えない。', undefined, ['未払家賃', '未払給料', '未払保険料', '未払費用']],
  ['c-liability-10', 'liability', '前受手数料', '🤝⏩', '受取済み手数料のうち翌期以降に属する額。', '報酬は先着。収益の出番は後日だ。', undefined, ['前受家賃', '前受収益']],
  ['c-liability-11', 'liability', '預り金', '🤲', '他者に代わって一時的に預かる金銭。', '手元にはあるが、使っていいとは誰も言っていない。'],
  ['c-liability-12', 'liability', '従業員預り金', '👷🤲', '従業員から一時的に預かった金銭。', '預かるのは会社。持ち主は別にいる。'],
  ['c-liability-13', 'liability', '所得税預り金', '🏛️🤲', '給与から源泉徴収した所得税。', '給料から先に旅立つ。行き先は税務署だ。'],
  ['c-liability-14', 'liability', '住民税預り金', '🏘️🤲', '給与から控除して預かる住民税。', '地元への貢献は、給与明細が先に知らせる。'],
  ['c-liability-15', 'liability', '社会保険料預り金', '🏥🤲', '従業員負担分の社会保険料を預かる。', '未来の安心は、今月の手取りに厳しい。'],
  ['c-liability-16', 'liability', '仮受消費税', '🧾⬅️', '税抜方式で売上等に伴い受け取った消費税。', '受け取ったが、売上だと思うと税務署が来る。'],
  ['c-liability-17', 'liability', '未払消費税', '🧾⏳', '決算で確定した納付すべき消費税。', '仮の時代は終わった。納付の時代が来た。'],
  ['c-liability-18', 'liability', '未払法人税等', '🏛️⏳', '確定した法人税等の未納額。', '利益が出た。税金もそれを見逃さなかった。'],
  ['c-liability-19', 'liability', '未払配当金', '💹⏳', '決議済みだが未払いの株主配当。', '株主は喜んだ。銀行口座はまだ知らない。'],

  // 純資産 (3)
  ['c-equity-01', 'equity', '資本金', '🏢💰', '株主などから払い込まれた会社の元手。', '返済不要とは言った。期待不要とは言っていない。'],
  ['c-equity-02', 'equity', '利益準備金', '🐖', '配当時などに会社法に基づいて積み立てる利益。', '配りたい気持ちに、法律が貯金箱を置いた。'],
  ['c-equity-03', 'equity', '繰越利益剰余金', '💰📈', '過年度から繰り越された利益の蓄積。', '過去の努力が残った。配当の誘惑も残った。'],

  // 収益 (9)
  ['c-revenue-01', 'revenue', '売上', '💵', '商品の販売によって生じる収益。', '売れたという事実は、入金を保証しない。'],
  ['c-revenue-02', 'revenue', '受取家賃', '🏠💰', '建物を貸して得る家賃収益。', '建物は働く。大家は帳簿をつける。'],
  ['c-revenue-03', 'revenue', '受取地代', '🏞️💰', '土地を貸して得る地代収益。', '土地は動かない。収益は動く。'],
  ['c-revenue-04', 'revenue', '受取手数料', '🤝💰', 'サービスや仲介の対価として受け取る収益。', '口を利いた価値が、数字になった。'],
  ['c-revenue-05', 'revenue', '受取利息', '📈💰', '貸付金や預金などから生じる利息収益。', 'お金がお金を連れて帰ってきた。少しだけ。'],
  ['c-revenue-06', 'revenue', '雑益', '✨💰', '他の収益科目に当てはめにくい少額の利益。', '利益には違いない。名乗るほどでもないだけだ。'],
  ['c-revenue-07', 'revenue', '貸倒引当金戻入', '🛡️↩️', '引当金が過大な場合に戻し入れる収益。', '疑いすぎた。帳簿が静かに謝罪した。'],
  ['c-revenue-08', 'revenue', '償却債権取立益', '💸🎉', '以前貸倒処理した債権を回収したときの収益。', '諦めた相手から入金。会計にも続編がある。'],
  ['c-revenue-09', 'revenue', '固定資産売却益', '🏢📈', '固定資産を帳簿価額より高く売った利益。', '古い備品が最後に一仕事した。'],

  // 費用 (27)
  ['c-expense-01', 'expense', '仕入', '🛒', '三分法で販売用商品の購入原価を記録する。', '売るために買った。売れるとはまだ言っていない。'],
  ['c-expense-02', 'expense', '売上原価', '📦💸', '売れた商品に対応する原価。', '売上の陰には、必ず仕入の請求書がいる。'],
  ['c-expense-03', 'expense', '発送費', '🚚💸', '商品発送にかかった運送費など。', '商品は旅立った。送料は会社に残った。'],
  ['c-expense-04', 'expense', '給料', '👷💴', '従業員に支払う給与の総額。', '働きぶりの評価は難しい。支給額は明確だ。'],
  ['c-expense-05', 'expense', '法定福利費', '🏥💸', '会社が負担する社会保険料など。', '福利は大切だ。会社負担はもっと現実的だ。'],
  ['c-expense-06', 'expense', '広告宣伝費', '📢', '商品や会社を知らせるための広告費。', '見てもらうにはお金が要る。買ってもらう保証はない。'],
  ['c-expense-07', 'expense', '支払手数料', '🤝💸', '振込や決済などのサービスに支払う手数料。', '便利さは無料ではない。明細が教えてくれる。'],
  ['c-expense-08', 'expense', '支払利息', '📉💸', '借入金などに対して支払う利息。', '借りたのは元本。返すのはそれだけではない。'],
  ['c-expense-09', 'expense', '旅費交通費', '🚃', '業務上の移動・出張にかかった費用。', '出張の思い出は残る。交通費は費用になる。'],
  ['c-expense-10', 'expense', '貸倒引当金繰入', '🛡️📉', '貸倒れ見積額を費用として計上する。', 'まだ誰も逃げていない。帳簿は逃げ道を考える。'],
  ['c-expense-11', 'expense', '貸倒損失', '💸❌', '回収不能になった債権の損失。', '信じた結果を、損失という名で保存した。'],
  ['c-expense-12', 'expense', '減価償却費', '⏳📉', '固定資産の取得原価を使用期間に配分する費用。', '新品の輝きは一日。費用は何年も続く。'],
  ['c-expense-13', 'expense', '通信費', '📱', '電話・郵便・通信にかかる費用。', '連絡は一瞬。請求は月末にまとめて来る。'],
  ['c-expense-14', 'expense', '消耗品費', '✏️', '使用する消耗品などの費用。', '小さな文房具も、集まれば立派な経費だ。'],
  ['c-expense-15', 'expense', '水道光熱費', '💡', '電気・ガス・水道などの費用。', '明かりをつけると、費用も点灯する。'],
  ['c-expense-16', 'expense', '支払家賃', '🏠💸', '建物を借りて使用するための費用。', '場所は借りられる。家賃の支払いは逃れられない。'],
  ['c-expense-17', 'expense', '支払地代', '🏞️💸', '土地を借りて使用するための費用。', '地面は動かない。支払い日は毎月やって来る。'],
  ['c-expense-18', 'expense', '保険料', '🛡️', '保険契約に基づいて支払う費用。', '何も起きないことに、お金を払う勇気。', ['支払保険料']],
  ['c-expense-19', 'expense', '租税公課', '🏛️💸', '事業に関する印紙税・固定資産税などの費用。', '利益がなくても、来る税金はある。'],
  ['c-expense-20', 'expense', '修繕費', '🔧', '固定資産を維持・原状回復する費用。', '壊れるのは突然。修理代は予定どおり請求される。'],
  ['c-expense-21', 'expense', '雑費', '🧺', '他に適切な科目がない少額の営業費用。', '分類に困った費用の、最後の避難所。'],
  ['c-expense-22', 'expense', '雑損', '⚠️💸', '現金過不足などの少額損失を処理する。', '原因は分からない。損したことだけは分かる。'],
  ['c-expense-23', 'expense', '固定資産売却損', '🏢📉💸', '固定資産を帳簿価額より安く売った損失。', '愛着には値段が付く。期待ほど高くはない。'],
  ['c-expense-24', 'expense', '保管費', '🏬', '商品などを保管するための費用。', '置いておくだけでも、場所代は働く。'],
  ['c-expense-25', 'expense', '諸会費', '👥💸', '業務上加入する団体等の会費。', '所属する喜びには、年会費が付属する。'],
  ['c-expense-26', 'expense', '法人税、住民税及び事業税', '🏛️💰', '所得に対する法人税等の費用。', '利益の知らせは、税務署にも届く。', ['法人税等']],
  ['c-expense-27', 'expense', '固定資産除却損', '🗑️', '固定資産を廃棄・除却したときの損失。', '物は去った。帳簿価額が置き土産をした。'],

  // その他 (2)
  ['c-other-01', 'other', '現金過不足', '⚖️💴', '現金実査額と帳簿残高の差を一時処理する。', '数字が合わない。誰も心当たりがない。'],
  ['c-other-02', 'other', '損益', '📊⚖️', '決算で収益と費用を集計するための勘定。', '一年の言い訳を締め切り、数字だけが残った。'],

  // 帳簿 (10)
  ['c-book-01', 'book', '仕訳帳', '📖✍️', '取引を発生順に仕訳して記録する主要簿。', '会社の出来事は、まずここで供述を取られる。'],
  ['c-book-02', 'book', '総勘定元帳', '📚', '仕訳を勘定科目別に転記する主要簿。', '日記を科目別に並べ替えたら、逃げ場がなくなった。'],
  ['c-book-03', 'book', '現金出納帳', '💴📒', '現金の入金・出金・残高を記録する補助簿。', '財布の記憶力を信用しないための帳簿。'],
  ['c-book-04', 'book', '当座預金出納帳', '💳📒', '当座預金の入出金と残高を記録する補助簿。', '小切手は書ける。残高は増えない。'],
  ['c-book-05', 'book', '小口現金出納帳', '🪙📒', '小口現金の支払いと補給を記録する補助簿。', '少額だからこそ、言い訳は通用しない。'],
  ['c-book-06', 'book', '仕入帳', '🛒📒', '商品の仕入取引の明細を記録する補助簿。', '買った記録は完璧。売れるかどうかは別部署だ。'],
  ['c-book-07', 'book', '売上帳', '💵📒', '商品の売上取引の明細を記録する補助簿。', '売上の武勇伝を、日付順に並べている。'],
  ['c-book-08', 'book', '売掛金元帳', '🛍️📒', '得意先別の売掛金の発生・回収・残高を記録する。', '得意先の名前は忘れない。未回収額も忘れない。'],
  ['c-book-09', 'book', '買掛金元帳', '📋📒', '仕入先別の買掛金の発生・支払・残高を記録する。', '仕入先との友情を、未払残高で測っている。'],
  ['c-book-10', 'book', '商品有高帳', '📦📒', '商品ごとの受入・払出・数量・原価・残高を記録する。', '倉庫は黙っている。帳簿は在庫の秘密を話す。'],

  // 決算・集計 (7)
  ['c-closing-01', 'closing', '貸借対照表（B/S）', '⚖️', '一定時点の資産・負債・純資産を示す財務諸表。', '会社の持ち物検査。借金も正直に申告すること。'],
  ['c-closing-02', 'closing', '損益計算書（P/L）', '📈', '一定期間の収益・費用・利益を示す財務諸表。', '努力は尊重する。利益は数字で示してほしい。'],
  ['c-closing-03', 'closing', '合計試算表', '➕📊', '総勘定元帳の借方・貸方の記入合計を集計する。', '左右が合っても、正しいとは限らないのがつらい。'],
  ['c-closing-04', 'closing', '残高試算表', '💰📊', '各勘定の借方・貸方残高を一覧にする。', '残った数字が、過去の取引を語り始める。'],
  ['c-closing-05', 'closing', '合計残高試算表', '🧮📊', '各勘定の合計額と残高を併記した試算表。', '合計も残高も欲しい。帳簿は欲張りに応える。'],
  ['c-closing-06', 'closing', '決算整理後残高試算表', '✅📊', '決算整理仕訳を反映した勘定残高の一覧。', '決算整理で身だしなみを整えた数字たち。'],
  ['c-closing-07', 'closing', '精算表', '📋', '試算表・決算整理・財務諸表欄を一表にまとめる。', '数字の引っ越し先を、最後まで見届ける表。'],

  // 証憑・伝票 (6)
  ['c-voucher-01', 'voucher', '領収書', '🧾', '代金を受け取ったことを示す証憑。', '払ったという主張には、紙一枚の証人が要る。'],
  ['c-voucher-02', 'voucher', '請求書', '📄💰', '取引代金の支払いを求める書類。', '丁寧な言葉で、支払いを迫る文書。'],
  ['c-voucher-03', 'voucher', '納品書', '📦📄', '商品などを納めた内容を示す書類。', '届いた証拠だ。払った証拠ではない。'],
  ['c-voucher-04', 'voucher', '入金伝票', '💰📥', '現金の入金取引を記録する伝票。', 'お金が来た日は、書類も少し機嫌がいい。'],
  ['c-voucher-05', 'voucher', '出金伝票', '💸📤', '現金の出金取引を記録する伝票。', '出ていく現金を、せめて記録で見送ろう。'],
  ['c-voucher-06', 'voucher', '振替伝票', '🔄📄', '現金の入出金以外などの取引を仕訳する伝票。', '現金が動かなくても、帳簿は忙しい。'],
];

export const CARD_CATALOG: CardDefinition[] = RAW_CARDS.map(
  ([id, category, name, emoji, description, flavor, aliases, derivedNames]) => {
    const meta = CARD_CATEGORY_MAP[category];
    return {
      id,
      category,
      categoryLabel: meta.fullLabel,
      name,
      emoji,
      description,
      flavor,
      color: meta.color,
      emojiBg: meta.emojiBg,
      aliases: aliases ? [...aliases] : undefined,
      derivedNames: derivedNames ? [...derivedNames] : undefined,
    };
  }
);

export const CARD_MAP: Record<string, CardDefinition> = CARD_CATALOG.reduce(
  (acc, card) => {
    acc[card.id] = card;
    return acc;
  },
  {} as Record<string, CardDefinition>
);

export type CardMasteryTier = 'none' | 'first' | 'steady' | 'skilled' | 'master';

export function getMasteryTier(count: number): CardMasteryTier {
  if (count >= 7) return 'master';
  if (count >= 4) return 'skilled';
  if (count >= 2) return 'steady';
  if (count >= 1) return 'first';
  return 'none';
}

export function getMasteryLabel(tier: CardMasteryTier): string {
  switch (tier) {
    case 'master':
      return '皆伝';
    case 'skilled':
      return '熟達';
    case 'steady':
      return '定着';
    case 'first':
      return '登録済';
    default:
      return '未発見';
  }
}

export function getMasteryMarks(tier: CardMasteryTier): string {
  switch (tier) {
    case 'master':
      return '✦✦✦✦';
    case 'skilled':
      return '◆◆◆';
    case 'steady':
      return '◆◆';
    case 'first':
      return '◆';
    default:
      return '';
  }
}

export function hasDerivedRelation(card: CardDefinition): boolean {
  return Boolean(card.derivedNames && card.derivedNames.length > 0);
}

/**
 * Draw a random card from the 116-card master catalog.
 * Optionally excludes a specific card ID (used for 1-time rerolls).
 */
export function drawRandomCard(excludeCardId?: string): CardDefinition {
  const pool = excludeCardId
    ? CARD_CATALOG.filter((c) => c.id !== excludeCardId)
    : CARD_CATALOG;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? CARD_CATALOG[0];
}
