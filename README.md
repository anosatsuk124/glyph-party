<div align="center">

<img src="web/public/badge.svg" alt="Glyph Party" width="72" height="72" />

# コトバト！ — GLYPH PARTY

**世界の言葉も、コードも、数式も、架空の言葉も。**

コード・文・単語・数式・記号から言語や意味を当てるオンラインカードゲーム。

<p>
  <a href="https://glyph-party.anosatsuk124.icu">
    <img src="docs/play-button.svg" alt="今すぐ遊ぶ — glyph-party.anosatsuk124.icu" width="380" />
  </a>
</p>

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](LICENSE)
[![Built with SolidJS](https://img.shields.io/badge/SolidJS-TypeScript-2c4f7c.svg)](https://www.solidjs.com/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20Durable%20Objects-f38020.svg)](https://developers.cloudflare.com/workers/)

</div>

---

## 特徴

- **4,076 言語・記法 / 53,736 パターン / 183 タグ**を収録
  - **自然言語 1,700 言語** — 約 200 の語族・孤立した言語を偏りなく収録。古代エジプト語・ヒッタイト語・古ノルド語・上代日本語などの **古典言語**（58）や、日本各地の方言・琉球諸語・中国語諸方言・アラビア語諸方言・欧州地域変種などの **方言**（218）も収録
  - **プログラミング言語・DSL・難解言語** — Python / Rust / Haskell / Prolog / Lean などの主要言語から、2,200 種を超える Esolang まで
  - **人工言語** — エスペラント、ロジバン、ログラン、Toaq、トキポナ、アルカ、リパライン語、クウェンヤ、クリンゴン語、アーヴ語など
  - **数学・論理の記法** — ラムダ計算、ヒルベルト流証明体系、ホーア論理、ニュートンのドット記法など
- **アカウント登録なし・招待 URL だけで対戦** — 8 文字の招待コードまたはリンクを共有するだけで、1 人練習から多人数パーティ対戦まで同じ画面で遊べます
- **自由な出題カスタム** — 語族・語順・声調・文字体系・パラダイムなど 183 タグの和集合／共通部分フィルタと、上限（5〜ALL）・抽選切替に対応
- **自己ホスト完結** — Web フォント（`unicode-range` 分割 WOFF2）や Web Audio 合成効果音まで外部 CDN なしで配信。SQLite Durable Objects だけで動作するため D1 や KV の事前作成は不要です

## 遊び方

| モード   | 内容                                                                |
| -------- | ------------------------------------------------------------------- |
| 神経衰弱 | 同じ言語の異なる 2 枚のカードをそろえる順番制ボード                 |
| 言語あて | 表示された文・語・コード・数式が何語（どの記法）かを 2〜10 択で回答 |
| 意味あて | 言語名と例文・コードを見て、訳や出力・目的を 2〜10 択で回答         |
| ミックス | 言語あて → 意味あて → 神経衰弱をセットごとに順番にプレイ            |
| ランダム | セットごとに遊び方を抽選（同じモードは連続しません）                |

クイズは **一斉回答**・**早押し**・**交互** から選択できます（1 正解または 1 ペアにつき 100 点、誤答減点なし）。最初は「基本セレクト」や「自然言語」タグを選ぶと遊びやすく、難解言語を含めたカオスなランダム対戦も楽しめます。

## ローカル開発

ランタイム（Bun / Node.js）は [mise](https://mise.jdx.dev/) で管理しています。

```sh
git clone https://github.com/anosatsuk124/glyph-party.git
cd glyph-party
mise trust
mise install
mise run dev
```

起動後に表示されるローカル URL を開いて「ルームをつくる」→「スタート！」でそのまま 1 人プレイできます。ローカルで複数人対戦を試す場合は、別のブラウザーまたはプライベートウィンドウで招待 URL を開いてください。

### コマンド一覧

| コマンド                      | 用途                                                          |
| ----------------------------- | ------------------------------------------------------------- |
| `mise run dev`                | データ生成と `@cloudflare/vite-plugin` によるローカル開発起動 |
| `mise run check`              | データ検証・TypeScript・Biome・テスト・`cf deploy --dry-run`  |
| `mise run deploy`             | 全チェック通過後に Cloudflare Workers へデプロイ              |
| `mise exec -- bun run smoke`  | ローカルサーバーに対し 12 クライアント同時接続のスモーク検証  |
| `mise exec -- bun run format` | Biome による自動整形                                          |

## Cloudflare Workers へのデプロイ

```sh
mise exec -- bun x cf auth login
mise run deploy
```

- Worker 名を変更したい場合は [cloudflare.config.ts](cloudflare.config.ts) の `workerName` を編集してください。
- CI 環境では `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を環境変数で渡せばそのままデプロイできます。
- 静的アセット＋SQLite Durable Objects 構成で、バンドルサイズは Cloudflare Workers Free 枠（3 MiB gzip）内に収まっています。

## 構成

```text
decks/       出題データの原本（JSON）とタグ定義（tags.json）
web/         SolidJS フロントエンド・スタイル・分割 WOFF2 フォント
server/      Cloudflare Worker・SQLite Durable Object・ゲームエンジン
shared/      フロント／サーバー共通の型・設定バリデーション・効果音イベント
scripts/     データ結合／検証（decks.ts, validate.ts）・スモークテスト
tests/       カタログ整合性・ゲームルール・効果音遷移・フォント網羅テスト
docs/        出題データの仕様・追加手順・出典一覧（DATA.md）
```

新しい言語・方言・記法を追加する方法やデータ形式の詳細は [docs/DATA.md](docs/DATA.md) を参照してください。

## ライセンスとクレジット

本プロジェクト独自のソースコード、オリジナル素材および書き下ろし出題データは [GNU Affero General Public License v3.0 (AGPL-3.0-or-later)](LICENSE) で公開しています。

同梱する第三者のデータおよびフォントには、それぞれの元ライセンスが適用されます（AGPL には再ライセンスしません）。詳細は [docs/DATA.md](docs/DATA.md) を参照してください。

- **Esolang wiki** — [CC0 1.0](https://esolangs.org/wiki/Esolang:Copyrights)
- **TheRenegadeCoder / Sample Programs** — [MIT](web/public/SAMPLE-LICENSE.txt)
- **Lexibank² / IDS / Glottolog v5.3 / WALS / Grambank** — [CC-BY 4.0](web/public/CC-BY-4.0.txt)（基本語彙・分類・類型論タグの抽出および日本語化）
- **Wikidata** — CC0 1.0（日本語言語名ラベル）
- **Dela Gothic One / M PLUS Rounded 1c / Zen Maru Gothic / Noto Sans** — SIL OFL 1.1（[heading](web/public/OFL-heading.txt) / [rounded](web/public/OFL-rounded.txt) / [zenmaru](web/public/OFL-zenmaru.txt) / [noto](web/public/OFL-noto.txt)）
