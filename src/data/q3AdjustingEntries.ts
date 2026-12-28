import type { AdjustingEntry } from '../types';

/**
 * 第3問フルセット全11本（q3-set-1〜11）の決算整理仕訳一覧。
 * 解答後の解説画面（通常演習・模擬試験結果の両方）で借方／貸方の確認に使う。
 */
export const Q3_ADJUSTING_ENTRIES: Record<string, AdjustingEntry[]> = {
  'q3-set-1': [
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 120000 }], credit: [{ account: '繰越商品', amount: 120000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 150000 }], credit: [{ account: '仕入', amount: 150000 }] },
    { label: '貸倒引当金', debit: [{ account: '貸倒引当金繰入', amount: 6000 }], credit: [{ account: '貸倒引当金', amount: 6000 }] },
    { label: '貯蔵品振替', debit: [{ account: '貯蔵品', amount: 12000 }], credit: [{ account: '通信費', amount: 12000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 60000 }], credit: [{ account: '備品減価償却累計額', amount: 60000 }] },
    { label: '前払保険料', debit: [{ account: '前払保険料', amount: 30000 }], credit: [{ account: '支払保険料', amount: 30000 }] },
    { label: '未払給料', debit: [{ account: '給料', amount: 50000 }], credit: [{ account: '未払給料', amount: 50000 }] },
  ],
  'q3-set-2': [
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 100000 }], credit: [{ account: '繰越商品', amount: 100000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 140000 }], credit: [{ account: '仕入', amount: 140000 }] },
    { label: '貸倒引当金', debit: [{ account: '貸倒引当金繰入', amount: 9000 }], credit: [{ account: '貸倒引当金', amount: 9000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 60000 }], credit: [{ account: '建物減価償却累計額', amount: 60000 }] },
    { label: '前受手数料', debit: [{ account: '受取手数料', amount: 20000 }], credit: [{ account: '前受手数料', amount: 20000 }] },
    { label: '未払利息', debit: [{ account: '支払利息', amount: 16000 }], credit: [{ account: '未払利息', amount: 16000 }] },
  ],
  'q3-set-3': [
    { label: '現金過不足', debit: [{ account: '水道光熱費', amount: 6000 }, { account: '雑損', amount: 4000 }], credit: [{ account: '現金過不足', amount: 10000 }] },
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 110000 }], credit: [{ account: '繰越商品', amount: 110000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 130000 }], credit: [{ account: '仕入', amount: 130000 }] },
    { label: '貸倒引当金', debit: [{ account: '貸倒引当金繰入', amount: 4000 }], credit: [{ account: '貸倒引当金', amount: 4000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 100000 }], credit: [{ account: '車両減価償却累計額', amount: 100000 }] },
    { label: '未収家賃', debit: [{ account: '未収家賃', amount: 25000 }], credit: [{ account: '受取家賃', amount: 25000 }] },
    { label: '法人税等', debit: [{ account: '法人税、住民税及び事業税', amount: 75000 }], credit: [{ account: '仮払法人税等', amount: 40000 }, { account: '未払法人税等', amount: 35000 }] },
  ],
  'q3-set-4': [
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 100000 }], credit: [{ account: '繰越商品', amount: 100000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 130000 }], credit: [{ account: '仕入', amount: 130000 }] },
    { label: '貸倒引当金戻入', debit: [{ account: '貸倒引当金', amount: 2000 }], credit: [{ account: '貸倒引当金戻入', amount: 2000 }] },
    { label: '貯蔵品振替', debit: [{ account: '貯蔵品', amount: 9000 }], credit: [{ account: '通信費', amount: 9000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 50000 }], credit: [{ account: '備品減価償却累計額', amount: 50000 }] },
    { label: '前受家賃', debit: [{ account: '受取家賃', amount: 20000 }], credit: [{ account: '前受家賃', amount: 20000 }] },
    { label: '未払利息', debit: [{ account: '支払利息', amount: 15000 }], credit: [{ account: '未払利息', amount: 15000 }] },
  ],
  'q3-set-5': [
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 90000 }], credit: [{ account: '繰越商品', amount: 90000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 140000 }], credit: [{ account: '仕入', amount: 140000 }] },
    { label: '貸倒引当金', debit: [{ account: '貸倒引当金繰入', amount: 10000 }], credit: [{ account: '貸倒引当金', amount: 10000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 40000 }], credit: [{ account: '建物減価償却累計額', amount: 40000 }] },
    { label: '前払保険料', debit: [{ account: '前払保険料', amount: 16000 }], credit: [{ account: '支払保険料', amount: 16000 }] },
    { label: '未収利息', debit: [{ account: '未収利息', amount: 8000 }], credit: [{ account: '受取利息', amount: 8000 }] },
    { label: '法人税等', debit: [{ account: '法人税、住民税及び事業税', amount: 98000 }], credit: [{ account: '仮払法人税等', amount: 30000 }, { account: '未払法人税等', amount: 68000 }] },
  ],
  'q3-set-6': [
    { label: '現金過不足', debit: [{ account: '通信費', amount: 6000 }, { account: '雑損', amount: 4000 }], credit: [{ account: '現金過不足', amount: 10000 }] },
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 110000 }], credit: [{ account: '繰越商品', amount: 110000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 150000 }], credit: [{ account: '仕入', amount: 150000 }] },
    { label: '貸倒引当金', debit: [{ account: '貸倒引当金繰入', amount: 10000 }], credit: [{ account: '貸倒引当金', amount: 10000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 60000 }], credit: [{ account: '備品減価償却累計額', amount: 60000 }] },
    { label: '前払家賃', debit: [{ account: '前払家賃', amount: 20000 }], credit: [{ account: '支払家賃', amount: 20000 }] },
    { label: '未収手数料', debit: [{ account: '未収手数料', amount: 5000 }], credit: [{ account: '受取手数料', amount: 5000 }] },
    { label: '法人税等', debit: [{ account: '法人税、住民税及び事業税', amount: 110000 }], credit: [{ account: '仮払法人税等', amount: 40000 }, { account: '未払法人税等', amount: 70000 }] },
  ],
  'q3-set-7': [
    { label: '当座借越振替', debit: [{ account: '当座預金', amount: 120000 }], credit: [{ account: '当座借越', amount: 120000 }] },
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 80000 }], credit: [{ account: '繰越商品', amount: 80000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 120000 }], credit: [{ account: '仕入', amount: 120000 }] },
    { label: '貯蔵品振替', debit: [{ account: '貯蔵品', amount: 8000 }], credit: [{ account: '通信費', amount: 5000 }, { account: '租税公課', amount: 3000 }] },
    { label: '貸倒引当金', debit: [{ account: '貸倒引当金繰入', amount: 6000 }], credit: [{ account: '貸倒引当金', amount: 6000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 200000 }], credit: [{ account: '車両減価償却累計額', amount: 200000 }] },
    { label: '未払利息', debit: [{ account: '支払利息', amount: 10000 }], credit: [{ account: '未払利息', amount: 10000 }] },
    { label: '法人税等', debit: [{ account: '法人税、住民税及び事業税', amount: 60000 }], credit: [{ account: '仮払法人税等', amount: 35000 }, { account: '未払法人税等', amount: 25000 }] },
  ],
  'q3-set-8': [
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 100000 }], credit: [{ account: '繰越商品', amount: 100000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 130000 }], credit: [{ account: '仕入', amount: 130000 }] },
    { label: '貸倒引当金戻入', debit: [{ account: '貸倒引当金', amount: 3000 }], credit: [{ account: '貸倒引当金戻入', amount: 3000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 40000 }], credit: [{ account: '建物減価償却累計額', amount: 40000 }] },
    { label: '前払保険料', debit: [{ account: '前払保険料', amount: 24000 }], credit: [{ account: '支払保険料', amount: 24000 }] },
    { label: '未払給料', debit: [{ account: '給料', amount: 30000 }], credit: [{ account: '未払給料', amount: 30000 }] },
    { label: '消費税確定', debit: [{ account: '仮受消費税', amount: 220000 }], credit: [{ account: '仮払消費税', amount: 140000 }, { account: '未払消費税', amount: 80000 }] },
  ],
  'q3-set-9': [
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 90000 }], credit: [{ account: '繰越商品', amount: 90000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 120000 }], credit: [{ account: '仕入', amount: 120000 }] },
    { label: '貸倒引当金戻入', debit: [{ account: '貸倒引当金', amount: 2000 }], credit: [{ account: '貸倒引当金戻入', amount: 2000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 50000 }], credit: [{ account: '備品減価償却累計額', amount: 50000 }] },
    { label: '前払家賃', debit: [{ account: '前払家賃', amount: 20000 }], credit: [{ account: '支払家賃', amount: 20000 }] },
    { label: '未払給料', debit: [{ account: '給料', amount: 30000 }], credit: [{ account: '未払給料', amount: 30000 }] },
    { label: '貯蔵品振替', debit: [{ account: '貯蔵品', amount: 15000 }], credit: [{ account: '通信費', amount: 15000 }] },
  ],
  'q3-set-10': [
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 100000 }], credit: [{ account: '繰越商品', amount: 100000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 140000 }], credit: [{ account: '仕入', amount: 140000 }] },
    { label: '貸倒引当金', debit: [{ account: '貸倒引当金繰入', amount: 4000 }], credit: [{ account: '貸倒引当金', amount: 4000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 50000 }], credit: [{ account: '建物減価償却累計額', amount: 50000 }] },
    { label: '前払保険料', debit: [{ account: '前払保険料', amount: 36000 }], credit: [{ account: '支払保険料', amount: 36000 }] },
    { label: '未払利息', debit: [{ account: '支払利息', amount: 12000 }], credit: [{ account: '未払利息', amount: 12000 }] },
    { label: '未収家賃', debit: [{ account: '未収家賃', amount: 15000 }], credit: [{ account: '受取家賃', amount: 15000 }] },
    { label: '法人税等', debit: [{ account: '法人税、住民税及び事業税', amount: 80000 }], credit: [{ account: '仮払法人税等', amount: 30000 }, { account: '未払法人税等', amount: 50000 }] },
  ],
  'q3-set-11': [
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 120000 }], credit: [{ account: '繰越商品', amount: 120000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 100000 }], credit: [{ account: '仕入', amount: 100000 }] },
    { label: '貸倒引当金', debit: [{ account: '貸倒引当金繰入', amount: 9000 }], credit: [{ account: '貸倒引当金', amount: 9000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 180000 }], credit: [{ account: '車両減価償却累計額', amount: 180000 }] },
    { label: '前受家賃', debit: [{ account: '受取家賃', amount: 30000 }], credit: [{ account: '前受家賃', amount: 30000 }] },
    { label: '未払法定福利費', debit: [{ account: '法定福利費', amount: 15000 }], credit: [{ account: '未払費用', amount: 15000 }] },
    { label: '消費税確定', debit: [{ account: '仮受消費税', amount: 180000 }], credit: [{ account: '仮払消費税', amount: 110000 }, { account: '未払消費税', amount: 70000 }] },
  ],
  'q3-set-12': [
    { label: '売上原価（期首）', debit: [{ account: '仕入', amount: 100000 }], credit: [{ account: '繰越商品', amount: 100000 }] },
    { label: '売上原価（期末）', debit: [{ account: '繰越商品', amount: 120000 }], credit: [{ account: '仕入', amount: 120000 }] },
    { label: '貸倒引当金', debit: [{ account: '貸倒引当金繰入', amount: 4000 }], credit: [{ account: '貸倒引当金', amount: 4000 }] },
    { label: '減価償却', debit: [{ account: '減価償却費', amount: 30000 }], credit: [{ account: '備品減価償却累計額', amount: 30000 }] },
    { label: '前払家賃', debit: [{ account: '前払家賃', amount: 10000 }], credit: [{ account: '支払家賃', amount: 10000 }] },
    { label: '貯蔵品振替', debit: [{ account: '貯蔵品', amount: 6000 }], credit: [{ account: '通信費', amount: 6000 }] },
    { label: '未払利息', debit: [{ account: '支払利息', amount: 5000 }], credit: [{ account: '未払利息', amount: 5000 }] },
  ],
};

export function getAdjustingEntries(unitId: string): AdjustingEntry[] | undefined {
  return Q3_ADJUSTING_ENTRIES[unitId];
}
