# 갈피 1.17.0 개발 안내

[기능과 화면](SPEC.md) · [데이터 명세](DATA_SCHEMA.md) · [작업 지침](../AGENTS.md)

## 모듈과 확장 지점

| 위치 | 맡은 일 |
|---|---|
| `index.js`, `src/selection.js` | 메뉴와 토글, 원문 선택 감지 및 현재 메시지의 범위 추출 |
| `src/app.js` | 창 열기와 닫기, 화면 전환, 작업 중복 방지, 설정과 저장소 연결 |
| `src/preferences.js` | 이전 설정 복사, 설정·프리셋 파일 검증, 변경 감지와 저장 확인 |
| `src/domain/` | 언어와 기본값(language), 품사 표시와 필터 분류(grammar), 중국어 표기 대조(chinese, chinese-forms), 표제어 정규화(text), 문단 매칭(align, parallel), 선택 범위와 구성 어휘 판별(units), 예문 가장자리의 짝 없는 인용부호 정리와 대사 문장 경계 판별(quotation), 범위별 검색과 예문 묶기(search), 태그 범위·호환과 일괄 편집 상태(tags), 분류별 태그 조합과 정렬(filters), 언어별 글꼴 선택지와 대체 목록(fonts), 테마 목록(themes), 단어·뜻·예문 검증과 추가(words), 카드 생성과 복습 간격 계산(cards), 복습 대상 분류와 회차 구성(study) |
| `src/analysis/` | 분석 확인창(lookup), 번역문에서 원문 찾기(translation), 프로필 목록(profiles), 프롬프트·모델 호출·응답 검사(model), 분석 결과와 선택 저장(results), 항목별 저장 선택과 기존 뜻 처리(save-options), 최근 성공 결과 한 건의 메모리 보관(recent) |
| `src/prompts/` | 편집 가능한 지침과 개정 번호(defaults), 학습 항목(learning), 문맥 중심 지침과 선택 가능한 목록(context), 프리셋 복제와 파일 변환(presets), 설정 탭 편집기(editor) |
| `src/storage/` | 색인과 묶음의 읽기·쓰기 및 충돌 검사(notebook), 실리태번 파일 API와 압축 처리(server-files) |
| `src/library/` | 목록과 검색(list), 언어별 필터와 정렬 제어(filters), 검색창·강조와 예문 표시(search-view), 상세 열람(detail), 한 단어 편집(edit), 태그 선택과 제거(tag-editor), 뜻별 상세 항목 편집과 삭제 확인(detail-editor), 공통 태그 일괄 편집(bulk-tags), 태그 관리와 카드 일괄 편집(bulk) |
| `src/transfer/` | 백업 변환과 Anki TSV 생성(formats), 파일 선택과 다운로드 화면(screen) |
| `src/ui/` | 공통 화면 요소와 텍스트 이스케이프(view), 공통 스타일과 모눈 노트(theme), 줄 공책(lined), 단어 카드(card), 밤(night), 자체 글꼴 등록(fonts) |
| `fonts/` | 자체 글꼴과 라이선스 전문. [출처와 추가 기준](FONTS.md) |
| `src/settings.js`, `src/review.js` | 언어별 설정 화면, 복습 진행과 자가 평가 |

중국어 대조표는 Windows의 zh-CN 간체 변환으로 U+4E00~U+9FFF에서 표기가 달라지는 2,563쌍을 뽑은 것입니다. 별도 서버를 호출하지 않습니다. 뜻별로 받은 다른 표기를 우선합니다. 대조표는 글자 단위이므로 원문 표제어나 예문을 덮어쓰는 데 사용하지 않습니다.

새 분석 필드는 `src/domain/language.js`의 필드 정의와 `src/analysis/model.js`의 응답 규칙을 함께 변경합니다. 예문에만 귀속될 값은 examples, 의미별 정보는 senses, 자동 태그는 뜻에, 공통 태그는 표제어에 둡니다. 필터로 좁힌 뜻은 화면·복습 대상·TSV에만 사용하며 저장과 JSON 백업에는 온전한 단어를 전달합니다. 변경 후 galpi-v1·galpi-v2 백업 호환과 선택 저장 동작을 검사합니다.

