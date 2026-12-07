# CAREECON+ パートナー募集LP

静的LP（index.html）＋ Markdown で書くブログを、ビルドして Cloudflare Pages（https://partner.careecon-plus.com）に公開します。

## 構成
- index.html … LP本体（完成形のHTML。編集は index.html と assets/css/style.css）
- assets/ … 画像・CSS（style.css＝LPとブログ共通、guide.css＝ガイド一覧・記事）・JS（main.js＝メニュー等、form-submit.js＝Googleフォーム連携・プライバシー同意）・フォント
- content/blog/ … **ガイド記事（Markdown）と画像**
- content/pages/ … 固定ページ（プライバシーポリシー → https://partner.careecon-plus.com/privacy/）
- scripts/ … ビルド（記事→HTML、sitemap/robots/RSS生成）とテスト。ヘッダー・フッターは scripts/lib/templates.mjs（LPと同じ内容）
- .github/workflows/deploy.yml … ビルド＆公開（push・毎時・手動）
- _headers … Cloudflare Pages の応答ヘッダー（pages.dev を検索に載せない設定）

LPのヘッダー・フッター・ナビを変えるときは、index.html と scripts/lib/templates.mjs の両方を直してください。
プライバシーポリシーのURLは全ページ・フォームとも https://partner.careecon-plus.com/privacy/ です。

## ブログ記事の書き方
（記事の構成・書いてよい内容などの詳しいルールは [CLAUDE.md](CLAUDE.md) を参照）

1. `content/blog/_template.md` をコピーして、`content/blog/好きな名前.md` を作る（ファイル名は半角英数とハイフン推奨。`slug` を省略するとこの名前が記事URLになる）
2. 先頭の設定と本文を書く。画像は `content/blog/images/` に置き、`![説明文](images/ファイル名.png)` で挿入（説明文は必ず入力）
3. `draft: true` を消し、`date` を公開したい日にして、GitHub上で保存（コミット）する
4. 数分で自動的にサイトへ反映される

| 設定 | 必須 | 内容 |
|---|---|---|
| title | ○ | 記事タイトル |
| date | ○ | 公開日（例 2026-10-15）。未来の日付にすると、その日から公開（予約公開。最大1時間の誤差） |
| summary | 推奨 | 検索結果やSNSに出る説明文（120文字程度） |
| seo_title | | 検索結果に出るタイトル。省略すると「title｜サイト名」 |
| slug | | URLの一部（半角英数とハイフン）。公開後は変更しない |
| category / tags | | 分類。tags は `[建設DX, 中小企業]` の形式 |
| cover | | 一覧のサムネイルとSNS用画像（例 `images/cover.png`。横長 1200×630 推奨） |
| updated | | 更新日 |
| group | ○ | 記事のテーマ。`業種別の提案` / `代理店の始め方・判断` / `提案の進め方` / `建設DXの基礎` / `原価・見積・日報などの業務解説` のどれか。一覧の見出しと「あわせて読みたい」に使う |
| updated | | 更新日。リライトしたら入れる |
| draft | | `true` の間は公開されない |

- 本文は Markdown（見出し `##`、箇条書き、表、リンク、画像、引用、コードに対応）。本文中のHTMLはそのまま表示されず、文字として出ます
- `#` の見出しは記事タイトルと重複するため、本文は `##` から始めてください
- `_` で始まるファイルと README.md は記事として扱いません
- 設定の書き間違い（date が無い等）の記事は公開されません。Actions のログの「要修正」を確認してください
- GitHub の画面で Markdown を編集・画像をアップロードすれば、パソコンにツールは不要です（Add file → Create new file / Upload files）

## 公開までの設定（初回のみ）
1. Cloudflare で Pages プロジェクトを作成する（Git連携ではなく Direct Upload。ビルドは GitHub Actions で行う）
2. Cloudflare で API トークンを発行する（権限: アカウント > Cloudflare Pages > 編集）
3. Settings > Secrets and variables > Actions > Secrets に以下を追加
   - `CLOUDFLARE_API_TOKEN` … 2 のトークン
   - `CLOUDFLARE_ACCOUNT_ID` … Cloudflare のアカウントID
4. 同じ画面の Variables に以下を追加
   - `SITE_URL` … 公開URL（https://partner.careecon-plus.com）。canonical・sitemap・RSS に使う
   - `CLOUDFLARE_PAGES_PROJECT` … 1 のプロジェクト名。これで Actions からの公開が有効になる
   - `GA_MEASUREMENT_ID` … 公開後に取得したGA4の測定ID（G-XXXXXXXXXX）。追加したら Actions を手動実行して反映
   - `CLARITY_PROJECT_ID` … Microsoft Clarity のプロジェクトID。未設定なら既定値（zdczd415n3）が入る。全ページの `<head>` にタグが入る
5. Cloudflare の Pages プロジェクトの Custom domains に `partner.careecon-plus.com` を追加

## ローカルでの確認
```
npm ci
npm test
npx playwright install chromium
SITE_URL=https://example.com node scripts/build.mjs   # dist/ に出力
```
`SKIP_PRERENDER=1` でLPのプリレンダリングを省略、`CONTENT_DIR=…` で記事フォルダを変更できます。

## 注意
- 毎時の定期実行は、リポジトリに60日間動きがないと GitHub に自動停止されます（記事を更新していれば止まりません）。止まったら Actions タブから再有効化してください
- 今すぐ反映したいとき: Actions > Build & Deploy > Run workflow
- Actions の初回実行は、本番での確認が必要です

## オンライン説明会の申込ページ（/webinar/）
- 内容・日程は `content/webinar.json` で編集（`sessions` を空にすると日程選択なし＝「日程は申込後にメールで案内」）。日程を入れる場合は、Googleフォームの選択肢と `label` を一字一句そろえる
- 受講希望日を申込者に入力してもらう場合は、`content/webinar.json` の `preferredDates`（1〜3）を設定する。日程選択の代わりに「第1候補（必須）〜第3候補（任意）」の日時入力欄が出る（`sessions` は使われない）。候補日はGoogleフォームの専用の質問（記述式）で受け取る場合、質問を作って `webinar-form.js` の `CONFIG.entries.candidate1〜3` に entry 番号を入れる。設定済み（第1〜第3候補は専用の質問に送られる）。未設定にすると、候補日を「ご質問・ご要望」の先頭に「【受講希望日】第1候補: …」の形でまとめて送る。Googleフォーム側の日程の質問（旧 `session`）は、必須にしない
- 日程に `start`（開始日時。`2026-12-10T14:00:00+09:00` のように日本時間で記載）を入れると、開始時刻を過ぎた日程は自動で非表示になり申込もできなくなる（ビルド時と、ページ表示時の両方で判定）。全日程が過ぎると「日程は申込後にメールで案内」の表示に切り替わる。この場合は、Googleフォーム側の日程の質問を必須にしていないか確認する
- 送信先は `assets/js/webinar-form.js` の `CONFIG`（説明会専用のGoogleフォームのURLと entry 番号）。資料請求フォーム（form-submit.js）とは別フォームにして回答を分ける。未設定の間は送信ボタンで「準備中」と表示される
- 送信後は /thanks/ へ移動し、GA4 の generate_lead（form_type=オンライン説明会）が送られる
