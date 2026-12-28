<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="../public/icons/icon-128.png" alt="Skindex 頭像繪製助手" width="88" height="88" /></a>
  <h1>Skindex 頭像繪製助手</h1>
  <p><b>一鍵將 Minecraft 造型的頭像繪製到 <a href="https://www.minecraftskins.com/avatar-maker/">Skindex 頭像編輯器</a> 的畫布上</b></p>
  <p><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <b>繁體中文</b> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.ru.md">Русский</a></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/v/release/Cirnouo/skindex-avatar-drawer?label=Release&amp;color=2EA44F" alt="最新正式版" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/downloads/Cirnouo/skindex-avatar-drawer/total?label=Downloads&amp;color=168AF5" alt="GitHub 發行檔案總下載次數" /></a>
    <a href="https://codecov.io/gh/Cirnouo/skindex-avatar-drawer"><img src="https://img.shields.io/codecov/c/github/Cirnouo/skindex-avatar-drawer/main?logo=codecov&amp;logoColor=F01F7A" alt="程式碼行涵蓋率" title="Codecov · 程式碼行涵蓋率" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://img.shields.io/github/actions/workflow/status/Cirnouo/skindex-avatar-drawer/ci.yml?branch=main&amp;event=push&amp;label=CI&amp;logo=github&amp;logoColor=959da5" alt="main 分支 CI 狀態" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml?query=branch%3Amain+event%3Apush"><img src="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml/badge.svg?branch=main&amp;event=push" alt="main 分支 CodeQL 狀態" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/badge/License-MIT-655783" alt="MIT 授權條款" /></a>
  </p>
  <a href="../docs/assets/zh-TW/hero-light.webp#gh-light-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/zh-TW/hero-narrow-light.webp#gh-light-mode-only" />
      <img src="../docs/assets/zh-TW/hero-light.webp#gh-light-mode-only" width="100%" alt="淺色與深色快顯視窗分別預覽兩款 Minecraft 造型的頭像" />
    </picture>
  </a>
  <a href="../docs/assets/zh-TW/hero-dark.webp#gh-dark-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/zh-TW/hero-narrow-dark.webp#gh-dark-mode-only" />
      <img src="../docs/assets/zh-TW/hero-dark.webp#gh-dark-mode-only" width="100%" alt="淺色與深色快顯視窗分別預覽兩款 Minecraft 造型的頭像" />
    </picture>
  </a>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip"><img src="../docs/assets/zh-TW/install-chrome.svg" alt="Chrome · 下載 chromium.zip" width="248" /></a>
    <a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb"><img src="../docs/assets/zh-TW/install-edge.svg" alt="Microsoft Edge · 從商店安裝" width="248" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip"><img src="../docs/assets/zh-TW/install-firefox.svg" alt="Firefox · 下載 firefox.zip" width="248" /></a>
  </p>
  <p><a href="#使用說明">使用說明</a> · <a href="../docs/user-guide/README.zh-CN.md">使用指南（簡體中文）</a> · <a href="#從原始碼建置">從原始碼建置</a></p>
</div>

## 功能概覽

- **預覽頭像**　選擇或拖入 Minecraft 造型，就能預覽合成後的 8×8 頭像。按一下頭像即可更換造型
- **一鍵繪製**　將頭像畫到 Skindex 畫布上，省去逐格選色與上色的步驟。繪製後可以繼續編輯
- **下載 PNG**　將預覽中的頭像儲存為正方形 PNG，當作社群頭像。放大後仍保留清晰的像素邊緣和透明區域
- **語言**　繁體中文、简体中文、English、日本語、한국어 和 Русский

<a name="在-chrome-中安裝"></a>

## 安裝