기본 지침의 내용을 수정할 때 해당 항목의 `revision`을 올립니다. 출력 구조와 필수 규칙은 `src/analysis/model.js`에서 관리합니다. 두 미리보기와 실제 호출은 동일한 `buildPrompt`를 사용합니다.

## 실행 경로와 성능

1. 시작할 때 `index.js`, `src/selection.js`, `src/storage/server-files.js`만 불러옵니다. 선택 토글을 확인하려고 일반 설정 파일을 한 번 읽습니다. 토글을 끄면 선택 이벤트 감지를 해제합니다.
2. 창을 열 때마다 `src/preferences.js`가 두 설정 파일을 다시 읽고 `src/app.js`가 Shadow DOM, 저장소와 취소 신호를 준비합니다. 원문을 선택했으면 분석 확인창을 열고, 메뉴에서 시작하면 단어장을 엽니다.
3. `src/analysis/lookup.js`는 분석 버튼을 눌렀을 때 요청을 시작합니다. `failures.js`는 오류 분류와 재시도를, `feedback.js`는 갈피 안내와 실리태번 알림을 담당합니다. 자동 재시도 기본값은 0회이며 요청 단위로 취소합니다. 결과 화면에서는 색인과 기존 표제어가 있는 묶음만 조회합니다. 조회 실패 시 결과를 유지하고 파일 읽기만 다시 시도합니다. 최근 분석은 응답을 검증한 후에만 교체합니다. 다시 열 때 현재 단어장의 저장 위치를 대조하고, 저장이 성공한 표현의 체크만 해제합니다.
4. 전체 목록은 통합 검색과 태그 집계를 위해 모든 묶음을 한 번에 최대 4개씩 읽습니다. 목록에서 검색한 범위의 문자열만 뜻별로 정규화해 메모리에 둡니다. 예문은 페이지를 나누기 전에 같은 원문을 묶습니다. 한 페이지에 30개를 표시합니다. 편집·일괄 편집·복습·내보내기 모듈은 필요한 화면에서 불러옵니다. 복습과 내보내기는 모델을 호출하지 않습니다.

원문 찾기를 열거나 원문 선택 시 같은 메시지에 한국어가 있는 경우에만 문단 매칭 모듈을 불러옵니다. 원문 분석의 exampleGuide는 예문 발췌를 위한 참고 자료입니다. translated는 한국어에서 시작하는 원문 찾기에만 사용합니다. 선택한 메시지만 읽고 같은 확인창에서 대응 결과를 재사용합니다. 원문 펼치기 1.2.1의 문단·줄 매칭 방식을 갈피에 적용했으며 별도 설치나 연동은 필요 없습니다. 각 텍스트에서 10만 자 또는 비어 있지 않은 2천 줄을 넘기면 자동 추출 대상에서 제외합니다. 선택한 구간에서 순서대로 대응할 수 없고 매칭 표가 16,000칸을 초과하면 직접 입력으로 전환합니다.

### 의존 관계

- `domain/`은 해당 폴더의 모듈만 참조합니다. `storage/`와 `ui/`는 각각 자기 폴더와 `domain/`만 참조합니다.
- 화면은 `app.js`가 전달하는 창별 객체로 저장소와 화면 전환 함수를 사용합니다. 기능 모듈을 가져오는 순간에 화면을 만들거나 파일을 요청하지 않습니다.
- `src/storage/notebook.js`는 `read`, `write`, `retire`를 호출합니다. 실리태번에서는 `server-files.js`, 체험판과 테스트에서는 별도 저장소를 연결합니다.

## 저장과 충돌 처리

필드와 파일 형식, 이전 조건은 [데이터 명세](DATA_SCHEMA.md)를 기준으로 합니다.

- 설정을 저장하기 전에 창을 열 때 읽은 값과 서버의 현재 값을 대조합니다. 변경한 파일만 업로드하고 다시 읽어 확인합니다. 두 파일을 함께 바꿀 때는 프리셋을 먼저 저장하고, 두 번째 쓰기가 실패하면 부분 저장을 알립니다.
- 단어장과 복습 기록은 변경한 묶음을 새 파일로 쓰고 색인 교체를 확인한 뒤 해당 이전 묶음만 정리합니다. 저장이 중단되면 참조되지 않는 파일이 남을 수 있습니다.
- 파일 API는 여러 요청을 하나의 트랜잭션으로 묶지 않습니다. 쓰기 전후 검증으로도 동시 저장과 동기화 전의 변경을 모두 감지할 수 없습니다.

