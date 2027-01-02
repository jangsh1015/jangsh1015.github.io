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

- `index.html`의 `style.css?v=2` · `app.js?v=3`과 `sw.js`의 `CACHE` 이름(`subtitle-shell-v3`), `SHELL` 목록의 버전을 **함께** 올린다.
  (서비스워커는 파일을 네트워크 우선으로 받고 오프라인일 때만 캐시를 쓰지만, 오프라인 첫 실행을 위해 `SHELL`의 버전도 같이 맞춘다.)
- 내보내기는 `<canvas>.captureStream(30)` + `MediaRecorder`. 형식은 `MIME_ORDER` 순서로 지원되는 첫 번째를 쓴다.
- 글자 크기·위치·여백은 캔버스 폭 기준 비율이라 영상 해상도와 무관하게 같은 모양이 나온다 (기준 폭 360, `BASE_W`).

## iOS Safari 영상 불러오기 메모

- `<video>`는 `preload="metadata"`로 둔다. iOS Safari는 blob URL에 `preload="auto"`를 주면 첫 프레임 데이터를 읽지 않는다.
  `loadedmetadata` 뒤 `currentTime = 0.001`로 seek해야 첫 화면이 뜬다.
- 파일의 `type`이 비어 있으면 `new Blob([file], { type: 영상 MIME })`으로 감싸 blob URL을 만든다 (형식 정보가 없으면 사파리가 오류 4로 거절).
- 녹화(MediaRecorder)로 만든 영상은 `duration`이 `Infinity`/`NaN`으로 나온다 — 끝 너머로 한 번 seek해 길이를 받아낸다.
- 실패하면 `#loadErr` 안내 상자에 이유·파일 정보(이름·확장자·MIME·크기·오류 코드·단계)를 보여 준다.
