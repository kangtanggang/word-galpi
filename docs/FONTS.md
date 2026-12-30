# 자체 글꼴과 라이선스

갈피에 포함한 글꼴은 모두 **SIL Open Font License 1.1**(OFL)로 배포된다. 이 라이선스는 상업적 이용을 포함한 사용, 수정, 다른 프로그램과의 재배포를 허용한다. 글꼴 파일만 따로 판매할 수는 없다. 라이선스 전문은 [fonts/licenses](../fonts/licenses/)에 글꼴별로 있다.

## 확인한 내용

- 라이선스 본문을 [SPDX의 OFL 1.1 원문](https://spdx.org/licenses/OFL-1.1.html)과 단어 단위로 대조했다.
- 글꼴 파일 안의 라이선스 표시도 OFL 1.1이며 삽입 제한(fsType)은 0이다.
- 수정본에 특정 이름을 쓰지 못하게 하는 예약 글꼴 이름(Reserved Font Name)이 없는 글꼴만 넣었다. Noto Sans SC는 배포할 수 있지만 예약 이름 조건이 있어 제외했다.
- Noto Serif JP와 SC는 배포처의 라이선스 문서에 Google, 글꼴 파일 안에 `(c) 2017-2024 Adobe (http://www.adobe.com/).`로 저작권이 표시돼 있다. 두 표시를 모두 보존한다.

## 포함한 파일

출처는 Google Fonts 공식 저장소의 커밋 `d50d12f162ef`이다. 원본에서 쓰는 글자만 추리고 WOFF2로 압축한 **수정본**이며 글자 모양은 바꾸지 않았다. 파일 안의 저작권과 라이선스 정보는 유지했다. 원저작자가 갈피를 보증하거나 후원하는 것은 아니다.

| 글꼴 | 원본 | 용량 | SHA-256 |
|---|---|---:|---|
| 고운돋움 | [gowundodum](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/gowundodum) · `GowunDodum-Regular.ttf` | 0.42MB | `d97b6966b29dd6d24ba1263c2b2c979c982a10c392e9cac737223effbc4c6dcf` |
| 고운바탕 | [gowunbatang](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/gowunbatang) · `GowunBatang-Regular.ttf` | 0.50MB | `c2ffa1da204fd03698ea216131a6e6a387d20043feff14a85301bbb8517af941` |
| 고운바탕 굵게 | [gowunbatang](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/gowunbatang) · `GowunBatang-Bold.ttf` | 0.46MB | `f43a2dd89fba0cbd5605778d04d885d0594a535a6de8af14444fcfde64f0657e` |
| Literata | [literata](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/literata) · `Literata[opsz,wght].ttf` | 0.05MB | `221499f0de5fe2684f452b6bc6b190cc6d73416eaf00b78e19ca4a720a750821` |
| Noto Sans | [notosans](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/notosans) · `NotoSans[wdth,wght].ttf` | 0.06MB | `25b2d4b4dc0ada1367774d4d192697884a1cadfb34404810f5726c7de13ddd98` |
| Noto Serif JP | [notoserifjp](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/notoserifjp) · `NotoSerifJP[wght].ttf` | 2.49MB | `b1e2c4cd95703957558c7f3664c77b98d1557bd0029d6cfcf9ebacd10bc8aee2` |
| Noto Serif SC | [notoserifsc](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/notoserifsc) · `NotoSerifSC[wght].ttf` | 3.49MB | `c880ec57245edee495fb566027aa7c197ddc365d503e11e7fa1cb370dcc372b6` |

한국어는 현대 한글 전체, 일본어는 JIS X 0208, 중국어는 GB 2312와 Big5 상용자를 담았다. 영어는 라틴 문자와 발음 기호를 담았다. 여기에 없는 글자는 기기 글꼴로 표시한다.

## 글꼴을 추가하거나 바꿀 때

1. 라이선스 전문, 파일 안의 저작권 표시, 예약 이름과 fsType을 확인한다. 하나라도 불분명하면 넣지 않는다.
2. `tools/subset-fonts.py`로 만든다. Python의 fonttools와 brotli가 필요하다. 원본은 저장소에 넣지 않는다.
3. `fonts/licenses/`에 라이선스 전문을 넣고 `src/domain/fonts.js`와 위 표를 갱신한다. `npm test`가 누락과 파일 변경을 검사한다.
