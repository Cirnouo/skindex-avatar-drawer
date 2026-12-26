<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="../public/icons/icon-128.png" alt="Skindex 头像绘制助手" width="88" height="88" /></a>
  <h1>Skindex 头像绘制助手</h1>
  <p><b>将 Minecraft 皮肤的头像一键绘制到 <a href="https://www.minecraftskins.com/avatar-maker/">Skindex 头像编辑器</a> 的画布上</b></p>
  <p><a href="../README.md">English</a> · <b>简体中文</b> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.ru.md">Русский</a></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="../docs/assets/release.svg" alt="尚未发布正式版" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="../docs/assets/downloads.svg" alt="GitHub 发布附件下载量为 0" /></a>
    <a href="../LICENSE"><img src="../docs/assets/license.svg" alt="MIT" /></a>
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
  <p><a href="#安装">安装扩展</a> · <a href="#使用说明">使用说明</a> · <a href="../docs/user-guide/README.zh-CN.md">用户指南</a> · <a href="#从源码构建">从源码构建</a></p>
</div>

## 功能概览

- **预览头像**　选择或拖入 Minecraft 皮肤，即可预览对应的 8×8 头像，点击头像可以更换皮肤
- **一键绘制**　将预览中的头像画到 Skindex 画布上，省去逐格取色和填色的步骤，绘制后仍可继续编辑
- **语言**　支持简体中文、English、日本語、한국어 和 Русский

<a name="在-chrome-中安装"></a>

## 安装

| 浏览器      | 商店安装                         | 手动安装                             |
| ----------- | -------------------------------- | ------------------------------------ |
| Chrome 148+ | Chrome 网上应用店（计划中）      | [从源码构建](#从源码构建) 或解压 ZIP |
| Edge        | Microsoft Edge Add-ons（计划中） | 安装包计划中                         |
| Firefox     | Firefox Add-ons（计划中）        | 安装包计划中                         |

**Chrome 手动安装**　打开 `chrome://extensions`，开启 **开发者模式**，点击 **加载已解压的扩展程序**，选择直接包含 `manifest.json` 的文件夹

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
    <tr><th width="50%">绘制到画布</th><th width="50%">在网页上保存</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">点击 <b>绘制到画布</b>，网页画布上就会出现预览中的头像</td>
      <td valign="top">可以继续编辑，完成后手动点击网页上的 <b>Save</b></td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/zh-CN/draw-light.webp#gh-light-mode-only"><img src="../docs/assets/zh-CN/draw-light.webp#gh-light-mode-only" alt="扩展提示绘制成功，模拟编辑器的画布与预览显示同一头像" width="100%" /></a><a href="../docs/assets/zh-CN/draw-dark.webp#gh-dark-mode-only"><img src="../docs/assets/zh-CN/draw-dark.webp#gh-dark-mode-only" alt="扩展提示绘制成功，模拟编辑器的画布与预览显示同一头像" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/save-light.webp#gh-light-mode-only"><img src="../docs/assets/save-light.webp#gh-light-mode-only" alt="模拟编辑器显示绘制后的头像，右下角的 Save 按钮用于手动保存" width="100%" /></a><a href="../docs/assets/save-dark.webp#gh-dark-mode-only"><img src="../docs/assets/save-dark.webp#gh-dark-mode-only" alt="模拟编辑器显示绘制后的头像，右下角的 Save 按钮用于手动保存" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<sub>图中的 Skindex 编辑器为模拟页面，画布上的头像由扩展实际绘制。</sub>

## 参考文档

[使用指南](../docs/user-guide/README.zh-CN.md) · [常见问题](../docs/user-guide/README.zh-CN.md#常见问题) · [获取帮助](SUPPORT.md) · [隐私与权限](../docs/policies/security-and-privacy.md) · [更新日志](../CHANGELOG.md)

## 从源码构建

<p>
  <a href="../docs/specs/build-and-release.md"><img src="../docs/assets/chrome.svg" alt="Chrome 扩展 · MV3" /></a>
  <a href="../mise.toml"><img src="../docs/assets/node.svg" alt="Node.js 26.15.1" /></a>
  <a href="../package.json"><img src="../docs/assets/pnpm.svg" alt="pnpm 12.30.1" /></a>
  <a href="../package.json"><img src="../docs/assets/wxt.svg" alt="WXT 0.21.5" /></a>
</p>

克隆仓库，按[构建指南](CONTRIBUTING.md#prepare-a-checkout)安装并配置 mise，然后在仓库根目录运行

```sh
mise run setup
mise run build
```

按[安装步骤](#安装)加载 `.output/chrome-mv3/`，打包好的 ZIP 位于 `.output/`

## 许可证

本项目采用 [MIT 许可证](../LICENSE)。

> 本项目与 Minecraft 和 Skindex 均无关联。
