# 🧩 Pixel Quiz

<p align="center"><img src="docs/images/demo.gif" alt="1×1 픽셀에서 원본까지 해상도가 올라가는 모자이크" width="360"></p>

**모자이크 퀴즈 게임입니다.** 1×1 픽셀로 뭉개진 이미지에서 시작해 해상도를 한 단계씩 올리며, 무엇인지 맞힙니다. 일찍 맞힐수록 점수가 높습니다.

▶ **플레이: https://akais24.github.io/pixel-quiz/**

- 이미지 폴더 하나가 주제 하나입니다. 파일 이름이 곧 정답이라서, 이미지만 넣으면 새 주제가 생깁니다.
- 서버 없이 동작하는 정적 사이트라서 GitHub Pages, Netlify, Cloudflare Pages 어디에나 올릴 수 있습니다.

## 화면

| 주제 고르기 | 플레이 | 결과 |
|---|---|---|
| ![주제 고르기 화면](docs/images/start.png) | ![플레이 화면](docs/images/play.png) | ![결과 화면](docs/images/result.png) |

- **주제 고르기**: 주제마다 이미지 한 장을 4×4 모자이크로 미리 보여 줍니다. 한 판의 문제 수(5 / 10 / 전체)를 고릅니다.
- **플레이**: 정답을 입력하고 Enter를 누릅니다. 틀려도 감점은 없고, 틀린 답이 입력칸 아래에 쌓입니다. 모르겠으면 "더 선명하게"를 누릅니다.
- **결과**: 문제마다 맞힌 단계와 오답 수를 돌아봅니다. 주제와 문제 수별 최고 점수는 브라우저에 저장됩니다.

## 규칙

해상도는 8단계로 올라가며, 맞힌 단계에 따라 점수를 받습니다.

| 단계 | 1px | 2px | 4px | 8px | 16px | 32px | 64px | 원본 | 포기 |
|---|---|---|---|---|---|---|---|---|---|
| 점수 | 100 | 80 | 60 | 40 | 25 | 15 | 10 | 5 | 0 |

N px은 이미지의 긴 변을 N칸으로 나눈다는 뜻입니다. 짧은 변은 비율에 맞춰 나눕니다.

## 데이터셋 추가하기

`datasets/` 아래에 폴더를 만들고 이미지를 넣으면 됩니다. 폴더 이름이 주제 이름으로 표시됩니다.

```
datasets/
├── 동물/
│   ├── 고양이,냥이,cat.jpg     → 정답: 고양이 (냥이, cat도 정답)
│   ├── 고양이#2.jpg            → 정답: 고양이 (# 뒤는 무시)
│   └── 기린.png                → 정답: 기린
└── 랜드마크/
    └── 에펠탑,eiffel tower.webp
```

| 규칙 | 예시 |
|---|---|
| 파일 이름(확장자 제외)이 정답입니다 | `기린.png` → 기린 |
| 쉼표(`,`)로 다른 정답을 나열합니다. 첫 번째가 화면에 표시되는 대표 정답입니다 | `고양이,냥이,cat.jpg` |
| `#` 뒤의 글자는 무시합니다. 같은 정답의 이미지를 여러 장 넣을 때 씁니다 | `고양이#2.jpg` |
| 지원 형식은 jpg, jpeg, png, webp, gif, avif입니다 | 움직이는 GIF는 첫 프레임만 사용합니다 |

정답을 비교할 때 띄어쓰기, 대소문자, 문장부호는 무시합니다. "에펠 탑!"과 "에펠탑"은 같은 답입니다.

이미지를 추가한 뒤 push하면 GitHub Pages에 자동으로 반영됩니다. 목록 파일(`datasets/index.json`)은 배포할 때 자동으로 만들어지므로 직접 고칠 필요가 없습니다.

## 로컬에서 실행하기

Node.js 22 이상과 Python 3이 필요합니다.

```bash
make run     # 목록 파일을 만들고 http://localhost:9000 을 엽니다
make stop    # 로컬 서버를 끕니다
make test    # 테스트를 실행합니다
```

`index.html`을 파일로 바로 열면 동작하지 않습니다. ES 모듈을 쓰기 때문에 `make run`처럼 웹 서버로 열어야 합니다.

## 배포하기

어느 호스팅이든 아래 두 가지만 설정하면 됩니다.

- 빌드 명령: `node scripts/build-index.mjs`
- 배포 폴더: 저장소 루트(`.`)

| 호스팅 | 설정 |
|---|---|
| GitHub Pages | 저장소 Settings → Pages → Source를 "GitHub Actions"로 둡니다. `main`에 push하면 `.github/workflows/pages.yml`이 배포합니다 |
| Netlify | Build command에 빌드 명령, Publish directory에 `.`을 입력합니다 |
| Cloudflare Pages | Build command에 빌드 명령, Build output directory에 `/`를 입력합니다 |

앱 안의 경로가 모두 상대 경로라서 `/pixel-quiz/` 같은 하위 경로에서도, 도메인 루트에서도 그대로 동작합니다.

## README 이미지와 샘플 다시 만들기

README의 GIF와 스크린샷, `datasets/샘플/`의 이미지는 모두 스크립트로 만들었습니다. 화면을 바꾼 뒤에는 다시 만들어 주세요.

```bash
make run
cd tools
npm install
npx playwright install chromium
npm run readme-images   # docs/images/ 의 GIF와 스크린샷
npm run samples         # datasets/샘플/ 의 이미지
```

- Playwright가 내려받은 Chromium이 실행되지 않는 환경에서는 `CHROMIUM_PATH`에 다른 Chromium 실행 파일 경로를 지정합니다.
- 이모지가 네모로 나오면 이모지 글꼴(예: Noto Color Emoji)을 설치하거나 `FONTCONFIG_FILE`로 지정합니다.

샘플 이미지는 Canvas로 직접 그린 도형이므로 자유롭게 사용해도 됩니다.
