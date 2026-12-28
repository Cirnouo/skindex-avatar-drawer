<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="../public/icons/icon-128.png" alt="Редактор аватаров Skindex" width="88" height="88" /></a>
  <h1>Редактор аватаров Skindex</h1>
  <p><b>Перенесите лицо со скина Minecraft на холст в <a href="https://www.minecraftskins.com/avatar-maker/">Skindex Avatar Maker</a> одним нажатием.</b></p>
  <p><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <b>Русский</b></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/v/release/Cirnouo/skindex-avatar-drawer?label=Release&amp;color=2EA44F" alt="Последняя стабильная версия" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/downloads/Cirnouo/skindex-avatar-drawer/total?label=Downloads&amp;color=168AF5" alt="Всего скачиваний файлов релизов на GitHub" /></a>
    <a href="https://codecov.io/gh/Cirnouo/skindex-avatar-drawer"><img src="https://img.shields.io/codecov/c/github/Cirnouo/skindex-avatar-drawer/main?logo=codecov&amp;logoColor=F01F7A" alt="Покрытие строк" title="Codecov · Покрытие строк" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://img.shields.io/github/actions/workflow/status/Cirnouo/skindex-avatar-drawer/ci.yml?branch=main&amp;event=push&amp;label=CI&amp;logo=github&amp;logoColor=959da5" alt="Статус CI в ветке main" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml?query=branch%3Amain+event%3Apush"><img src="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml/badge.svg?branch=main&amp;event=push" alt="Статус CodeQL в ветке main" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/badge/License-MIT-655783" alt="Лицензия MIT" /></a>
  </p>
  <a href="../docs/assets/ru/hero-light.webp#gh-light-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/ru/hero-narrow-light.webp#gh-light-mode-only" />
      <img src="../docs/assets/ru/hero-light.webp#gh-light-mode-only" width="100%" alt="Два скина Minecraft в окне расширения со светлой и тёмной темой" />
    </picture>
  </a>
  <a href="../docs/assets/ru/hero-dark.webp#gh-dark-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/ru/hero-narrow-dark.webp#gh-dark-mode-only" />
      <img src="../docs/assets/ru/hero-dark.webp#gh-dark-mode-only" width="100%" alt="Два скина Minecraft в окне расширения со светлой и тёмной темой" />
    </picture>
  </a>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip"><img src="../docs/assets/ru/install-chrome.svg" alt="Chrome · Скачать chromium.zip" width="248" /></a>
    <a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb"><img src="../docs/assets/ru/install-edge.svg" alt="Microsoft Edge · Установить из магазина" width="248" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip"><img src="../docs/assets/ru/install-firefox.svg" alt="Firefox · Скачать firefox.zip" width="248" /></a>
  </p>
  <p><a href="#как-пользоваться">Как пользоваться</a> · <a href="../docs/user-guide/README.md">Руководство (англ.)</a> · <a href="#сборка-из-исходного-кода">Сборка из исходного кода</a></p>
</div>

## Возможности

- **Предпросмотр**  Выберите или перетащите скин Minecraft, чтобы увидеть аватар 8×8 пикселей. Нажмите на лицо, чтобы сменить скин.
- **Рисование в один клик**  Перенесите аватар целиком, не подбирая цвет для каждой из 64 клеток. Рисунок можно доработать в редакторе.
- **Загрузка PNG**  Сохраните аватар для профиля в виде квадратного PNG. При увеличении сохраняются чёткие края пикселей и прозрачность.
- **Языки**  Русский, English, 简体中文, 繁體中文, 日本語 и 한국어.

<a name="установка-в-chrome"></a>

## Установка

