import type {
  AppErrorCode,
  PopupState,
  ResolvedLocale,
} from "../shared/types.ts";

export type RequiredMessageKey =
  `error.${AppErrorCode}` | `state.${PopupState}`;
export type MessageKey =
  | RequiredMessageKey
  | "a11y.fileInput"
  | "a11y.preview"
  | "a11y.status"
  | "a11y.warning"
  | "action.checkAgain"
  | "action.draw"
  | "action.drawing"
  | "action.failed"
  | "action.uncertain"
  | "app.subtitle"
  | "app.title"
  | "applied.manualSave"
  | "applied.title"
  | "file.again"
  | "file.choose"
  | "file.dimensions"
  | "file.dropHere"
  | "file.dropHint"
  | "file.issue"
  | "file.multiple"
  | "file.replaceHint"
  | "file.requirements"
  | "file.reselect"
  | "language.auto"
  | "language.label"
  | "page.addressLabel"
  | "page.explanation"
  | "page.failed"
  | "page.hint"
  | "page.missing"
  | "privacy.draw"
  | "privacy.local"
  | "theme.auto"
  | "theme.dark"
  | "theme.label"
  | "theme.light";
export type Catalog = Readonly<Record<MessageKey, string>>;

export const catalogs: Readonly<Record<ResolvedLocale, Catalog>> = {
  en: {
    "a11y.fileInput": "Choose one 64 by 64 PNG skin file, up to 5 MiB",
    "a11y.preview":
      "Eight by eight avatar preview with the base head and head overlay combined",
    "a11y.status": "Avatar status",
    "a11y.warning": "Settings warning",
    "action.checkAgain": "Retry",
    "action.draw": "Draw on canvas",
    "action.drawing": "Drawing…",
    "action.failed": "Draw failed",
    "action.uncertain": "Check canvas",
    "app.subtitle": "Draw a Skindex avatar",
    "app.title": "Avatar Drawer",
    "applied.manualSave":
      "Your avatar is on the webpage canvas. Click Save on the webpage when you are ready to save it.",
    "applied.title": "Drawn",
    "file.again": "Choose again",
    "file.choose": "Choose skin",
    "file.dimensions": "Wrong dimensions",
    "file.dropHere": "Drop a skin here",
    "file.dropHint": "Choose a skin to preview its 8 × 8 avatar.",
    "file.issue": "Can’t use this skin",
    "file.multiple": "Choose or drop just one skin.",
    "file.replaceHint": "Or drop a new skin to replace it",
    "file.requirements": "Or drop a 64 × 64 PNG up to 5 MiB",
    "file.reselect": "Change skin",
    "language.auto": "System default",
    "language.label": "Language",
    "page.addressLabel": "Open Skindex Avatar Maker in a new tab",
    "page.explanation": "Use this extension on the Skindex Avatar Maker page.",
    "page.failed": "Could not open a new tab. Click the link above again.",
    "page.hint":
      "Opens in a new tab. Click the extension icon there to continue.",
    "page.missing": "Editor not detected. Check the active tab.",
    "privacy.draw": "Processed locally. Save on the webpage.",
    "privacy.local": "Your file stays on this device.",
    "theme.auto": "System default",
    "theme.dark": "Dark",
    "theme.label": "Theme",
    "theme.light": "Light",
    "state.checking-page": "Checking the active page…",
    "state.unavailable": "Open the Avatar Maker first",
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
    "error.invalid-dimensions": "Choose a 64 × 64 PNG.",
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
    "a11y.fileInput": "选择一个 64 乘 64 像素、不超过 5 MiB 的 PNG 皮肤文件",
    "a11y.preview": "由基础头部与头部叠加层合成的 8 乘 8 像素头像预览",
    "a11y.status": "头像状态",
    "a11y.warning": "设置提示",
    "action.checkAgain": "重试",
    "action.draw": "绘制到画布",
    "action.drawing": "绘制中…",
    "action.failed": "绘制失败",
    "action.uncertain": "失败，请检查画布",
    "app.subtitle": "从皮肤绘制 Skindex 头像",
    "app.title": "头像绘制助手",
    "applied.manualSave":
      "头像已绘制到网页画布。准备好保存时，请自行点击网页上的 Save 按钮。",
    "applied.title": "绘制成功",
    "file.again": "重新选择",
    "file.choose": "选择皮肤",
    "file.dimensions": "皮肤尺寸不符",
    "file.dropHere": "拖放到此处",
    "file.dropHint": "选择一张皮肤，预览合成后的 8 × 8 头像。",
    "file.issue": "无法使用此皮肤",
    "file.multiple": "一次只能选择一张皮肤。",
    "file.replaceHint": "或拖入新的皮肤替换",
    "file.requirements": "或拖入 64 × 64 PNG，最大 5 MiB",
    "file.reselect": "更换皮肤",
    "language.auto": "跟随系统",
    "language.label": "语言",
    "page.addressLabel": "在新标签页打开 Skindex 头像编辑器",
    "page.explanation": "此功能仅在 Skindex 头像编辑器中可用。",
    "page.failed": "未能打开新标签页，请再次点击上方链接。",
    "page.hint": "在新标签页打开后，请再次点击扩展图标。",
    "page.missing": "仍未检测到头像编辑器，请检查当前页面。",
    "privacy.draw": "图片仅在本地处理，请在网页上保存",
    "privacy.local": "仅在本地处理，不上传或保存图片",
    "theme.auto": "跟随系统",
    "theme.dark": "深色",
    "theme.label": "主题",
    "theme.light": "浅色",
    "state.checking-page": "正在检查当前页面…",
    "state.unavailable": "请先打开头像编辑器",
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
    "error.invalid-dimensions": "请选择 64 × 64 像素的 PNG。",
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
  ja: {
    "a11y.fileInput": "64 × 64 ピクセル、5 MiB 以下の PNG スキンを1枚選択",
    "a11y.preview": "顔と外側のレイヤーを重ねた 8 × 8 のアバター",
    "a11y.status": "アバターの状態",
    "a11y.warning": "設定の警告",
    "action.checkAgain": "再試行",
    "action.draw": "キャンバスに描く",
    "action.drawing": "描画中…",
    "action.failed": "描画に失敗",
    "action.uncertain": "キャンバスを確認",
    "app.subtitle": "Skindexでアバターを描く",
    "app.title": "アバター作成ツール",
    "applied.manualSave":
      "保存するには、ウェブページで「Save」をクリックしてください。",
    "applied.title": "描画しました",
    "file.again": "選び直す",
    "file.choose": "スキンを選択",
    "file.dimensions": "サイズが違います",
    "file.dropHere": "ここにドロップ",
    "file.dropHint": "スキンを選んで、8 × 8 の顔をプレビュー。",
    "file.issue": "使用できないスキン",
    "file.multiple": "PNG ファイルを1枚ずつ選択してください。",
    "file.replaceHint": "新しいスキンのドロップでも変更できます",
    "file.requirements": "または 64 × 64 の PNG をドロップ（最大 5 MiB）",
    "file.reselect": "スキンを変更",
    "language.auto": "システム設定に従う",
    "language.label": "言語",
    "page.addressLabel": "新しいタブでエディターを開く",
    "page.explanation": "Skindex のアバターエディターでのみ使用できます。",
    "page.failed":
      "新しいタブを開けませんでした。上のリンクをもう一度クリックしてください。",
    "page.hint":
      "新しいタブで拡張機能のアイコンをもう一度クリックしてください。",
    "page.missing": "エディターが見つかりません。タブを確認してください。",
    "privacy.draw": "端末内で処理。保存はウェブページで。",
    "privacy.local": "端末内で処理し、送信も保存もしません",
    "theme.auto": "システム設定に従う",
    "theme.dark": "ダーク",
    "theme.label": "テーマ",
    "theme.light": "ライト",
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
    "a11y.fileInput": "64 × 64 픽셀, 5 MiB 이하의 PNG 스킨 한 개 선택",
    "a11y.preview": "얼굴과 겉 레이어를 합성한 8 × 8 아바타",
    "a11y.status": "아바타 상태",
    "a11y.warning": "설정 경고",
    "action.checkAgain": "다시 시도",
    "action.draw": "캔버스에 그리기",
    "action.drawing": "그리는 중…",
    "action.failed": "그리기 실패",
    "action.uncertain": "캔버스 확인 필요",
    "app.subtitle": "Skindex 아바타 그리기",
    "app.title": "아바타 그리기 도우미",
    "applied.manualSave": "저장하려면 웹페이지에서 Save를 클릭하세요.",
    "applied.title": "그리기 완료",
    "file.again": "다시 선택",
    "file.choose": "스킨 선택",
    "file.dimensions": "크기가 맞지 않아요",
    "file.dropHere": "여기에 놓기",
    "file.dropHint": "스킨을 선택해 8 × 8 아바타를 미리 보세요.",
    "file.issue": "사용할 수 없는 스킨",
    "file.multiple": "PNG 파일을 한 번에 하나만 선택하세요.",
    "file.replaceHint": "새 스킨을 여기에 놓아도 됩니다",
    "file.requirements": "또는 64 × 64 PNG를 놓으세요 (최대 5 MiB)",
    "file.reselect": "스킨 바꾸기",
    "language.auto": "시스템 설정 따르기",
    "language.label": "언어",
    "page.addressLabel": "새 탭에서 아바타 편집기 열기",
    "page.explanation": "Skindex 아바타 편집기에서만 사용할 수 있습니다.",
    "page.failed": "새 탭을 열 수 없습니다. 위 링크를 다시 클릭하세요.",
    "page.hint": "새 탭에서 확장 프로그램 아이콘을 다시 클릭하세요.",
    "page.missing": "편집기를 찾지 못했습니다. 현재 탭을 확인하세요.",
    "privacy.draw": "기기에서만 처리됩니다. 웹페이지에서 저장하세요.",
    "privacy.local": "기기에서만 처리하며 업로드하거나 저장하지 않습니다",
    "theme.auto": "시스템 설정 따르기",
    "theme.dark": "다크",
    "theme.label": "테마",
    "theme.light": "라이트",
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
    "a11y.fileInput": "Выберите один скин PNG 64 × 64 до 5 МиБ",
    "a11y.preview": "Аватар 8 × 8 из двух слоёв скина",
    "a11y.status": "Состояние аватара",
    "a11y.warning": "Предупреждение о настройках",
    "action.checkAgain": "Повторить",
    "action.draw": "На холст",
    "action.drawing": "Рисуем…",
    "action.failed": "Ошибка",
    "action.uncertain": "Проверьте холст",
    "app.subtitle": "Нарисовать аватар для Skindex",
    "app.title": "Редактор аватаров",
    "applied.manualSave": "Чтобы сохранить аватар, нажмите Save на сайте.",
    "applied.title": "Готово",
    "file.again": "Выбрать заново",
    "file.choose": "Выбрать скин",
    "file.dimensions": "Неверный размер",
    "file.dropHere": "Перетащите скин сюда",
    "file.dropHint": "Выберите скин для просмотра аватара 8 × 8.",
    "file.issue": "Скин не подходит",
    "file.multiple": "Выберите только один PNG-файл.",
    "file.replaceHint": "Или перетащите новый скин",
    "file.requirements": "Или перетащите PNG 64 × 64 до 5 МиБ",
    "file.reselect": "Сменить скин",
    "language.auto": "Как в системе",
    "language.label": "Язык",
    "page.addressLabel": "Открыть редактор Skindex в новой вкладке",
    "page.explanation":
      "Расширение работает только в редакторе аватаров Skindex.",
    "page.failed":
      "Не удалось открыть вкладку. Нажмите на ссылку выше ещё раз.",
    "page.hint": "В новой вкладке снова нажмите на значок расширения.",
    "page.missing": "Редактор не найден. Проверьте текущую вкладку.",
    "privacy.draw": "Обработка на устройстве. Сохраните на сайте.",
    "privacy.local": "Без отправки и сохранения файла",
    "theme.auto": "Как в системе",
    "theme.dark": "Тёмная",
    "theme.label": "Тема",
    "theme.light": "Светлая",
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
};

export function translate(locale: ResolvedLocale, key: MessageKey): string {
  return catalogs[locale][key];
}
