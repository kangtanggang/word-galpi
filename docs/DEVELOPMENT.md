# 갈피 1.0.0 개발 메모

## 모듈과 확장 지점

| 위치 | 맡은 일 |
|---|---|
| `index.js`, `src/selection.js` | 메뉴와 토글, 원문 선택 감지 및 현재 메시지의 범위 추출 |
| `src/app.js` | 창 열기와 닫기, 화면 전환, 작업 중복 방지, 설정과 저장소 연결 |
| `src/preferences.js` | 이전 설정 복사, 설정·프리셋 파일 검증, 변경 감지와 저장 확인 |
| `src/domain/` | 언어와 기본값(language), 표제어 정규화와 태그(text), 단어·뜻·예문 검증과 추가(words), 카드 생성과 복습 계산(cards) |
| `src/analysis/` | 분석 확인창(lookup), 프로필 목록(profiles), 프롬프트·모델 호출·응답 검사(model), 분석 결과와 선택 저장(results) |
| `src/prompts/` | 편집 가능한 지침과 개정 번호(defaults), 프리셋 복제와 파일 변환(presets), 설정 탭 편집기(editor) |
| `src/storage/` | 색인과 묶음의 읽기·쓰기 및 충돌 검사(notebook), 실리태번 파일 API와 압축 처리(server-files) |
| `src/library/` | 목록과 검색·필터(list), 한 단어 편집(edit), 태그와 카드 일괄 편집(bulk) |
| `src/transfer/` | 백업 변환과 Anki TSV 생성(formats), 파일 선택과 다운로드 화면(screen) |
| `src/ui/` | 공통 화면 요소와 텍스트 이스케이프(view), 모눈 테마(theme) |
| `src/settings.js`, `src/review.js` | 언어별 설정 화면, 복습 진행과 자가 평가 |

새 분석 필드는 `src/domain/language.js`의 필드 정의와 `src/analysis/model.js`의 응답 규칙을 함께 변경합니다. 예문에만 귀속될 값은 examples, 의미별 정보는 senses, 공통 태그는 표제어에 둡니다. 변경 후 galpi-v1·galpi-v2 백업 호환과 선택 저장 동작을 검사합니다. 추후 음성 파일은 예문 ID를 통해 별도 저장소와 연결할 수 있습니다.

기본 지침의 내용을 수정할 때 해당 항목의 `revision`을 올립니다. 출력 구조와 필수 규칙은 `src/analysis/model.js`에서 관리합니다. 두 미리보기와 실제 호출은 동일한 `buildPrompt`를 사용합니다.

## 저장 시 동작

환경설정과 사용자 태그의 이름·색상·고정 여부는 `Galpi_settings.json`, 선택한 프리셋과 사용자 프리셋은 `Galpi_prompts.json`에 저장합니다. 어휘별 태그는 단어장 데이터에 속합니다. 두 전용 파일이 모두 없고 이전 설정이 남아 있을 때만 복사합니다. 시제품 설정만 남았다면 선택 버튼 상태만 가져옵니다. 저장 전에 창을 열 때의 내용과 대조하고, 변경된 파일을 업로드한 뒤 다시 읽어 확인합니다. 프리셋과 일반 설정을 함께 바꿀 때는 프리셋을 먼저 저장합니다. 두 번째 쓰기가 실패하면 부분 저장을 알립니다. 단어장 색인과 데이터 묶음은 JSON 또는 gzip 압축 JSON입니다. 모든 파일은 업로드 시 Base64를 사용합니다. 암호화 기능은 제공하지 않습니다.

색인의 페이지별 키 배열은 언어와 정규화한 표제어를 묶어 중복을 확인합니다. 표제어, 뜻, 예문마다 독립적인 ID가 있습니다. 정방향과 역방향은 의미, 빈칸은 예문을 참조합니다. 저장 시 변경 묶음을 새 파일로 쓰고 색인 교체를 확인한 뒤 이전 묶음만 정리합니다. 기존 데이터와 관계없는 파일은 정리 대상이 아닙니다.

파일 API는 여러 요청을 하나의 트랜잭션으로 묶지 않습니다. 쓰기 전후 버전 확인은 충돌 가능성을 줄이지만 동시 저장을 완전히 차단하지 못합니다. 중단된 업로드나 정리 실패로 참조되지 않는 묶음이 남을 수 있습니다. 전체 백업을 유지하세요.

복습 평가를 기록할 때도 해당 묶음과 색인을 갱신합니다. 매우 큰 단어장이나 느린 네트워크에서는 전체 목록 열기와 평가 저장이 느려질 수 있습니다. 테스트용 어댑터는 read, write, retire 세 함수를 구현하며 교체할 수 있습니다.

## 검증

소스 저장소의 tools, tests, demo 폴더에 체험판 생성기와 테스트가 있습니다. 아래 명령은 소스 저장소 루트에서 실행합니다. 설치 ZIP에는 테스트 도구와 체험판을 넣지 않습니다.

- `npm run build`는 동일한 UI 모듈을 오프라인 HTML로 묶습니다.
- `npm test`는 언어 감지, 요청 필드와 응답 범위, 기존 의미 보호, 복습 일정, 백업, 서버 오류와 충돌, 표제어 5,000개에서 필요한 묶음만 읽고 갱신하는 동작을 확인합니다.
- `npm run pack:extension`은 Git에 커밋된 HEAD로 설치 ZIP을 만듭니다. 소스 ZIP에는 Git 이력이 없으므로 저장소를 복제한 폴더에서 실행하세요.
- `npm run test:ui`는 Playwright와 Edge 또는 Chromium을 사용합니다. PC와 모바일 화면, 세 언어 예시, 중복 처리, 태그, 복습, JSON과 Anki 내보내기, 실제 모듈을 불러온 모의 SillyTavern의 연결 프로필과 사용자 파일 요청을 검사합니다. 테스트에 실사용자 데이터나 실제 모델은 사용하지 않습니다.

## 연동 자료

- [SillyTavern UI 확장과 Files API](https://docs.sillytavern.app/for-contributors/writing-extensions/#files)
- [연결 관리자 요청 서비스](https://github.com/SillyTavern/SillyTavern/blob/release/public/scripts/extensions/shared.js)
- [사용자 파일 저장 API](https://github.com/SillyTavern/SillyTavern/blob/release/src/endpoints/files.js)
- [Anki 텍스트 파일 형식](https://docs.ankiweb.net/manual/importing/text-files)
