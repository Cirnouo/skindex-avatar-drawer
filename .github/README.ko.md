<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="../public/icons/icon-128.png" alt="Skindex 아바타 그리기 도우미" width="88" height="88" /></a>
  <h1>Skindex 아바타 그리기 도우미</h1>
  <p><b>클릭 한 번으로 Minecraft 스킨의 얼굴을 <a href="https://www.minecraftskins.com/avatar-maker/">Skindex Avatar Maker</a> 캔버스에 그려 보세요</b></p>
  <p><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <b>한국어</b> · <a href="README.ru.md">Русский</a></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/v/release/Cirnouo/skindex-avatar-drawer?label=Release&amp;color=2EA44F" alt="최신 안정 버전" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/downloads/Cirnouo/skindex-avatar-drawer/total?label=Downloads&amp;color=168AF5" alt="GitHub 릴리스 파일 총 다운로드 수" /></a>
    <a href="https://codecov.io/gh/Cirnouo/skindex-avatar-drawer"><img src="https://img.shields.io/codecov/c/github/Cirnouo/skindex-avatar-drawer/main?logo=codecov&amp;logoColor=F01F7A" alt="라인 커버리지" title="Codecov · 라인 커버리지" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://img.shields.io/github/actions/workflow/status/Cirnouo/skindex-avatar-drawer/ci.yml?branch=main&amp;event=push&amp;label=CI&amp;logo=github&amp;logoColor=959da5" alt="main 브랜치 CI 상태" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml?query=branch%3Amain+event%3Apush"><img src="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml/badge.svg?branch=main&amp;event=push" alt="main 브랜치 CodeQL 상태" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/badge/License-MIT-655783" alt="MIT 라이선스" /></a>
  </p>
  <a href="../docs/assets/ko/hero-light.webp#gh-light-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/ko/hero-narrow-light.webp#gh-light-mode-only" />
      <img src="../docs/assets/ko/hero-light.webp#gh-light-mode-only" width="100%" alt="밝은 테마와 어두운 테마의 팝업에서 서로 다른 스킨의 얼굴을 미리 보는 모습" />
    </picture>
  </a>
  <a href="../docs/assets/ko/hero-dark.webp#gh-dark-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="../docs/assets/ko/hero-narrow-dark.webp#gh-dark-mode-only" />
      <img src="../docs/assets/ko/hero-dark.webp#gh-dark-mode-only" width="100%" alt="밝은 테마와 어두운 테마의 팝업에서 서로 다른 스킨의 얼굴을 미리 보는 모습" />
    </picture>
  </a>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip"><img src="../docs/assets/ko/install-chrome.svg" alt="Chrome · 다운로드 chromium.zip" width="248" /></a>
    <a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb"><img src="../docs/assets/ko/install-edge.svg" alt="Microsoft Edge · 스토어에서 설치" width="248" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip"><img src="../docs/assets/ko/install-firefox.svg" alt="Firefox · 다운로드 firefox.zip" width="248" /></a>
  </p>
  <p><a href="#사용-방법">사용 방법</a> · <a href="../docs/user-guide/README.md">사용자 가이드(영어)</a> · <a href="#소스에서-빌드">소스에서 빌드</a></p>
</div>

## 주요 기능

- **미리 보기**  Minecraft 스킨을 선택하거나 끌어다 놓으면 8×8 아바타가 표시됩니다. 얼굴을 클릭하면 다른 스킨으로 바꿀 수 있습니다.
- **한 번에 그리기**  직접 색상을 골라 64칸을 하나씩 칠할 필요가 없습니다. 그린 뒤에도 편집기에서 수정할 수 있습니다.
- **PNG 다운로드**  미리 본 아바타를 정사각형 PNG로 저장해 프로필 사진으로 사용할 수 있습니다. 확대해도 픽셀 경계와 투명한 부분이 유지됩니다.
- **지원 언어**  한국어, 简体中文, 繁體中文, English, 日本語, Русский를 지원합니다.

<a name="chrome에-설치하기"></a>

## 설치