## 로컬 검증

Node.js 24와 Git을 권장합니다. 저장소 루트에서 다음 명령을 실행합니다. 기본 테스트와 체험판 빌드는 추가 패키지 없이 동작합니다.

```sh
npm test
npm run build
```

- `tests/core.test.mjs`는 언어 감지, 요청·응답 범위, 설정 이전, 중복, 복습 일정, 백업, 충돌 처리와 5,000개 표제어의 부분 조회·변경을 검사합니다.
- `tests/translation.test.mjs`는 번역문과 원문 매칭, 자동 매칭 중단, 전송 범위, 응답 검증과 구성 어휘를 검사합니다.
- `tests/repository.test.mjs`는 모듈 의존 방향, 순환 참조, 초기 로딩 범위, 문서 링크와 제품 버전을 검사합니다.
- `tools/build.mjs`는 `tools/modules.mjs`를 통해 진입 파일과 `src/`의 모듈을 `dist/word-galpi-demo.html`로 묶습니다. 지원하는 import·export 구문을 변경하면 체험판도 확인합니다.

### 브라우저 테스트

개발 환경에 Playwright가 있으면 `npm run test:ui`를 실행합니다. 처음 준비할 때는 아래 명령을 사용합니다. Windows에서 Edge가 설치되어 있으면 Chromium 설치를 생략할 수 있습니다.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:ui
```

가상 데이터로 PC·모바일 화면, 세 언어 예시, 중복 처리, 태그, 복습, JSON과 Anki 내보내기, 모의 SillyTavern의 프로필과 사용자 파일 요청을 확인합니다. 결과 화면은 `dist/screenshots/`에 저장됩니다. 빌드 후 `node tests/check.cjs desktop`, `mobile`, `host`로 나눠 동시에 실행할 수도 있습니다. npm과 터미널의 Node가 다르면 같은 터미널에서 `node tools/build.mjs`와 `node tests/check.cjs`를 차례로 실행합니다.

### 실제 환경에서 확인할 사항

- 가상 문장으로 프로필 목록, 전송 범위, 선택 취소 시 요청 여부와 모델 응답을 확인합니다. 실제 호출에는 과금과 외부 전송 가능성이 있습니다.
- 모바일 선택 핸들, 다른 번역 확장과의 공존, 긴 문장과 터치 동작은 [화면 검증 기준](SPEC.md)을 따릅니다.
- 한 기기에서 저장한 뒤 다른 기기에서 창을 다시 열고 태그, 예문, 복습 일정과 설정을 비교합니다.
- 백업 복원, 중복 건너뛰기와 Anki 테스트 덱의 TSV 필드 연결을 확인합니다.

## 버전 관리 기준

제품 버전은 `manifest.json`의 `version`을 기준으로 합니다. `주 버전.부 버전.수정 버전` 순서로 표기합니다. 한 번에 여러 변경을 내보낼 때는 가장 큰 변경을 기준으로 한 번만 올리고, 그보다 오른쪽 숫자는 0으로 초기화합니다.

| 변경 내용 | 올릴 자리 | 예시 |
|---|---|---|
| 기존 기능의 오류 수정이나 작은 동작 개선 | 수정 버전 | 1.1.0 → 1.1.1 |
| 기존 사용 방식과 호환되는 기능 추가 | 부 버전 | 1.1.0 → 1.2.0 |
| 기존 데이터나 사용 방식과 호환되지 않는 변경 | 주 버전 | 1.1.0 → 2.0.0 |
| 문서·테스트 수정이나 사용자 동작이 같은 내부 정리 | 유지 | 1.1.0 유지 |

제품 버전, 단어장·설정의 저장 형식, 프롬프트 항목별 `revision`은 각각 관리합니다. 제품 버전만 올릴 때는 저장 형식과 프롬프트 개정 번호를 유지합니다.

### 버전을 올릴 때

1. 직전 버전 태그 이후의 변경을 확인하고 `manifest.json`과 `docs/CHANGELOG.md`를 갱신합니다. 이전 버전의 기록은 보존합니다.
2. 현재 버전을 표시하는 문서와 설치 ZIP 이름 예시를 맞춥니다. 사용자에게 필요한 절차는 [사용법](USAGE.md)에, 버전별 차이와 이전 시 주의점은 [변경 이력](CHANGELOG.md)에 적습니다.
3. 테스트와 체험판 빌드를 확인하고 커밋합니다. 제목은 한 줄로 짧게 쓰고 세부 변경과 검증 결과는 본문에 적습니다.
4. 커밋된 소스로 설치 ZIP을 만들고 파일명과 내부 `manifest.json`의 버전을 대조합니다. 그 커밋에 `v`와 제품 버전을 합친 태그를 붙입니다.

## 설치용 main 갱신

1. 개발용 저장소는 `git clone --branch dev https://github.com/kangtanggang/word-galpi.git`으로 받습니다. 로컬 main이 없으면 `git branch --track main origin/main`으로 연결합니다.
2. 원격과 로컬 차이를 확인하고 dev에서 개발과 검증을 완료해 커밋합니다. 버전 태그는 검증한 dev 커밋에 붙입니다.
3. 배포할 때 dev에서 `npm run stage:main`을 실행합니다. 테스트를 통과하면 도구가 dev의 .gitignore, manifest.json, index.js, src, fonts와 글꼴 라이선스로 로컬 main에 새 커밋을 만듭니다. 내용이 같으면 건너뜁니다. 두 브랜치에 같은 .gitignore를 두어 로컬 도구 설정, 백업과 빌드 결과를 제외합니다.
4. `git diff --exit-code dev main -- .gitignore manifest.json index.js src fonts`와 `git ls-tree --name-only main`으로 확인합니다. dev 전체를 main에 병합하지 않습니다. 원격 게시를 요청받은 경우에만 범위에 맞게 푸시합니다. dev에 머문 채 `git push --atomic -u origin dev main`으로 두 브랜치를 함께 게시할 수 있습니다.

