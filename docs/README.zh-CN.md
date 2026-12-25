# Skindex 头像绘制助手

[English](../README.md) · **简体中文** · [使用指南](user-guide/README.zh-CN.md) · [获取帮助](../.github/SUPPORT.md)

在 Chrome 中预览 Minecraft 皮肤的头像，再把它绘制到 [Skindex 头像编辑器](https://www.minecraftskins.com/avatar-maker/)。**PNG 只在本机处理。** 何时绘制、是否在网页上保存，都由你决定。

## 在 Chrome 中安装

使用 **Chrome 148 或更高版本**。把拿到的 Chrome ZIP 解压到准备长期保留的文件夹，也可以直接使用已解压的 `chrome-mv3` 目录。打开 `chrome://extensions`，开启**开发者模式**，点击**加载已解压的扩展程序**，选择包含 `manifest.json` 的目录。可以把扩展固定在工具栏上。

## 绘制头像

1. 打开 [Skindex 头像编辑器](https://www.minecraftskins.com/avatar-maker/)，点击工具栏上的扩展图标。在其他网页上，可点击弹窗中的编辑器链接，再在新打开的标签页点击狐狸图标。
2. 选择或拖入**一张 64×64 的静态 PNG 皮肤，最大 5 MiB**。检查放大的 8×8 预览。头像由正脸和头部叠加层合成，棋盘格表示透明像素。
3. 点击**绘制到画布**，更新网页画布和编辑历史。回到页面检查效果。
4. 如果决定保存或上传，再自行点击网页上的 **Save**。扩展不会代你点击。

[图文使用指南](user-guide/README.zh-CN.md)介绍了键盘操作、更换皮肤和出错后的处理方法。

## 语言和外观

使用右上角的圆形按钮切换主题和语言。两者默认跟随系统。语言按 Chrome 界面匹配，可手动选择简体中文、英语、日语、韩语或俄语。更改立即生效，当前预览会保留。

## 隐私和权限

点击扩展图标后，`activeTab` 让扩展临时访问当前标签页，`scripting` 用于按你的指令绘制，`storage` 仅保存语言和主题。Chrome 可能同步这两项设置。扩展不发起网络请求，不收集使用数据，也不存储或上传图片。网页的保存操作由网站处理。

## 遇到问题时

如果无法连接编辑器，检查网址，重新打开弹窗。如果扩展无法确认是否已恢复画布，请先查看页面，再决定是否保存或重试。更多情况见[常见问题](user-guide/README.zh-CN.md#常见问题)。网站更新编辑器后，扩展可能也需要更新。

## 许可

[MIT](../LICENSE)，版权归 Cirnouo 所有，2026 年。本项目独立开发，与 Minecraft 和 Skindex 无隶属关系。

[参与开发](../.github/CONTRIBUTING.md) · [文档导航](README.md) · [更新记录](../CHANGELOG.md)
