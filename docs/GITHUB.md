# GitHub 등록과 다른 AI에게 인계하기

## 첫 등록

1. **word-galpi** 폴더를 선택한다. 같은 위치에 manifest.json, AGENTS.md와 .git이 있어야 한다. 상위 작업 폴더에는 다른 프로젝트가 있을 수 있다.
2. `git status --short`와 `git remote -v`로 변경 사항과 기존 원격 연결을 확인한다. 원격이 이미 있다면 계정과 이름을 확인하고 중복 생성하지 않는다.
3. 새 비공개 저장소를 만드는 경우 아래 두 방법 중 하나를 쓴다. 실제 대화, 키, 백업, 프로필 파일이 포함되지 않았는지 먼저 확인한다.

### GitHub Desktop

**File → Add local repository**에서 word-galpi를 선택한 뒤 **Publish repository**를 누른다. 올바른 계정을 고르고 **Keep this code private**를 체크한 상태로 게시한다. [GitHub Desktop 등록 안내](https://docs.github.com/en/desktop/adding-and-cloning-repositories/adding-an-existing-project-to-github-using-github-desktop)

### Git 명령줄

GitHub에서 README나 라이선스를 추가하지 않은 빈 비공개 저장소를 만든 뒤 아래 OWNER를 자신의 계정으로 바꾼다. 기존 원격이 없는 경우에만 실행한다. [GitHub 로컬 코드 등록 안내](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

```sh
git remote add origin https://github.com/OWNER/word-galpi.git
git push -u origin main
git push origin v1.0.0
```

첫 태그는 word-galpi 1.0.0의 기준 커밋이다. 다른 AI에 인계할 때는 최신 문서와 테스트가 들어 있는 **main** 브랜치를 지정한다.

## 다른 AI에게 전달하기

- 해당 AI가 비공개 GitHub 저장소를 읽을 수 있으면 저장소의 main을 연결하고 [인계서](../HANDOFF.md)의 요청문을 사용한다.
- 파일만 전달할 수 있으면 소스 ZIP을 첨부한다. 설치 ZIP에는 개발 지침과 테스트가 빠져 있다.
- 전체 이력을 옮길 때는 Git 번들을 사용한다. 번들로 복제한 저장소의 origin은 번들 파일이므로 GitHub 원격과 구분한다.

## 다음 업데이트 후 다시 만들기

커밋을 마친 후 word-galpi 폴더에서 아래 명령을 실행한다. 저장소 상위에 같은 이름의 백업이 있다면 새 이름을 사용한다.

```sh
git archive --format=zip --prefix=word-galpi/ --output=../word-galpi-source.zip HEAD
git bundle create ../word-galpi-history.bundle main --tags
git bundle verify ../word-galpi-history.bundle
```

번들에서 새 폴더로 복원하려면 `git clone -b main ../word-galpi-history.bundle ../word-galpi-restored`를 사용한다. 민감한 내용을 과거에 커밋했다면 번들에도 남을 수 있으므로 다른 사람과 공유하기 전 이력을 확인한다.