수동으로 설치하려면 브라우저에 맞는 ZIP 파일을 풀거나 [소스에서 빌드](#소스에서-빌드)하세요. `manifest.json`이 있는 폴더는 그대로 두세요.

<table>
  <thead>
    <tr><th align="left">브라우저</th><th align="left">확장 스토어</th><th align="left">직접 다운로드</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><a name="install-chrome"></a><b>Chrome</b> 148+</td>
      <td>미등록</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-edge"></a><b>Microsoft Edge</b> 148+</td>
      <td><a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb">Microsoft Edge Add-ons</a></td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-firefox"></a><b>Firefox</b> 140+</td>
      <td>미등록</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip" title="skindex-avatar-drawer-v0.1.3-firefox.zip">firefox.zip</a></td>
    </tr>
  </tbody>
</table>

Firefox를 다시 시작하면 임시 부가 기능이 제거됩니다.

## 사용 방법

<table>
  <thead>
    <tr><th width="33%">편집기 열기</th><th width="33%">스킨 선택</th><th width="33%">미리 보기</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">Skindex에 로그인하고 <a href="https://www.minecraftskins.com/avatar-maker/">Avatar Maker</a>를 여세요. 다른 페이지에서는 팝업의 링크로 이동할 수 있습니다.</td>
      <td valign="top"><b>스킨 선택</b>을 클릭하거나 5 MiB 이하의 64×64 정적 PNG 스킨을 끌어다 놓으세요.</td>
      <td valign="top">선택한 스킨의 8×8 아바타가 팝업에 표시됩니다.</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/open-light.webp#gh-light-mode-only"><img src="../docs/assets/open-light.webp#gh-light-mode-only" alt="Skindex 편집기를 재현한 화면과 빈 캔버스" width="100%" /></a><a href="../docs/assets/open-dark.webp#gh-dark-mode-only"><img src="../docs/assets/open-dark.webp#gh-dark-mode-only" alt="Skindex 편집기를 재현한 화면과 빈 캔버스" width="100%" /></a><br /><a href="../docs/assets/ko/link-light.webp#gh-light-mode-only"><img src="../docs/assets/ko/link-light.webp#gh-light-mode-only" alt="다른 페이지에서 표시되는 편집기 링크" width="100%" /></a><a href="../docs/assets/ko/link-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ko/link-dark.webp#gh-dark-mode-only" alt="다른 페이지에서 표시되는 편집기 링크" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ko/drop-light.webp#gh-light-mode-only" title="클릭하여 놓을 위치 보기"><img src="../docs/assets/ko/choose-light.webp#gh-light-mode-only" alt="스킨 전개도를 팝업으로 끌어오는 모습입니다. 클릭하면 놓을 위치가 보입니다." width="100%" /></a><a href="../docs/assets/ko/drop-dark.webp#gh-dark-mode-only" title="클릭하여 놓을 위치 보기"><img src="../docs/assets/ko/choose-dark.webp#gh-dark-mode-only" alt="스킨 전개도를 팝업으로 끌어오는 모습입니다. 클릭하면 놓을 위치가 보입니다." width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ko/preview-light.webp#gh-light-mode-only"><img src="../docs/assets/ko/preview-light.webp#gh-light-mode-only" alt="팝업에 표시된 8×8 아바타 미리 보기" width="100%" /></a><a href="../docs/assets/ko/preview-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ko/preview-dark.webp#gh-dark-mode-only" alt="팝업에 표시된 8×8 아바타 미리 보기" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<table>
  <thead>
    <tr><th width="33%">PNG 다운로드(선택)</th><th width="33%">캔버스에 그리기</th><th width="33%">웹페이지에서 저장</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">아바타 오른쪽의 스킨 변경 버튼 위에 있는 다운로드 아이콘을 누르세요. 기본 크기를 선택하거나 <b>직접 입력</b>을 눌러 한 변의 길이를 8의 배수로 입력한 뒤 <b>PNG 다운로드</b>를 누르세요. 캔버스는 그대로 유지됩니다.</td>
      <td valign="top"><b>캔버스에 그리기</b>를 클릭하면 미리 본 아바타가 캔버스에 그려집니다.</td>
      <td valign="top">공간이 충분하면 저장 안내가 잠시 표시됩니다. 필요한 부분을 수정한 뒤 웹페이지에서 <b>Save</b>를 직접 클릭하세요.</td>
    </tr>
    <tr>
      <td align="center"><a href="../docs/assets/ko/download-light.webp#gh-light-mode-only"><img src="../docs/assets/ko/download-light.webp#gh-light-mode-only" alt="기본 크기와 사용자 지정 크기 조절 버튼이 있는 다운로드 창" width="100%" /></a><a href="../docs/assets/ko/download-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ko/download-dark.webp#gh-dark-mode-only" alt="기본 크기와 사용자 지정 크기 조절 버튼이 있는 다운로드 창" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ko/draw-light.webp#gh-light-mode-only"><img src="../docs/assets/ko/draw-light.webp#gh-light-mode-only" alt="그리기 완료 팝업과 같은 얼굴이 그려진 모의 편집기 캔버스" width="100%" /></a><a href="../docs/assets/ko/draw-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ko/draw-dark.webp#gh-dark-mode-only" alt="그리기 완료 팝업과 같은 얼굴이 그려진 모의 편집기 캔버스" width="100%" /></a></td>
      <td align="center"><a href="../docs/assets/ko/save-light.webp#gh-light-mode-only"><img src="../docs/assets/ko/save-light.webp#gh-light-mode-only" alt="그린 아바타와 Save 버튼 위에 표시된 저장 안내" width="100%" /></a><a href="../docs/assets/ko/save-dark.webp#gh-dark-mode-only"><img src="../docs/assets/ko/save-dark.webp#gh-dark-mode-only" alt="그린 아바타와 Save 버튼 위에 표시된 저장 안내" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<sub>이미지는 Skindex 편집기를 재현한 화면입니다. 캔버스의 아바타는 확장 프로그램이 실제로 그린 결과입니다.</sub>

## 참고 문서

[사용자 가이드(영어)](../docs/user-guide/README.md) · [문제 해결(영어)](../docs/user-guide/README.md#recover-from-a-problem) · [지원(영어)](SUPPORT.md) · [개인정보 보호 및 권한(영어)](../docs/policies/security-and-privacy.md) · [변경 내역(영어)](../CHANGELOG.md)

## 소스에서 빌드

<p>
  <a href="../docs/specs/build-and-release.md"><img src="https://img.shields.io/badge/WebExtension-MV3-FF832B" alt="WebExtension · MV3" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/Node.js-26.15.1-5FA04E?logo=nodedotjs&amp;logoColor=87E475" alt="Node.js 26.15.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/badge/pnpm-12.30.1-168AF5?logo=pnpm&amp;logoColor=73CDFF" alt="pnpm 12.30.1" /></a>
  <a href="../package.json"><img src="https://img.shields.io/github/package-json/dependency-version/Cirnouo/skindex-avatar-drawer/dev/wxt?label=WXT&amp;color=04BE82&amp;logo=wxt&amp;logoColor=54F3B6" alt="WXT" /></a>
  <a href="https://mise.jdx.dev"><img src="https://mise-versions.jdx.dev/badge.svg" alt="mise" /></a>
</p>

저장소를 복제하고 [설정 가이드(영어)](CONTRIBUTING.md#prepare-a-checkout)에 따라 mise를 준비한 뒤 저장소 루트에서 실행하세요.

```sh
mise run setup
mise run build
```

검증된 ZIP 파일 세 개와 각 폴더는 `.output/`에 있습니다. 브라우저에 맞는 폴더를 불러오세요.

<details>
<summary>브라우저별 빌드 및 검증</summary>

```sh
mise run build:chrome   # .output/chrome-mv3/
mise run build:edge     # .output/edge-mv3/
mise run build:firefox  # .output/firefox-mv3/
```

`mise run verify:package`로 기존 패키지 세 개를 다시 빌드하지 않고 확인할 수 있습니다.

</details>

## 라이선스

[MIT](../LICENSE)
