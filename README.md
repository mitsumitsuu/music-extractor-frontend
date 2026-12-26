# 楽曲抽出システム v2

YouTube（動画・プレイリスト）/ SoundCloud / ランキングページ / テキスト / CSV・Excel / PDF・画像 から
ボカロ曲を抽出し、絞り込み・Excel/CSV/画像/PDF/M3U8/rekordbox XML への書き出し・YouTube連続再生プレイリスト作成ができる Web アプリです。

- フロント・API ともに Next.js（App Router）。**Vercel だけで完結**します（以前の `127.0.0.1:8000` の FastAPI は不要）。
- PC・スマホ両対応のレスポンシブ UI（スマホは下部に操作バー、ホーム画面に追加でアプリ化＝PWA）。
- プリセット・履歴・セトリ・設定はブラウザに自動保存。バックアップ(JSON)で端末間移行。

## タブ（プリセット）
- Chrome のようなタブで、入力内容・設定・抽出結果をタブごとに別々に保持します（最初は3つ、最大10個）。
- ＋で追加、×・Delete キー・ホイールクリックで閉じる（直後は「元に戻す」で復元）、ダブルクリック / F2 で名前変更、ドラッグで並べ替え、← → でタブ移動。
- 抽出中のタブにはくるくるが付き、別のタブに切り替えても結果は元のタブに入ります。

## 音声入力
- 「解析するデータ」の「音声入力」でマイクから曲名・曲リストを話して入力できます。認識した発話はテキスト欄に改行で追記され、既存の入力は保持します。
- 「音声入力を停止」を押してからテキストを確認・補正し、「抽出スタート」で解析します。入力方法の「テキスト」は自動で有効になります。
- 複数曲は1曲ずつ発話を区切るか、停止後にテキストを1曲1行へ改行します。1つの文章で列挙した曲名の自動分割は行いません。
- 追加APIキー・有料サービスの契約は不要。ブラウザ標準の音声認識を利用し、マイクの利用は開始ボタンを押したときだけ要求します。
- HTTPS、ブラウザのマイク許可、対応ブラウザが必要です。日本語の認識を使用します。対応状況は端末・ブラウザに依存し、未対応時はテキスト欄でOSキーボードの音声入力も利用できます。
- ブラウザによって音声がブラウザ提供元の認識サービスへ送られることがあります。アプリ独自に音声ファイルを録音・保存・サーバー送信する処理はなく、確定した文字列だけを通常のテキストとして扱います。オフライン動作は保証しません。
- 楽曲そのものの曲名認識や、音源ファイルの読み込み機能ではありません。
- 音声入力中のタブ切替・追加・複製・初期化・アプリ内の画面切替は、停止後に行います。ブラウザが非表示になったりページを離れたりすると停止しますが、ページを閉じたときなどの未確定の発話は保存されないことがあります。
- 根拠と対応状況: [MDN SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)。

## モード
| モード | 必要なキー | 内容 |
|---|---|---|
| 高速 | なし | 動画タイトル・テキストを規則ベースで解析 |
| AI抽出 | Gemini または OpenAI | 資料全体（Webページ・PDF・画像含む）をAIが解析。BPM/Key/MMD/テーマ判定 |
| 統計 | YouTube Data API | 再生数・コメント数で絞り込み（URLの無い曲は先頭20曲まで自動検索） |

AIエンジンは「おまかせ」で Gemini を優先し、失敗時は ChatGPT に自動フォールバックします。

## 抽出後の編集・選択
- 結果の各曲にある「編集」で、曲名・ボカロP・合成音声・BPM・Key・MMD・動画URLを補正できます。
- 編集内容は履歴に自動保存され、Excel/CSV等の書き出しと連続再生にも反映されます。歌詞・Tunebat等の検索リンクも更新されます。
- 「表示中の曲を選択」でまとめて選択、「ランダムにN曲」で抽選、「曲の内訳」でボカロ別・P別の曲数やBPM分布を確認できます。
- 「演奏済みリスト」に過去の演奏曲を貼ると、結果にバッジが付き、隠すこともできます。

## セトリ
- 抽出結果から「セトリに追加」→ OP・MC・ED 等と並べて公演の進行表を作れます（合計時間・開始時刻・BPM/Key の流れ・重複/演奏済みの警告）。
- テキスト/TSV コピー、Excel、JSON で書き出せます。

