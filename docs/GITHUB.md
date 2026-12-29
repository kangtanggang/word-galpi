# 공개 저장소 관리와 AI 인계

갈피는 [tong-KKang/word-galpi](https://github.com/tong-KKang/word-galpi)의 **공개 저장소**에서 관리합니다. 기본 브랜치는 `main`입니다. 이미 등록되어 있으므로 새 저장소를 만들거나 공개 범위를 바꿀 필요가 없습니다.

`package.json`의 `"private": true`는 [npm에 패키지를 실수로 게시하는 일을 막는 설정](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#private)입니다. GitHub 저장소의 공개 범위에는 영향을 주지 않습니다.

실리태번에서 사용하려면 [설치와 업데이트](USAGE.md)를 따라 주세요. 아래는 코드를 수정하거나 다른 AI와 작업을 이어갈 때 쓰는 안내입니다.

## 다른 AI에게 이어서 맡기기

아래 요청과 함께 원하는 작업을 적어 주세요.

> https://github.com/tong-KKang/word-galpi 의 main 브랜치를 기준으로 작업해 줘. 먼저 AGENTS.md와 docs/HANDOFF.md를 읽고 기준 커밋을 알려줘. 기존 변경을 보존하고, 작업 후 검증한 내용과 남은 과제를 인계서에 정리해 줘. 별도 요청 전에는 GitHub에 올리지 마.

- 파일을 열 수 있는 AI에는 [작업 지침](../AGENTS.md)과 [인계서](HANDOFF.md)를 직접 연결할 수도 있습니다. 링크만으로는 AI에 쓰기 권한이 생기지 않습니다.
- GitHub를 읽지 못하면 **소스 ZIP**을 첨부하세요. 설치 ZIP에는 인계서와 테스트가 빠져 있습니다.
- GitHub 링크에는 아직 푸시하지 않은 로컬 작업이 보이지 않습니다. 같은 버전 번호로 여러 번 수정했을 수 있으므로 재현이 필요하면 커밋 번호도 함께 전달하세요.

## GitHub Desktop에서 작업하기

1. 기존 개발 폴더라면 **File → Add local repository**에서 `word-galpi`를 선택합니다. 새 PC에서는 **File → Clone repository**로 위 저장소를 복제합니다. 상위 작업 폴더나 실리태번에서 사용 중인 설치 폴더와 구분하세요.
2. **Current branch**가 `main`인지 확인하고 **Fetch origin**을 누릅니다. 다른 기기나 AI가 올린 변경이 있으면 로컬 작업을 먼저 보관한 뒤 **Pull origin**으로 받습니다.
3. 수정 후 **Changes**에서 파일별 차이를 검토합니다. 공개해도 되는 변경만 선택하세요. 실제 채팅, API 키, 연결 프로필, 계정의 `user/files/`, 개인 프리셋과 백업은 제외합니다. 공개 이슈의 첨부 파일과 화면 캡처도 확인하세요.
4. [검사와 빌드](ARCHITECTURE.md)를 마친 뒤 **Commit to main**으로 로컬에 기록합니다. 이미 커밋한 변경은 **History**에서 확인할 수 있습니다.
5. 공유하려는 커밋을 확인한 뒤 **Push origin**으로 게시합니다. [main 이력](https://github.com/tong-KKang/word-galpi/commits/main/)과 [자동 검사 결과](https://github.com/tong-KKang/word-galpi/actions/workflows/check.yml)를 확인하세요. 사용 중인 실리태번에는 별도로 업데이트를 적용합니다.

[GitHub Desktop 동기화 안내](https://docs.github.com/en/desktop/working-with-your-remote-repository-on-github-or-github-enterprise/syncing-your-branch-in-github-desktop)

### 명령줄을 쓰는 경우

처음 받는 PC라면 `git clone https://github.com/tong-KKang/word-galpi.git`으로 복제합니다. 기존 개발 폴더에서는 아래 순서로 확인합니다.

```sh
git status -sb
git remote -v
git fetch origin
git log --oneline --left-right HEAD...origin/main
```

`main`에서 작업 중이고 미커밋 변경이 없으면 `git pull --ff-only origin main`으로 최신 내용을 받습니다. 이력이 갈라져 실패하면 양쪽 커밋을 확인하고 병합 방법을 정하세요. 게시할 때는 `git log --oneline origin/main..HEAD`로 검토하고 `git push origin main`을 실행합니다.

## 커밋과 버전 기록

커밋 첫 줄에는 `공개 저장소 안내 정리`처럼 핵심 변경 하나를 짧게 적습니다. 한 줄을 비우고 본문에 이유, 세부 변경과 검증 결과를 적습니다. GitHub Desktop에서는 **Summary**에 제목을, **Description**에 본문을 씁니다.

[버전 관리 기준](DEVELOPMENT.md)에 따라 버전을 올리면 [변경 이력](CHANGELOG.md)에 해당 버전의 내용을 모읍니다. 설치 ZIP을 검증한 커밋에는 `v1.1.0`처럼 제품 버전 앞에 `v`를 붙여 태그를 지정합니다. 기존 태그는 유지합니다. 원격 태그 푸시와 GitHub Release 게시 여부는 따로 결정합니다.

## 용도별 파일과 복원

| 목적 | 준비할 파일 |
|---|---|
| 설치 | `npm run pack:extension`으로 만든 `dist/word-galpi-1.1.0.zip` |
| 개발 인계 | 문서, 테스트와 소스가 들어 있는 소스 ZIP |
| Git 이력 보관 | 로컬 main과 태그를 담은 Git 번들 |
| 개인 단어장과 설정 이전 | [사용법](USAGE.md)에 따라 단어장 JSON과 설정 파일 두 개를 따로 백업 |

설치 ZIP과 아래 소스 ZIP은 커밋된 `HEAD`를 사용합니다. 수정 중인 파일은 포함되지 않습니다. 저장소 상위 폴더에 같은 이름의 파일이 있다면 새 이름을 사용하세요.

```sh
git archive --format=zip --prefix=word-galpi/ --output=../word-galpi-source.zip HEAD
git bundle create ../word-galpi-history.bundle main --tags
git bundle verify ../word-galpi-history.bundle
```

복원은 `git clone -b main ../word-galpi-history.bundle ../word-galpi-restored`로 새 폴더에 합니다. 복원 직후 원격 주소는 번들 파일을 가리킵니다. 번들에는 과거에 커밋한 내용까지 남으므로 공유 전에 이력을 확인하세요.
