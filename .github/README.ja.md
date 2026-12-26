<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="../public/icons/icon-128.png" alt="Skindex アバター作成ツール" width="88" height="88" /></a>
  <h1>Skindex アバター作成ツール</h1>
  <p><b>Minecraft スキンの顔を <a href="https://www.minecraftskins.com/avatar-maker/">Skindex Avatar Maker</a> のキャンバスにワンクリックで描画</b></p>
  <p><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <b>日本語</b> · <a href="README.ko.md">한국어</a> · <a href="README.ru.md">Русский</a></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="../docs/assets/release.svg" alt="リリース未公開" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="../docs/assets/downloads.svg" alt="GitHub リリースのダウンロード数は 0" /></a>
    <a href="../LICENSE"><img src="../docs/assets/license.svg" alt="MIT" /></a>
  </p>
  <a href="../docs/assets/ja/hero-light.webp#gh-light-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/ja/hero-narrow-light.webp#gh-light-mode-only" />
      <img src="../docs/assets/ja/hero-light.webp#gh-light-mode-only" width="100%" alt="ライトテーマとダークテーマのポップアップで、それぞれ異なるスキンの顔をプレビューした例" />
    </picture>
  </a>
  <a href="../docs/assets/ja/hero-dark.webp#gh-dark-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/ja/hero-narrow-dark.webp#gh-dark-mode-only" />
      <img src="../docs/assets/ja/hero-dark.webp#gh-dark-mode-only" width="100%" alt="ライトテーマとダークテーマのポップアップで、それぞれ異なるスキンの顔をプレビューした例" />
    </picture>
  </a>
  <p><a href="#インストール">インストール</a> · <a href="#使い方">使い方</a> · <a href="../docs/user-guide/README.md">ユーザーガイド（英語）</a> · <a href="#ソースからビルド">ソースからビルド</a></p>
</div>

## 主な機能

- **プレビュー**　Minecraft スキンを選択するかドロップすると、8×8 のアバターを表示します。顔をクリックすると別のスキンを試せます。
- **ワンクリックで描画**　色を選んで 64 マスを一つずつ塗る手間を省けます。描画後もエディターで手直しできます。
- **対応言語**　日本語、简体中文、English、한국어、Русский に対応しています。

<a name="chrome-にインストール"></a>

## インストール

