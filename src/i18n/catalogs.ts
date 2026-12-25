import type {
  AppErrorCode,
  PopupState,
  ResolvedLocale,
} from "../shared/types.ts";

export type RequiredMessageKey =
  `error.${AppErrorCode}` | `state.${PopupState}`;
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
  ja: {
    "app.title": "アバター作成ツール",
    "app.subtitle": "Skindexでアバターを描く",
    "file.choose": "スキンを選択",
    "file.dropHint": "PNG スキンを1枚選択するか、ここにドロップします。",
    "file.requirements": "64 × 64 PNG、最大 5 MiB",
    "file.reselect": "別のスキンを選択",
    "file.name": "ファイル名",
    "file.size": "ファイルサイズ",
    "file.dimensions": "画像サイズ",
    "file.format": "形式",
    "file.multiple": "PNG ファイルを1枚ずつ選択してください。",
    "preview.title": "アバターのプレビュー",
    "preview.empty": "ここにスキンの顔が表示されます。",
    "preview.transparency": "市松模様は透明な部分です。",
    "preview.dimensions": "8 × 8 ピクセル",
    "action.draw": "キャンバスに描く",
    "action.retry": "再試行",
    "action.checkAgain": "ページを再確認",
    "page.explanation":
      "Skindex のアバターエディターを開き、拡張機能のアイコンをもう一度クリックしてください。",
    "page.addressLabel": "対象ページのアドレス",
    "applied.title": "描画しました",
    "applied.manualSave":
      "保存するには、ウェブページで「Save」をクリックしてください。",
    "privacy.title": "スキンは端末内で処理されます",
    "privacy.local": "画像は端末内で処理し、送信も保存もしません。",
    "privacy.draw":
      "プレビュー後に「キャンバスに描く」を押すと描画します。保存はウェブページで行います。",
    "privacy.settings": "同期するのは言語とテーマの設定だけです。",
    "settings.title": "設定",
    "settings.description": "言語とテーマを選択してください。",
    "language.label": "言語",
    "language.auto": "システム設定に従う",
    "language.en": "English",
    "language.zh-CN": "简体中文",
    "language.hint":
      "自動選択ではブラウザの言語を使い、未対応の場合は英語で表示します。",
    "theme.label": "テーマ",
    "theme.auto": "システム設定に従う",
    "theme.light": "ライト",
    "theme.dark": "ダーク",
    "theme.hint": "自動選択ではシステムの外観に従います。",
    "a11y.fileInput": "64 × 64 ピクセル、5 MiB 以下の PNG スキンを1枚選択",
    "a11y.dropZone": "スキンをドロップするか、Enter またはスペースキーで選択",
    "a11y.preview": "顔と外側のレイヤーを重ねた 8 × 8 のアバター",
    "a11y.draw": "プレビューをページのキャンバスに描く",
    "a11y.status": "アバターの状態",
    "a11y.warning": "設定の警告",
    "a11y.error": "操作に失敗しました",
    "state.checking-page": "ページを確認中…",
    "state.unavailable": "アバターエディターを開いてください",
    "state.empty": "スキンを選択してください。",
    "state.decoding": "スキンを読み込み中…",
    "state.ready": "プレビューができました。",
    "state.drawing": "描画中…",
    "state.applied": "描画しました。保存はページで行ってください。",
    "state.error": "操作に失敗しました。",
    "error.invalid-file-type": "PNG 形式のスキンを選択してください。",
    "error.file-too-large":
      "ファイルが大きすぎます。5 MiB 以下の PNG を選択してください。",
    "error.invalid-png-signature": "正しい PNG ファイルを選択してください。",
    "error.decode-failed": "PNG を読み込めません。別の画像を選択してください。",
    "error.invalid-dimensions": "64 × 64 ピクセルの PNG を選択してください。",
    "error.invalid-pixel":
      "ピクセルデータが無効です。別のスキンを選択してください。",
    "error.invalid-matrix":
      "プレビューを作成できません。スキンを選び直してください。",
    "error.unsupported-page": "Skindex のアバターエディターでお試しください。",
    "error.tab-unavailable":
      "タブにアクセスできません。エディターで拡張機能を開き直してください。",
    "error.script-failed":
      "エディターに接続できません。ページを確認してください。",
    "error.contract-mismatch":
      "未対応のエディターです。キャンバスは変更されていません。",
    "error.draw-failed-rolled-back":
      "描画に失敗しました。キャンバスと履歴を元に戻しました。",
    "error.rollback-failed":
      "復元を確認できません。保存前にキャンバスを確認してください。",
    "error.storage-read-failed":
      "設定を読み込めません。今回の設定は変更できます。",
    "error.storage-write-failed": "設定を保存できません。今回のみ有効です。",
  },
  ko: {
    "app.title": "아바타 그리기 도우미",
    "app.subtitle": "Skindex 아바타 그리기",
    "file.choose": "스킨 선택",
    "file.dropHint": "PNG 스킨 한 개를 선택하거나 여기에 놓으세요.",
    "file.requirements": "64 × 64 PNG · 최대 5 MiB",
    "file.reselect": "다른 스킨 선택",
    "file.name": "파일 이름",
    "file.size": "파일 크기",
    "file.dimensions": "이미지 크기",
    "file.format": "형식",
    "file.multiple": "PNG 파일을 한 번에 하나만 선택하세요.",
    "preview.title": "아바타 미리 보기",
    "preview.empty": "여기에 스킨의 얼굴이 표시됩니다.",
    "preview.transparency": "체크무늬는 투명한 부분입니다.",
    "preview.dimensions": "8 × 8 픽셀",
    "action.draw": "캔버스에 그리기",
    "action.retry": "다시 시도",
    "action.checkAgain": "페이지 다시 확인",
    "page.explanation":
      "Skindex 아바타 편집기를 열고 확장 프로그램 아이콘을 다시 클릭하세요.",
    "page.addressLabel": "지원 페이지 주소",
    "applied.title": "그리기 완료",
    "applied.manualSave": "저장하려면 웹페이지에서 Save를 클릭하세요.",
    "privacy.title": "기기에서만 스킨 처리",
    "privacy.local":
      "이미지는 기기에서만 처리하며 업로드하거나 저장하지 않습니다.",
    "privacy.draw":
      "미리 본 후 그리기 버튼을 눌러야 캔버스에 그려집니다. 저장은 웹페이지에서 직접 하세요.",
    "privacy.settings": "언어와 테마 설정만 동기화됩니다.",
    "settings.title": "설정",
    "settings.description": "언어와 테마를 선택하세요.",
    "language.label": "언어",
    "language.auto": "시스템 설정 따르기",
    "language.en": "English",
    "language.zh-CN": "简体中文",
    "language.hint": "지원하지 않는 브라우저 언어는 영어로 표시됩니다.",
    "theme.label": "테마",
    "theme.auto": "시스템 설정 따르기",
    "theme.light": "라이트",
    "theme.dark": "다크",
    "theme.hint": "시스템 테마를 자동으로 따릅니다.",
    "a11y.fileInput": "64 × 64 픽셀, 5 MiB 이하의 PNG 스킨 한 개 선택",
    "a11y.dropZone": "스킨을 놓거나 Enter 또는 스페이스바로 선택",
    "a11y.preview": "얼굴과 겉 레이어를 합성한 8 × 8 아바타",
    "a11y.draw": "미리 본 아바타를 웹페이지 캔버스에 그리기",
    "a11y.status": "아바타 상태",
    "a11y.warning": "설정 경고",
    "a11y.error": "작업 실패",
    "state.checking-page": "페이지 확인 중…",
    "state.unavailable": "아바타 편집기를 열어 주세요",
    "state.empty": "스킨을 선택하세요.",
    "state.decoding": "스킨 불러오는 중…",
    "state.ready": "미리 보기가 준비되었습니다.",
    "state.drawing": "그리는 중…",
    "state.applied": "그리기가 완료되었습니다. 웹페이지에서 저장하세요.",
    "state.error": "작업에 실패했습니다.",
    "error.invalid-file-type": "PNG 형식의 스킨을 선택하세요.",
    "error.file-too-large":
      "파일이 너무 큽니다. 5 MiB 이하의 PNG를 선택하세요.",
    "error.invalid-png-signature": "올바른 PNG 파일을 선택하세요.",
    "error.decode-failed": "PNG를 읽지 못했습니다. 다른 이미지를 선택하세요.",
    "error.invalid-dimensions": "64 × 64 픽셀 PNG를 선택하세요.",
    "error.invalid-pixel":
      "픽셀 데이터가 잘못되었습니다. 다른 스킨을 선택하세요.",
    "error.invalid-matrix":
      "미리 보기를 만들 수 없습니다. 스킨을 다시 선택하세요.",
    "error.unsupported-page": "Skindex 아바타 편집기에서 다시 시도하세요.",
    "error.tab-unavailable":
      "탭을 사용할 수 없습니다. 편집기에서 확장 프로그램을 다시 여세요.",
    "error.script-failed": "편집기에 연결할 수 없습니다. 페이지를 확인하세요.",
    "error.contract-mismatch":
      "지원하지 않는 편집기입니다. 캔버스는 변경되지 않았습니다.",
    "error.draw-failed-rolled-back":
      "그리기에 실패해 캔버스와 기록을 복원했습니다.",
    "error.rollback-failed":
      "복원 여부를 확인할 수 없습니다. 저장하기 전에 캔버스를 확인하세요.",
    "error.storage-read-failed":
      "설정을 불러오지 못했습니다. 이번 세션에서는 변경할 수 있습니다.",
    "error.storage-write-failed":
      "설정을 저장하지 못했습니다. 이번에만 적용됩니다.",
  },
  ru: {
    "app.title": "Редактор аватаров",
    "app.subtitle": "Нарисовать аватар для Skindex",
    "file.choose": "Выбрать скин",
    "file.dropHint":
      "Выберите один скин в формате PNG или перетащите его сюда.",
    "file.requirements": "PNG 64 × 64, до 5 МиБ",
    "file.reselect": "Выбрать другой скин",
    "file.name": "Имя файла",
    "file.size": "Размер файла",
    "file.dimensions": "Размеры",
    "file.format": "Формат",
    "file.multiple": "Выберите только один PNG-файл.",
    "preview.title": "Предпросмотр",
    "preview.empty": "Здесь появится лицо скина.",
    "preview.transparency": "Шахматный фон обозначает прозрачность.",
    "preview.dimensions": "8 × 8 пикселей",
    "action.draw": "На холст",
    "action.retry": "Повторить",
    "action.checkAgain": "Проверить страницу",
    "page.explanation":
      "Откройте редактор аватаров Skindex и снова нажмите на значок расширения.",
    "page.addressLabel": "Адрес редактора",
    "applied.title": "Готово",
    "applied.manualSave": "Чтобы сохранить аватар, нажмите Save на сайте.",
    "privacy.title": "Локальная обработка",
    "privacy.local":
      "Изображение обрабатывается на устройстве без отправки и сохранения.",
    "privacy.draw":
      "Выбор файла создаёт предпросмотр. Нажмите «На холст», затем сохраните аватар на сайте.",
    "privacy.settings": "Синхронизируются только язык и тема.",
    "settings.title": "Настройки",
    "settings.description": "Выберите язык и тему.",
    "language.label": "Язык",
    "language.auto": "Как в системе",
    "language.en": "English",
    "language.zh-CN": "简体中文",
    "language.hint":
      "Если язык браузера не поддерживается, используется английский.",
    "theme.label": "Тема",
    "theme.auto": "Как в системе",
    "theme.light": "Светлая",
    "theme.dark": "Тёмная",
    "theme.hint": "Автоматически следует теме системы.",
    "a11y.fileInput": "Выберите один скин PNG 64 × 64 до 5 МиБ",
    "a11y.dropZone": "Перетащите скин или нажмите Enter или пробел для выбора",
    "a11y.preview": "Аватар 8 × 8 из двух слоёв скина",
    "a11y.draw": "Нарисовать аватар на холсте сайта",
    "a11y.status": "Состояние аватара",
    "a11y.warning": "Предупреждение о настройках",
    "a11y.error": "Ошибка",
    "state.checking-page": "Проверка страницы…",
    "state.unavailable": "Откройте редактор аватаров",
    "state.empty": "Выберите скин.",
    "state.decoding": "Чтение скина…",
    "state.ready": "Аватар готов к переносу.",
    "state.drawing": "Рисуем…",
    "state.applied": "Готово. Сохраните аватар на сайте.",
    "state.error": "Не удалось выполнить действие.",
    "error.invalid-file-type": "Выберите скин в формате PNG.",
    "error.file-too-large": "Файл слишком большой. Выберите PNG до 5 МиБ.",
    "error.invalid-png-signature": "Некорректный PNG. Выберите другой файл.",
    "error.decode-failed": "Не удалось прочитать PNG. Выберите другой файл.",
    "error.invalid-dimensions": "Выберите PNG размером 64 × 64 пикселя.",
    "error.invalid-pixel": "Некорректные пиксели. Выберите другой скин.",
    "error.invalid-matrix": "Не удалось создать аватар. Выберите скин заново.",
    "error.unsupported-page": "Попробуйте снова в редакторе аватаров Skindex.",
    "error.tab-unavailable":
      "Вкладка недоступна. Откройте расширение в редакторе.",
    "error.script-failed": "Нет доступа к редактору. Проверьте страницу.",
    "error.contract-mismatch": "Редактор не поддерживается. Холст не изменён.",
    "error.draw-failed-rolled-back":
      "Ошибка рисования. Холст и история восстановлены.",
    "error.rollback-failed":
      "Восстановление не подтверждено. Проверьте холст перед сохранением.",
    "error.storage-read-failed":
      "Не удалось загрузить настройки. Их можно изменить на этот сеанс.",
    "error.storage-write-failed":
      "Не удалось сохранить выбор. Он действует до закрытия окна.",
  },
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