## ログインの設定（管理者向け）
Google アカウントでログインできます。パスワードはこのサイトでは一切扱わず、セッションは暗号化された Cookie（HttpOnly・Secure・SameSite=Lax）だけで管理します（データベース不要）。
環境変数がそろうまではログイン機能はオフで、これまでどおり動きます。

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) で「OAuth 同意画面」を作成（ユーザーの種類: 外部、スコープは既定の email / profile / openid のみ）。
2. 「認証情報を作成 → OAuth クライアント ID → ウェブ アプリケーション」を作成し、承認済みのリダイレクト URI に
   `https://music-extractor-frontend.vercel.app/api/auth/callback/google` を追加。
3. Vercel の環境変数に `AUTH_SECRET`（長い乱数）・`AUTH_GOOGLE_ID`・`AUTH_GOOGLE_SECRET` を設定し、再デプロイ。
4. サーバーの AI / YouTube キーを使わせたい人のメールを `SERVER_KEY_EMAILS` にカンマ区切りで設定。

- ログイン有効時は、抽出・お問い合わせにログインが必要です（`AUTH_ALLOW_GUEST=true` で未ログインも可）。
- Google でメールアドレス確認済みのアカウントのみ受け付けます。Cookie に保存するのはメールと表示名だけです。

## セキュリティ対策
- ページごとに nonce を発行する厳格な Content-Security-Policy（`proxy.ts`）と、HSTS・X-Frame-Options 等のヘッダー（`next.config.ts`）。
- API は送信元（Origin）を確認して別サイトからの送信を拒否、アカウント / IP 単位のレート制限。
- 入力 URL の取得は、名前解決後の IP を検査して内部ネットワークへのアクセスを拒否し、リダイレクト先も毎回検査（SSRF 対策・`lib/server/safe-fetch.ts`）。
- リクエスト本文・共有リンク・バックアップは型と長さを検証してから使用（`lib/sanitize.ts`）。
- API キーは共有リンク・バックアップに含めず、サーバーのキーは許可したアカウントだけが利用可能。

## API
- `POST /api/extract` … 抽出本体
- `GET /api/health` … この利用者が使えるサーバー側キーの有無・ログイン状態
- `POST /api/contact` … お問い合わせ（宛先は環境変数 `CONTACT_EMAIL`）
- `/api/auth/*` … Google ログイン（Auth.js）

## ドキュメント
| 文書 | 内容 |
|---|---|
| [docs/usage.md](docs/usage.md) | 使い方（入力形式・モード・絞り込み・書き出し・セトリ） |
| [docs/setup.md](docs/setup.md) | 設定手順（ローカル起動・API キー・Google ログイン） |
| [docs/deploy.md](docs/deploy.md) | デプロイ手順（Vercel・確認項目・元に戻す） |
| [docs/env.md](docs/env.md) | 環境変数一覧（値は書かない） |
| [docs/known-limitations.md](docs/known-limitations.md) | 既知の制限（上限・判定が曖昧になるところ） |
| [docs/development.md](docs/development.md) | 開発メモ（構成・テスト方針・性能の測り方） |
| [QUALITY_NOTES.md](QUALITY_NOTES.md) | 品質改善の記録（テスト・性能・エッジケース） |
| [USAGE.md](USAGE.md) / [UI_CHANGES.md](UI_CHANGES.md) / [RELEASE.md](RELEASE.md) | 短い操作メモ / UI 改善の記録 / リリース手順 |

画面には説明文を出さない方針のため、操作や入力形式の説明はこれらの文書にあります。

## 開発
```bash
npm ci
cp .env.example .env.local   # 必要なキーを記入（全部空でも動く）
npm run dev
```
`npm ci` が `cdn.sheetjs.com`（Excel 用の `xlsx` の配布元）で失敗する場合は [docs/setup.md](docs/setup.md) を参照。

| コマンド | 内容 |
|---|---|
| `npm run lint` | ESLint |
| `npm test` | 単体テスト（Vitest。`lib/` の解析・重複除去・整形・検証） |
| `npm run build` | 本番ビルド |

## デプロイ
`main` に Pull Request をマージすると Vercel が本番に自動デプロイします（`main` へ直接 push しない）。手順・確認項目・元に戻し方は [docs/deploy.md](docs/deploy.md)、環境変数は [docs/env.md](docs/env.md) と `.env.example` を参照してください。
