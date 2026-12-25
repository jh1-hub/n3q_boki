import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { ACCOUNT_GROUPS } from '../data/accounts';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  currentValue: string;
  recommendedOptions: string[];
  onSelect: (account: string) => void;
}

export const AccountPickerSheet: React.FC<Props> = ({
  open,
  onClose,
  title,
  currentValue,
  recommendedOptions,
  onSelect,
}) => {
  const [tab, setTab] = useState<'recommended' | '資産' | '負債' | '純資産' | '収益' | '費用'>('recommended');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const q = query.trim();
    if (q.length > 0) {
      const all = Array.from(
        new Set([...recommendedOptions, ...ACCOUNT_GROUPS.flatMap((g) => g.accounts)])
      );
      return all.filter((name) => name.includes(q));
    }
    if (tab === 'recommended') return recommendedOptions;
    return ACCOUNT_GROUPS.find((g) => g.group === tab)?.accounts ?? [];
  }, [query, tab, recommendedOptions]);

  if (!open) return null;

  const tabs: { key: typeof tab; label: string }[] = [
    { key: 'recommended', label: '候補' },
    { key: '資産', label: '資産' },
    { key: '負債', label: '負債' },
    { key: '純資産', label: '純資産' },
    { key: '収益', label: '収益' },
    { key: '費用', label: '費用' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-slate-900/15"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="勘定科目を選択"
    >
      <div
        className="sheet-slide-up w-full max-w-xl bg-white rounded-t-3xl lg:rounded-2xl max-h-[58vh] lg:max-h-[75vh] flex flex-col border-t lg:border border-slate-300 shadow-2xl pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 mb-1 lg:hidden" />

        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">勘定科目をタップして選択</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 pt-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="科目名で絞り込み（例：売掛、保険）"
              className="w-full min-h-[44px] pl-9 pr-9 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                aria-label="検索をクリア"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Category tabs */}
        {query.trim() === '' && (
          <div className="flex items-center gap-1 px-4 pt-3 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  tab === t.key
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Options grid */}
        <div className="p-4 overflow-y-auto flex-1">
          {items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              該当する勘定科目が見つかりません。
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {items.map((account) => {
                const selected = account === currentValue;
                return (
                  <button
                    key={account}
                    type="button"
                    onClick={() => {
                      onSelect(account);
                      setQuery('');
                      onClose();
                    }}
                    className={`min-h-[46px] px-3 py-2 rounded-xl text-left text-sm font-medium border transition-colors ${
                      selected
                        ? 'bg-blue-50 border-blue-600 text-blue-900'
                        : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 active:bg-blue-50'
                    }`}
                  >
                    <span className="block leading-tight">{account}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
