# 구조와 검증 절차

[모듈별 역할과 저장 과정](DEVELOPMENT.md) · [데이터 형식](DATA_SCHEMA.md) · [설계 결정](DECISIONS.md)

## 실행 경로

1. 시작할 때 `index.js`, `src/selection.js`, `src/storage/server-files.js`를 불러온다. 채팅 선택 토글을 위해 일반 설정 파일을 한 번 조회한다. 단어장과 프리셋은 열지 않는다. 선택 토글을 끄면 선택 이벤트 감지를 해제한다.
2. 창을 열 때마다 `src/preferences.js`에서 전용 설정과 프리셋을 서버에서 다시 읽고 `src/app.js`가 Shadow DOM과 저장소, 취소 신호를 준비한다. 선택한 원문이 있으면 분석 확인창을, 없으면 단어장 목록을 불러온다.
3. `src/analysis/lookup.js`는 분석 버튼을 눌렀을 때만 모델에 요청한다. `results.js`는 해당 표제어의 기존 뜻을 확인한다. 서버 파일을 읽지 못하면 분석 결과를 유지한 채 파일만 다시 읽는다.
4. `src/storage/notebook.js`는 read, write, retire 함수를 제공하는 저장소를 받는다. 실제 서버에서는 `server-files.js`를, 체험판에서는 예시 저장소를 연결한다.
5. `src/library/list.js`는 전체 목록을 30개씩 표시한다. 단어 편집·일괄 편집·복습·내보내기는 각각 해당 동작을 선택할 때 불러온다.

## 모듈 의존 관계

- `domain/`은 같은 폴더의 규칙만 참조한다. `storage/`와 `ui/`는 각자 내부 모듈과 `domain/`만 참조한다. 데이터 검증이나 복습 계산은 브라우저 없이도 실행할 수 있다.
- 화면은 `app.js`가 전달하는 창별 객체를 통해 저장소와 화면 전환 함수를 사용한다. 모듈을 읽는 시점에 화면을 만들거나 파일을 요청하지 않는다.
- 새 기능을 연결하면 `npm test`로 순환 참조, 연결되지 않은 모듈, 초기 로딩 범위, 의존 방향을 검사한다.

## 로컬 검증

Node.js 24와 Git을 권장한다. 기본 테스트와 체험판 빌드는 외부 패키지 설치 없이 실행된다.

```sh
npm test
npm run build
```

- `tests/core.test.mjs`는 의미 단위, 중복, 난이도, 백업, 카드 일정, 파일 쓰기 충돌과 5,000건 부분 조회를 확인한다.
- `tests/repository.test.mjs`는 확장 모듈 연결, 초기 로딩 범위, 문서 링크와 버전을 확인한다.
- `tools/build.mjs`는 `tools/modules.mjs`로 진입 파일과 `src/` 아래의 모든 JS 파일을 찾아 상대 경로를 해석한 뒤 체험판에 넣는다. 단순한 이름 기반 import·export를 전제로 한다. 모듈 구문을 바꾸면 체험판도 함께 검사한다.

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

`npm run pack:extension`은 Git 저장소에서 현재 HEAD의 실행 파일과 설치 문서만 골라 `dist/word-galpi-버전.zip`을 만든다. 작업 트리에만 있는 편집 내용은 포함하지 않으므로 테스트 후 커밋한다. 소스 ZIP만 있다면 Git 이력을 포함하는 저장소에서 패키징한다.

[GitHub Actions](https://github.com/tong-KKang/word-galpi/actions/workflows/check.yml)는 `main` 또는 `v*` 태그 푸시, 풀 리퀘스트, 수동 실행 시 기본 테스트, 체험판 빌드와 설치 ZIP 생성을 수행한다. `word-galpi-build`에 설치 ZIP과 체험판을 7일간 보관한다. [실행 결과 다운로드 방법](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)을 참고한다. UI 검사는 로컬에서 따로 실행한다. 자동으로 릴리스를 게시하거나 다른 저장소로 푸시하는 단계는 없다.