手動安裝時，請解壓縮對應的 ZIP，或[從原始碼建置](#從原始碼建置)。請保留含有 `manifest.json` 的資料夾。

<table>
  <thead>
    <tr><th align="left">瀏覽器</th><th align="left">應用程式商店</th><th align="left">直接下載</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><a name="install-chrome"></a><b>Chrome</b> 148+</td>
      <td>尚未上架</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-edge"></a><b>Microsoft Edge</b> 148+</td>
      <td><a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb">Microsoft Edge Add-ons</a></td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-firefox"></a><b>Firefox</b> 140+</td>
      <td>尚未上架</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip" title="skindex-avatar-drawer-v0.1.3-firefox.zip">firefox.zip</a></td>
    </tr>
  </tbody>
</table>

重新啟動 Firefox 後，需再次載入暫時安裝的擴充功能。

## 使用說明

<table>
  <thead>
    <tr><th width="33%">開啟編輯器</th><th width="33%">選擇造型</th><th width="33%">預覽頭像</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">登入 Skindex 後開啟 <a href="https://www.minecraftskins.com/avatar-maker/">頭像編輯器</a>。在其他網頁上，可按一下快顯視窗中的連結前往</td>
      <td valign="top">按一下 <b>選擇造型</b>，或拖入一張 64×64 的靜態 PNG 造型，大小不超過 5 MiB</td>
      <td valign="top">快顯視窗會顯示對應的 8×8 頭像</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/open-light.webp#gh-light-mode-only"><img src="../docs/assets/open-light.webp#gh-light-mode-only" alt="模擬的 Skindex 頭像編輯器和空白畫布" width="100%" /></a><a href="../docs/assets/open-dark.webp#gh-dark-mode-only"><img src="../docs/assets/open-dark.webp#gh-dark-mode-only" alt="模擬的 Skindex 頭像編輯器和空白畫布" width="100%" /></a><br /><a href="../docs/assets/zh-TW/link-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-TW/link-light.webp#gh-light-mode-only" alt="從其他網頁開啟擴充功能時，快顯視窗提供頭像編輯器的直達連結" width="100%" /></a><a href="../docs/assets/zh-TW/link-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-TW/link-dark.webp#gh-dark-mode-only" alt="從其他網頁開啟擴充功能時，快顯視窗提供頭像編輯器的直達連結" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/zh-TW/drop-light.webp#gh-light-mode-only" title="按一下查看拖入時的提示"><img src="../docs/assets/zh-TW/choose-light.webp#gh-light-mode-only" alt="將展開的 Minecraft 造型檔拖向擴充功能主畫面，按一下查看拖入提示" width="100%" /></a><a href="../docs/assets/zh-TW/drop-dark.webp#gh-dark-mode-only" title="按一下查看拖入時的提示"><img src="../docs/assets/zh-TW/choose-dark.webp#gh-dark-mode-only" alt="將展開的 Minecraft 造型檔拖向擴充功能主畫面，按一下查看拖入提示" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/zh-TW/preview-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-TW/preview-light.webp#gh-light-mode-only" alt="擴充功能主畫面顯示所選造型的 8×8 頭像" width="100%" /></a><a href="../docs/assets/zh-TW/preview-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-TW/preview-dark.webp#gh-dark-mode-only" alt="擴充功能主畫面顯示所選造型的 8×8 頭像" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<table>
  <thead>
    <tr><th width="33%">下載頭像（選用）</th><th width="33%">繪製到畫布</th><th width="33%">在網頁上儲存</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">按一下頭像右側、更換造型按鈕上方的下載圖示。選擇預設尺寸或按<b>自訂</b>，輸入 8 的倍數作為邊長，再按<b>下載 PNG</b>。下載不會變更網頁畫布</td>
      <td valign="top">按一下 <b>繪製到畫布</b>，網頁畫布上就會出現預覽中的頭像</td>
      <td valign="top">空間足夠時，網頁會短暫提示你儲存。可以繼續編輯，完成後手動按一下網頁上的 <b>Save</b></td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/zh-TW/download-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-TW/download-light.webp#gh-light-mode-only" alt="五個預設尺寸與已輸入 768 的自訂邊長欄位" width="100%" /></a><a href="../docs/assets/zh-TW/download-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-TW/download-dark.webp#gh-dark-mode-only" alt="五個預設尺寸與已輸入 768 的自訂邊長欄位" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/zh-TW/draw-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-TW/draw-light.webp#gh-light-mode-only" alt="擴充功能提示繪製成功，模擬編輯器的畫布與預覽顯示同一頭像" width="100%" /></a><a href="../docs/assets/zh-TW/draw-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-TW/draw-dark.webp#gh-dark-mode-only" alt="擴充功能提示繪製成功，模擬編輯器的畫布與預覽顯示同一頭像" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/zh-TW/save-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-TW/save-light.webp#gh-light-mode-only" alt="繪製後的頭像和 Save 按鈕上方的「按一下 Save 儲存頭像」提示" width="100%" /></a><a href="../docs/assets/zh-TW/save-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-TW/save-dark.webp#gh-dark-mode-only" alt="繪製後的頭像和 Save 按鈕上方的「按一下 Save 儲存頭像」提示" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<sub>圖中的 Skindex 編輯器為模擬頁面，畫布上的頭像由擴充功能實際繪製。</sub>

## 參考文件

[使用指南](../docs/user-guide/README.zh-CN.md) · [常見問題](../docs/user-guide/README.zh-CN.md#常见问题) · [取得協助](SUPPORT.md) · [隱私權與權限](../docs/policies/security-and-privacy.md) · [更新紀錄](../CHANGELOG.md)

## 從原始碼建置

<p>
  <a href="../docs/specs/build-and-release.md"><img src="https://img.shields.io/badge/WebExtension-MV3-FF832B" alt="WebExtension · MV3" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/Node.js-26.15.1-5FA04E?logo=nodedotjs&amp;logoColor=87E475" alt="Node.js 26.15.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/pnpm-12.30.1-168AF5?logo=pnpm&amp;logoColor=73CDFF" alt="pnpm 12.30.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/github/package-json/dependency-version/Cirnouo/skindex-avatar-drawer/dev/wxt?label=WXT&amp;color=04BE82&amp;logo=wxt&amp;logoColor=54F3B6" alt="WXT" /></a>
  <a href="https://mise.jdx.dev"><img src="https://mise-versions.jdx.dev/badge.svg" alt="mise" /></a>
</p>

依照[建置指南](CONTRIBUTING.md#prepare-a-checkout)複製儲存庫、安裝並設定 mise，然後在儲存庫根目錄執行

```sh
mise run setup
mise run build
```

三個通過驗證的 ZIP 與對應的擴充功能目錄都位於 `.output/`。載入擴充功能時，請選擇對應瀏覽器的解壓縮目錄。

<details>
<summary>個別建置與驗證</summary>

```sh
mise run build:chrome   # .output/chrome-mv3/
mise run build:edge     # .output/edge-mv3/
mise run build:firefox  # .output/firefox-mv3/
```

使用 `mise run verify:package` 重新驗證這三個套件。

</details>

## 授權條款

[MIT](../LICENSE)
