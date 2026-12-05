# 말씀채움 · Fill the Word (MVP)

성경책을 스크롤로 펼치고, 성경 구절의 빈칸을 직접 타이핑해 채우는 학습 프로토타입.
화면 언어가 곧 학습 방향입니다.

- **KO (한국어 사용자)**: 위에 영어 빈칸, 아래에 한글 본문
- **EN (영어 사용자)**: 위에 한글 빈칸, 아래에 영어 본문. 힌트는 짝이 되는 영어 단어와 로마자 발음

언어는 첫 화면 오른쪽 위와 학습 화면 머리글의 `KO · EN`으로 바꾸고, 선택은 브라우저에 기억됩니다.

- 화면 흐름·데이터·컴포넌트 설계: [docs/FLOW.md](docs/FLOW.md)
- 스택: Vite + React 19 + TypeScript + Tailwind CSS v4 + Framer Motion 12

## 실행

```bash
npm install
npm run dev      # http://localhost:5173  (같은 Wi-Fi의 휴대폰에서도 접속 가능)
npm run build    # 타입체크 + 프로덕션 빌드
```

## 등록된 본문

- **창세기 50장 · 시편 150편 · 잠언 31장 · 누가복음 24장 · 요한복음 21장** (6,937절 → 5,362페이지)
- 빈칸: 영어 17,800여 개, 한글 9,900여 개
- 영어: World English Bible (Public Domain) · 한글: 성경전서 개역한글판 (대한성서공회, Public Domain)
- 요한복음 1:1–10은 수작업 영어 빈칸이고, 나머지는 자동 선정입니다 (힌트 사전 811단어).
- 한글 빈칸은 사전의 `match`(개역한글 표현) 중 같은 절 영어 본문에 짝 단어가 있는 것만 고릅니다.
- 개역한글 원문은 바꾸지 않습니다. 빈칸은 `⟦표현|영어키⟧`로 감싸기만 하고, 표시할 때 기호만 걷어냅니다. 원문에 `[ ]`가 쓰인 절이 있어 다른 기호를 씁니다.
- 시편 72:20은 개역한글에서 19절에 합쳐져 있어, 영어도 19절에 붙였습니다.

## 학습 흐름

- **1장 단위**: 한 장을 펼치면 그 장의 아직 채우지 않은 첫 페이지부터. 장 끝에서 '장 마무리' → 다음 장
- **책 순서**: 한 책을 시작하면 1장부터 차례로. 책을 다 읽으면 '다음 책 순서'에 따라 다음 책으로 (마지막 책 다음은 처음 책)
  - 성경순: 창·시·잠·눅·요 (등록된 책을 성경 순서대로)
  - 추천순: 요·창·눅·시·잠 (`src/config.ts`의 `RECOMMENDED_BOOKS`, 등록된 책만 사용)
- **첫 화면**: 오른쪽 아래 모퉁이에 놓인 성경. 책갈피(엄지 색인)를 누르면 그 책의 마지막 장으로, 스크롤하거나 책·'이어서 읽기'를 누르면 이어 읽던 장으로 펼쳐짐
- **기록이 없을 때만 무작위**: '오늘의 말씀'으로 무작위 장이 펼쳐지고, 이후로는 그 장부터 차례로. 순서를 먼저 고르면 그 순서의 첫 책 1장부터
- **장 선택**: 학습 화면 제목(예: '요한복음 3장 ▾')을 누르면 책·장 목차 (완성한 장은 붉은 글씨, 금색 선은 진행도)
- 진행 상황은 브라우저(localStorage, `fill-the-word:progress:v3`)에 자동 저장됩니다. 이전 버전 기록은 맞힌 단어와 마지막 장을 이어받습니다.
- 로그인이 없어 기기나 브라우저를 바꾸면 기록이 이어지지 않습니다 (화면에도 안내).
- 완성 기록은 방향별로 따로 저장됩니다. 한글 빈칸 쪽은 키에 `@ko`가 붙습니다 (예: `john-3-16@ko`).

## 책 추가하기

1. `data/raw/web/{Book}.json` (midvash/bible-data 형식)을 넣는다. 개역한글은 `data/raw/krv/krv_holybible.jsonl`에 이미 성경 전권이 있음
2. `scripts/build-content.mjs`의 `BOOKS` 배열에 한 줄 추가 (예: `{ id: 'exodus', web: 'Exod', krv: 'EXO', en: 'Exodus', ko: '출애굽기', short: '출', canon: 2 }`). `canon`은 66권 중 순서로 책갈피 높이가 되고, `short`는 책갈피에 새겨지는 글자
3. 자주 나오는 새 단어는 `data/lexicon/en.ko.tsv`에 추가합니다. `match`에 개역한글 표현을 넣으면 한글 빈칸 후보도 됩니다.
   - UI 책 이름: `src/content/ui/*.json`의 `book.{id}`
   - 영어 책갈피 약자: `src/content/ui/en.json`의 `short.{id}`
4. `npm run content` → `src/content/` 재생성

수작업 빈칸은 `data/overrides/{book}.{chapter}.json`으로 지정합니다.

## 구조

```
data/raw/          원본 성경 데이터 (다운로드)
data/lexicon/      힌트 사전 원본 (tsv + 수작업 json)
data/overrides/    수작업 빈칸·페이지 묶음
scripts/           build-content.mjs → src/content 생성
src/content/       catalog.json(페이지 목록·난이도), bible/{book}/{chapter}/{en,ko}.json(지연 로딩), lexicon, ui
```

## 사이트 (GitHub Pages)

**https://henzyheoyey.github.io/fill-the-word/**

```bash
npm run deploy   # 빌드 → gh-pages 브랜치로 올림 (1~2분 뒤 반영)
```

빌드는 상대 경로(`base: './'`)라 하위 주소에서도 동작합니다.

## claude.ai 링크(아티팩트)로 올리기

```bash
npm run build:artifact   # → dist-artifact/ (상대 경로, 본문을 책·언어별 10개 파일로 묶음)
```

`dist-artifact/` 의 `index.html` 과 `assets/*` 를 그대로 올리면 됩니다.

- 첫 화면은 시안 2(확대형)가 기본입니다. 예전 시안 1은 `?preview=classic` 으로 볼 수 있습니다.
- 음성 읽기는 기기 음성(Web Speech API)을 씁니다. `?preview=novoice` 로 끌 수 있습니다.
- claude.ai 링크에서는 주소 뒤의 `?…` 가 전달되지 않습니다.
