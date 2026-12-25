import type {
  AppErrorCode,
  PopupState,
  ResolvedLocale,
} from "../shared/types.ts";

export type RequiredMessageKey =
  | `error.${AppErrorCode}`
  | `state.${PopupState}`;
export type MessageKey =
  | RequiredMessageKey
  | "app.title"
  | "app.subtitle"
  | "file.choose"
  | "file.dropHint"
  | "file.requirements"
  | "file.reselect"
  | "file.name"
  | "file.size"
  | "file.dimensions"
  | "file.format"
  | "file.multiple"
  | "preview.title"
  | "preview.empty"
  | "preview.transparency"
  | "preview.dimensions"
  | "action.draw"
  | "action.retry"
  | "action.checkAgain"
  | "page.explanation"
  | "page.addressLabel"
  | "applied.title"
  | "applied.manualSave"
  | "privacy.title"
  | "privacy.local"
  | "privacy.draw"
  | "privacy.settings"
  | "settings.title"
  | "settings.description"
  | "language.label"
  | "language.auto"
  | "language.en"
  | "language.zh-CN"
  | "language.hint"
  | "theme.label"
  | "theme.auto"
  | "theme.light"
  | "theme.dark"
  | "theme.hint"
  | "a11y.fileInput"
  | "a11y.dropZone"
  | "a11y.preview"
  | "a11y.draw"
  | "a11y.status"
  | "a11y.warning"
  | "a11y.error";
export type Catalog = Readonly<Record<MessageKey, string>>;

