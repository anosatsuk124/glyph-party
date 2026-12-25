# 出題データを育てる

## 1 言語を追加する

1. [example.json](example.json) を `decks/my-language.json` にコピーします。例は追加方法を試すための自作の練習用記法で、初期の図鑑には含めていません。
2. `id`、`rank`、`name`、`tags`、`samples` を書き換えます。実在する言語を追加する場合は名称、例の出典、ライセンスや利用条件も確認してください。
3. 必要なタグだけを [tags.json](../decks/tags.json) に追加します。たとえば `"phonetic": { "ja": "音声表記", "en": "Phonetics" }` のように登録できます。新しいタグは少なくとも 1 言語で使用してください。画面上の並びは JSON での登録順です。
4. プロジェクトのルートで `mise run check` を実行します。データの検査だけを試すなら `mise exec -- bun run prepare:data` を使えます。開発サーバーは `mise run dev` で再起動し、図鑑で新しい名前を検索します。公開サイトへの反映は `mise run deploy` です。

`decks/` 直下の `tags.json` 以外のすべての JSON 配列を結合します。既存のファイルへの追記でも構いません。ファイル名、ファイル数は自由です。ゲームロジックやインポート一覧を変更する必要はありません。`generated/` は自動生成のため手で編集しません。

## 入力形式

| フィールド          | 内容                                                                                                                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                | 全体で一意の固定 ID。先頭は半角英小文字か数字。以降は英小文字、数字、ハイフンで、計 65 文字以内。                                                                                            |
| `rank`              | 任意。正の安全な整数。小さいほど「基本から順に」で先に登場します。自然言語（`natlang`）には言語間の序列をつけないため付与しません。最初の 5 枠は入門プリセットとしてテストで固定しています。 |
| `name`              | 表示名の言語辞書。日本語は必須。96 文字以内。日本語名の大文字小文字と Unicode 正規形の違いは同じ名前として検査します。                                                                       |
| `tags`              | 登録済みタグ ID を 1 個以上、重複なしで指定します。                                                                                                                                          |
| `source`            | 任意の HTTPS URL。言語全体と個々の例の両方で指定できます。例の URL を優先します。                                                                                                            |
| `samples`           | 12 例以上の配列。識別しやすい構文と、意味の異なる例を混ぜます。日本語の意味は最低 2 種類、10 択のためには 10 種類以上を推奨します。                                                          |
| `samples[].kind`    | 下表の区分。出題の問い方と誤答候補の分類に使います。                                                                                                                                         |
| `samples[].text`    | カードに表示する原文。1,600 文字以内。改行は JSON の `\n` で記述できます。原文は文字列として表示し、HTML やプログラムとしては実行しません。                                                  |
| `samples[].meaning` | 訳、出力、意味、元のプログラムの目的の言語辞書。320 文字以内。日本語は必須です。                                                                                                             |
| `samples[].note`    | 任意の補足原文。1,200 文字以内。解答後に開けます。現行 UI では自動分類の原文説明として扱います。                                                                                             |

長さの上限は UTF-16 コード単位です。本文は NFC 正規化と空白の除去を行った後に全ファイルを横断して重複検査します。改行、復帰、タブ以外の制御文字と不可視の書式制御文字は登録できません。インデントや空白の位置だけが異なる例も重複扱いです。

| kind                  | 問う内容                                                                   |
| --------------------- | -------------------------------------------------------------------------- |
| `word` / `phrase`     | 単語・表現や例文の日本語訳                                                 |
| `formula`             | 式の概念、演算、論理的な読み方                                             |
| `snippet`             | 断片の働きや出力。必要な標準ライブラリや関数の外枠は適宜省略しています。   |
| `program` / `excerpt` | プログラムの目的。抜粋では表示外の部分も含む元のプログラムの目的です。     |
| `ops`                 | 各行が独立した命令や記号です。各行の働きを上から順に答えます。             |
| `programs`            | `⋯⋯⋯` で区切った複数の別々のプログラム例です。各例の目的を順番に答えます。 |

`ops` と `programs` では、意味を両側に半角空白を置いた全角スラッシュ `／` で区切ります。どの翻訳でも要素数と区切りをそろえます。誤答候補は同一言語・同じ形式の例から優先して選びます。足りない場合は他言語を含む同形式の意味、同一言語の他形式、残りの意味から補います。言語あての選択肢は設定した出題範囲に限ります。

## 収録内訳と読み方（v1.1.0）

| 収録単位                                       |        数 |
| ---------------------------------------------- | --------: |
| 基本セレクト（プログラミング・記法・人工言語） |       162 |
| 基本セレクト（主要自然言語 200 言語）          |       200 |
| 書き下ろし古典言語・日本／世界の方言           |       107 |
| 語族バランス自然言語コーパス（CLDF 抽出）      |     1,393 |
| 基本セレクト外の Brainfuck                     |         1 |
| 難解言語の追加資料                             |     2,213 |
| **言語、方言、記法の合計**                     | **4,076** |

| カードの文面           |         数 |
| ---------------------- | ---------: |
| 単語・表現             |     16,838 |
| 例文                   |      3,801 |
| 数式・記法             |        221 |
| コード断片             |      1,460 |
| プログラム例           |      2,455 |
| プログラム抜粋         |      1,065 |
| 複数のプログラム例の組 |      2,952 |
| 独立した命令・記号の組 |     24,944 |
| **合計**               | **53,736** |

自然言語 1,700 言語には古典語・歴史言語 58 言語、方言・地域変種 218 変種を含み、約 200 の語族および孤立した言語にわたり単一語族に偏らないよう層別抽出しています。各項目に 12〜20 パターンを収録しています。

