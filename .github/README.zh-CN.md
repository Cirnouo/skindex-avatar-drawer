<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="../public/icons/icon-128.png" alt="Skindex 头像绘制助手" width="88" height="88" /></a>
  <h1>Skindex 头像绘制助手</h1>
  <p><b>将 Minecraft 皮肤的头像一键绘制到 <a href="https://www.minecraftskins.com/avatar-maker/">Skindex 头像编辑器</a> 的画布上</b></p>
  <p><a href="../README.md">English</a> · <b>简体中文</b> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.ru.md">Русский</a></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/v/release/Cirnouo/skindex-avatar-drawer?label=Release&amp;color=2EA44F" alt="最新正式版" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/downloads/Cirnouo/skindex-avatar-drawer/total?label=Downloads&amp;color=168AF5" alt="GitHub 发布附件总下载量" /></a>
    <a href="https://codecov.io/gh/Cirnouo/skindex-avatar-drawer"><img src="https://img.shields.io/codecov/c/github/Cirnouo/skindex-avatar-drawer/main?logo=codecov&amp;logoColor=F01F7A" alt="行覆盖率" title="Codecov · 行覆盖率" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://img.shields.io/github/actions/workflow/status/Cirnouo/skindex-avatar-drawer/ci.yml?branch=main&amp;event=push&amp;label=CI&amp;logo=github&amp;logoColor=959da5" alt="main 分支 CI 状态" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml?query=branch%3Amain+event%3Apush"><img src="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml/badge.svg?branch=main&amp;event=push" alt="main 分支 CodeQL 状态" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/badge/License-MIT-655783" alt="MIT 许可证" /></a>
  </p>
  <a href="../docs/assets/zh-CN/hero-light.webp#gh-light-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/zh-CN/hero-narrow-light.webp#gh-light-mode-only" />
      <img src="../docs/assets/zh-CN/hero-light.webp#gh-light-mode-only" width="100%" alt="浅色和深色弹窗分别预览两款 Minecraft 皮肤的头像" />
    </picture>
  </a>
  <a href="../docs/assets/zh-CN/hero-dark.webp#gh-dark-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/zh-CN/hero-narrow-dark.webp#gh-dark-mode-only" />
      <img src="../docs/assets/zh-CN/hero-dark.webp#gh-dark-mode-only" width="100%" alt="浅色和深色弹窗分别预览两款 Minecraft 皮肤的头像" />
    </picture>
  </a>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip"><img src="../docs/assets/zh-CN/install-chrome.svg" alt="Chrome · 下载 chromium.zip" width="248" /></a>
    <a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb"><img src="../docs/assets/zh-CN/install-edge.svg" alt="Microsoft Edge · 从商店安装" width="248" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip"><img src="../docs/assets/zh-CN/install-firefox.svg" alt="Firefox · 下载 firefox.zip" width="248" /></a>
  </p>
  <p><a href="#使用说明">使用说明</a> · <a href="../docs/user-guide/README.zh-CN.md">用户指南</a> · <a href="#从源码构建">从源码构建</a></p>
</div>

## 功能概览

- **预览头像**　选择或拖入 Minecraft 皮肤，即可预览对应的 8×8 头像，点击头像可以更换皮肤
- **一键绘制**　将预览中的头像画到 Skindex 画布上，省去逐格取色和填色的步骤，绘制后仍可继续编辑
- **下载 PNG**　将预览中的头像保存为方形 PNG，用作社交头像。放大后仍保留清晰的像素边缘和透明区域
- **语言**　支持简体中文、繁體中文、English、日本語、한국어 和 Русский

<a name="在-chrome-中安装"></a>

## 安装

