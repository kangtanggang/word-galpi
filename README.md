# 갈피 · Galpi

SillyTavern에서 영어·일본어·중국어 표현을 골라 한국어로 이해하고, 읽던 문장으로 다시 공부하는 단어장입니다.

[설치와 사용법](docs/USAGE.md) · [1.0.0 기능 안내](docs/UPDATES.md) · [변경 이력](CHANGELOG.md) · [추후 계획](docs/ROADMAP.md) · [개발 인계서](HANDOFF.md)

| 분석 전 확인 | 어휘와 뉘앙스 | 내 단어장 |
|:---:|:---:|:---:|
| ![전송 범위 선택](docs/images/confirm.png) | ![문맥과 어휘 비교](docs/images/result.png) | ![세 언어 목록](docs/images/library.png) |

## 처음 쓰는 분께

1. SillyTavern의 **확장 → 확장 설치**에 `https://github.com/tong-KKang/word-galpi`를 붙여 넣고 설치한 뒤 새로고침합니다. [수동 설치·업데이트·데이터 이전](docs/USAGE.md)
2. 마법봉 메뉴에서 **갈피 단어장 → 설정**을 열고 사용할 연결 프로필을 정합니다.
3. 채팅 원문을 선택하고 책 버튼을 누릅니다. 전송할 내용을 확인한 뒤 **분석하기**를 눌러야 모델을 호출합니다.
4. 공부할 표현을 골라 저장합니다. 같은 표제어는 기존 뜻에 예문을 추가하거나 새 뜻을 만들 수 있습니다.

위 화면은 체험판 예시입니다. 선택한 서비스에 따라 실제 분석 시 사용료가 발생할 수 있습니다. 단어장 백업과 Anki 내보내기에는 원문이 포함될 수 있으므로 개인적으로 보관하세요.

## 개발을 이어갈 때

진입 파일 `index.js`와 `manifest.json`은 최상위에 있고, 기능별 코드는 `src/`, 사용 및 개발 문서는 `docs/`에 있습니다. 사용자 설치에는 Node 개발 도구가 필요하지 않습니다. 개발과 테스트는 Node.js 24와 Git을 권장합니다.

| 목적 | 문서 |
|---|---|
| 새 대화 또는 다른 AI에서 시작 | [작업 지침](AGENTS.md) · [현재 상태와 인계용 요청문](HANDOFF.md) |
| GitHub 관리와 백업 | [공개 저장소 동기화·AI 인계·복원](docs/GITHUB.md) |
| 기획 의도와 화면 | [기능 명세](docs/SPEC.md) · [설계 결정](docs/DECISIONS.md) · [디자인](docs/DESIGN.md) |
| 구현과 검증 | [아키텍처와 테스트](docs/ARCHITECTURE.md) · [저장 형식](docs/DATA_SCHEMA.md) · [모듈별 역할](docs/DEVELOPMENT.md) |

기본 검사는 `npm test`, 오프라인 체험판 생성은 `npm run build`입니다. 결과 파일은 `dist/word-galpi-demo.html`입니다. `npm run pack:extension`은 커밋된 HEAD로 설치 ZIP을 만듭니다.