Для ручной установки распакуйте ZIP для своего браузера или [соберите расширение](#сборка-из-исходного-кода). Сохраните папку с файлом `manifest.json`.

<table>
  <thead>
    <tr><th align="left">Браузер</th><th align="left">Магазин расширений</th><th align="left">Прямая загрузка</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><a name="install-chrome"></a><b>Chrome</b> 148+</td>
      <td>Недоступно</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-edge"></a><b>Microsoft Edge</b> 148+</td>
      <td><a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb">Microsoft Edge Add-ons</a></td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-firefox"></a><b>Firefox</b> 140+</td>
      <td>Недоступно</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip" title="skindex-avatar-drawer-v0.1.3-firefox.zip">firefox.zip</a></td>
    </tr>
  </tbody>
</table>

Firefox удаляет временные дополнения при перезапуске браузера.

## Как пользоваться

<table>
  <thead>
    <tr><th width="33%">Редактор</th><th width="33%">Выбор скина</th><th width="33%">Аватар</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">Войдите в Skindex и откройте <a href="https://www.minecraftskins.com/avatar-maker/">Avatar Maker</a>. С других страниц можно перейти по ссылке в окне.</td>
      <td valign="top">Нажмите <b>Выбрать скин</b> или перетащите PNG 64×64 без анимации, до 5 МиБ.</td>
      <td valign="top">В окне появится аватар 8×8 пикселей из вашего скина.</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/open-light.webp#gh-light-mode-only"><img src="../docs/assets/open-light.webp#gh-light-mode-only" alt="Пустой холст в макете редактора Skindex" width="100%" /></a><a href="../docs/assets/open-dark.webp#gh-dark-mode-only"><img src="../docs/assets/open-dark.webp#gh-dark-mode-only" alt="Пустой холст в макете редактора Skindex" width="100%" /></a><br /><a href="../docs/assets/ru/link-light.webp#gh-light-mode-only"><img src="../docs/assets/ru/link-light.webp#gh-light-mode-only" alt="Ссылка на редактор в окне расширения на другой странице" width="100%" /></a><a href="../docs/assets/ru/link-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ru/link-dark.webp#gh-dark-mode-only" alt="Ссылка на редактор в окне расширения на другой странице" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ru/drop-light.webp#gh-light-mode-only" title="Показать область для файла"><img src="../docs/assets/ru/choose-light.webp#gh-light-mode-only" alt="Файл с развёрткой скина у окна расширения. Нажмите, чтобы увидеть область для файла." width="100%" /></a><a href="../docs/assets/ru/drop-dark.webp#gh-dark-mode-only" title="Показать область для файла"><img src="../docs/assets/ru/choose-dark.webp#gh-dark-mode-only" alt="Файл с развёрткой скина у окна расширения. Нажмите, чтобы увидеть область для файла." width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ru/preview-light.webp#gh-light-mode-only"><img src="../docs/assets/ru/preview-light.webp#gh-light-mode-only" alt="Окно расширения с аватаром 8×8 пикселей" width="100%" /></a><a href="../docs/assets/ru/preview-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ru/preview-dark.webp#gh-dark-mode-only" alt="Окно расширения с аватаром 8×8 пикселей" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<table>
  <thead>
    <tr><th width="33%">Скачать PNG по желанию</th><th width="33%">Перенос на холст</th><th width="33%">Сохранение</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">Нажмите значок загрузки над кнопкой смены скина справа от аватара. Выберите размер или нажмите <b>Свой</b> и введите длину стороны, кратную 8. Нажмите <b>Скачать PNG</b>. Холст не изменится.</td>
      <td valign="top">Нажмите <b>На холст</b>. На холсте появится тот же аватар, что и в окне расширения.</td>
      <td valign="top">Если на странице достаточно места, ненадолго появится подсказка. Внесите правки, если нужно, и нажмите <b>Save</b> на сайте.</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/ru/download-light.webp#gh-light-mode-only"><img src="../docs/assets/ru/download-light.webp#gh-light-mode-only" alt="Окно загрузки PNG с готовыми размерами и кнопками изменения длины стороны" width="100%" /></a><a href="../docs/assets/ru/download-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ru/download-dark.webp#gh-dark-mode-only" alt="Окно загрузки PNG с готовыми размерами и кнопками изменения длины стороны" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ru/draw-light.webp#gh-light-mode-only"><img src="../docs/assets/ru/draw-light.webp#gh-light-mode-only" alt="Сообщение об успешном переносе и тот же аватар на холсте в макете редактора" width="100%" /></a><a href="../docs/assets/ru/draw-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ru/draw-dark.webp#gh-dark-mode-only" alt="Сообщение об успешном переносе и тот же аватар на холсте в макете редактора" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ru/save-light.webp#gh-light-mode-only"><img src="../docs/assets/ru/save-light.webp#gh-light-mode-only" alt="Нарисованный аватар и напоминание о сохранении над кнопкой Save" width="100%" /></a><a href="../docs/assets/ru/save-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ru/save-dark.webp#gh-dark-mode-only" alt="Нарисованный аватар и напоминание о сохранении над кнопкой Save" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<sub>На иллюстрациях показан макет редактора Skindex. Аватар на его холсте нарисован расширением.</sub>

## Полезные ссылки

Материалы на английском языке

[Руководство](../docs/user-guide/README.md) · [Решение проблем](../docs/user-guide/README.md#recover-from-a-problem) · [Поддержка](SUPPORT.md) · [Конфиденциальность и разрешения](../docs/policies/security-and-privacy.md) · [История изменений](../CHANGELOG.md)

## Сборка из исходного кода

<p>
  <a href="../docs/specs/build-and-release.md"><img src="https://img.shields.io/badge/WebExtension-MV3-FF832B" alt="WebExtension · MV3" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/Node.js-26.15.1-5FA04E?logo=nodedotjs&amp;logoColor=87E475" alt="Node.js 26.15.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/pnpm-12.30.1-168AF5?logo=pnpm&amp;logoColor=73CDFF" alt="pnpm 12.30.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/github/package-json/dependency-version/Cirnouo/skindex-avatar-drawer/dev/wxt?label=WXT&amp;color=04BE82&amp;logo=wxt&amp;logoColor=54F3B6" alt="WXT" /></a>
  <a href="https://mise.jdx.dev"><img src="https://mise-versions.jdx.dev/badge.svg" alt="mise" /></a>
</p>

Клонируйте репозиторий и настройте mise по [инструкции на английском языке](CONTRIBUTING.md#prepare-a-checkout). В корне проекта выполните команды ниже.

```sh
mise run setup
mise run build
```

Три проверенных ZIP-файла и соответствующие папки находятся в `.output/`. Выберите папку для своего браузера.

<details>
<summary>Сборка для одного браузера и проверка</summary>

```sh
mise run build:chrome   # .output/chrome-mv3/
mise run build:edge     # .output/edge-mv3/
mise run build:firefox  # .output/firefox-mv3/
```

Команда `mise run verify:package` проверяет все три пакета без повторной сборки.

</details>

## Лицензия

[MIT](../LICENSE)
