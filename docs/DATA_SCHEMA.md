# 데이터 명세 · galpi-v2

제품 버전은 1.4.2이다. 백업과 서버 파일의 v2는 저장 형식 번호이며 제품 버전과 독립적으로 유지한다.

## 저장 위치

| 구분 | 위치와 역할 |
|---|---|
| 최근 분석 | 현재 탭의 메모리에 마지막으로 검증된 결과 한 건과 선택 상태만 둔다. 별도 파일, 웹 저장소, 단어장 백업에 기록하지 않는다. 모델 요청, 프로필, 원본 응답 전체는 보관하지 않는다. |
| 환경설정 | `user/files/Galpi_settings.json`의 `settings`에 토글, 프로필 ID, 범위, 언어별 설정, 복습 기본값과 사용자 태그 표시 설정을 둔다. 형식은 `galpi-settings-v1`이다. |
| 프리셋 | `user/files/Galpi_prompts.json`의 `active`와 `items`에 선택 번호와 사용자 편집 내용을 둔다. 형식은 `galpi-prompts-v1`이다. |
| 이전 설정 | 전용 파일이 둘 다 없으면 `extensionSettings.galpi2`를 우선 복사한다. 시제품의 `extensionSettings.galpiNotebook`만 있으면 `enabled`만 이어받는다. 기존 카드는 사용자가 따로 가져온다. |
| 색인 | 계정별 `user/files/Galpi_v2_index.txt`에 version, rev, pages 저장 |
| 묶음 | 각 페이지의 name과 keys가 파일과 정규화된 표제어 목록을 나타낸다. 한 파일에 최대 128개 표제어를 저장한다. |
| 사용자 백업 | `format` 값이 `galpi-v2`인 객체의 words 배열. 단어별 태그와 복습 기록을 포함한다. 환경설정, 프리셋, 연결 프로필과 API 키는 제외한다. |

설정과 프리셋은 압축하지 않는 UTF-8 JSON이다. 단어장 색인과 어휘 묶음은 크기가 크면 지원 브라우저에서 gzip으로 압축한다. 형식은 선두 바이트로 확인한다. 업로드에 사용하는 Base64 인코딩은 비밀 보관 수단이 아니다. [파일 저장 과정](DEVELOPMENT.md)을 참고한다.

두 전용 JSON 중 하나만 있으면 새로 창을 열 때 오류를 표시한다. 남은 파일로 설정을 재구성하지 않는다. 동기화 또는 백업 복구 절차는 [사용법](USAGE.md)을 참고한다.

## 프롬프트 프리셋

`Galpi_prompts.json`에서 0은 현재판, -1은 기존판, 1부터는 사용자 프리셋이다. 설정이 없으면 현재판을 쓴다. 언어별 추가 지시문은 `Galpi_settings.json`의 `settings.langs[언어].prompt`에 둔다.

현재판 기반 프리셋의 JSON 형식은 `galpi-prompt-v1`이다. 기존판을 복제한 경우에만 `base: "original"`을 추가하고 `galpi-prompt-v2`로 내보낸다. 두 형식 모두 이름과 수정한 항목의 `text`, 기본값 개정 번호 `revision`을 담은 `edits`를 보관한다. 수정하지 않은 항목은 각 원본의 기본값을 따른다. 단어장 백업에는 프리셋이 들어가지 않는다.

## 백업 한 건의 예시

```json
{
  "format": "galpi-v2",
  "words": [{
    "id": "word-001",
    "lang": "en",
    "term": "give up",
    "star": false,
    "added": 1700000000000,
    "auto": ["구동사"],
    "tags": ["연습"],
    "senses": [{
      "id": "sense-001",
      "meaning": "포기하다",
      "pos": "구동사",
      "examples": [{
        "id": "example-001",
        "form": "gave up",
        "sentence": "I gave up today.",
        "translation": "오늘 포기했다.",
        "literal": "",
        "source": "예시"
      }],
      "cards": [
        {"type":"front","ref":"","due":0,"interval":0},
        {"type":"gap","ref":"example-001","due":0,"interval":0}
      ]
    }]
  }]
}
```

## 통합 항목 호환성

- 설정의 `analyze`와 `save` 배열에서 각각 `synonyms`와 `antonyms`는 `relations`로, `register`와 `caution`은 `nuance`로, `related`는 `pairs`로, `inflection`은 `family`로 합치고 중복을 제거한다. `count`와 `transitivity`는 더 이상 선택 키로 쓰지 않는다. 자동 태그는 기존 네 키를 유지한다. 시험 설정은 언어별 지원 목록과 겹치는 값만 사용하며 기존 단어의 태그는 건드리지 않는다.
- 일본어의 이전 `honorific` 키는 분석·저장 설정에서 제외한다. 기존 뜻에 남아 있는 문자열은 화면에 표시하지 않고 원본과 JSON 백업에 보존한다.
- 중국어의 이전 선택 키 중 `classifier`는 제거하고 `separable`과 `polyphone`은 `nuance`에 합친다. 이전 양사는 명사의 품사에, 분리 용례와 독음 설명은 뉘앙스·용법에 표시한다. 단순 이합사 표시는 동사의 품사에 붙인다.
- 새 분석은 `pos`에 한국어로 풀어 쓴 영어 가산성, 일본어 자동사·타동사 구분, 중국어 양사와 병음 또는 이합사 표시를 담는다. 영어에서 같은 뜻으로 두 용법이 모두 가능한 경우 `pos`는 명사다. 이전 `C/U`, `U/C`와 1.2.3의 긴 표시는 원본을 유지하고 화면과 TSV에서 명사로 표시한다. 유형 태그는 명사와 동사로 유지한다.
- 기존 뜻을 읽을 때 `detailValue`로 이전 값과 새 값을 함께 표시한다. 사용자가 해당 칸을 직접 바꾸면 `editDetail`이 수정한 값을 통합 키에 쓰고 그 칸의 이전 키만 제거한다. 표시·복습·가져오기만으로 원본을 변환하지 않는다.

## 변경 시 주의점

- 같은 언어에서 공백 정리, NFKC 정규화, 소문자 처리와 아포스트로피 통일을 거친 표제어가 일치하면 한 항목으로 본다. 의미와 예문에는 별도 ID가 있다.
- 의미별 선택 필드는 `src/domain/language.js`의 `detailKeys(lang)`에서 정의한다. 번역과 직역은 해당 원문의 속성이다. 같은 뜻에서 원문과 활용형이 모두 같으면 중복 예문을 추가하지 않는다.
- 카드 종류는 front, back, gap이다. gap의 ref는 예문 ID다. due는 밀리초 단위 시각이며 0은 새 카드다. interval은 일수다. 평가 후 마지막 점수 last와 학습 횟수 seen이 추가된다.
- `galpi-v1` 백업은 cards를 영어 표제어·의미·예문으로 변환한다. JSON 복원에서 같은 언어와 표제어는 건너뛴다. 일상적인 AI 결과 저장의 수동 병합과 다른 절차다.
- 새 형식으로 바꿀 때는 기존 백업 읽기, 내보내기 후 다시 읽기, 고장 난 입력 거부, 빈칸 참조 보존을 테스트한다.
