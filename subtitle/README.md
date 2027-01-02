# 간편 자막기 (`/subtitle/`)

아이폰 사파리에서 홈 화면에 추가해 쓰는 독립 웹앱. 찍은 영상에 글자 몇 개만 얹어 저장한다.
서버·외부 API·외부 업로드가 없고, 영상은 전부 브라우저(기기) 안에서만 처리된다.

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 (① 영상 선택 · ② 자막 추가/구간 지정 · ③ 영상 저장) |
| `style.css` | 다크 테마 스타일 |
| `app.js` | 영상 재생, 자막 목록, 캔버스 자막 그리기, MediaRecorder 내보내기 |
| `manifest.webmanifest` · `sw.js` | 홈 화면 앱(PWA) + 오프라인 앱 껍데기 캐시 |
| `icon.png`(180) · `icon-192.png` · `icon-512.png` · `icon.svg` | 홈 화면 아이콘 |
| `fonts/BlackHanSans-Regular.woff2` · `OFL.txt` | 글씨체 ‘웹폰트 — 검은고딕’ (SIL OFL 1.1) |

## 고칠 때

- `index.html`의 `style.css?v=1` · `app.js?v=1`과 `sw.js`의 `CACHE` 이름(`subtitle-shell-v1`), `SHELL` 목록의 버전을 **함께** 올린다.
  (서비스워커가 캐시 우선으로 응답하므로 캐시 이름을 올리지 않으면 이전 파일이 남는다.)
- 내보내기는 `<canvas>.captureStream(30)` + `MediaRecorder`. 형식은 `MIME_ORDER` 순서로 지원되는 첫 번째를 쓴다.
- 글자 크기·위치·여백은 캔버스 폭 기준 비율이라 영상 해상도와 무관하게 같은 모양이 나온다 (기준 폭 360, `BASE_W`).
