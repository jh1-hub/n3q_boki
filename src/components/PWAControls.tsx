import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOfflineReadiness, useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean; iconOnly?: boolean }> = ({
  compact = false,
  iconOnly = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const iosModal = showIOSGuide && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={() => setShowIOSGuide(false)}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-slate-900">
            iPhone / iPad でホーム画面に追加
          </h3>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <ol className="text-sm text-slate-700 space-y-2 list-decimal list-inside leading-relaxed">
          <li>Safariのツールバーにある「共有」ボタンをタップします。</li>
          <li>メニューを下へスクロールし「ホーム画面に追加」を選択します。</li>
          <li>右上の「追加」を押すとオフライン対応アプリとして起動できます。</li>
        </ol>
        <button
          type="button"
          onClick={() => setShowIOSGuide(false)}
          className="mt-5 w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          閉じる
        </button>
      </div>
    </div>
  );

  if (isInstallable) {
    if (iconOnly) {
      return (
        <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-2 flex justify-end">
          <button
            type="button"
            onClick={install}
            aria-label="アプリをインストール"
            title="アプリをインストール"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-slate-200 bg-white text-[#1E3A8A] shadow-xs hover:bg-blue-50 hover:border-blue-300 transition-colors shrink-0"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      );
    }
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] text-white font-medium hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-xs min-h-[38px]' : 'px-4 py-2.5 text-sm min-h-[44px]'
        }`}
      >
        <Download className="w-4 h-4" />
        <span>アプリをインストール</span>
      </button>
    );
  }

  if (isIOS) {
    if (iconOnly) {
      return (
        <>
          <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              aria-label="ホーム画面に追加"
              title="ホーム画面に追加"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-slate-200 bg-white text-[#1E3A8A] shadow-xs hover:bg-blue-50 hover:border-blue-300 transition-colors shrink-0"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
          {iosModal}
        </>
      );
    }
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-slate-800 font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-2 text-xs min-h-[38px]' : 'px-4 py-2.5 text-sm min-h-[44px]'
          }`}
        >
          <Download className="w-4 h-4" />
          <span>ホーム画面に追加</span>
        </button>
        {iosModal}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-label="オフライン動作中（端末保存データを使用）"
      className="fixed top-2.5 left-3 z-50 pointer-events-none inline-flex items-center gap-1.5 rounded-full bg-amber-600/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md backdrop-blur-sm"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>オフライン</span>
    </div>
  );
};

export const OfflineReadinessText: React.FC = () => {
  const readiness = useOfflineReadiness();
  const isOnline = useOnlineStatus();

  if (!isOnline) return <span className="text-amber-700 font-medium">オフライン動作中</span>;
  if (readiness === 'ready') return <span className="text-emerald-700 font-medium">オフライン準備完了</span>;
  if (readiness === 'checking') return <span className="text-slate-500">オフライン確認中…</span>;
  if (readiness === 'unsupported') return <span className="text-slate-500">通常ブラウザモード</span>;
  return <span className="text-slate-500">キャッシュ準備中</span>;
};