export const catalogs: Readonly<Record<ResolvedLocale, Catalog>> = {
  en: {
    "app.title": "Avatar Uploader",
    "app.subtitle": "A skin head, ready for your avatar.",
    "file.choose": "Choose PNG",
    "file.dropHint": "Drop one skin PNG here, or choose a file.",
    "file.requirements": "64 × 64 PNG · Up to 5 MiB",
    "file.reselect": "Choose another file",
    "file.name": "File name",
    "file.size": "File size",
    "file.dimensions": "Dimensions",
    "file.format": "Format",
    "file.multiple": "Choose or drop one PNG file at a time.",
    "preview.title": "Avatar preview",
    "preview.empty": "Your skin head will appear here.",
    "preview.transparency": "The checkerboard shows transparent pixels.",
    "preview.dimensions": "8 × 8 pixels",
    "action.draw": "Draw on canvas",
    "action.retry": "Try again",
    "action.checkAgain": "Check page again",
    "page.explanation":
      "This tool works only on the Skindex Avatar Maker page at the address below. Open that page yourself, then reopen this popup.",
    "page.addressLabel": "Supported page address",
    "applied.title": "Canvas drawn",
    "applied.manualSave":
      "Your avatar is on the webpage canvas. Click Save on the webpage when you are ready to save it.",
    "privacy.title": "Your skin stays local",
    "privacy.local":
      "Your PNG is processed on this device. This extension never uploads or stores your image.",
    "privacy.draw":
      "Choosing a file only creates a preview. Drawing starts when you click Draw on canvas. Saving is always your choice on the webpage.",
    "privacy.settings":
      "Only language and theme choices are stored in browser sync storage.",
    "settings.title": "Settings",
    "settings.description": "Choose the language and appearance of this popup.",
    "language.label": "Language",
    "language.auto": "Auto · Browser language",
    "language.en": "English",
    "language.zh-CN": "简体中文",
    "language.hint":
      "Auto uses the browser language when supported, with English as the fallback.",
    "theme.label": "Theme",
    "theme.auto": "Auto · System theme",
    "theme.light": "Light",
    "theme.dark": "Dark",
    "theme.hint":
      "Auto follows your system appearance while this popup is open.",
    "a11y.fileInput": "Choose one 64 by 64 PNG skin file, up to 5 MiB",
    "a11y.dropZone":
      "Drop one PNG skin file, or press Enter or Space to choose a file",
    "a11y.preview":
      "Eight by eight avatar preview with the base head and head overlay combined",
    "a11y.draw": "Draw the preview on the webpage canvas",
    "a11y.status": "Avatar status",
    "a11y.warning": "Settings warning",
    "a11y.error": "Unable to complete this action",
    "state.checking-page": "Checking the active page…",
    "state.unavailable": "Open the Avatar Maker to continue.",
    "state.empty": "Choose a skin to get started.",
    "state.decoding": "Reading your skin…",
    "state.ready": "Preview ready. Draw when you are ready.",
    "state.drawing": "Drawing on the canvas…",
    "state.applied": "Drawn. Save on the webpage when ready.",
    "state.error": "This action could not be completed.",
    "error.invalid-file-type": "Choose a PNG skin file.",
    "error.file-too-large":
      "This file is too large. Choose a PNG no larger than 5 MiB.",
    "error.invalid-png-signature":
      "This file is not a valid PNG. Choose another skin file.",
    "error.decode-failed":
      "This PNG could not be read. Choose another file or use a supported browser.",
    "error.invalid-dimensions":
      "The skin must be exactly 64 × 64 pixels. Other sizes, including 64 × 32, are not supported.",
    "error.invalid-pixel":
      "The skin contains invalid pixel data. Choose another file.",
    "error.invalid-matrix":
      "A valid avatar preview could not be created. Choose the skin file again.",
    "error.unsupported-page":
      "Drawing is available only on the Skindex Avatar Maker page. Check the page and try again.",
    "error.tab-unavailable":
      "The active tab is unavailable. Reopen the popup on the Avatar Maker page.",
    "error.script-failed":
      "The editor could not be reached. Check the Avatar Maker page and try again.",
    "error.contract-mismatch":
      "This editor version is not supported. The canvas was not changed.",
    "error.draw-failed-rolled-back":
      "Drawing failed. The previous canvas and edit history were restored. You can try again.",
    "error.rollback-failed":
      "Drawing failed and restoration could not be verified. Check the webpage canvas before saving or trying again.",
    "error.storage-read-failed":
      "Saved settings could not be loaded. You can still choose a language and theme for this session.",
    "error.storage-write-failed":
      "This choice is active for this session, but could not be saved. It may reset when you reopen the popup.",
  },
  "zh-CN": {
    "app.title": "头像绘制助手",
    "app.subtitle": "从皮肤头像到你的专属头像。",
    "file.choose": "选择 PNG",
    "file.dropHint": "将一个皮肤 PNG 拖到这里，或选择文件。",
    "file.requirements": "64 × 64 PNG · 最大 5 MiB",
    "file.reselect": "选择其他文件",
    "file.name": "文件名",
    "file.size": "文件大小",
    "file.dimensions": "尺寸",
    "file.format": "格式",
    "file.multiple": "每次请选择或拖入一个 PNG 文件。",
    "preview.title": "头像预览",
    "preview.empty": "皮肤头像将在这里显示。",
    "preview.transparency": "棋盘格表示透明像素。",
    "preview.dimensions": "8 × 8 像素",
    "action.draw": "绘制到画布",
    "action.retry": "重试",
    "action.checkAgain": "重新检查页面",
    "page.explanation":
      "此工具仅适用于下方地址的 Skindex 头像编辑器。请自行打开该页面，然后重新打开此弹窗。",
    "page.addressLabel": "支持的页面地址",
    "applied.title": "已绘制到画布",
    "applied.manualSave":
      "头像已绘制到网页画布。准备好保存时，请自行点击网页上的 Save 按钮。",
    "privacy.title": "皮肤仅在本地处理",
    "privacy.local": "PNG 仅在此设备上处理。本扩展不会上传或存储你的图片。",
    "privacy.draw":
      "选择文件只会生成预览。点击“绘制到画布”才会开始绘制。是否在网页上保存始终由你决定。",
    "privacy.settings": "浏览器同步存储仅保存语言和主题选择。",
    "settings.title": "设置",
    "settings.description": "选择此弹窗的语言和外观。",
    "language.label": "语言",
    "language.auto": "自动 · 跟随浏览器语言",
    "language.en": "English",
    "language.zh-CN": "简体中文",
    "language.hint": "自动模式使用支持的浏览器语言；不支持时使用英语。",
    "theme.label": "主题",
    "theme.auto": "自动 · 跟随系统主题",
    "theme.light": "浅色",
    "theme.dark": "深色",
    "theme.hint": "自动模式会在弹窗打开期间跟随系统外观变化。",
    "a11y.fileInput": "选择一个 64 乘 64 像素、不超过 5 MiB 的 PNG 皮肤文件",
    "a11y.dropZone": "拖入一个 PNG 皮肤文件，或按回车键或空格键选择文件",
    "a11y.preview": "由基础头部与头部叠加层合成的 8 乘 8 像素头像预览",
    "a11y.draw": "将预览头像绘制到网页画布",
    "a11y.status": "头像状态",
    "a11y.warning": "设置提示",
    "a11y.error": "无法完成此操作",
    "state.checking-page": "正在检查当前页面…",
    "state.unavailable": "请打开头像编辑器后继续。",
    "state.empty": "选择一个皮肤文件以开始。",
    "state.decoding": "正在读取皮肤…",
    "state.ready": "预览已就绪，准备好后即可绘制。",
    "state.drawing": "正在绘制到画布…",
    "state.applied": "已绘制。准备好后请在网页上保存。",
    "state.error": "未能完成此操作。",
    "error.invalid-file-type": "请选择 PNG 皮肤文件。",
    "error.file-too-large": "文件过大。请选择不超过 5 MiB 的 PNG。",
    "error.invalid-png-signature": "此文件不是有效的 PNG，请选择其他皮肤文件。",
    "error.decode-failed": "无法读取此 PNG。请选择其他文件或使用支持的浏览器。",
    "error.invalid-dimensions":
      "皮肤必须为 64 × 64 像素。不支持其他尺寸，包括 64 × 32。",
    "error.invalid-pixel": "皮肤包含无效像素数据，请选择其他文件。",
    "error.invalid-matrix": "无法生成有效的头像预览，请重新选择皮肤文件。",
    "error.unsupported-page":
      "仅能在 Skindex 头像编辑器页面绘制。请检查页面后重试。",
    "error.tab-unavailable":
      "无法访问当前标签页，请在头像编辑器页面重新打开弹窗。",
    "error.script-failed": "无法连接编辑器，请检查头像编辑器页面后重试。",
    "error.contract-mismatch": "不支持此编辑器版本，画布未被更改。",
    "error.draw-failed-rolled-back":
      "绘制失败，已恢复之前的画布和编辑历史。你可以重试。",
    "error.rollback-failed":
      "绘制失败，且无法确认是否恢复成功。保存或重试前请检查网页画布。",
    "error.storage-read-failed":
      "无法读取已保存的设置。你仍可为本次使用选择语言和主题。",
    "error.storage-write-failed":
      "本次选择已生效，但无法保存。重新打开弹窗后可能会重置。",
  },
};

export function translate(locale: ResolvedLocale, key: MessageKey): string {
  return catalogs[locale][key];
}
