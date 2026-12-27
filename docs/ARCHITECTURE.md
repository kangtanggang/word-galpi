# 구조와 검증 절차

[모듈별 역할과 저장 과정](../DEVELOPMENT.md) · [데이터 형식](DATA_SCHEMA.md) · [설계 결정](DECISIONS.md)

## 실행 경로

1. 채팅에서는 `index.js`와 `selection.js`가 메뉴와 선택 표시를 담당한다. 선택 토글이 꺼지면 이벤트 감지를 해제한다.
2. 열기 요청이 오면 `app.js`를 동적으로 불러온다. Shadow DOM 안에서 확인창, 설정, 결과 또는 단어장을 표시한다.
3. `analyze.js`는 지원 프로필을 읽고 단일 요청을 구성한다. AI 응답의 실제 원문과 선택 표현을 검사한다. 저장소 접근 실패 시 결과를 유지한 채 파일만 다시 읽을 수 있다.
4. `store.js`의 notebook은 read, write, retire 어댑터를 받는다. 분석 시 색인과 필요한 묶음, 단어장 전체를 열 때 모든 묶음을 읽는다. 전체 표시 목록은 30개 단위다.
5. 복습은 `review.js`, 가져오기와 내보내기는 `transfer.js`로 분리했다. 설정과 목록은 별도의 진입점에 연결한다.

## 로컬 검증

Node.js 24와 Git을 권장한다. 기본 테스트와 체험판 빌드는 외부 패키지 설치 없이 실행된다.

```sh
npm test
npm run build
```

- `tests/core.test.mjs`는 의미 단위, 중복, 난이도, 백업, 카드 일정, 파일 쓰기 충돌과 5,000건 부분 조회를 확인한다.
- `tests/repository.test.mjs`는 확장 모듈 연결, 초기 로딩 범위, 문서 링크와 버전을 확인한다.
- `tools/build.mjs`는 루트의 JS 파일을 체험판에 넣는다. 단순한 이름 기반 import·export를 전제로 한다. 모듈 구문을 바꾸면 체험판도 함께 검사한다.

### 브라우저 테스트

개발용으로 Playwright가 설치된 경우 `npm run test:ui`를 실행한다. Windows에서 기본 브라우저는 Edge이며 그 외에는 Playwright Chromium을 사용한다. 새 개발 환경에 필요한 경우에만 아래 명령을 사용한다.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:ui
```

Windows에서 Edge가 설치되어 있다면 Chromium 설치를 생략할 수 있다. 플랫폼에서 npm과 터미널이 서로 다른 Node를 가리킬 때는 같은 터미널에서 `node tools/build.mjs`와 `node tests/check.cjs`를 차례로 실행한다. 로컬 개발 도구 경로는 커밋하지 않는다. 결과 화면은 `dist/screenshots/`에 저장된다.

### 실제 환경에서 별도로 확인할 사항

- 실리태번의 지원 프로필 목록, 응답 형식, 전송 전 원문 확인, 선택 취소 시 요청이 없는지 검사한다.
- 가상의 채팅으로 모바일 선택 핸들과 다른 번역 확장 화면의 충돌을 확인한다.
- 두 번째 기기에서는 첫 기기의 저장이 완료된 후 갈피 창을 다시 열어 같은 계정의 태그, 예문, 복습 날짜를 확인한다.
- 백업 후 복원, 중복 건너뛰기, 별도의 Anki 테스트 덱에 TSV 열을 연결하는 과정을 점검한다.

## 배포 준비

`npm run pack:extension`은 Git 저장소에서 현재 HEAD의 실행 파일과 설치 문서만 골라 `dist/Galpi-SillyTavern-버전.zip`을 만든다. 작업 트리에만 있는 편집 내용은 포함하지 않으므로 테스트 후 커밋한다. 소스 ZIP만 있다면 Git 이력을 포함하는 저장소에서 패키징한다.

GitHub Actions의 `.github/workflows/check.yml`은 기본 테스트, 체험판 빌드, 설치 ZIP 생성을 수행하도록 구성했다. UI 검사는 로컬에서 별도로 실행한다. 자동으로 릴리스를 게시하거나 다른 저장소로 푸시하는 단계는 없다.