- 基本セレクトは書き下ろしや公開資料の語彙・文法に沿った短文、コード断片、定型の数式で構成しています。数学の記法は前提や対象分野によって別の読み方が成り立つ場合があります。
- 難解言語には公開資料に収録された派生言語・ジョーク言語も含まれ、命令表や短いプログラムの組み合わせを 1 パターンとして数えています。
- 難解言語の命令説明は英語の記述から機械的に要約したものであり、複合命令では動作の一部のみを示す場合があります。誤訳やタグの不備を見つけたら PR や Issue で知らせてください。
- 正誤判定はカードの登録元言語を基準としています。複数言語で共通する構文や語形は本文だけでは一意に定まらないことがありますが、解答後に出典や補足を確認できます。

## 更新・多言語化・出典

既存ルームは `id` と `samples` の添字を保持するため、運用中のデータ更新では既存 ID と配列順を維持し、新しい例は末尾に追加してください。

`name`・`meaning`・タグ表示名には `ja` 以外の言語キー（`en` など）も記述でき、[shared/content.ts](../shared/content.ts) の `translate` は未翻訳時に日本語へフォールバックします。UI 文言は [web/src/ja.ts](../web/src/ja.ts) に集約しています。

- [Esolang wiki のデータダンプ](https://esolangs.org/wiki/Esolang:Wiki_dumps) と[利用条件](https://esolangs.org/wiki/Esolang:Copyrights)。CC0 の公開資料を抽出、選別、再構成、日本語要約して収録しました。各 `archive-*.json` に掲載時の版を参照するリンクがあります。
- [TheRenegadeCoder / Sample Programs](https://github.com/TheRenegadeCoder/sample-programs/tree/47b8a19d614f74f1cd6c0027eac34eaddd81ca08)。一部を抜粋しています。著作権表示と MIT ライセンスを [SAMPLE-LICENSE.txt](../web/public/SAMPLE-LICENSE.txt) に収録しています。
- 拡張自然言語コーパス（`natlang-12-*.json`〜`natlang-22-*.json`）の基本語彙・系統分類・類型論タグは、以下の CC-BY 4.0 公開データセット（いずれも非 SA・非 NC）から言語あたり 12 語の基本語彙を抽出し、表記の正規化・日本語訳の付与・類型論タグへのマッピングを行って収録しています（[CC-BY 4.0 ライセンス全文](../web/public/CC-BY-4.0.txt) / [https://creativecommons.org/licenses/by/4.0/](https://creativecommons.org/licenses/by/4.0/)）。各言語の `source` から対応する Glottolog ページを参照できます。
  - [Lexibank²](https://lexibank.clld.org): Blum, F., Barrientos, C., Englisch, J., Forkel, R., Gray, R. D., Greenhill, S. J., Rzymski, C., & List, J.-M. (2025). _Lexibank²: Precomputed Features for Large-Scale Lexical Data_. Max Planck Institute for Evolutionary Anthropology.（※ SA ライセンス由来のサブセットは除外）
  - [Intercontinental Dictionary Series (IDS)](https://ids.clld.org): Key, M. R., & Comrie, B. (eds.) (2023). _The Intercontinental Dictionary Series_. Max Planck Institute for Evolutionary Anthropology.
  - [Glottolog 5.3](https://glottolog.org): Hammarström, H., Forkel, R., Haspelmath, M., & Bank, S. (2025). _Glottolog 5.3_. Max Planck Institute for Evolutionary Anthropology.
  - [WALS Online](https://wals.info): Dryer, M. S., & Haspelmath, M. (eds.) (2013). _WALS Online_. Max Planck Institute for Evolutionary Anthropology.
  - [Grambank](https://grambank.clld.org): Skirgård, H., Haynie, H. J., Blasi, D. E., Hammarström, H., Collins, J., Latarche, J. J., Lesage, J., Weber, T., Witzlack-Makarevich, A., Passmore, S., Chira, A., Maurits, L., Dinnage, R., Dunn, M., Reesink, G., Singer, R., Bowern, C., Epps, P., Hill, J., … Gray, R. D. (2023). _Grambank_. Max Planck Institute for Evolutionary Anthropology.
  - 日本語言語名ラベルの一部には [Wikidata](https://www.wikidata.org)（CC0 1.0）を参照しています。
- 会話用人工言語の語彙や例文の参照先は各項目の `source` に記載しています。リンク先のページ全体や画像は収録していません。
- [Dela Gothic One](https://github.com/google/fonts/tree/main/ofl/delagothicone)、[M PLUS Rounded 1c](https://github.com/google/fonts/tree/main/ofl/mplusrounded1c)、[Zen Maru Gothic](https://github.com/google/fonts/tree/main/ofl/zenmarugothic)、[Noto Sans](https://github.com/google/fonts/tree/main/ofl/notosans) を `unicode-range` ごとに分割した WOFF2 としてローカル配信します。各フォントの OFL は [見出し用](../web/public/OFL-heading.txt)、[丸ゴシック本文用](../web/public/OFL-rounded.txt)、[拡張漢字用](../web/public/OFL-zenmaru.txt)、[拡張ラテン・発音記号用](../web/public/OFL-noto.txt) を参照してください。未収録の文字は端末のフォントにフォールバックします。
- 第三者の資料のライセンスは各資料にのみ適用されます。プロジェクト独自の実装、イラスト、効果音、書き下ろし出題データは [GNU Affero General Public License v3.0 (AGPL-3.0-or-later)](../LICENSE) で公開しています。
