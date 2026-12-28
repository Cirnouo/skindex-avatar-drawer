<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="../public/icons/icon-128.png" alt="Skindex アバター作成ツール" width="88" height="88" /></a>
  <h1>Skindex アバター作成ツール</h1>
  <p><b>Minecraft スキンの顔を <a href="https://www.minecraftskins.com/avatar-maker/">Skindex Avatar Maker</a> のキャンバスにワンクリックで描画</b></p>
  <p><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <b>日本語</b> · <a href="README.ko.md">한국어</a> · <a href="README.ru.md">Русский</a></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/v/release/Cirnouo/skindex-avatar-drawer?label=Release&amp;color=2EA44F" alt="最新の安定版" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/downloads/Cirnouo/skindex-avatar-drawer/total?label=Downloads&amp;color=168AF5" alt="GitHub リリースの添付ファイルの総ダウンロード数" /></a>
    <a href="https://codecov.io/gh/Cirnouo/skindex-avatar-drawer"><img src="https://img.shields.io/codecov/c/github/Cirnouo/skindex-avatar-drawer/main?logo=codecov&amp;logoColor=F01F7A" alt="行カバレッジ" title="Codecov · 行カバレッジ" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://img.shields.io/github/actions/workflow/status/Cirnouo/skindex-avatar-drawer/ci.yml?branch=main&amp;event=push&amp;label=CI&amp;logo=github&amp;logoColor=959da5" alt="main ブランチの CI ステータス" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml?query=branch%3Amain+event%3Apush"><img src="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml/badge.svg?branch=main&amp;event=push" alt="main ブランチの CodeQL ステータス" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/badge/License-MIT-655783" alt="MIT ライセンス" /></a>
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
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip"><img src="../docs/assets/ja/install-chrome.svg" alt="Chrome · ダウンロード chromium.zip" width="248" /></a>
    <a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb"><img src="../docs/assets/ja/install-edge.svg" alt="Microsoft Edge · ストアから入手" width="248" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip"><img src="../docs/assets/ja/install-firefox.svg" alt="Firefox · ダウンロード firefox.zip" width="248" /></a>
  </p>
  <p><a href="#使い方">使い方</a> · <a href="../docs/user-guide/README.md">ユーザーガイド（英語）</a> · <a href="#ソースからビルド">ソースからビルド</a></p>
</div>

## 主な機能

- **プレビュー**　Minecraft スキンを選択するかドロップすると、8×8 のアバターを表示します。顔をクリックすると別のスキンを試せます。
- **ワンクリックで描画**　色を選んで 64 マスを一つずつ塗る手間を省けます。描画後もエディターで手直しできます。
- **PNG 保存**　プレビューを正方形の PNG として保存し、プロフィール画像に使えます。拡大してもドットの輪郭と透明部分を保ちます。
- **対応言語**　日本語、简体中文、繁體中文、English、한국어、Русский に対応しています。

<a name="chrome-にインストール"></a>

## インストール

