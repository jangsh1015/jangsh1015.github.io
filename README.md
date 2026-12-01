# jangsh1015.github.io

장석훈(Seokhoon Jang)의 개인 공식 홈페이지.

- 아마추어무선 **DS2YTO** — QRP 5W 이하 · FT8 교신, Icom IC-705 · IC-2730A · ID-51E
- **별빛교신** — 우주·물리·인생 사색 연재 (카카오스토리)
- **LOGBOOK (교신 일지)** — `#logbook` 섹션. 상단에 총 교신·오늘·교신 국가·밴드별 현황을 두고, 아래 표에 일시(KST)·상대 콜사인·국가·도시·밴드·RST·거리를 최근 20건씩 보여 줍니다(검색·밴드 필터·페이지 넘김). 자료는 구글 Apps Script 웹 앱 `DS2YTO 로그북 API`의 `GET ?action=logbook`에서 받고, 서버에 닿지 못할 때만 `assets/logbook-seed.js`(마지막으로 받아 둔 기록)로 채우며 그 사실을 표 아래에 작게 적습니다. 도시 이름은 그리드(예: `QN00`)로 가까운 곳을 찾는 좌표표(316곳, FT8CN KR과 같은 표)로 붙입니다. `?stats` 창의 `교신 일지` 칸에 `.adi 내려받기` 단추가 있어 QRZ 로그북에 그대로 올릴 수 있습니다. 기록은 구글 시트 `DS2YTO 로그북`(`QSO` 탭)에 쌓이고 FT8CN KR의 `개인 로그북 자동 전송`이 켜져 있으면 교신이 끝날 때마다 앱이 `POST`로 한 줄을 보탭니다.
- **Projects** — FT8CN KR 안드로이드 APK 배포(맨 첫 카드, `0.93-kr1.1 단순 안정판 · 한국어·다국어` 배지). 카드에는 짧은 설명 한 단락(1층 베란다에서 간편하게 쓰려고 원작 FT8CN 0.93 에 한글화(다국어 UI)·간헐 CQ·ICOM Wi-Fi 연결 안정화만 담백하게 손본 버전)과 간단한 태그 5개, 다운로드·소스 코드 단추, 원작 BG7YOZ/N0BOY + 수정·배포 DS2YTO 표기만 둡니다. 소개 영상과 버전별 변경 내역·안내 상자·보조 다운로드 박스는 두지 않습니다. 그 밖에 파이브앤하프 4쿠션 시뮬레이터 · 2호차 셔틀 시간표 · 전기차 충전 기록부 · DS2YTO 무전 도구함(`/ds2yto-tools/`, 공개) · DS2YTO 햄 전파 도우미 · CW 연습기.
- **APK 파일** — 공개 Release는 하나입니다. `v0.93-kr1.1`(22,318,142바이트): `https://github.com/jangsh1015/charge-Public-/releases/download/v0.93-kr1.1/FT8CN_KR.apk` — 첫 화면 배너와 카드 다운로드 단추가 모두 이 링크입니다. 내용은 원작 FT8CN 0.93 + 한국어 UI + 간헐 CQ + 태블릿 가로 3분할 + ICOM IC-705 Wi-Fi 연결 안정화 + 하단 탭 화면 전환 안정화입니다(versionCode 20). 패키지 `com.bg7yoz.ft8cn.kr`라 원본 FT8CN 과 나란히 설치되고, 같은 APK 에 한국어·영어·중국어 UI 가 들어 있어 기기 언어를 따릅니다. SWR/TUNE/PWR 하단바·음성 안내·WAV 저장·자가 튜닝·원격 리모컨·개인 로그북 같은 고도화 기능은 들어 있지 않습니다. 소개 영상은 홈페이지에서 모두 내렸습니다(`assets/videos/ft8cn-kr-demo.mp4` 파일은 남아 있으나 어느 화면에서도 참조하지 않습니다). 새 버전을 올릴 때는 Release 자산을 교체하고 홈페이지의 버전·용량 문구를 함께 고칩니다.
- **K-FT8 (v1.8 · 다크 조종석 에디션)** — 홈페이지 `#projects`의 두 번째 카드. 소스는 공개하지 않고 컴파일된 APK만 올려 둡니다: `assets/downloads/K-FT8-v1.8.apk`(24,203,596바이트 · SHA-256 `2bce8c29…`) → `https://jangsh1015.github.io/assets/downloads/K-FT8-v1.8.apk`. 패키지 `com.ds2yto.kft8`(versionCode 9 · versionName 1.8, v1.1~v1.7과 같은 디버그 서명 키라 덮어 설치됨)로 FT8CN KR과 나란히 설치되며, 항공기 조종석 스타일 다크 UI·SWR/Po/ALC 표시·한·영·일·중 UI가 들어 있습니다. v1.7에서 위쪽 CQ·오토 튠·출력 단추를 36dp 한 줄로 줄이고(Po는 교신 창 머리말로 이동), '지금 교신 중' 상자를 다섯 줄·120dp로 키워 TX는 호박색 굵게·RX는 초록색으로 구분하며, 신호 목록 카드를 38dp로 낮춰 한 화면에 10국 이상 보이게 했습니다. v1.8은 ① 튠·출력·자동교신·짝/홀수 주기를 **[제어 ▾] 슬라이드 서랍**에 접어 넣고(주파수 줄에는 CQ·튠 미니 알약, 3dp 15초 진행 게이지), ② 4자리 그리드로 **240여 곳 도시표**에서 가까운 도시를 찾아 신호 카드에 `일본 · 오사카`처럼 나라 옆에 붙이며, ③ **−22 dB 이하 약신호 15초를 `Download/KFT8_WAV/`에 자동 WAV 저장**(기본 ON, 최근 20개 보관, `신호 파형` 탭 위 `[WAV]` 단추로 직전 15초 수동 저장·공유), ④ 교신 성공 음성 안내(TTS)를 끌 수 없게 항상 켜 두고, 넓은 화면에서 교신 목록을 2~3열로 자동으로 펼칩니다. 카드 안에는 갤럭시 S10 + IC-705 무선(Wi-Fi) 실기 구동 영상(19초, 세로 720×1280, H.264/AAC, 3.7MB)과 포스터를 그대로 두었습니다 — 파일은 `assets/videos/k-ft8-demo.mp4`·`assets/videos/k-ft8-demo-poster.jpg`이고, 세로 영상이 카드를 지나치게 길게 만들지 않도록 `.project-video--portrait`로 높이를 묶어 가운데에 둡니다(영상 설명은 버전을 적지 않고 5개국어 `proj.kft8.videoCap`·`proj.kft8.videoAria`로만 적습니다). 안내 문구는 **현재 네트워크(Wi-Fi) 연결 기준 동작 확인**(데이터 케이블 USB·블루투스는 기기에 따라 제한될 수 있음)으로 표기하고, 원작 FT8CN과 무관한 비공개 앱임을 `Copyright © DS2YTO`로 밝힙니다. 새 버전을 올릴 때는 APK 파일을 교체하고 카드의 버전·용량 문구와 파일명, i18n 캐시(`?v=`)를 함께 고칩니다.
- **Gallery** — 카카오스토리에 남긴 소소한 일상 사진 6장 (썸네일 그리드 + 라이트박스, `assets/gallery/`)
- **Music** — 오늘의 노래 네 곡. ① 이찬원 〈시절인연 (時節因緣)〉(공식 MV, 1theK, `fV8tu-tPcJE`) ② 써드베이스 〈진동 (Shaken)〉(공식 MV, Third Base 써드베이스(KGospel), `rqDl9qvEhAI`) ③ 차지연 〈그대는 어디에 (Feat. 임재범)〉(1theK MV, `VuckLY3xfd8`) ④ 소피아 슈키드첸코 〈She Taught Me To Yodel〉(`5R9PbibXul8`). 모두 youtube-nocookie iframe으로 재생하고 [유튜브에서 듣기] 링크를 함께 둡니다. 음원 파일은 올리지 않습니다.
- **Music · 김종환 〈존재의 이유〉 1~8 (시리즈 칸)** — 위 네 곡과 나누려고 `.series` 블록을 따로 두었습니다(SERIES 구분선 + 시리즈 머리글 + 곡 목록). 플레이어 iframe은 **하나뿐**이고, 오른쪽 번호 목록(`.series-track`)을 누르면 `#series-frame`의 `src`를 그 영상으로 바꾸면서 `#series-no`·`#series-name`·`#series-sub`·`#series-len`·`#series-link`를 함께 고칩니다(출처 표기는 `series.srcAudio`·`series.srcKbs` 키, 언어를 바꾸면 `langchange` 이벤트로 다시 칠함). 영상 ID:
  1. 존재의 이유 `hHGEo5aMbAw` · 2. 존재의 이유 2 `EZhNP8KJJ38` · 3. 존재의 이유 3 `vaEWv-x9xqs` · 4. 존재의 이유 4 `9eA09xh-PnU` · 5. 고백 `WU9AnKDIZRk` · 6. 존재의 이유 6 `iMZUQy_E-6k` · 7. 사랑하니까 `8jQmiVco0jA` · 8. 세상에 저려진 나를 `GyUInZwxt_U`.
  1·2·3·6·7·8은 `KIM JONGHWAN - Topic`(공식 음원)이고, 4·5는 그 채널에 음원이 없어 KBS `Again 가요톱10 : KBS KPOP Classic` 공식 무대(2000 이소라의 프로포즈 / 2004 윤도현의 러브레터)로 걸었습니다. 나중에 공식 음원이 나오면 `data-video`와 `data-len`만 바꾸면 됩니다.