## 설치 ZIP과 공개 저장소

`npm run pack:extension`은 커밋된 HEAD에서 실행 파일, 글꼴과 라이선스, 사용법·변경 이력·로드맵을 골라 `dist/word-galpi-1.17.0.zip`을 만듭니다. 작업 중인 변경은 포함하지 않습니다. Git 이력이 없는 소스 ZIP으로는 패키징할 수 없습니다.

- 개발 기준은 [공개 저장소](https://github.com/kangtanggang/word-galpi)의 `dev`입니다. 작업 전 원격과 로컬 차이를 확인하고 기존 변경을 보존합니다. 이슈·커밋·첨부 파일에 실제 채팅, 이메일, 키, 프로필과 사용자 백업을 넣지 않습니다.
- 커밋은 프로젝트 명의로 기록합니다. 기존 버전 태그는 유지합니다. 브랜치와 태그의 원격 푸시, GitHub Release 게시는 명시적으로 요청받은 범위에서만 진행합니다.
- [GitHub Actions](https://github.com/kangtanggang/word-galpi/actions/workflows/check.yml)는 `dev`와 `v*` 태그 푸시, `dev` 대상 풀 리퀘스트에서 기본 테스트·체험판 빌드·패키징을 수행합니다. 설치 ZIP과 체험판은 `word-galpi-build`에 7일간 보관합니다. 브라우저 검사는 로컬에서 수행합니다. 릴리스는 자동 게시되지 않습니다.
- `package.json`의 `"private": true`는 [npm 패키지 게시를 막는 설정](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#private)입니다. GitHub 공개 범위와는 별개입니다.

## 연동 자료

- [SillyTavern UI 확장과 Files API](https://docs.sillytavern.app/for-contributors/writing-extensions/#files)
- [연결 관리자 요청 서비스](https://github.com/SillyTavern/SillyTavern/blob/release/public/scripts/extensions/shared.js)
- [사용자 파일 저장 API](https://github.com/SillyTavern/SillyTavern/blob/release/src/endpoints/files.js)
- [Anki 텍스트 파일 형식](https://docs.ankiweb.net/manual/importing/text-files)