| ブラウザー  | ストアから                         | 手動で                                                  |
| ----------- | ---------------------------------- | ------------------------------------------------------- |
| Chrome 148+ | Chrome ウェブストア（公開予定）    | [ソースからビルド](#ソースからビルド) または ZIP を展開 |
| Edge        | Microsoft Edge Add-ons（公開予定） | パッケージ配布予定                                      |
| Firefox     | Firefox Add-ons（公開予定）        | パッケージ配布予定                                      |

**Chrome での手動インストール**　`chrome://extensions` で **デベロッパー モード**をオンにし、**パッケージ化されていない拡張機能を読み込む**をクリックします。`manifest.json` が直下にあるフォルダーを選択します。

## 使い方

<table>
  <thead>
    <tr><th width="33%">エディターを開く</th><th width="33%">スキンを選ぶ</th><th width="33%">プレビュー</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">Skindex にログインして <a href="https://www.minecraftskins.com/avatar-maker/">Avatar Maker</a> を開きます。他のページではポップアップのリンクから移動できます。</td>
      <td valign="top"><b>スキンを選択</b>をクリックするか、64×64 の静止画 PNG（5 MiB 以下）をドロップします。</td>
      <td valign="top">選んだスキンの 8×8 のアバターがポップアップに表示されます。</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/open-light.webp#gh-light-mode-only"><img src="../docs/assets/open-light.webp#gh-light-mode-only" alt="Skindex エディターの再現画面と空のキャンバス" width="100%" /></a><a href="../docs/assets/open-dark.webp#gh-dark-mode-only"><img src="../docs/assets/open-dark.webp#gh-dark-mode-only" alt="Skindex エディターの再現画面と空のキャンバス" width="100%" /></a><br /><a href="../docs/assets/ja/link-light.webp#gh-light-mode-only"><img src="../docs/assets/ja/link-light.webp#gh-light-mode-only" alt="他のページで表示されるエディターへのリンク" width="100%" /></a><a href="../docs/assets/ja/link-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ja/link-dark.webp#gh-dark-mode-only" alt="他のページで表示されるエディターへのリンク" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ja/drop-light.webp#gh-light-mode-only" title="クリックしてドロップ先を表示"><img src="../docs/assets/ja/choose-light.webp#gh-light-mode-only" alt="展開図のスキンをポップアップにドラッグする様子。クリックでドロップ先を表示" width="100%" /></a><a href="../docs/assets/ja/drop-dark.webp#gh-dark-mode-only" title="クリックしてドロップ先を表示"><img src="../docs/assets/ja/choose-dark.webp#gh-dark-mode-only" alt="展開図のスキンをポップアップにドラッグする様子。クリックでドロップ先を表示" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ja/preview-light.webp#gh-light-mode-only"><img src="../docs/assets/ja/preview-light.webp#gh-light-mode-only" alt="8×8 のアバターを表示したポップアップ全体" width="100%" /></a><a href="../docs/assets/ja/preview-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ja/preview-dark.webp#gh-dark-mode-only" alt="8×8 のアバターを表示したポップアップ全体" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<table>
  <thead>
    <tr><th width="50%">キャンバスに描く</th><th width="50%">サイトで保存する</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top"><b>キャンバスに描く</b>をクリックすると、プレビューと同じ顔がキャンバスに描かれます。</td>
      <td valign="top">必要に応じて手直しし、サイトの <b>Save</b> をクリックして保存します。</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/ja/draw-light.webp#gh-light-mode-only"><img src="../docs/assets/ja/draw-light.webp#gh-light-mode-only" alt="描画完了の表示と、同じ顔が描かれたエディターの再現画面" width="100%" /></a><a href="../docs/assets/ja/draw-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ja/draw-dark.webp#gh-dark-mode-only" alt="描画完了の表示と、同じ顔が描かれたエディターの再現画面" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/save-light.webp#gh-light-mode-only"><img src="../docs/assets/save-light.webp#gh-light-mode-only" alt="描画した顔と右下の Save ボタンを示す再現画面" width="100%" /></a><a href="../docs/assets/save-dark.webp#gh-dark-mode-only"><img src="../docs/assets/save-dark.webp#gh-dark-mode-only" alt="描画した顔と右下の Save ボタンを示す再現画面" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<sub>図は Skindex のエディターを再現したものです。キャンバスのアバターは拡張機能が実際に描画しています。</sub>

## 関連資料

[ユーザーガイド（英語）](../docs/user-guide/README.md) · [トラブルシューティング（英語）](../docs/user-guide/README.md#recover-from-a-problem) · [サポート（英語）](SUPPORT.md) · [プライバシーと権限（英語）](../docs/policies/security-and-privacy.md) · [変更履歴（英語）](../CHANGELOG.md)

## ソースからビルド

<p>
  <a href="../docs/specs/build-and-release.md"><img src="../docs/assets/chrome.svg" alt="Chrome 拡張機能 · MV3" /></a>
  <a href="../mise.toml"><img src="../docs/assets/node.svg" alt="Node.js 26.15.1" /></a>
  <a href="../package.json"><img src="../docs/assets/pnpm.svg" alt="pnpm 12.30.1" /></a>
  <a href="../package.json"><img src="../docs/assets/wxt.svg" alt="WXT 0.21.5" /></a>
</p>

リポジトリをクローンし、[セットアップ手順（英語）](CONTRIBUTING.md#prepare-a-checkout)に従って mise を準備します。ルートで次のコマンドを実行します。

```sh
mise run setup
mise run build
```

[インストール手順](#インストール)に従って `.output/chrome-mv3/` を読み込みます。ZIP は `.output/` にあります。

## ライセンス

[MIT ライセンス](../LICENSE) で提供しています。

> 本プロジェクトは Minecraft および Skindex とは関係ありません。