手動でインストールする場合は、対応する ZIP を展開するか、[ソースからビルド](#ソースからビルド)します。`manifest.json` が入ったフォルダーは残してください。

<table>
  <thead>
    <tr><th align="left">ブラウザー</th><th align="left">拡張機能ストア</th><th align="left">直接ダウンロード</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><a name="install-chrome"></a><b>Chrome</b> 148+</td>
      <td>未公開</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-edge"></a><b>Microsoft Edge</b> 148+</td>
      <td><a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb">Microsoft Edge Add-ons</a></td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-firefox"></a><b>Firefox</b> 140+</td>
      <td>未公開</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip" title="skindex-avatar-drawer-v0.1.3-firefox.zip">firefox.zip</a></td>
    </tr>
  </tbody>
</table>

Firefox では、ブラウザーを再起動すると一時的なアドオンが削除されます。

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
    <tr><th width="33%">PNG を保存する（任意）</th><th width="33%">キャンバスに描く</th><th width="33%">サイトで保存する</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">顔の右側にあるスキン変更ボタンの上のダウンロードアイコンをクリックします。プリセットを選ぶか、<b>カスタム</b>をクリックして 8 の倍数で一辺の長さを入力し、<b>PNG を保存</b>をクリックします。キャンバスは変わりません。</td>
      <td valign="top"><b>キャンバスに描く</b>をクリックすると、プレビューと同じ顔がキャンバスに描かれます。</td>
      <td valign="top">表示スペースがあれば、保存を促すメッセージが一時的に表示されます。必要に応じて手直しし、サイトの <b>Save</b> をクリックします。</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/ja/download-light.webp#gh-light-mode-only"><img src="../docs/assets/ja/download-light.webp#gh-light-mode-only" alt="5 つのプリセットと 768 ピクセルを入力したカスタム欄" width="100%" /></a><a href="../docs/assets/ja/download-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ja/download-dark.webp#gh-dark-mode-only" alt="5 つのプリセットと 768 ピクセルを入力したカスタム欄" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ja/draw-light.webp#gh-light-mode-only"><img src="../docs/assets/ja/draw-light.webp#gh-light-mode-only" alt="描画完了の表示と、同じ顔が描かれたエディターの再現画面" width="100%" /></a><a href="../docs/assets/ja/draw-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ja/draw-dark.webp#gh-dark-mode-only" alt="描画完了の表示と、同じ顔が描かれたエディターの再現画面" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ja/save-light.webp#gh-light-mode-only"><img src="../docs/assets/ja/save-light.webp#gh-light-mode-only" alt="描画した顔と Save ボタンの上に表示される保存の案内" width="100%" /></a><a href="../docs/assets/ja/save-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ja/save-dark.webp#gh-dark-mode-only" alt="描画した顔と Save ボタンの上に表示される保存の案内" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<sub>図は Skindex のエディターを再現したものです。キャンバスのアバターは拡張機能が実際に描画しています。</sub>

## 関連資料

[ユーザーガイド（英語）](../docs/user-guide/README.md) · [トラブルシューティング（英語）](../docs/user-guide/README.md#recover-from-a-problem) · [サポート（英語）](SUPPORT.md) · [プライバシーと権限（英語）](../docs/policies/security-and-privacy.md) · [変更履歴（英語）](../CHANGELOG.md)

## ソースからビルド

<p>
  <a href="../docs/specs/build-and-release.md"><img src="https://img.shields.io/badge/WebExtension-MV3-FF832B" alt="WebExtension · MV3" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/Node.js-26.15.1-5FA04E?logo=nodedotjs&amp;logoColor=87E475" alt="Node.js 26.15.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/pnpm-12.30.1-168AF5?logo=pnpm&amp;logoColor=73CDFF" alt="pnpm 12.30.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/github/package-json/dependency-version/Cirnouo/skindex-avatar-drawer/dev/wxt?label=WXT&amp;color=04BE82&amp;logo=wxt&amp;logoColor=54F3B6" alt="WXT" /></a>
  <a href="https://mise.jdx.dev"><img src="https://mise-versions.jdx.dev/badge.svg" alt="mise" /></a>
</p>

リポジトリをクローンし、[セットアップ手順（英語）](CONTRIBUTING.md#prepare-a-checkout)に従って mise を準備します。ルートで次のコマンドを実行します。

```sh
mise run setup
mise run build
```

検証済みの ZIP 3 個と対応するフォルダーは `.output/` にあります。お使いのブラウザーに対応するフォルダーを読み込んでください。

<details>
<summary>ブラウザー別のビルドと検証</summary>

```sh
mise run build:chrome   # .output/chrome-mv3/
mise run build:edge     # .output/edge-mv3/
mise run build:firefox  # .output/firefox-mv3/
```

`mise run verify:package` で 3 つのパッケージを再ビルドせずに検証できます。

</details>

## ライセンス

[MIT](../LICENSE)
