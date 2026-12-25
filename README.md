# BOKI 3 — 日商簿記3級 CBT対策 PWA

スマホ優先・PC対応の日商簿記3級対策Webアプリ（2027年4月以降の新配点 45 / 25 / 30 準拠、ログイン不要、IndexedDB保存、オフラインPWA対応）。

## 公開方法

### 1. GitHub Pages で公開する
1. このリポジトリを GitHub へプッシュします（デフォルトブランチ：`main`）。
2. リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に変更します。
3. `.github/workflows/deploy-pages.yml` が自動実行され、`dist/` が公開されます。
   - リポジトリ名が `<ユーザー名>.github.io` 以外の場合、自動で `VITE_BASE_PATH=/<リポジトリ名>/` を設定するため、PWAの `manifest`・アイコン・Service Worker・オフライン遷移もサブパスで動作します。
   - 独自ドメインを使う場合は、**Settings → Secrets and variables → Actions → Variables** に `BASE_PATH=/` を追加してください。

### 2. Vercel で公開する
1. Vercel でこのリポジトリを Import します。
2. 同梱の `vercel.json` により、`vite build` / 出力先 `dist` / SPAリライト / Service Worker用 `Cache-Control` が自動で適用されます。
3. そのまま **Deploy** を押すだけで公開できます（ルートパス `/` 配信）。

## ローカル開発・ビルド確認

```bash
npm install
npm run dev

# ルート配信（Vercel相当）
npm run build

# サブパス配信（GitHub Pages相当の確認）
VITE_BASE_PATH=/boki3-app/ npm run build
```

※本アプリは独自の学習用ツールであり、日本商工会議所および各地商工会議所とは提携していません。
