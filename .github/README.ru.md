<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="../public/icons/icon-128.png" alt="Редактор аватаров Skindex" width="88" height="88" /></a>
  <h1>Редактор аватаров Skindex</h1>
  <p><b>Перенесите лицо со скина Minecraft на холст в <a href="https://www.minecraftskins.com/avatar-maker/">Skindex Avatar Maker</a> одним нажатием.</b></p>
  <p><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <b>Русский</b></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="../docs/assets/release.svg" alt="Пока нет релизов" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="../docs/assets/downloads.svg" alt="0 скачиваний файлов релизов на GitHub" /></a>
    <a href="../LICENSE"><img src="../docs/assets/license.svg" alt="MIT" /></a>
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
  <p><a href="#установка">Установка</a> · <a href="#как-пользоваться">Как пользоваться</a> · <a href="../docs/user-guide/README.md">Руководство (англ.)</a> · <a href="#сборка-из-исходного-кода">Сборка из исходного кода</a></p>
</div>

## Возможности

- **Предпросмотр**  Выберите или перетащите скин Minecraft, чтобы увидеть аватар 8×8 пикселей. Нажмите на лицо, чтобы сменить скин.
- **Рисование в один клик**  Перенесите аватар целиком, не подбирая цвет для каждой из 64 клеток. Рисунок можно доработать в редакторе.
- **Языки**  Русский, English, 简体中文, 日本語 и 한국어.

<a name="установка-в-chrome"></a>

## Установка

| Браузер     | Магазин                           | Вручную                                     |
| ----------- | --------------------------------- | ------------------------------------------- |
| Chrome 148+ | Chrome Web Store (в планах)       | [Сборка](#сборка-из-исходного-кода) или ZIP |
| Edge        | Microsoft Edge Add-ons (в планах) | Пакет в планах                              |
| Firefox     | Firefox Add-ons (в планах)        | Пакет в планах                              |

**Установка вручную в Chrome**  Распакуйте ZIP, если вы используете архив. Откройте `chrome://extensions`, включите **Режим разработчика** и нажмите **Загрузить распакованное расширение**. Выберите папку, в которой лежит `manifest.json`.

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
    <tr><th width="50%">Перенос на холст</th><th width="50%">Сохранение</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">Нажмите <b>На холст</b>. На холсте появится тот же аватар, что и в окне расширения.</td>
      <td valign="top">При желании внесите правки, затем нажмите <b>Save</b> на сайте.</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/ru/draw-light.webp#gh-light-mode-only"><img src="../docs/assets/ru/draw-light.webp#gh-light-mode-only" alt="Сообщение об успешном переносе и тот же аватар на холсте в макете редактора" width="100%" /></a><a href="../docs/assets/ru/draw-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ru/draw-dark.webp#gh-dark-mode-only" alt="Сообщение об успешном переносе и тот же аватар на холсте в макете редактора" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/save-light.webp#gh-light-mode-only"><img src="../docs/assets/save-light.webp#gh-light-mode-only" alt="Аватар и кнопка Save в правом нижнем углу макета редактора" width="100%" /></a><a href="../docs/assets/save-dark.webp#gh-dark-mode-only"><img src="../docs/assets/save-dark.webp#gh-dark-mode-only" alt="Аватар и кнопка Save в правом нижнем углу макета редактора" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<sub>На иллюстрациях показан макет редактора Skindex. Аватар на его холсте нарисован расширением.</sub>

## Полезные ссылки

Материалы на английском языке

[Руководство](../docs/user-guide/README.md) · [Решение проблем](../docs/user-guide/README.md#recover-from-a-problem) · [Поддержка](SUPPORT.md) · [Конфиденциальность и разрешения](../docs/policies/security-and-privacy.md) · [История изменений](../CHANGELOG.md)

## Сборка из исходного кода

<p>
  <a href="../docs/specs/build-and-release.md"><img src="../docs/assets/chrome.svg" alt="Расширение Chrome · MV3" /></a>
  <a href="../mise.toml"><img src="../docs/assets/node.svg" alt="Node.js 26.15.1" /></a>
  <a href="../package.json"><img src="../docs/assets/pnpm.svg" alt="pnpm 12.30.1" /></a>
  <a href="../package.json"><img src="../docs/assets/wxt.svg" alt="WXT 0.21.5" /></a>
</p>

Клонируйте репозиторий и настройте mise по [инструкции на английском языке](CONTRIBUTING.md#prepare-a-checkout). В корне проекта выполните команды ниже.

```sh
mise run setup
mise run build
```

[Загрузите расширение](#установка) из `.output/chrome-mv3/`. ZIP находится в `.output/`.

## Лицензия

Проект распространяется по [лицензии MIT](../LICENSE).

> Проект не связан с Minecraft или Skindex.