如需手动安装，请解压对应的 ZIP，或[从源码构建](#从源码构建)。请保留含 `manifest.json` 的文件夹。

<table>
  <thead>
    <tr><th align="left">浏览器</th><th align="left">应用商店</th><th align="left">直接下载</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><a name="install-chrome"></a><b>Chrome</b> 148+</td>
      <td>暂未上架</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-edge"></a><b>Microsoft Edge</b> 148+</td>
      <td><a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb">Microsoft Edge Add-ons</a></td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-firefox"></a><b>Firefox</b> 140+</td>
      <td>暂未上架</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip" title="skindex-avatar-drawer-v0.1.3-firefox.zip">firefox.zip</a></td>
    </tr>
  </tbody>
</table>

Firefox 的临时扩展在浏览器重启后需要重新加载。

## 使用说明

<table>
  <thead>
    <tr><th width="33%">打开编辑器</th><th width="33%">选择皮肤</th><th width="33%">预览头像</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">登录 Skindex 后打开 <a href="https://www.minecraftskins.com/avatar-maker/">头像编辑器</a>。在其他网页可点弹窗中的链接前往</td>
      <td valign="top">点击 <b>选择皮肤</b>，或拖入一张 64×64 的静态 PNG 皮肤，大小不超过 5 MiB</td>
      <td valign="top">弹窗会显示对应的 8×8 头像</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/open-light.webp#gh-light-mode-only"><img src="../docs/assets/open-light.webp#gh-light-mode-only" alt="模拟的 Skindex 头像编辑器和空白画布" width="100%" /></a><a href="../docs/assets/open-dark.webp#gh-dark-mode-only"><img src="../docs/assets/open-dark.webp#gh-dark-mode-only" alt="模拟的 Skindex 头像编辑器和空白画布" width="100%" /></a><br /><a href="../docs/assets/zh-CN/link-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-CN/link-light.webp#gh-light-mode-only" alt="从其他网页打开扩展时，弹窗提供头像编辑器的直达链接" width="100%" /></a><a href="../docs/assets/zh-CN/link-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-CN/link-dark.webp#gh-dark-mode-only" alt="从其他网页打开扩展时，弹窗提供头像编辑器的直达链接" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/zh-CN/drop-light.webp#gh-light-mode-only" title="点击查看拖入时的提示"><img src="../docs/assets/zh-CN/choose-light.webp#gh-light-mode-only" alt="把展开的 Minecraft 皮肤文件拖向扩展主界面，点击查看拖入提示" width="100%" /></a><a href="../docs/assets/zh-CN/drop-dark.webp#gh-dark-mode-only" title="点击查看拖入时的提示"><img src="../docs/assets/zh-CN/choose-dark.webp#gh-dark-mode-only" alt="把展开的 Minecraft 皮肤文件拖向扩展主界面，点击查看拖入提示" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/zh-CN/preview-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-CN/preview-light.webp#gh-light-mode-only" alt="扩展主界面显示所选皮肤的 8×8 头像" width="100%" /></a><a href="../docs/assets/zh-CN/preview-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-CN/preview-dark.webp#gh-dark-mode-only" alt="扩展主界面显示所选皮肤的 8×8 头像" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<table>
  <thead>
    <tr><th width="33%">下载头像（可选）</th><th width="33%">绘制到画布</th><th width="33%">在网页上保存</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">点击头像右侧、换肤按钮上方的下载图标。选择预设或点击<b>自定义</b>，输入 8 的倍数作为边长，再点击<b>下载 PNG</b>。下载不会改变网页画布</td>
      <td valign="top">点击 <b>绘制到画布</b>，网页画布上就会出现预览中的头像</td>
      <td valign="top">空间足够时，网页会短暂提示你保存。可以继续编辑，完成后手动点击网页上的 <b>Save</b></td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/zh-CN/download-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-CN/download-light.webp#gh-light-mode-only" alt="五个预设尺寸和已输入 768 的自定义边长框" width="100%" /></a><a href="../docs/assets/zh-CN/download-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-CN/download-dark.webp#gh-dark-mode-only" alt="五个预设尺寸和已输入 768 的自定义边长框" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/zh-CN/draw-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-CN/draw-light.webp#gh-light-mode-only" alt="扩展提示绘制成功，模拟编辑器的画布与预览显示同一头像" width="100%" /></a><a href="../docs/assets/zh-CN/draw-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-CN/draw-dark.webp#gh-dark-mode-only" alt="扩展提示绘制成功，模拟编辑器的画布与预览显示同一头像" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/zh-CN/save-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-CN/save-light.webp#gh-light-mode-only" alt="绘制后的头像和 Save 按钮上方的「点击 Save 保存头像」提示" width="100%" /></a><a href="../docs/assets/zh-CN/save-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-CN/save-dark.webp#gh-dark-mode-only" alt="绘制后的头像和 Save 按钮上方的「点击 Save 保存头像」提示" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<sub>图中的 Skindex 编辑器为模拟页面，画布上的头像由扩展实际绘制。</sub>

## 参考文档

[使用指南](../docs/user-guide/README.zh-CN.md) · [常见问题](../docs/user-guide/README.zh-CN.md#常见问题) · [获取帮助](SUPPORT.md) · [隐私与权限](../docs/policies/security-and-privacy.md) · [更新日志](../CHANGELOG.md)

## 从源码构建

<p>
  <a href="../docs/specs/build-and-release.md"><img src="https://img.shields.io/badge/WebExtension-MV3-FF832B" alt="WebExtension · MV3" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/Node.js-26.15.1-5FA04E?logo=nodedotjs&amp;logoColor=87E475" alt="Node.js 26.15.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/pnpm-12.30.1-168AF5?logo=pnpm&amp;logoColor=73CDFF" alt="pnpm 12.30.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/github/package-json/dependency-version/Cirnouo/skindex-avatar-drawer/dev/wxt?label=WXT&amp;color=04BE82&amp;logo=wxt&amp;logoColor=54F3B6" alt="WXT" /></a>
  <a href="https://mise.jdx.dev"><img src="https://mise-versions.jdx.dev/badge.svg" alt="mise" /></a>
</p>

克隆仓库，按[构建指南](CONTRIBUTING.md#prepare-a-checkout)安装并配置 mise，然后在仓库根目录运行

```sh
mise run setup
mise run build
```

三套经过校验的 ZIP 和对应的扩展目录都在 `.output/` 下。加载扩展时，请选择对应浏览器的解压目录。

<details>
<summary>单独构建与校验</summary>

```sh
mise run build:chrome   # .output/chrome-mv3/
mise run build:edge     # .output/edge-mv3/
mise run build:firefox  # .output/firefox-mv3/
```

用 `mise run verify:package` 复核已有的三套包。

</details>

## 许可证

[MIT](../LICENSE)