- **방문자 카운터(비공개)** — 화면에는 아무 표시도 없이 조용히 방문 수를 기록합니다. 확인은 주소 끝에 `?stats`를 붙이거나(`https://jangsh1015.github.io/?stats`) 푸터의 `© 2026`을 5번 연속 탭하면 누적·오늘·최근 7일이 작은 창으로 뜹니다. 같은 브라우저 세션에서는 한 번만 기록합니다(`sessionStorage`). 값은 구글 Apps Script 웹 앱(`홈페이지 방문자 카운터 API`, `doGet?a=hit`·`?a=get`)이 스크립트 속성에 보관합니다. 카운터를 0으로 되돌리려면 그 프로젝트 편집기에서 `resetCounter`를 실행합니다.
- **앱 다운로드 카운터(비공개)** — K-FT8·FT8CN KR(최신 kr19)·FT8CN KR(단순판 kr1) 내려받기 단추를 누를 때 `?a=dl&k=<키>`로 조용히 1회 셉니다(`data-dl` 속성 + `fetch(keepalive)`, 허용 키는 `kft8`·`ft8cn_kr17`·`ft8cn_kr1`). 일반 방문자 화면에는 숫자가 보이지 않고, 같은 `?stats` 창의 `앱 다운로드` 칸에만 누적과 오늘 수가 나옵니다. 다운로드 숫자만 0으로 되돌리려면 Apps Script 편집기에서 `resetDownloads`를 실행합니다(방문 기록은 그대로).
- **맨 위로(플로팅 ↑)** — 화면을 400px 넘게 내리면 오른쪽 아래에 반투명 원형 단추가 은은하게 나타나고, 누르면 `scrollTo({top:0, behavior:'smooth'})`로 올라갑니다(`#to-top`, 46px·모바일 42px, `aria-label` 5개국어).

