export const APP_VERSION = "0.1.4";
export const BROWSER_TARGETS = ["chrome", "edge", "firefox"] as const;
export const FIREFOX_ID = "skindex-avatar-drawer@cirnouo";
export const DRAW_FEEDBACK_MS = { success: 2000, failure: 3000 } as const;
export const LOCALES = ["zh-CN", "zh-TW", "en", "ja", "ko", "ru"] as const;
export const TARGET_URL = "https://www.minecraftskins.com/avatar-maker/";
export const TARGET_PROTOCOL = "https:";
export const TARGET_HOSTNAME = "www.minecraftskins.com";
export const TARGET_PATHNAME = "/avatar-maker";
export const TOOLBAR_HOST = `https://${TARGET_HOSTNAME}/*`;
export const INACTIVE_ICONS = {
  16: "icons/inactive-16.png",
  32: "icons/inactive-32.png",
} as const;
export const ACTIVE_ICONS = {
  16: "icons/icon-16.png",
  32: "icons/icon-32.png",
} as const;
export const SKIN_SIZE = 64;
export const AVATAR_SIZE = 8;
export const AVATAR_EXPORT = {
  presets: [AVATAR_SIZE, 128, 256, 512, 1024],
  defaultSize: 512,
  maxSize: 2048,
} as const;
export const BASE_HEAD = { x: 8, y: 8 } as const;
export const OVERLAY_HEAD = { x: 40, y: 8 } as const;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const PNG_MIME_TYPE = "image/png";
export const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10] as const;
export const STORAGE_KEYS = { language: "language", theme: "theme" } as const;
export const PAGE_CONTRACT = {
  target: {
    protocol: TARGET_PROTOCOL,
    hostname: TARGET_HOSTNAME,
    pathname: TARGET_PATHNAME,
  },
  canvasSelector: "#avatarCanvas",
  gridSelector: "#gridCanvas",
  canvasSize: 200,
  gridSize: AVATAR_SIZE,
  blockSize: 25,
  moduleRegistry: "_define",
  viewModelModule: "can-view-model",
  canvasComponent: "avatar-canvas",
  presetsComponent: "avatar-presets",
  historyProperty: "cPushArray",
  stepProperty: "cStep",
  pushMethod: "cPush",
  saveMethod: "saveAvatar",
  // The editor's Cancel and Save links share an id. Check every matching label.
  saveSelector:
    'button, input[type="button"], input[type="submit"], [role="button"], a[id="regBtn"][href]',
  saveLabel: "Save",
  reminderId: "skindex-avatar-drawer-save-reminder",
  reminderMs: 6000,
  imageMime: PNG_MIME_TYPE,
  imageQuality: 1,
} as const;

export const APP_ERROR_CODES = [
  "invalid-file-type",
  "file-too-large",
  "invalid-png-signature",
  "decode-failed",
  "invalid-dimensions",
  "invalid-pixel",
  "invalid-matrix",
  "unsupported-page",
  "tab-unavailable",
  "script-failed",
  "contract-mismatch",
  "draw-failed-rolled-back",
  "rollback-failed",
  "storage-read-failed",
  "storage-write-failed",
] as const;