정적 페이지입니다. `index.html`을 고치고 `main`에 푸시하면 GitHub Pages가 바로 반영합니다.

## 교신 로그북 API (비공개 저장소)

- 구글 Apps Script 프로젝트 `DS2YTO 로그북 API`(웹 앱, `나`로 실행 · 액세스 `모든 사용자`)의 주소는 `index.html`의 `logbook.js`(`ENDPOINT`)와 FT8CN KR 앱(`PersonalLogbook.java`)에 들어 있습니다.
- `GET ?action=logbook` — 전체 기록 JSON(`total`·`today`·`countries`·`bands`·`qsos`), `GET ?action=logbook&format=adi` — ADIF 3.1.4 파일.
- `POST {token, qso}` 또는 `{token, qsos:[...]}` — 교신 추가(중복은 `콜사인+날짜+시각+밴드`로 건너뜀). 토큰은 프로젝트의 `TOKEN` 값입니다.
- 처음 채운 기록은 `logbook-seed.json`(257건)이고, 편집기에서 `seedFromSite`를 실행하면 이 파일을 내려받아 시트에 넣습니다.
- 시트 ID는 스크립트 속성 `sheetId`에 들어 있습니다. 시트를 지우고 다시 채우려면 그 속성을 지운 뒤 `seedFromSite`를 실행합니다.

## 첫 화면·공유 미리보기

- **01 무선 실기 시연 영상** — 자작 원격조종 리모컨 16초 시연(`assets/remote-demo.mp4`·포스터 `assets/remote-demo-poster.jpg`)은 2026-12-01부터 첫 화면 배너가 아니라 `01 무선` 섹션의 장비 카드 아래 `.radio-demo` 안에 바로 재생되는 영상으로 들어 있습니다. 그 아래 `소개 영상` 단추(`#ck-video-btn`)가 `assets/video/ds2yto-remote-showcase.mp4`(약 45초)를 창으로 엽니다.
- **조종석(cockpit) 첫 화면** — 긴 스크롤 대신 한 화면에서 실물 버튼으로 오갑니다. 왼쪽(폰에서는 화면 전체)에 대표 사진(`assets/portrait.jpg`)·이름 `장석훈`+`DS2YTO`·한 줄 소개·`QRP · 5W 이하`/`FT8` 태그를 두고, 그 아래 `FUNCTION SELECT` 메탈 패널에 실물 키캡 6개(`01 무선` · `02 교신 일지` · `03 별빛교신` · `04 프로젝트` · `05 갤러리` · `06 음악`)를 2열로 놓았습니다. 키캡은 상단 하이라이트·하단 그림자·`:active` 눌림과 LED 점등이 있고, 지금 보고 있는 섹션의 LED만 켜집니다. 첫 화면에는 그 아래 짧은 푸터(`별빛과 전파, 소소한 일상`)만 두고, 2026-12-01에 보조 단추 줄(`FT8CN KR APK` · `소개 영상` · `QRZ`)과 상단 시연 배너를 걷어냈습니다(APK는 `04 프로젝트` 카드, QRZ는 `01 무선` 아래 단추로 그대로 갈 수 있습니다). 프로필 사진(`#ck-profile-open`)을 누르면 사진이 크게 뜨는 자기소개 창(`#ck-profile-modal`, 5개국어 `pm.*`)이 열리고 바깥 클릭·`×`·Esc로 닫힙니다. PC 조종석에는 KST/UTC 시계 판이 남아 있습니다.
- **화면 전환** — 버튼을 누르면 주소가 `#radio`·`#logbook`·`#story`(=`#writing`)·`#projects`·`#gallery`·`#song`(=`#music`)로 바뀌고 그 섹션만 열립니다. 폰에서는 위 `← 홈 · 계기판` 단추(`href="#top"`)로 돌아오고, 처음 화면은 `100dvh` 안에 들어갑니다(아이폰 18 프로맥스 430×800·390×760에서 스크롤 0). PC(폭 901px 이상)에서는 왼쪽 조종석 + 오른쪽 내용의 2단 대시보드로 자동 전환되고, 해시 없이 들어오면 `#radio`가 오른쪽에 떠 있습니다. 전환은 `assets/cockpit.js`가 맡고, 숨겨진 동안 폭을 재지 못한 갤러리 좌우 넘김은 전환 때 `resize`를 다시 보내 맞춥니다.
- **OG / Twitter Card** — `og-image.png`(1200×630, 저장소 루트)를 카카오톡·메신저 미리보기 이미지로 사용. 이미지를 새로 만들면 `index.html`의 `og:image`·`twitter:image` 쿼리(`?v=1`)를 올려 캐시를 피합니다. 카카오톡은 페이지 단위로도 미리보기를 캐시하므로, 예전 카드가 보이면 [카카오 OG 캐시 초기화](https://developers.kakao.com/tool/clear/og)에서 URL을 넣어 지운 뒤 다시 공유합니다.
- 카드 디자인 원본(HTML)은 워크스페이스 `scratch/og-card.html`에 있고, 1200×630으로 렌더해 `og-image.png`로 저장합니다.

Program & Idea by Seokhoon Jang
