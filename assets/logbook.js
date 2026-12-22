/* ── 교신 일지 LOGBOOK ────────────────────────────────────────
   · DS2YTO 로그북 API(GET ?action=logbook)에서 교신 기록을 받아 표로 그린다.
   · 잠시라도 API에 닿지 못하면, 마지막으로 받아 둔 기록(assets/logbook-seed.js)을
     늘려 읽어 표를 채우고 그 사실을 아래에 작게 적는다.
   · 상대 국가·도시는 기록의 그리드(예: QN00)로 가까운 도시를 찾아 붙인다.
   · 화면 언어는 Lang5(ko·en·ja·zh·ru)를 따른다.
   ─────────────────────────────────────────────────────────── */
(function () {
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbxFXHI-Ivzpr4R6j69l4hF6t1KoVoDBs-JHCORfVoM2mnL4DQBrc9wQxAhEltvdXadO/exec';

  var box = document.getElementById('logbook');
  if (!box) return;

  var el = {
    total: document.getElementById('log-total'),
    today: document.getElementById('log-today'),
    ctry: document.getElementById('log-countries'),
    bandList: document.getElementById('log-band-list'),
    search: document.getElementById('log-search'),
    bands: document.getElementById('log-bands'),
    body: document.getElementById('log-body'),
    empty: document.getElementById('log-empty'),
    note: document.getElementById('log-note'),
    stale: document.getElementById('log-stale'),
    prev: document.getElementById('log-prev'),
    next: document.getElementById('log-next'),
    page: document.getElementById('log-page'),
    adi: document.getElementById('log-adi'),
    dirGrid: document.getElementById('log-dir-grid'),
    dirLegend: document.getElementById('log-dir-legend'),
    dirRead: document.getElementById('log-dir-read')
  };

  var PAGE = 20;
  var state = { qsos: [], byCall: {}, openRows: {}, total: 0, today: 0, countries: 0, bands: {}, live: false, q: '', band: '', page: 1 };

  /* ── 문구 ─────────────────────────────────────────────── */
  var KO = {
    'log.loading': '불러오는 중…',
    'log.error': '교신 기록을 불러오지 못했습니다.',
    'log.stale': '지금은 서버에 닿지 못해, 마지막으로 받아 둔 기록을 보여 주고 있습니다.',
    'log.empty': '찾는 기록이 없습니다.',
    'log.allBands': '전체',
    'log.page': '{n} / {m}',
    'log.note': 'RST는 내가 보낸 값 / 상대가 보낸 값(dB)입니다. FT8은 숫자가 작을수록 약한 신호이고, 0에 가까울수록 강한 신호입니다. 출력은 그 교신을 할 때 무전기에 걸려 있던 송신 출력(W)입니다. 시각은 한국 시간(KST)입니다.',
    'log.over': '가장 최근',
    'log.rank': '교신 {n}회',
    'log.search': '콜사인 · 국가 · 도시 검색',
    'log.badgeNew': '첫 교신',
    'log.badgeNth': '{n}회째',
    'log.badgeNthTitle': '같은 콜사인과 {n}번째 교신',
    'log.badgeConf': 'QRZ ✓',
    'log.badgeUnconf': '미컨펌',
    'log.badgeNote': '첫 교신은 그 콜사인과 처음 만난 기록이고, 2회째·3회째는 같은 콜사인과 두 번째, 세 번째로 다시 교신한 기록입니다. QRZ ✓는 상대가 QRZ.com 로그북에서 확인해 준 건, 미컨펌은 아직 확인이 오지 않은 건입니다.',
    'log.colPwr': '출력',
    'log.drawerBtn': '기록 {n}건',
    'log.drawerAria': '{call} 콜사인과 지금까지 교신한 전체 기록 펼치기',
    'log.drawerHead': '전체 교신 기록',
    'log.drawerCount': '교신 {n}회',
    'log.drawerNow': '현재',
    'log.drawerNote': '콜사인 옆 [기록 N건]을 누르면, 그 콜사인과 지금까지 교신한 첫 교신부터 최근까지의 기록이 그 줄 아래 작은 서랍으로 펼쳐집니다.',

    'dir.h3': '방향별 전파 — 최근 70건 자동 계산',
    'dir.sub': '춘천 PM37uu(37.8588, 127.7354)에서 본 상대 방위로 나눈 기록입니다. 새 교신이 들어오면 그 자리에서 다시 셉니다.',
    'dir.legend': '방향 칸은 위에서부터 교신 수 · 비율 / 내가 받은 RST · 상대가 받은 RST(dB) / 평균 거리 · 최장 거리(km)입니다.',
    'dir.skip': '방향 계산에서 뺀 기록: 그리드를 알 수 없는 {n}건.',
    'dir.home': '춘천',
    'dir.homeSub': 'PM37uu',
    'dir.count': '{n}{u} · {p}%',
    'dir.unitOne': '건',
    'dir.unitMany': '건',
    'dir.rst': 'RST {a} / {b}',
    'dir.km': '{a} / {b} km',
    'dir.aria': '방향별 전파 통계',
    'dir.condTitle': '운용 조건',
    'dir.cond': '아파트 1층 베란다 · 45° 틸트 와이어 · AH-705 · 10W 이하 QRP',
    'dir.readTitle': '품평',
    'dir.read': '1층 베란다라 주변 동과 지면에 가리기 쉬운 자리입니다. 안테나를 45°로 기울여 수평 성분(국내 근거리)과 수직 성분(일본·중국 1,000km 이상)을 함께 얻고 있고, 트인 남서·동·서쪽(최근 70건의 약 {sw}%)으로 전파가 안정적으로 뻗습니다. 건물 뒤로 막히는 북쪽은 차폐와 지형 탓에 수가 적습니다.',

    'qsl.btn': 'QSL',
    'qsl.btnAria': '{call} 교신의 QSL 카드 만들기',
    'qsl.title': 'QSL 카드',
    'qsl.close': '닫기',
    'qsl.save': 'PNG 저장',
    'qsl.copy': '이미지 복사',
    'qsl.print': '인쇄 / PDF',
    'qsl.link': '링크 복사',
    'qsl.bgSwitch': '배경 바꾸기',
    'qsl.bgSwitchTitle': '다른 배경으로 바꾸기 · 교신 스샷·사진 6종',
    'qsl.issuedBanner': 'QSL 카드가 발급되었습니다',
    'qsl.badge': 'QSL ✓',
    'qsl.issuedBadge': '발급됨 ✓',
    'qsl.badgeTitle': 'QSL 카드 발급됨 — {time} (KST) · {method}',
    'qsl.methodPng': 'PNG 저장',
    'qsl.methodCopy': '이미지 복사',
    'qsl.methodPrint': '인쇄 / PDF',
    'qsl.saved': 'PNG 파일을 내려받았습니다.',
    'qsl.saveFail': 'PNG 저장에 실패했습니다. 잠시 뒤 다시 눌러 주세요.',
    'qsl.copyOk': '이미지를 클립보드에 복사했습니다.',
    'qsl.copying': '이미지를 복사하는 중…',
    'qsl.copyUnsupported': '이 브라우저는 이미지 복사를 지원하지 않습니다. PNG 저장을 이용해 주세요.',
    'qsl.copyFail': '이미지 복사에 실패했습니다. PNG 저장을 이용해 주세요.',
    'qsl.linkOk': '바로가기 링크를 복사했습니다.',
    'qsl.linkFail': '링크를 복사하지 못했습니다. 주소를 직접 복사해 주세요.',
    'qsl.printFail': '인쇄를 준비하지 못했습니다. PNG 저장을 이용해 주세요.',
    'qsl.note': '카드는 배경 사진 위에 이 교신의 기록만 그려 만듭니다. 교신 스샷이 있는 교신은 그 실제 화면이 먼저 배경으로 올라가고, 배경 버튼으로 소양강·대룡산 설산·갤러리 사진으로 바꿀 수 있습니다. 콜사인과 교신 정보 말고 다른 개인정보는 담기지 않습니다.',
    'qsl.nth': '{o} QSO',
    'qslIssue.title': 'QSL 발급소',
    'qslIssue.sub': '콜사인을 넣으면 그 교신의 QSL 카드를 바로 뽑아 드립니다',
    'qslIssue.placeholder': '상대 콜사인 (예: BG2KSI)',
    'qslIssue.btn': '발급',
    'qslIssue.searching': '교신 기록을 찾는 중…',
    'qslIssue.waiting': '교신 일지를 불러오는 중입니다. 잠시 뒤 다시 눌러 주세요.',
    'qslIssue.empty': '콜사인을 입력해 주세요.',
    'qslIssue.notFound': '{call} 님과의 교신 기록을 찾지 못했습니다. 콜사인을 다시 확인해 주세요.',
    'qslIssue.pick': '{call} 님과의 교신 {n}건 · 카드로 뽑을 교신을 골라 주세요',
    'qslIssue.pickClose': '닫기',
    'qslIssue.hasShot': '교신 스샷',
    'qslIssue.noShot': '스샷 없음',
    'qslIssue.issuedFor': '{call} · {date} {time} KST · {band}',
    'qsl.bgShot': '교신 스샷',
    'qsl.bgDam': '소양강 댐',
    'qsl.bgSun': '소양강 일몰',
    'qsl.bgView': '소양강 전경',
    'qsl.bgLake': '갤러리 일몰',
    'qsl.bgShack': '섀크룸',
    'qsl.bgDaeryong': '대룡산 설산',
    'qsl.bgPick': '배경 선택',
    'qsl.saveAll': '배경별 모두 저장',
    'qsl.savedAll': '배경 {n}종을 PNG로 내려받았습니다.'
  };

  function lang() {
    return (window.Lang5 && window.Lang5.get()) ? window.Lang5.get() : 'ko';
  }

  function t(key) {
    var d = window.__i18nData || {};
    var l = lang();
    if (l !== 'ko' && d[l] && typeof d[l][key] === 'string') return d[l][key];
    return KO[key] != null ? KO[key] : key;
  }

  /* ── N회째 배지 문구 ───────────────────────────────────
     · 2회째·3회째처럼 그 콜사인과 몇 번째 교신인지 적는다.
     · 영어는 서수(2nd · 3rd · 4th · 11th)를 따로 만들어 {o}에 넣고,
       나머지 언어는 {n} 자리에 숫자를 그대로 넣는다. */
  function ordinalEn(n) {
    var m = n % 100;
    if (m >= 11 && m <= 13) return n + 'th';
    var d = n % 10;
    return n + (d === 1 ? 'st' : d === 2 ? 'nd' : d === 3 ? 'rd' : 'th');
  }

  function nthBadge(n) {
    return String(t('log.badgeNth'))
      .replace('{n}', n)
      .replace('{o}', ordinalEn(n));
  }

  /* ── QRZ 컨펌 (assets/qrz-confirmed.js) ─────────────────
     · QRZ 로그북에서 확인(C)된 기록을 CALL|YYYYMMDD|HHMM 로 맞춘다.
     · 시각이 조금 어긋난 기록은 같은 날 그 콜사인이 전부 확인이고
       이쪽 기록 수도 같을 때만 확인으로 이어 붙인다. */
  var QRZ = window.__QRZ_CONFIRMED || null;
  var QRZ_KEY = {};
  if (QRZ && QRZ.keys) {
    for (var qi = 0; qi < QRZ.keys.length; qi++) QRZ_KEY[QRZ.keys[qi]] = 1;
  }
  var apiDay = {};  // call|date → 이 표에 올라온 그날 기록 수

  function qrzConfirmed(q) {
    if (QRZ_KEY[q.call + '|' + q.date + '|' + q.time]) return true;
    var row = QRZ && QRZ.byDay ? QRZ.byDay[q.call + '|' + q.date] : null;
    if (!row) return false;
    return row[1] === 0 && row[0] > 0 && apiDay[q.call + '|' + q.date] === row[0];
  }

  /* ── 나라 이름 (기록에는 QRZ 기준 영어 이름이 들어 있다) ── */
  var CTRY = {
    'Japan': ['일본', '日本', '日本', 'Япония'],
    'China': ['중국', '中国', '中国', 'Китай'],
    'South Korea': ['대한민국', '韓国', '韩国', 'Республика Корея'],
    'Asiatic Russia': ['러시아(아시아)', 'ロシア（アジア）', '俄罗斯（亚洲）', 'Россия (Азия)'],
    'European Russia': ['러시아(유럽)', 'ロシア（ヨーロッパ）', '俄罗斯（欧洲）', 'Россия (Европа)'],
    'Taiwan': ['대만', '台湾', '台湾', 'Тайвань'],
    'Nauru': ['나우루', 'ナウル', '瑙鲁', 'Науру'],
    'United States': ['미국', 'アメリカ', '美国', 'США'],
    'Australia': ['오스트레일리아', 'オーストラリア', '澳大利亚', 'Австралия'],
    'New Zealand': ['뉴질랜드', 'ニュージーランド', '新西兰', 'Новая Зеландия'],
    'Philippines': ['필리핀', 'フィリピン', '菲律宾', 'Филиппины'],
    'Indonesia': ['인도네시아', 'インドネシア', '印度尼西亚', 'Индонезия'],
    'Thailand': ['태국', 'タイ', '泰国', 'Таиланд'],
    'Vietnam': ['베트남', 'ベトナム', '越南', 'Вьетнам'],
    'Malaysia': ['말레이시아', 'マレーシア', '马来西亚', 'Малайзия'],
    'Singapore': ['싱가포르', 'シンガポール', '新加坡', 'Сингапур'],
    'Hong Kong': ['홍콩', '香港', '香港', 'Гонконг'],
    'Mariana Is': ['마리아나제도', 'マリアナ諸島', '马里亚纳群岛', 'Марианские о-ва'],
    'Mongolia': ['몽골', 'モンゴル', '蒙古', 'Монголия'],
    'India': ['인도', 'インド', '印度', 'Индия'],
    'Canada': ['캐나다', 'カナダ', '加拿大', 'Канада'],
    'Germany': ['독일', 'ドイツ', '德国', 'Германия'],
    'France': ['프랑스', 'フランス', '法国', 'Франция'],
    'United Kingdom': ['영국', 'イギリス', '英国', 'Великобритания'],
    'Brazil': ['브라질', 'ブラジル', '巴西', 'Бразилия'],
    'Argentina': ['아르헨티나', 'アルゼンチン', '阿根廷', 'Аргентина']
  };
  var CTRY_IDX = { ko: 0, ja: 1, zh: 2, ru: 3 };

  /* 콜사인 앞자리로 나라를 짐작한다(기록에 나라 이름이 비어 있을 때). */
  var PREFIX = [
    ['DS', 'South Korea'], ['HL', 'South Korea'], ['6K', 'South Korea'], ['6L', 'South Korea'],
    ['JA', 'Japan'], ['JE', 'Japan'], ['JF', 'Japan'], ['JG', 'Japan'], ['JH', 'Japan'],
    ['JI', 'Japan'], ['JJ', 'Japan'], ['JK', 'Japan'], ['JL', 'Japan'], ['JM', 'Japan'],
    ['JN', 'Japan'], ['JO', 'Japan'], ['JP', 'Japan'], ['JQ', 'Japan'], ['JR', 'Japan'],
    ['JS', 'Japan'], ['7J', 'Japan'], ['7K', 'Japan'], ['7L', 'Japan'], ['7M', 'Japan'],
    ['8J', 'Japan'], ['8N', 'Japan'],
    ['BA', 'China'], ['BD', 'China'], ['BG', 'China'], ['BH', 'China'], ['BI', 'China'],
    ['BY', 'China'], ['B0', 'China'],
    ['BV', 'Taiwan'], ['BM', 'Taiwan'], ['BN', 'Taiwan'], ['BO', 'Taiwan'], ['BU', 'Taiwan'],
    ['C21', 'Nauru'],
    ['UA0', 'Asiatic Russia'], ['RA0', 'Asiatic Russia'], ['R0', 'Asiatic Russia'],
    ['UA9', 'Asiatic Russia'], ['R9', 'Asiatic Russia'],
    ['VK', 'Australia'], ['ZL', 'New Zealand'], ['DU', 'Philippines'], ['YB', 'Indonesia'],
    ['HS', 'Thailand'], ['XV', 'Vietnam'], ['9M', 'Malaysia'], ['9V', 'Singapore'],
    ['VR', 'Hong Kong'], ['KH0', 'Mariana Is'], ['JT', 'Mongolia'], ['VU', 'India'],
    ['VE', 'Canada'], ['DL', 'Germany'], ['F', 'France'], ['G', 'United Kingdom'],
    ['PY', 'Brazil'], ['LU', 'Argentina'],
    ['W', 'United States'], ['K', 'United States'], ['N', 'United States'], ['A', 'United States']
  ];

  function guessCountry(call) {
    var c = String(call || '').toUpperCase();
    for (var i = 0; i < PREFIX.length; i++) {
      if (c.indexOf(PREFIX[i][0]) === 0) return PREFIX[i][1];
    }
    return '';
  }

  function countryName(ctry, call) {
    var key = ctry || guessCountry(call);
    if (!key) return '';
    if (lang() === 'en') return key;
    var row = CTRY[key];
    if (!row) return key;
    var idx = CTRY_IDX[lang()];
    return row[idx != null ? idx : 0] || key;
  }

  /* ── 도시 (그리드 → 가장 가까운 도시, 앱과 같은 316곳 좌표표) ── */
  var CITIES = [
    ["서울","Seoul","首尔",37.57,126.98], ["부산","Busan","釜山",35.18,129.08], ["대구","Daegu","大邱",35.87,128.6], ["인천","Incheon","仁川",37.46,126.71],
    ["광주","Gwangju","光州",35.16,126.85], ["대전","Daejeon","大田",36.35,127.38], ["울산","Ulsan","蔚山",35.54,129.31], ["수원","Suwon","水原",37.26,127.03],
    ["춘천","Chuncheon","春川",37.88,127.73], ["강릉","Gangneung","江陵",37.75,128.88], ["원주","Wonju","原州",37.34,127.92], ["청주","Cheongju","清州",36.64,127.49],
    ["전주","Jeonju","全州",35.82,127.15], ["포항","Pohang","浦项",36.02,129.34], ["창원","Changwon","昌原",35.23,128.68], ["진주","Jinju","晋州",35.18,128.11],
    ["목포","Mokpo","木浦",34.81,126.39], ["여수","Yeosu","丽水",34.76,127.66], ["순천","Suncheon","顺天",34.95,127.49], ["제주","Jeju","济州",33.5,126.53],
    ["서귀포","Seogwipo","西归浦",33.25,126.56], ["안동","Andong","安东",36.57,128.73], ["경주","Gyeongju","庆州",35.86,129.22], ["김해","Gimhae","金海",35.23,128.89],
    ["구미","Gumi","龟尾",36.12,128.34], ["충주","Chungju","忠州",36.99,127.93], ["천안","Cheonan","天安",36.82,127.11], ["홍성","Hongseong","洪城",36.6,126.66],
    ["속초","Sokcho","束草",38.2,128.59], ["평창","Pyeongchang","平昌",37.37,128.39], ["군산","Gunsan","群山",35.97,126.74], ["여주","Yeoju","骊州",37.3,127.64],
    ["베이징","Beijing","北京",39.9,116.41], ["톈진","Tianjin","天津",39.13,117.2], ["상하이","Shanghai","上海",31.23,121.47], ["광저우","Guangzhou","广州",23.13,113.26],
    ["선전","Shenzhen","深圳",22.54,114.06], ["청두","Chengdu","成都",30.57,104.07], ["충칭","Chongqing","重庆",29.56,106.55], ["우한","Wuhan","武汉",30.59,114.31],
    ["시안","Xi'an","西安",34.34,108.94], ["항저우","Hangzhou","杭州",30.27,120.15], ["난징","Nanjing","南京",32.06,118.8], ["선양","Shenyang","沈阳",41.8,123.43],
    ["다롄","Dalian","大连",38.91,121.61], ["칭다오","Qingdao","青岛",36.07,120.38], ["지난","Jinan","济南",36.65,117.12], ["정저우","Zhengzhou","郑州",34.75,113.63],
    ["창사","Changsha","长沙",28.23,112.94], ["쿤밍","Kunming","昆明",25.04,102.72], ["푸저우","Fuzhou","福州",26.07,119.3], ["샤먼","Xiamen","厦门",24.48,118.09],
    ["난창","Nanchang","南昌",28.68,115.86], ["허페이","Hefei","合肥",31.82,117.23], ["하얼빈","Harbin","哈尔滨",45.8,126.53], ["창춘","Changchun","长春",43.82,125.32],
    ["타이위안","Taiyuan","太原",37.87,112.55], ["스자좡","Shijiazhuang","石家庄",38.04,114.51], ["란저우","Lanzhou","兰州",36.06,103.83], ["시닝","Xining","西宁",36.62,101.78],
    ["우루무치","Urumqi","乌鲁木齐",43.83,87.62], ["라싸","Lhasa","拉萨",29.65,91.14], ["구이양","Guiyang","贵阳",26.65,106.63], ["난닝","Nanning","南宁",22.82,108.32],
    ["하이커우","Haikou","海口",20.04,110.32], ["옌지","Yanji","延吉",42.89,129.51], ["옌타이","Yantai","烟台",37.46,121.45], ["웨이하이","Weihai","威海",37.51,122.12],
    ["우시","Wuxi","无锡",31.49,120.31], ["쑤저우","Suzhou","苏州",31.3,120.62], ["닝보","Ningbo","宁波",29.87,121.54], ["원저우","Wenzhou","温州",28.0,120.67],
    ["주하이","Zhuhai","珠海",22.27,113.58], ["둥관","Dongguan","东莞",23.02,113.75], ["몐양","Mianyang","绵阳",31.47,104.68], ["이창","Yichang","宜昌",30.69,111.29],
    ["난핑","Nanping","南平",26.64,118.18], ["류저우","Liuzhou","柳州",24.33,109.41], ["도쿄","Tokyo","东京",35.68,139.69], ["오사카","Osaka","大阪",34.69,135.5],
    ["나고야","Nagoya","名古屋",35.18,136.91], ["삿포로","Sapporo","札幌",43.06,141.35], ["후쿠오카","Fukuoka","福冈",33.59,130.4], ["센다이","Sendai","仙台",38.27,140.87],
    ["히로시마","Hiroshima","广岛",34.39,132.46], ["고베","Kobe","神户",34.69,135.2], ["교토","Kyoto","京都",35.01,135.77], ["요코하마","Yokohama","横滨",35.44,139.64],
    ["니가타","Niigata","新潟",37.92,139.04], ["가나자와","Kanazawa","金泽",36.56,136.66], ["마쓰야마","Matsuyama","松山",33.84,132.77], ["나하","Naha","那霸",26.21,127.68],
    ["가고시마","Kagoshima","鹿儿岛",31.6,130.56], ["구마모토","Kumamoto","熊本",32.8,130.71], ["시즈오카","Shizuoka","静冈",34.98,138.38], ["하마마쓰","Hamamatsu","滨松",34.71,137.73],
    ["오카야마","Okayama","冈山",34.66,133.93], ["다카마쓰","Takamatsu","高松",34.34,134.05], ["도쿠시마","Tokushima","德岛",34.07,134.55], ["고치","Kochi","高知",33.56,133.53],
    ["아오모리","Aomori","青森",40.82,140.75], ["아키타","Akita","秋田",39.72,140.1], ["모리오카","Morioka","盛冈",39.7,141.15], ["하코다테","Hakodate","函馆",41.77,140.73],
    ["도야마","Toyama","富山",36.7,137.21], ["후쿠이","Fukui","福井",36.06,136.22], ["나가사키","Nagasaki","长崎",32.75,129.88], ["오이타","Oita","大分",33.24,131.61],
    ["미야자키","Miyazaki","宫崎",31.91,131.42], ["마쓰에","Matsue","松江",35.47,133.05], ["야마구치","Yamaguchi","山口",34.19,131.47], ["나라","Nara","奈良",34.69,135.8],
    ["와카야마","Wakayama","和歌山",34.23,135.17], ["오쓰","Otsu","大津",35.02,135.86], ["나가노","Nagano","长野",36.65,138.18], ["기타큐슈","Kitakyushu","北九州",33.88,130.88],
    ["타이베이","Taipei","台北",25.03,121.57], ["가오슝","Kaohsiung","高雄",22.63,120.3], ["타이중","Taichung","台中",24.15,120.67], ["타이난","Tainan","台南",22.99,120.21],
    ["신주","Hsinchu","新竹",24.8,120.97], ["화롄","Hualien","花莲",23.99,121.6], ["타이둥","Taitung","台东",22.76,121.14], ["자이","Chiayi","嘉义",23.48,120.45],
    ["하노이","Hanoi","河内",21.03,105.85], ["호치민","Ho Chi Minh City","胡志明市",10.82,106.63], ["다낭","Da Nang","岘港",16.05,108.22], ["하이퐁","Hai Phong","海防",20.86,106.68],
    ["후에","Hue","顺化",16.46,107.59], ["나짱","Nha Trang","芽庄",12.24,109.19], ["껀터","Can Tho","芹苴",10.03,105.78], ["비엔티안","Vientiane","万象",17.97,102.63],
    ["루앙프라방","Luang Prabang","琅勃拉邦",19.89,102.14], ["사바나켓","Savannakhet","沙湾拿吉",16.56,104.75], ["팍세","Pakse","巴色",15.12,105.8], ["프눔펜","Phnom Penh","金边",11.56,104.92],
    ["시엠립","Siem Reap","暹粒",13.36,103.86], ["양곤","Yangon","仰光",16.87,96.2], ["만달레이","Mandalay","曼德勒",21.96,96.09], ["방콕","Bangkok","曼谷",13.76,100.5],
    ["치앙마이","Chiang Mai","清迈",18.79,98.99], ["푸껫","Phuket","普吉",7.88,98.39], ["핫야이","Hat Yai","合艾",7.01,100.47], ["콘깬","Khon Kaen","孔敬",16.43,102.83],
    ["우돈타니","Udon Thani","乌隆他尼",17.42,102.79], ["치앙라이","Chiang Rai","清莱",19.91,99.83], ["나콘랏차시마","Nakhon Ratchasima","呵叻",14.97,102.1], ["쿠알라룸푸르","Kuala Lumpur","吉隆坡",3.14,101.69],
    ["페낭","Penang","槟城",5.41,100.34], ["코타키나발루","Kota Kinabalu","哥打基纳巴卢",5.98,116.07], ["싱가포르","Singapore","新加坡",1.35,103.82], ["마닐라","Manila","马尼拉",14.6,120.98],
    ["세부","Cebu","宿务",10.32,123.89], ["다바오","Davao","达沃",7.07,125.61], ["바기오","Baguio","碧瑶",16.41,120.6], ["일로일로","Iloilo","伊洛伊洛",10.72,122.56],
    ["카가얀","Cagayan de Oro","卡加延德奥罗",8.48,124.65], ["삼보앙가","Zamboanga","三宝颜",6.92,122.08], ["자카르타","Jakarta","雅加达",-6.21,106.85], ["수라바야","Surabaya","泗水",-7.25,112.75],
    ["반둥","Bandung","万隆",-6.92,107.61], ["메단","Medan","棉兰",3.59,98.67], ["덴파사르","Denpasar","登巴萨",-8.65,115.22], ["마카사르","Makassar","望加锡",-5.15,119.43],
    ["발릭파판","Balikpapan","巴厘巴板",-1.27,116.83], ["팔렘방","Palembang","巨港",-2.98,104.76], ["반다아체","Banda Aceh","班达亚齐",5.55,95.32], ["폰티아낙","Pontianak","坤甸",-0.02,109.34],
    ["모스크바","Moscow","莫斯科",55.76,37.62], ["상트페테르부르크","Saint Petersburg","圣彼得堡",59.93,30.36], ["노보시비르스크","Novosibirsk","新西伯利亚",55.03,82.92], ["예카테린부르크","Yekaterinburg","叶卡捷琳堡",56.84,60.61],
    ["블라디보스토크","Vladivostok","符拉迪沃斯托克",43.12,131.89], ["하바롭스크","Khabarovsk","哈巴罗夫斯克",48.48,135.07], ["이르쿠츠크","Irkutsk","伊尔库茨克",52.29,104.28], ["크라스노야르스크","Krasnoyarsk","克拉斯诺亚尔斯克",56.01,92.87],
    ["옴스크","Omsk","鄂木斯克",54.99,73.37], ["사마라","Samara","萨马拉",53.2,50.15], ["카잔","Kazan","喀山",55.79,49.12], ["로스토프나도누","Rostov-on-Don","顿河畔罗斯托夫",47.24,39.71],
    ["소치","Sochi","索契",43.6,39.73], ["무르만스크","Murmansk","摩尔曼斯克",68.96,33.08], ["페트로파블롭스크","Petropavlovsk-Kamchatsky","堪察加彼得罗巴甫洛夫斯克",53.02,158.65], ["유즈노사할린스크","Yuzhno-Sakhalinsk","南萨哈林斯克",46.96,142.74],
    ["야쿠츠크","Yakutsk","雅库茨克",62.03,129.73], ["울란우데","Ulan-Ude","乌兰乌德",51.83,107.58], ["치타","Chita","赤塔",52.03,113.5], ["아르한겔스크","Arkhangelsk","阿尔汉格尔斯克",64.54,40.54],
    ["울란바토르","Ulaanbaatar","乌兰巴托",47.89,106.91], ["알마티","Almaty","阿拉木图",43.24,76.89], ["타슈켄트","Tashkent","塔什干",41.3,69.24], ["델리","Delhi","德里",28.61,77.21],
    ["뭄바이","Mumbai","孟买",19.08,72.88], ["벵갈루루","Bengaluru","班加罗尔",12.97,77.59], ["콜카타","Kolkata","加尔各答",22.57,88.36], ["첸나이","Chennai","金奈",13.08,80.27],
    ["카라치","Karachi","卡拉奇",24.86,67.01], ["이슬라마바드","Islamabad","伊斯兰堡",33.68,73.05], ["라호르","Lahore","拉合尔",31.55,74.34], ["다카","Dhaka","达卡",23.81,90.41],
    ["카트만두","Kathmandu","加德满都",27.72,85.32], ["콜롬보","Colombo","科伦坡",6.93,79.86], ["두바이","Dubai","迪拜",25.2,55.27], ["아부다비","Abu Dhabi","阿布扎比",24.45,54.38],
    ["리야드","Riyadh","利雅得",24.71,46.68], ["테헤란","Tehran","德黑兰",35.69,51.39], ["텔아비브","Tel Aviv","特拉维夫",32.09,34.78], ["이스탄불","Istanbul","伊斯坦布尔",41.01,28.98],
    ["카이로","Cairo","开罗",30.04,31.24], ["요하네스버그","Johannesburg","约翰内斯堡",-26.2,28.05], ["케이프타운","Cape Town","开普敦",-33.92,18.42], ["나이로비","Nairobi","内罗毕",-1.29,36.82],
    ["라고스","Lagos","拉各斯",6.52,3.38], ["카사블랑카","Casablanca","卡萨布兰卡",33.57,-7.59], ["뉴욕","New York","纽约",40.71,-74.01], ["로스앤젤레스","Los Angeles","洛杉矶",34.05,-118.24],
    ["시카고","Chicago","芝加哥",41.88,-87.63], ["휴스턴","Houston","休斯敦",29.76,-95.37], ["피닉스","Phoenix","凤凰城",33.45,-112.07], ["덴버","Denver","丹佛",39.74,-104.99],
    ["시애틀","Seattle","西雅图",47.61,-122.33], ["샌프란시스코","San Francisco","旧金山",37.77,-122.42], ["샌디에이고","San Diego","圣迭戈",32.72,-117.16], ["댈러스","Dallas","达拉斯",32.78,-96.8],
    ["마이애미","Miami","迈阿密",25.76,-80.19], ["애틀랜타","Atlanta","亚特兰大",33.75,-84.39], ["보스턴","Boston","波士顿",42.36,-71.06], ["워싱턴","Washington","华盛顿",38.91,-77.04],
    ["필라델피아","Philadelphia","费城",39.95,-75.17], ["디트로이트","Detroit","底特律",42.33,-83.05], ["미니애폴리스","Minneapolis","明尼阿波利斯",44.98,-93.27], ["세인트루이스","St. Louis","圣路易斯",38.63,-90.2],
    ["라스베이거스","Las Vegas","拉斯维加斯",36.17,-115.14], ["솔트레이크시티","Salt Lake City","盐湖城",40.76,-111.89], ["포틀랜드","Portland","波特兰",45.52,-122.68], ["앵커리지","Anchorage","安克雷奇",61.22,-149.9],
    ["호놀룰루","Honolulu","檀香山",21.31,-157.86], ["오클라호마시티","Oklahoma City","俄克拉何马城",35.47,-97.52], ["캔자스시티","Kansas City","堪萨斯城",39.1,-94.58], ["뉴올리언스","New Orleans","新奥尔良",29.95,-90.07],
    ["샬럿","Charlotte","夏洛特",35.23,-80.84], ["내슈빌","Nashville","纳什维尔",36.16,-86.78], ["오스틴","Austin","奥斯汀",30.27,-97.74], ["인디애나폴리스","Indianapolis","印第安纳波利斯",39.77,-86.16],
    ["콜럼버스","Columbus","哥伦布",39.96,-83.0], ["볼티모어","Baltimore","巴尔的摩",39.29,-76.61], ["토론토","Toronto","多伦多",43.65,-79.38], ["밴쿠버","Vancouver","温哥华",49.28,-123.12],
    ["몬트리올","Montreal","蒙特利尔",45.5,-73.57], ["캘거리","Calgary","卡尔加里",51.05,-114.07], ["멕시코시티","Mexico City","墨西哥城",19.43,-99.13], ["과달라하라","Guadalajara","瓜达拉哈拉",20.67,-103.35],
    ["몬테레이","Monterrey","蒙特雷",25.69,-100.32], ["상파울루","Sao Paulo","圣保罗",-23.55,-46.63], ["리우데자네이루","Rio de Janeiro","里约热内卢",-22.91,-43.17], ["부에노스아이레스","Buenos Aires","布宜诺斯艾利斯",-34.6,-58.38],
    ["산티아고","Santiago","圣地亚哥",-33.45,-70.67], ["리마","Lima","利马",-12.05,-77.04], ["보고타","Bogota","波哥大",4.71,-74.07], ["런던","London","伦敦",51.51,-0.13],
    ["파리","Paris","巴黎",48.86,2.35], ["베를린","Berlin","柏林",52.52,13.4], ["마드리드","Madrid","马德里",40.42,-3.7], ["로마","Rome","罗马",41.9,12.5],
    ["암스테르담","Amsterdam","阿姆斯特丹",52.37,4.9], ["브뤼셀","Brussels","布鲁塞尔",50.85,4.35], ["빈","Vienna","维也纳",48.21,16.37], ["취리히","Zurich","苏黎世",47.38,8.54],
    ["뮌헨","Munich","慕尼黑",48.14,11.58], ["프랑크푸르트","Frankfurt","法兰克福",50.11,8.68], ["함부르크","Hamburg","汉堡",53.55,9.99], ["쾰른","Cologne","科隆",50.94,6.96],
    ["슈투트가르트","Stuttgart","斯图加特",48.78,9.18], ["드레스덴","Dresden","德累斯顿",51.05,13.74], ["코펜하겐","Copenhagen","哥本哈根",55.68,12.57], ["스톡홀름","Stockholm","斯德哥尔摩",59.33,18.07],
    ["오슬로","Oslo","奥斯陆",59.91,10.75], ["헬싱키","Helsinki","赫尔辛基",60.17,24.94], ["바르샤바","Warsaw","华沙",52.23,21.01], ["크라쿠프","Krakow","克拉科夫",50.06,19.94],
    ["프라하","Prague","布拉格",50.08,14.44], ["부다페스트","Budapest","布达佩斯",47.5,19.04], ["리스본","Lisbon","里斯本",38.72,-9.14], ["포르투","Porto","波尔图",41.15,-8.61],
    ["바르셀로나","Barcelona","巴塞罗那",41.39,2.17], ["발렌시아","Valencia","瓦伦西亚",39.47,-0.38], ["세비야","Seville","塞维利亚",37.39,-5.98], ["밀라노","Milan","米兰",45.46,9.19],
    ["베니스","Venice","威尼斯",45.44,12.32], ["나폴리","Naples","那不勒斯",40.85,14.27], ["팔레르모","Palermo","巴勒莫",38.12,13.36], ["아테네","Athens","雅典",37.98,23.73],
    ["더블린","Dublin","都柏林",53.35,-6.26], ["에든버러","Edinburgh","爱丁堡",55.95,-3.19], ["글래스고","Glasgow","格拉斯哥",55.86,-4.25], ["맨체스터","Manchester","曼彻斯特",53.48,-2.24],
    ["버밍엄","Birmingham","伯明翰",52.49,-1.89], ["브리스틀","Bristol","布里斯托尔",51.45,-2.59], ["리옹","Lyon","里昂",45.76,4.84], ["마르세유","Marseille","马赛",43.3,5.37],
    ["키예프","Kyiv","基辅",50.45,30.52], ["민스크","Minsk","明斯克",53.9,27.57], ["리가","Riga","里加",56.95,24.11], ["탈린","Tallinn","塔林",59.44,24.75],
    ["빌뉴스","Vilnius","维尔纽斯",54.69,25.28], ["베오그라드","Belgrade","贝尔格莱德",44.79,20.45], ["부쿠레슈티","Bucharest","布加勒斯特",44.43,26.1], ["소피아","Sofia","索非亚",42.7,23.32],
    ["자그레브","Zagreb","萨格勒布",45.81,15.98], ["시드니","Sydney","悉尼",-33.87,151.21], ["멜버른","Melbourne","墨尔本",-37.81,144.96], ["브리즈번","Brisbane","布里斯班",-27.47,153.03],
    ["퍼스","Perth","珀斯",-31.95,115.86], ["애들레이드","Adelaide","阿德莱德",-34.93,138.6], ["오클랜드","Auckland","奥克兰",-36.85,174.76], ["웰링턴","Wellington","惠灵顿",-41.29,174.78]
  ];

  function gridLatLon(g) {
    g = String(g || '').trim().toUpperCase();
    if (g.length < 4) return null;
    var lon = (g.charCodeAt(0) - 65) * 20 - 180 + (+g.charAt(2)) * 2 + 1;
    var lat = (g.charCodeAt(1) - 65) * 10 - 90 + (+g.charAt(3)) + 0.5;
    return [lat, lon];
  }

  function cityOf(grid) {
    var ll = gridLatLon(grid);
    if (!ll) return '';
    var best = -1, bestKm = 1e9, i, la, lo, dLat, dLon, h, km;
    var r = Math.PI / 180;
    for (i = 0; i < CITIES.length; i++) {
      la = CITIES[i][3];
      lo = CITIES[i][4];
      dLat = (la - ll[0]) * r;
      dLon = (lo - ll[1]) * r;
      h = Math.sin(dLat / 2) * Math.sin(dLat / 2)
        + Math.cos(ll[0] * r) * Math.cos(la * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      km = 2 * 6371 * Math.asin(Math.sqrt(h));
      if (km < bestKm) { bestKm = km; best = i; }
    }
    if (best < 0 || bestKm > 350) return '';
    var idx = lang() === 'ko' ? 0 : (lang() === 'zh' ? 2 : 1);
    return CITIES[best][idx] || CITIES[best][1];
  }

  /* ── 시각(KST) ───────────────────────────────────────── */
  function kstParts(dateStr, timeStr) {
    if (!dateStr || dateStr.length !== 8) return null;
    var tm = String(timeStr || '0000');
    while (tm.length < 4) tm = '0' + tm;
    var ms = Date.UTC(+dateStr.slice(0, 4), +dateStr.slice(4, 6) - 1, +dateStr.slice(6, 8),
      +tm.slice(0, 2), +tm.slice(2, 4)) + 9 * 3600 * 1000;
    var d = new Date(ms);
    function two(n) { return n < 10 ? '0' + n : '' + n; }
    return {
      key: d.getUTCFullYear() + '-' + two(d.getUTCMonth() + 1) + '-' + two(d.getUTCDate()),
      md: two(d.getUTCMonth() + 1) + '.' + two(d.getUTCDate()),
      hm: two(d.getUTCHours()) + ':' + two(d.getUTCMinutes())
    };
  }

  function todayKey() {
    var now = new Date(Date.now() + 9 * 3600 * 1000);
    function two(n) { return n < 10 ? '0' + n : '' + n; }
    return now.getUTCFullYear() + '-' + two(now.getUTCMonth() + 1) + '-' + two(now.getUTCDate());
  }

  function tidy(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ── 자료 ─────────────────────────────────────────────── */
  function adopt(list, live) {
    state.qsos = list.slice();
    state.qsos.sort(function (a, b) {
      return (b.date + b.time).localeCompare(a.date + a.time);
    });
    state.live = live;
    state.total = state.qsos.length;

    /* 첫 교신/N회째 — 오래된 기록부터 세어 그 콜사인의 몇 번째 교신인지(_n)를 적어 둔다. */
    apiDay = {};
    var asc = state.qsos.slice().sort(function (a, b) {
      return (a.date + a.time).localeCompare(b.date + b.time);
    });
    var seen = {}, byCall = {};
    for (var s = 0; s < asc.length; s++) {
      var qq = asc[s];
      seen[qq.call] = (seen[qq.call] || 0) + 1;
      qq._n = seen[qq.call];
      /* 같은 콜사인과 교신한 전체 기록 — 서랍에 첫 교신부터 차례로 담아 둔다. */
      (byCall[qq.call] || (byCall[qq.call] = [])).push(qq);
      var dk = qq.call + '|' + qq.date;
      apiDay[dk] = (apiDay[dk] || 0) + 1;
    }
    state.byCall = byCall;
    state.openRows = {};

    var bands = {}, countries = {}, today = 0, tk = todayKey();
    for (var i = 0; i < state.qsos.length; i++) {
      var q = state.qsos[i];
      var k = kstParts(q.date, q.time);
      if (k && k.key === tk) today++;
      var c = q.ctry || guessCountry(q.call);
      if (c) countries[c] = 1;
      if (q.band) bands[q.band] = (bands[q.band] || 0) + 1;
    }
    state.today = today;
    state.countries = Object.keys(countries).length;
    state.bands = bands;
    render();
    maybeQslFromUrl();
  }

  function fail() {
    // API에 닿지 못하면 마지막으로 받아 둔 기록으로 채운다.
    if (window.__LOGBOOK_SEED) {
      adopt(window.__LOGBOOK_SEED.slice(), false);
      return;
    }
    var s = document.createElement('script');
    s.src = 'assets/logbook-seed.js?v=seed1209';
    s.onload = function () {
      if (window.__LOGBOOK_SEED) adopt(window.__LOGBOOK_SEED.slice(), false);
      else showError();
    };
    s.onerror = showError;
    document.head.appendChild(s);
  }

  function showError() {
    if (el.note) el.note.textContent = t('log.error');
    if (el.note) el.note.hidden = false;
    if (el.empty) { el.empty.textContent = t('log.error'); el.empty.hidden = false; }
  }

  function load() {
    if (el.note) { el.note.textContent = t('log.loading'); el.note.hidden = false; }
    fetch(ENDPOINT + '?action=logbook&t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(function (d) {
        if (!d || !d.ok) { fail(); return; }
        adopt(d.qsos || [], true);
      })
      .catch(fail);
  }

  /* ── 서랍 (같은 콜사인 전체 기록) ──────────────────────── */
  function rowKey(q) { return q.call + '|' + q.date + '|' + q.time; }

  function drawerId(q) {
    return 'log-drawer-' + String(q.call).replace(/[^A-Za-z0-9]/g, '_') + '-' + q.date + q.time;
  }

  function histOf(call) {
    return (state.byCall && state.byCall[call]) || [];
  }

  function drawerHtml(q) {
    var list = histOf(q.call);
    if (list.length < 2) return '';
    var items = '';
    for (var i = 0; i < list.length; i++) {
      var h = list[i];
      var k = kstParts(h.date, h.time);
      var when = k ? (k.key.replace(/-/g, '.') + ' ' + k.hm) : '–';
      var rst = (h.rs || h.rr) ? ((h.rs || '–') + ' / ' + (h.rr || '–')) : '–';
      var nth = h._n || (i + 1);
      var conf = qrzConfirmed(h);
      var hIssued = issuedOf(h);
      items += '<li class="log-drawer-item' + (h === q ? ' is-now' : '') + '">'
        + '<span class="log-drawer-nth' + (nth > 1 ? ' is-nth' : '') + '">'
        + (nth > 1 ? nthBadge(nth) : t('log.badgeNew')) + '</span>'
        + '<span class="log-drawer-when">' + when + '</span>'
        + '<span class="log-drawer-sep" aria-hidden="true"></span>'
        + '<span class="log-drawer-band">' + (h.band || '–') + '</span>'
        + '<span class="log-drawer-rst">' + rst + '</span>'
        + '<span class="log-drawer-pwr">' + (h.pwr ? String(h.pwr).replace(/\s*W$/i, '') + 'W' : '–') + '</span>'
        + '<span class="log-drawer-flags">'
        + '<span class="log-drawer-conf ' + (conf ? 'is-conf' : 'is-unconf') + '">'
        + t(conf ? 'log.badgeConf' : 'log.badgeUnconf') + '</span>'
        + (h === q ? '<span class="log-drawer-now">' + t('log.drawerNow') + '</span>' : '')
        + '<button class="log-qsl-btn log-qsl-btn-sm' + (hIssued ? ' is-issued' : '') + '" type="button"'
        + ' data-qsl-key="' + rowKey(h) + '"'
        + ' aria-label="' + t('qsl.btnAria').replace('{call}', h.call) + '"'
        + ' title="' + (hIssued
          ? t('qsl.badgeTitle').replace('{time}', kstStamp(hIssued.t)).replace('{method}', qslMethodName(hIssued.m))
          : t('qsl.btnAria').replace('{call}', h.call)) + '">'
        + (hIssued ? t('qsl.badge') : t('qsl.btn')) + '</button>'
        + '</span>'
        + '</li>';
    }
    var open = !!state.openRows[rowKey(q)];
    return '<tr class="log-drawer-row" id="' + drawerId(q) + '"' + (open ? '' : ' hidden') + '>'
      + '<td colspan="6"><div class="log-drawer">'
      + '<p class="log-drawer-head"><b>' + q.call + '</b>'
      + '<span>' + t('log.drawerHead') + '</span>'
      + '<span>' + t('log.drawerCount').replace('{n}', list.length) + '</span></p>'
      + '<ol class="log-drawer-list">' + items + '</ol>'
      + '</div></td></tr>';
  }

  function setDrawer(btn, open) {
    var key = btn.getAttribute('data-key');
    var row = document.getElementById(btn.getAttribute('aria-controls'));
    if (open) state.openRows[key] = 1;
    else delete state.openRows[key];
    if (row) row.hidden = !open;
    if (btn.classList) btn.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  /* ── 그리기 ───────────────────────────────────────────── */
  function matches(q, term) {
    if (!term) return true;
    var hay = [q.call, q.ctry, countryName(q.ctry, q.call), cityOf(q.grid),
      q.band, q.grid].join(' ').toLowerCase();
    return hay.indexOf(term) >= 0;
  }

  function filtered() {
    var term = state.q.trim().toLowerCase();
    var out = [];
    for (var i = 0; i < state.qsos.length; i++) {
      var q = state.qsos[i];
      if (state.band && q.band !== state.band) continue;
      if (!matches(q, term)) continue;
      out.push(q);
    }
    return out;
  }

  /* ── 방향별 전파 통계 (최근 70건) ─────────────────────────
     · 각 기록의 그리드를 춘천 PM37uu 기준 방위각으로 바꿔 8방위로 나눈다.
     · 새 교신이 들어올 때마다 render() 안에서 다시 센다. */
  var DIR_N = 70;
  var HOME = { lat: 37.8588, lon: 127.7354 };
  var DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  /* 3×3 격자 배치 — 가운데 칸은 내 위치 */
  var DIR_LAYOUT = ['NW', 'N', 'NE', 'W', '', 'E', 'SW', 'S', 'SE'];

  function gridLatLon(g) {
    if (!g || g.length < 4) return null;
    g = String(g).toUpperCase();
    var A = g.charCodeAt(0) - 65, B = g.charCodeAt(1) - 65;
    var C = g.charCodeAt(2) - 48, D = g.charCodeAt(3) - 48;
    if (A < 0 || A > 17 || B < 0 || B > 17 || C < 0 || C > 9 || D < 0 || D > 9) return null;
    var lon0 = -180 + A * 20 + C * 2;
    var lat0 = -90 + B * 10 + D;
    var lon = lon0 + 1, lat = lat0 + 0.5;
    if (g.length >= 6) {
      var E = g.charCodeAt(4) - 65, F = g.charCodeAt(5) - 65;
      if (E >= 0 && E < 24 && F >= 0 && F < 24) {
        lon = lon0 + (E + 0.5) * 5 / 60;
        lat = lat0 + (F + 0.5) * 2.5 / 60;
      }
    }
    return { lat: lat, lon: lon };
  }

  function bearingTo(lat, lon) {
    var r = Math.PI / 180;
    var la1 = HOME.lat * r, la2 = lat * r, dl = (lon - HOME.lon) * r;
    var y = Math.sin(dl) * Math.cos(la2);
    var x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dl);
    return (Math.atan2(y, x) / r + 360) % 360;
  }

  function dirOf(brg) {
    return DIRS[Math.floor((brg + 22.5) / 45) % 8];
  }

  function rstNum(v) {
    var m = String(v == null ? '' : v).match(/-?\d+/);
    return m ? parseInt(m[0], 10) : null;
  }

  function sgn(n) {
    return (n > 0 ? '+' : '') + n;
  }

  function fill(str, map) {
    return String(str).replace(/\{(\w+)\}/g, function (all, k) {
      return map[k] != null ? map[k] : all;
    });
  }

  function renderDirs() {
    if (!el.dirGrid) return;
    var recent = state.qsos.slice(0, DIR_N);
    var agg = {}, i, n;
    for (i = 0; i < DIRS.length; i++) {
      agg[DIRS[i]] = { c: 0, rs: 0, rsn: 0, rr: 0, rrn: 0, km: 0, kmn: 0, kx: 0 };
    }
    var used = 0, skipped = 0;
    for (i = 0; i < recent.length; i++) {
      var q = recent[i];
      var ll = gridLatLon(q.grid);
      if (!ll) { skipped++; continue; }
      var d = agg[dirOf(bearingTo(ll.lat, ll.lon))];
      if (!d) { skipped++; continue; }
      d.c++; used++;
      var a = rstNum(q.rs), b = rstNum(q.rr);
      if (a !== null) { d.rs += a; d.rsn++; }
      if (b !== null) { d.rr += b; d.rrn++; }
      var km = Number(q.km);
      if (isFinite(km) && km > 0) { d.km += km; d.kmn++; if (km > d.kx) d.kx = km; }
    }

    var html = '';
    for (i = 0; i < DIR_LAYOUT.length; i++) {
      n = DIR_LAYOUT[i];
      if (!n) {
        html += '<div class="log-dir-cell log-dir-home" role="listitem">'
          + '<span class="log-dir-name">' + t('dir.home') + '</span>'
          + '<span class="log-dir-meta">' + t('dir.homeSub') + '</span>'
          + '</div>';
        continue;
      }
      var g = agg[n];
      var pct = used ? Math.round(g.c * 100 / used) : 0;
      var rs = g.rsn ? Math.round(g.rs / g.rsn) : null;
      var rr = g.rrn ? Math.round(g.rr / g.rrn) : null;
      var rst = (rs === null && rr === null) ? '–'
        : fill(t('dir.rst'), { a: rs === null ? '–' : sgn(rs), b: rr === null ? '–' : sgn(rr) });
      var km = g.kmn ? fill(t('dir.km'), {
        a: tidy(Math.round(g.km / g.kmn)), b: tidy(Math.round(g.kx))
      }) : '–';
      html += '<div class="log-dir-cell' + (g.c ? '' : ' is-empty') + '" role="listitem"'
        + ' aria-label="' + n + ' — ' + tidy(g.c * 1) + '">'
        + '<span class="log-dir-name">' + n + '</span>'
        + '<span class="log-dir-bar"><i style="width:' + pct + '%"></i></span>'
        + '<span class="log-dir-count">' + fill(t('dir.count'), {
          n: tidy(g.c), p: pct, u: g.c === 1 ? t('dir.unitOne') : t('dir.unitMany')
        }) + '</span>'
        + '<span class="log-dir-meta" title="' + t('dir.legend') + '">' + rst + '</span>'
        + '<span class="log-dir-meta">' + km + '</span>'
        + '</div>';
    }
    el.dirGrid.innerHTML = html;

    if (el.dirLegend) {
      el.dirLegend.textContent = t('dir.legend') + (skipped ? ' ' + fill(t('dir.skip'), { n: skipped }) : '');
    }
    if (el.dirRead) {
      var sw = agg.SW.c + agg.W.c + agg.E.c;
      el.dirRead.textContent = fill(t('dir.read'), { sw: used ? Math.round(sw * 100 / used) : 0 });
    }
  }

  function renderBands() {
    if (el.bands) {
      el.bands.innerHTML = '';
      var order = Object.keys(state.bands).sort(function (a, b) {
        return state.bands[b] - state.bands[a];
      });
      var all = document.createElement('button');
      all.type = 'button';
      all.className = 'log-chip' + (state.band ? '' : ' is-on');
      all.setAttribute('aria-pressed', state.band ? 'false' : 'true');
      all.innerHTML = '<span>' + t('log.allBands') + '</span><b>' + state.total + '</b>';
      all.addEventListener('click', function () { state.band = ''; state.page = 1; render(); });
      el.bands.appendChild(all);
      for (var i = 0; i < order.length; i++) {
        (function (b) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'log-chip' + (state.band === b ? ' is-on' : '');
          btn.setAttribute('aria-pressed', state.band === b ? 'true' : 'false');
          btn.innerHTML = '<span>' + b + '</span><b>' + state.bands[b] + '</b>';
          btn.addEventListener('click', function () { state.band = b; state.page = 1; render(); });
          el.bands.appendChild(btn);
        })(order[i]);
      }
    }
    if (el.bandList) {
      var html = '';
      var ks = Object.keys(state.bands).sort(function (a, b) { return state.bands[b] - state.bands[a]; });
      for (var j = 0; j < ks.length; j++) {
        html += '<li><b>' + ks[j] + '</b><span>' + tidy(state.bands[ks[j]]) + '</span></li>';
      }
      el.bandList.innerHTML = html;
    }
  }

  function render() {
    if (el.total) el.total.textContent = tidy(state.total);
    if (el.today) el.today.textContent = tidy(state.today);
    if (el.ctry) el.ctry.textContent = tidy(state.countries);
    renderBands();
    renderDirs();

    var rows = filtered();
    var pages = Math.max(1, Math.ceil(rows.length / PAGE));
    if (state.page > pages) state.page = pages;
    var from = (state.page - 1) * PAGE;
    var slice = rows.slice(from, from + PAGE);

    if (el.body) {
      var html = '';
      for (var i = 0; i < slice.length; i++) {
        var q = slice[i];
        var k = kstParts(q.date, q.time);
        var place = [countryName(q.ctry, q.call), cityOf(q.grid)].filter(Boolean).join(' · ');
        var rst = (q.rs || q.rr) ? ((q.rs || '–') + ' / ' + (q.rr || '–')) : '–';
        var km = q.km ? tidy(q.km) + ' km' : (q.grid || '–');
        var pwr = q.pwr ? String(q.pwr).replace(/\s*W$/i, '') + 'W' : '–';
        var pwrM = q.pwr ? '<span class="log-pwr log-pwr-m">' + pwr + '</span>' : '';
        var nth = q._n || 1;
        var conf = qrzConfirmed(q);
        var hist = histOf(q.call);
        var open = !!state.openRows[rowKey(q)];
        var issued = issuedOf(q);
        var qslBtn = '<button class="log-qsl-btn" type="button"'
          + ' data-qsl-key="' + rowKey(q) + '"'
          + ' aria-label="' + t('qsl.btnAria').replace('{call}', q.call) + '"'
          + ' title="' + t('qsl.btnAria').replace('{call}', q.call) + '">'
          + t('qsl.btn') + '</button>';
        var qslTag = issued
          ? '<span class="log-tag log-tag-qsl" title="'
            + t('qsl.badgeTitle').replace('{time}', kstStamp(issued.t)).replace('{method}', qslMethodName(issued.m))
            + '">' + t('qsl.issuedBadge') + '</span>'
          : '';
        var drawerBtn = hist.length > 1
          ? ' <button class="log-drawer-btn' + (open ? ' is-open' : '') + '" type="button"'
            + ' data-call="' + q.call + '" data-key="' + rowKey(q) + '"'
            + ' aria-controls="' + drawerId(q) + '"'
            + ' aria-expanded="' + (open ? 'true' : 'false') + '"'
            + ' title="' + t('log.drawerAria').replace('{call}', q.call) + '">'
            + t('log.drawerBtn').replace('{n}', hist.length)
            + '<span class="log-drawer-caret" aria-hidden="true"></span></button>'
          : '';
        var nthTag = nth > 1
          ? '<span class="log-tag log-tag-nth" title="'
            + t('log.badgeNthTitle').replace('{n}', nth) + '">' + nthBadge(nth) + '</span>'
          : '<span class="log-tag log-tag-new">' + t('log.badgeNew') + '</span>';
        var tags = '<span class="log-tags">'
          + nthTag
          + '<span class="log-tag ' + (conf ? 'log-tag-conf' : 'log-tag-unconf') + '">'
          + t(conf ? 'log.badgeConf' : 'log.badgeUnconf') + '</span>'
          + qslTag
          + '</span>';
        html += '<tr>'
          + '<td class="log-t"><span class="log-date">' + (k ? k.key.replace(/-/g, '.') : '–') + '</span> '
          + '<span class="log-time">' + (k ? k.hm : '') + '</span></td>'
          + '<td class="log-c"><span class="log-callrow"><b class="mono">' + q.call + '</b>' + qslBtn + '</span>' + drawerBtn
          + tags
          + (place ? '<span class="log-place">' + place + '</span>' : '') + '</td>'
          + '<td class="log-b"><span class="log-band">' + (q.band || '–') + '</span>' + pwrM + '</td>'
          + '<td class="log-r"><span class="log-rst">' + rst + '</span></td>'
          + '<td class="log-p"><span class="log-pwr">' + pwr + '</span></td>'
          + '<td class="log-km">' + km + '</td>'
          + '</tr>'
          + drawerHtml(q);
      }
      el.body.innerHTML = html;
    }

    if (el.empty) {
      el.empty.hidden = slice.length > 0;
      el.empty.textContent = t('log.empty');
    }
    if (el.page) el.page.textContent = t('log.page').replace('{n}', state.page).replace('{m}', pages);
    if (el.prev) el.prev.disabled = state.page <= 1;
    if (el.next) el.next.disabled = state.page >= pages;

    if (el.note) {
      el.note.hidden = false;
      el.note.textContent = t('log.note') + ' ' + t('log.badgeNote') + ' ' + t('log.drawerNote');
    }
    if (el.stale) {
      el.stale.hidden = !!state.live;
      if (!state.live) el.stale.textContent = t('log.stale');
    }
  }

  /* ── QSL 카드 (소양강댐 · 1안) ────────────────────────────
     · 교신일지 각 행의 QSL 단추로 카드를 그려 PNG 저장 · 이미지 복사 ·
       인쇄/PDF · 바로가기 링크 복사를 한다.
     · 같은 콜사인과 두 번째 이후 교신이면 N회차 기념 카드로 그린다
       (★ 2nd QSO 배지 · 이번 교신 날짜 강조 · 지난 교신 날짜 병기 · 골드 악센트).
     · PNG 저장·복사·인쇄를 하면 발급 기록을 localStorage 에 남기고,
       모달 확인창과 일지 행의 QSL ✓ 배지로 보여 준다.
     · ?qsl=콜사인#logbook 로 열면 그 콜사인의 가장 최근 교신 카드를 바로 띄운다.
     ─────────────────────────────────────────────────────── */
  var QSL_LS = 'ds2yto_qsl_issued_v1';
  var QSL_W = 1120, QSL_H = 720, QSL_DPR = 1.5;
  /* 배경 6종 — credit 은 그 사진을 골랐을 때 카드 우하단에 그대로 적는 문구,
     place 는 카드 좌상단에 적는 자리 — 소양강댐 사진이 아니면 댐 이름은 빠진다. */
  var QSL_BGS = [
    { src: 'assets/qsl-soyang-dam.jpg', credit: 'Photo: Jjw / Wikimedia Commons (CC BY-SA 3.0)', place: 'Soyang Dam · Chuncheon, South Korea', lbl: 'qsl.bgDam', code: 'soyang-dam' },
    { src: 'assets/qsl-soyang-sun.jpg', credit: 'Photo: *Youngjin / Wikimedia Commons (CC BY-SA 4.0)', place: 'Soyang Dam · Chuncheon, South Korea', lbl: 'qsl.bgSun', code: 'soyang-sun' },
    { src: 'assets/qsl-soyang-view.jpg', credit: 'Photo: *Youngjin / Wikimedia Commons (CC BY-SA 4.0)', place: 'Soyang Dam · Chuncheon, South Korea', lbl: 'qsl.bgView', code: 'soyang-view' },
    /* 2026-12-17 아침 우두동에서 담은 대룡산 설산 — cap 은 카드 아래줄 왼쪽에 카드 글씨로 적는 사진 캡션.
       (사진에 글자를 구워 넣으면 카드의 하단 그라데이션에 눌려 흐려지므로 카드가 직접 그린다) */
    { src: 'assets/qsl-daeryongsan-snow.jpg', credit: 'Photo: DS2YTO · Chuncheon', place: 'Daeryongsan · Chuncheon, South Korea', lbl: 'qsl.bgDaeryong', code: 'daeryongsan', cap: '춘천 대룡산 · 2026.12.17' },
    { src: 'assets/gallery/gallery-04-sunset-lake.jpg', credit: 'DS2YTO Gallery · Chuncheon', place: 'Chuncheon, South Korea', lbl: 'qsl.bgLake', code: 'gallery-sunset' },
    { src: 'assets/gallery/gallery-16-night-shack.jpg', credit: 'DS2YTO Shack · Chuncheon', place: 'Chuncheon, South Korea', lbl: 'qsl.bgShack', code: 'shack' }
  ];
  var QSL_MY_GRID = 'PM37uu';
  var FONT_SANS = '"Helvetica Neue", Helvetica, Arial, "Segoe UI", Roboto, '
    + '"Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  var FONT_MONO = '"SF Mono", SFMono-Regular, Menlo, Consolas, "JetBrains Mono", "Liberation Mono", monospace';

  var qslIssued = {};
  try {
    var qslRaw = localStorage.getItem(QSL_LS);
    if (qslRaw) qslIssued = JSON.parse(qslRaw) || {};
  } catch (e) { qslIssued = {}; }

  /* 배경 사진 한 장씩 — state 0 없음 · 1 받는 중 · 2 준비됨 · 3 실패 */
  var qslBgs = [], qslBgIdx = 0, qslLastBg = -1, qslPrefetching = false;
  for (var bi = 0; bi < QSL_BGS.length; bi++) {
    qslBgs.push({ src: QSL_BGS[bi].src, credit: QSL_BGS[bi].credit, place: QSL_BGS[bi].place,
      lbl: QSL_BGS[bi].lbl, code: QSL_BGS[bi].code, cap: QSL_BGS[bi].cap, img: null, state: 0, cbs: [] });
  }
  var qslUI = null, qslQ = null, qslUrlDone = false;
  var qslCache = { key: '', url: '', blob: null };
  var qslBgList = [], qslUserBg = false, qslAllBusy = false;

  /* ── 교신 스샷(qsl-shots/index.json + Apps Script qslshots) ─────
     · 상대 콜사인 일치 + 교신 시각 오차 ±3분 이내일 때만 그 교신에 붙인다.
     · 정적 목록(repo qsl-shots/index.json)과 노트북이 새로 올린 Apps Script 목록을 합친다. */
  var QSL_SHOTS = [];
  var qslShotsLoaded = false, qslShotsLoading = false, qslShotsCbs = [];

  function qslEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function utcMsOf(date, time) {
    var ds = String(date || '');
    if (ds.length !== 8) return NaN;
    var tm = String(time || '0000');
    while (tm.length < 4) tm = '0' + tm;
    return Date.UTC(+ds.slice(0, 4), +ds.slice(4, 6) - 1, +ds.slice(6, 8),
      +tm.slice(0, 2), +tm.slice(2, 4));
  }

  function shotKeyOf(s) {
    return String(s.call).toUpperCase() + '|' + s.utc + '|' + String(s.band || '').toLowerCase();
  }

  function addShot(s) {
    if (!s || !s.call || !/^\d{12}$/.test(String(s.utc || ''))) return;
    var k = shotKeyOf(s);
    for (var i = 0; i < QSL_SHOTS.length; i++) {
      if (shotKeyOf(QSL_SHOTS[i]) === k) {
        if (QSL_SHOTS[i].kind !== 'file' && s.kind === 'file') QSL_SHOTS[i] = s;
        return;
      }
    }
    QSL_SHOTS.push(s);
  }

  function loadQslShots(cb) {
    if (cb) {
      if (qslShotsLoaded) { cb(); return; }
      qslShotsCbs.push(cb);
    }
    if (qslShotsLoaded || qslShotsLoading) return;
    qslShotsLoading = true;
    var left = 2;
    function oneDone() {
      if (--left > 0) return;
      qslShotsLoaded = true;
      qslShotsLoading = false;
      var cbs = qslShotsCbs.slice();
      qslShotsCbs = [];
      for (var i = 0; i < cbs.length; i++) { try { cbs[i](); } catch (e) { /* 하나가 틀려도 나머지는 그린다 */ } }
    }
    fetch('qsl-shots/index.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var arr = (d && d.shots) || [];
        for (var i = 0; i < arr.length; i++) {
          var a = arr[i];
          addShot({ kind: 'file', call: String(a.call || '').toUpperCase(), utc: String(a.utc || ''),
            band: String(a.band || ''), src: 'qsl-shots/' + String(a.file || '').replace(/^\/+/, ''), id: String(a.file || '') });
        }
      })
      .catch(function () { /* 목록이 없어도 카드는 그대로 만든다 */ })
      .then(oneDone);
    fetch(ENDPOINT + '?action=qslshots&t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var arr = (d && d.shots) || [];
        for (var i = 0; i < arr.length; i++) {
          var a = arr[i];
          if (!a || !a.utc || !a.call) continue;
          addShot({ kind: 'api', call: String(a.call).toUpperCase(), utc: String(a.utc), band: String(a.band || ''), id: String(a.id || '') });
        }
      })
      .catch(function () {})
      .then(oneDone);
  }

  function shotFor(q) {
    var qm = utcMsOf(q.date, q.time);
    if (!isFinite(qm)) return null;
    var best = null, bestDiff = 1e9;
    for (var i = 0; i < QSL_SHOTS.length; i++) {
      var s = QSL_SHOTS[i];
      if (String(s.call).toUpperCase() !== String(q.call).toUpperCase()) continue;
      if (s.band && q.band && String(s.band).toLowerCase() !== String(q.band).toLowerCase()) continue;
      var sm = utcMsOf(String(s.utc).slice(0, 8), String(s.utc).slice(8, 12));
      if (!isFinite(sm)) continue;
      var diff = Math.abs(sm - qm);
      if (diff > 180000) continue;
      if (diff < bestDiff || (diff === bestDiff && best && best.kind !== 'file' && s.kind === 'file')) {
        best = s; bestDiff = diff;
      }
    }
    return best;
  }

  function shotKstText(utc) {
    var ms = utcMsOf(String(utc).slice(0, 8), String(utc).slice(8, 12));
    if (!isFinite(ms)) return '';
    var d = new Date(ms + 9 * 3600 * 1000);
    function two(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getUTCFullYear() + '-' + two(d.getUTCMonth() + 1) + '-' + two(d.getUTCDate())
      + ' ' + two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + ' KST';
  }

  function qsoByKey(key) {
    for (var i = 0; i < state.qsos.length; i++) {
      if (rowKey(state.qsos[i]) === key) return state.qsos[i];
    }
    return null;
  }

  function issuedOf(q) {
    return qslIssued[rowKey(q)] || null;
  }

  function qslMethodName(m) {
    if (m === 'png') return t('qsl.methodPng');
    if (m === 'copy') return t('qsl.methodCopy');
    if (m === 'print') return t('qsl.methodPrint');
    return String(m || '');
  }

  function kstStamp(ms) {
    var d = new Date(ms + 9 * 3600 * 1000);
    function two(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getUTCFullYear() + '.' + two(d.getUTCMonth() + 1) + '.' + two(d.getUTCDate())
      + ' ' + two(d.getUTCHours()) + ':' + two(d.getUTCMinutes());
  }

  function markIssued(q, method) {
    var rec = { t: Date.now(), m: method };
    qslIssued[rowKey(q)] = rec;
    try { localStorage.setItem(QSL_LS, JSON.stringify(qslIssued)); } catch (e) { /* 저장이 막혀도 화면에는 보인다 */ }
    logQslReceipt(q, method);
    if (qslQ === q) showIssuedBanner(rec);
    render();
  }

  /* 받아 간 사실을 서버(Apps Script ?action=qsl → qsl_log 탭)에 조용히 한 줄 남긴다.
     방문자 흐름은 그대로 둔다 — 응답을 기다리지 않고, 실패해도 아무것도 알리지 않는다. */
  function logQslReceipt(q, method) {
    try {
      var bg = '';
      var bd = qslBgList[qslBgIdx];
      if (bd && bd.kind === 'shot') bg = 'contact-shot';
      else if (bd && bd.bi != null && qslBgs[bd.bi]) bg = String(qslBgs[bd.bi].src).split('/').pop().replace(/\.[a-z0-9]+$/i, '');
      var body = JSON.stringify({
        qsl: {
          call: q.call, date: q.date, band: q.band, mode: q.mode,
          method: method, bg: bg
        }
      });
      fetch(ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        keepalive: true,
        cache: 'no-store',
        body: body
      }).catch(function () { /* 기록이 안 되어도 카드는 그대로 준다 */ });
    } catch (e) { /* 기록이 안 되어도 카드는 그대로 준다 */ }
  }

  /* ── 배경 사진 ───────────────────────────────────────── */
  function loadQslBgAt(idx, cb) {
    var b = qslBgs[idx];
    if (!b) { cb(); return; }
    if (b.state === 2 || b.state === 3) { cb(); return; }
    b.cbs.push(cb);
    if (b.state === 1) return;
    b.state = 1;
    var img = new Image();
    img.onload = function () { b.img = img; b.state = 2; flushQslBg(idx); };
    img.onerror = function () { b.state = 3; flushQslBg(idx); };
    try { img.decoding = 'async'; } catch (e) { /* 무시 */ }
    img.src = b.src;
  }

  function flushQslBg(idx) {
    var b = qslBgs[idx];
    if (!b) return;
    var cbs = b.cbs.slice();
    b.cbs = [];
    for (var i = 0; i < cbs.length; i++) { try { cbs[i](); } catch (e) { /* 하나가 틀려도 나머지는 그린다 */ } }
  }

  /* 카드를 처음 연 뒤 나머지 배경을 한 장씩 미리 받아 둔다 — '배경 바꾸기'가 곧바로 된다. */
  function prefetchQslBgs() {
    if (qslPrefetching) return;
    qslPrefetching = true;
    var i = 0;
    (function next() {
      while (i < qslBgs.length && (qslBgs[i].state === 2 || qslBgs[i].state === 3)) i++;
      if (i >= qslBgs.length) { qslPrefetching = false; return; }
      loadQslBgAt(i, function () { i++; setTimeout(next, 40); });
    })();
  }

  /* 이번 카드에 쓸 배경 — 무작위, 직전에 쓴 배경은 연속으로 나오지 않는다 */
  function pickQslBg() {
    var n = qslBgs.length;
    var idx = Math.floor(Math.random() * n) % n;
    if (n > 1 && idx === qslLastBg) idx = (idx + 1 + Math.floor(Math.random() * (n - 1))) % n;
    qslLastBg = idx;
    return idx;
  }

  /* ── 이번 교신에 쓸 배경 목록 ─────────────────────────
     · 교신 스샷이 있으면 [실제 스샷, 소양강 3종, 대룡산 설산, 갤러리 2종],
       없으면 [소양강 3종, 대룡산 설산, 갤러리 2종]. */
  function buildQslBgList(q, preferShot) {
    var list = [], s = shotFor(q);
    if (s) {
      list.push({ kind: 'shot', shot: s, img: s._img || null, state: s._img ? 2 : 0, cbs: [],
        place: 'WSJT-X KR screen · ' + shotKstText(s.utc),
        credit: 'WSJT-X KR screen capture · DS2YTO' });
    }
    for (var i = 0; i < qslBgs.length; i++) {
      list.push({ kind: 'static', bi: i, lbl: qslBgs[i].lbl, code: qslBgs[i].code, cap: qslBgs[i].cap,
        place: qslBgs[i].place, credit: qslBgs[i].credit });
    }
    qslBgList = list;
    if (s && preferShot) { qslBgIdx = 0; qslLastBg = -1; }
    else if (!s) { qslBgIdx = pickQslBg(); }
    else if (qslBgIdx >= list.length) qslBgIdx = 0;
    return list;
  }

  function loadBgDesc(idx, cb) {
    var bg = qslBgList[idx];
    if (!bg) { cb(); return; }
    if (bg.kind === 'static') { loadQslBgAt(bg.bi, cb); return; }
    var s = bg.shot;
    if (s._img) { bg.img = s._img; bg.state = 2; cb(); return; }
    bg.cbs = bg.cbs || [];
    bg.cbs.push(cb);
    if (bg.state === 1) return;
    bg.state = 1;
    function flush() {
      var cbs = bg.cbs; bg.cbs = [];
      for (var i = 0; i < cbs.length; i++) { try { cbs[i](); } catch (e) { /* 하나가 틀려도 나머지는 그린다 */ } }
    }
    function ok(img) { s._img = img; bg.img = img; bg.state = 2; flush(); }
    function fail() { bg.state = 3; flush(); }
    function startSrc(src) {
      var img = new Image();
      img.onload = function () { ok(img); };
      img.onerror = fail;
      try { img.decoding = 'async'; } catch (e) { /* 무시 */ }
      img.src = src;
    }
    if (s.kind === 'file') { startSrc(s.src); return; }
    if (s._src) { startSrc(s._src); return; }
    fetch(ENDPOINT + '?action=qslshot&id=' + encodeURIComponent(s.id) + '&t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok || !d.b64) { fail(); return; }
        s._src = 'data:image/jpeg;base64,' + d.b64;
        startSrc(s._src);
      })
      .catch(fail);
  }

  function bgLabel(d) {
    if (!d) return '';
    if (d.kind === 'shot') return t('qsl.bgShot');
    return t(d.lbl || 'qsl.bgShot');
  }

  function bgCode(d, idx) {
    if (d && d.kind === 'shot') return 'shot';
    if (d && d.code) return d.code;
    return 'bg' + idx;
  }

  /* 배경 선택 칩 — 이 카드에 쓸 수 있는 배경을 모두 늘어놓는다 */
  function renderQslBgChips() {
    if (!qslUI || !qslUI.bgs) return;
    var html = '<span class="qsl-bgs-label">' + qslEsc(t('qsl.bgPick')) + '</span>';
    for (var i = 0; i < qslBgList.length; i++) {
      var d = qslBgList[i];
      html += '<button class="qsl-bgchip' + (d.kind === 'shot' ? ' is-shot' : '') + (i === qslBgIdx ? ' is-on' : '') + '" type="button" data-qsl-bg="' + i + '" aria-pressed="' + (i === qslBgIdx ? 'true' : 'false') + '">'
        + (d.kind === 'shot' ? '<span aria-hidden="true">📷</span>' : '') + qslEsc(bgLabel(d)) + '</button>';
    }
    qslUI.bgs.innerHTML = html;
  }

  function selectQslBg(idx, cb) {
    if (!qslQ || !qslUI || idx < 0 || idx >= qslBgList.length) return;
    qslBgIdx = idx;
    qslUserBg = true;
    renderQslBgChips();
    var q = qslQ;
    loadBgDesc(idx, function () {
      if (qslQ !== q || qslBgIdx !== idx) { if (cb) cb(); return; }
      drawQsl(qslUI.canvas, q);
      if (cb) cb();
    });
  }

  function coverDraw(ctx, img, x, y, w, h) {
    var ir = img.width / img.height, r = w / h, sw, sh, sx, sy;
    if (ir > r) { sh = img.height; sw = sh * r; sx = (img.width - sw) / 2; sy = 0; }
    else { sw = img.width; sh = sw / r; sx = 0; sy = (img.height - sh) / 2; }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  /* ── 글자 도우미 ─────────────────────────────────────── */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function trackedWidth(ctx, text, sp) {
    var w = 0;
    for (var i = 0; i < text.length; i++) w += ctx.measureText(text.charAt(i)).width + sp;
    return text.length ? w - sp : 0;
  }

  function drawTracked(ctx, text, x, y, sp, align) {
    var align0 = ctx.textAlign;
    ctx.textAlign = 'left';
    var w = trackedWidth(ctx, text, sp);
    var cx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + sp;
    }
    ctx.textAlign = align0;
    return w;
  }

  /* 데이터 다듬기 — 기록의 날짜·시각은 UTC 이다. */
  function fmtDate(d) {
    d = String(d || '');
    return d.length === 8 ? d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8) : (d || '—');
  }

  function fmtTime(tm) {
    tm = String(tm || '');
    while (tm.length < 4) tm = '0' + tm;
    return tm.slice(0, 2) + ':' + tm.slice(2, 4);
  }

  function padRst(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    var m = s.match(/^([+\-]?)(\d{1,3})$/);
    if (!m) return s;
    var n = m[2];
    while (n.length < 2) n = '0' + n;
    return m[1] + n;
  }

  function freqText(f) {
    if (f == null || f === '') return '';
    var n = Number(f);
    if (!isFinite(n)) return String(f);
    return n.toFixed(3);
  }

  /* 재교신 카드에 적을 직전 교신들 (최대 3건) */
  function priorQsos(q, max) {
    var list = histOf(q.call);
    var at = -1;
    for (var i = 0; i < list.length; i++) {
      if (rowKey(list[i]) === rowKey(q)) { at = i; break; }
    }
    if (at < 1) return [];
    var from = Math.max(0, at - max);
    return list.slice(from, at);
  }

  /* ── 카드 그리기 ─────────────────────────────────────── */
  function drawQsl(canvas, q) {
    var n = q._n || 1;
    var special = n > 1;
    var ctx = canvas.getContext('2d');
    canvas.width = QSL_W * QSL_DPR;
    canvas.height = QSL_H * QSL_DPR;
    ctx.setTransform(QSL_DPR, 0, 0, QSL_DPR, 0, 0);
    ctx.clearRect(0, 0, QSL_W, QSL_H);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    /* 배경 — 교신 스샷이 있으면 그 실제 화면, 없으면 소양강·대룡산·갤러리 사진 */
    var bgD = qslBgList[qslBgIdx] || null;
    var bg = null;
    if (bgD) {
      var bgImg = bgD.kind === 'static' ? (qslBgs[bgD.bi] && qslBgs[bgD.bi].img) : bgD.img;
      bg = { img: bgImg || null, place: bgD.place, credit: bgD.credit, cap: bgD.cap };
    }
    if (bg && bg.img) {
      coverDraw(ctx, bg.img, 0, 0, QSL_W, QSL_H);
    } else {
      var fb = ctx.createLinearGradient(0, 0, 0, QSL_H);
      fb.addColorStop(0, '#16283c');
      fb.addColorStop(0.55, '#0b1524');
      fb.addColorStop(1, '#05080f');
      ctx.fillStyle = fb;
      ctx.fillRect(0, 0, QSL_W, QSL_H);
    }

    /* 위·아래 어둡게 — 글자가 사진에 묻히지 않게 */
    var gTop = ctx.createLinearGradient(0, 0, 0, 250);
    gTop.addColorStop(0, 'rgba(4,7,13,0.52)');
    gTop.addColorStop(1, 'rgba(4,7,13,0)');
    ctx.fillStyle = gTop;
    ctx.fillRect(0, 0, QSL_W, 250);
    var gBot = ctx.createLinearGradient(0, 360, 0, QSL_H);
    gBot.addColorStop(0, 'rgba(4,7,13,0)');
    gBot.addColorStop(0.6, 'rgba(4,7,13,0.3)');
    gBot.addColorStop(1, 'rgba(4,7,13,0.62)');
    ctx.fillStyle = gBot;
    ctx.fillRect(0, 360, QSL_W, QSL_H - 360);

    /* 좌상단 — DS2YTO · 소양강댐 · 그리드 */
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 76px ' + FONT_SANS;
    drawTracked(ctx, 'DS2YTO', 52, 100, 0.6);
    var sub1 = (bg && bg.place ? bg.place : 'Soyang Dam · Chuncheon, South Korea') + ' · ';
    ctx.font = '500 19px ' + FONT_SANS;
    ctx.fillStyle = 'rgba(238,243,251,0.96)';
    ctx.fillText(sub1, 48, 138);
    var sx = 48 + ctx.measureText(sub1).width;
    ctx.font = '700 19px ' + FONT_SANS;
    ctx.fillStyle = '#59b6ff';
    ctx.fillText(QSL_MY_GRID, sx + 1, 138);
    ctx.restore();

    /* 우상단 — 상대 콜사인 박스 */
    var bRight = 1073, bTop = 38, bH = 80;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 16;
    ctx.font = '700 25px ' + FONT_SANS;
    var callW = trackedWidth(ctx, q.call, 4.2);
    ctx.font = '600 10.5px ' + FONT_SANS;
    var labW = trackedWidth(ctx, 'CONFIRMING QSO WITH', 2.0);
    var bW = Math.max(202, Math.max(callW, labW) + 46);
    var bX = bRight - bW;
    roundRect(ctx, bX, bTop, bW, bH, 10);
    ctx.fillStyle = 'rgba(9,13,21,0.58)';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = special ? 'rgba(255,214,150,0.72)' : 'rgba(255,214,150,0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    var bcx = bX + bW / 2;
    ctx.fillStyle = 'rgba(233,190,122,0.96)';
    ctx.font = '600 10.5px ' + FONT_SANS;
    drawTracked(ctx, 'CONFIRMING QSO WITH', bcx, bTop + 24, 2.0, 'center');
    ctx.fillStyle = '#f3c579';
    ctx.font = '700 25px ' + FONT_SANS;
    drawTracked(ctx, q.call, bcx, bTop + 59, 4.2, 'center');
    ctx.textAlign = 'left';
    ctx.restore();

    /* 재교신 — ★ N회차 QSO 배지 */
    if (special) {
      var starTxt = '\u2605';
      var restTxt = ' ' + ordinalEn(n) + ' QSO';
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 14;
      ctx.font = '700 15px ' + FONT_SANS;
      var starW = ctx.measureText(starTxt).width;
      var restW = trackedWidth(ctx, restTxt, 1.6);
      var nW = starW + restW + 34;
      var nH = 32;
      var nX = bRight - nW, nY = bTop + bH + 9;
      roundRect(ctx, nX, nY, nW, nH, 16);
      ctx.fillStyle = 'rgba(38,29,10,0.74)';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,214,150,0.78)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      var tx = nX + (nW - (starW + restW)) / 2;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8fe3ff';
      ctx.fillText(starTxt, tx, nY + 21);
      ctx.fillStyle = '#ffd9a0';
      drawTracked(ctx, restTxt, tx + starW, nY + 21, 1.6);
      ctx.textAlign = 'left';
      ctx.restore();
    }

    /* 하단 기록 패널 — 재교신이면 조금 위로 올려 지난 교신 줄을 담는다 */
    var pX = 40, pW = 1040;
    var pY = special ? 481 : 507;
    var pH = special ? 191 : 165;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 6;
    roundRect(ctx, pX, pY, pW, pH, 10);
    ctx.fillStyle = 'rgba(9,13,20,0.82)';
    ctx.fill();
    ctx.restore();
    roundRect(ctx, pX + 0.5, pY + 0.5, pW - 1, pH - 1, 10);
    ctx.strokeStyle = special ? 'rgba(255,214,150,0.30)' : 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (special) {
      var acc = ctx.createLinearGradient(pX + 30, 0, pX + pW - 30, 0);
      acc.addColorStop(0, 'rgba(255,214,150,0)');
      acc.addColorStop(0.5, 'rgba(255,214,150,0.85)');
      acc.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = acc;
      ctx.fillRect(pX + 30, pY + 1, pW - 60, 2);
    }

    var cols = [74, 272, 470, 668, 866];
    var labelY = special ? 513 : 539;
    var valueY = labelY + 31;
    var labels = ['DATE / UTC', 'BAND / FREQ', 'MODE', 'RST (S/R)', 'POWER / RIG'];
    ctx.fillStyle = 'rgba(156,168,187,0.95)';
    ctx.font = '600 10px ' + FONT_SANS;
    for (var li = 0; li < labels.length; li++) {
      drawTracked(ctx, labels[li], cols[li], labelY, 1.6);
    }

    /* 날짜 (재교신이면 더 크고 골드로) */
    ctx.fillStyle = special ? '#ffd9a0' : '#ffffff';
    ctx.font = '700 ' + (special ? 28 : 21) + 'px ' + FONT_MONO;
    ctx.fillText(fmtDate(q.date), cols[0], valueY);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 ' + (special ? 26 : 21) + 'px ' + FONT_MONO;
    ctx.fillText(fmtTime(q.time), cols[0], special ? valueY + 29 : valueY + 29);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px ' + FONT_MONO;
    var fq = freqText(q.freq);
    ctx.fillText((q.band || '—') + (fq ? ' · ' + fq : ''), cols[1], valueY);
    ctx.fillText(q.mode || 'FT8', cols[2], valueY);
    ctx.fillText((padRst(q.rs) || '–') + ' / ' + (padRst(q.rr) || '–'), cols[3], valueY);
    var pwr = q.pwr ? String(q.pwr).replace(/\s*W$/i, '') + 'W · IC-705' : 'IC-705';
    ctx.fillText(pwr, cols[4], valueY);

    /* 재교신 — 지난 교신 날짜를 작게 */
    if (special) {
      var prev = priorQsos(q, 3);
      if (prev.length) {
        var hist = '';
        for (var pi = 0; pi < prev.length; pi++) {
          hist += (pi ? '   ·   ' : '') + ordinalEn(prev[pi]._n || pi + 1) + ' QSO  ' + fmtDate(prev[pi].date);
        }
        ctx.font = '600 11.5px ' + FONT_MONO;
        ctx.fillStyle = 'rgba(255,214,150,0.9)';
        ctx.fillText(hist, cols[0], pY + 122);
      }
    }

    /* 구분선 · 하단 줄 */
    var divY = 621;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(74, divY, 972, 1);

    var antY = 648;
    ctx.font = '500 13px ' + FONT_SANS;
    ctx.fillStyle = 'rgba(214,222,235,0.92)';
    ctx.fillText('ANT: Mobile Whip / Stealth Wire · jangsh1015.github.io', 74, antY);

    var conf = qrzConfirmed(q);
    ctx.font = '700 12px ' + FONT_MONO;
    ctx.fillStyle = conf ? '#2ee0a0' : 'rgba(201,211,230,0.9)';
    ctx.textAlign = 'right';
    ctx.fillText(conf ? '✓ QRZ CONFIRMED · TNX & 73 de DS2YTO' : 'TNX FOR QSO · 73 de DS2YTO', 1046, 646);
    ctx.textAlign = 'left';

    /* 사진 출처 (CC BY-SA 3.0 표기) */
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 8;
    ctx.font = '500 11px ' + FONT_SANS;
    ctx.fillStyle = 'rgba(228,234,244,0.9)';
    ctx.textAlign = 'right';
    if (bg && bg.credit) ctx.fillText(bg.credit, 1068, 688);
    /* 사진에 붙은 짧은 캡션 (예: 춘천 대룡산 · 2026.12.17) — 같은 아래줄 왼쪽에 */
    if (bg && bg.cap) {
      ctx.font = '500 12.5px ' + FONT_SANS;
      ctx.fillStyle = 'rgba(232,238,247,0.92)';
      drawTracked(ctx, bg.cap, 74, 688, 0.5);
    }
    ctx.restore();
    ctx.textAlign = 'left';

    /* 재교신 — 은은한 골드 테두리 */
    if (special) {
      ctx.strokeStyle = 'rgba(255,214,150,0.26)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, QSL_W - 2, QSL_H - 2);
    }

    qslCache.key = '';
    qslCache.url = '';
    qslCache.blob = null;
  }

  /* ── 모달 ─────────────────────────────────────────────── */
  function ensureQslUI() {
    if (qslUI) return qslUI;
    var host = document.createElement('div');
    host.className = 'qsl-modal';
    host.id = 'qsl-modal';
    host.hidden = true;
    host.innerHTML =
      '<div class="qsl-panel" role="dialog" aria-modal="true" aria-labelledby="qsl-title">'
      + '<div class="qsl-head">'
      + '<p class="qsl-title" id="qsl-title"></p>'
      + '<button class="qsl-close" type="button" data-qsl-close>'
      + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>'
      + '</button>'
      + '</div>'
      + '<div class="qsl-issued" id="qsl-issued" role="status" hidden></div>'
      + '<div class="qsl-stage"><canvas id="qsl-canvas" width="1120" height="720"></canvas></div>'
      + '<div class="qsl-bgs" id="qsl-bgs"></div>'
      + '<div class="qsl-acts">'
      + '<button class="qsl-act is-main" type="button" data-qsl-act="png"></button>'
      + '<button class="qsl-act" type="button" data-qsl-act="bg">'
      + '<svg class="qsl-act-ico" viewBox="0 0 24 24" aria-hidden="true">'
      + '<path d="M4.5 8.2h10.2a4 4 0 0 1 4 4v.9M19.5 15.8H9.3a4 4 0 0 1-4-4v-.9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
      + '<path d="M6.6 5.4 4.1 8.2l2.5 2.8M17.4 12.8l2.5 2.8-2.5 2.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
      + '</svg><span data-qsl-bg-label></span>'
      + '</button>'
      + '<button class="qsl-act" type="button" data-qsl-act="copy"></button>'
      + '<button class="qsl-act" type="button" data-qsl-act="print"></button>'
      + '<button class="qsl-act" type="button" data-qsl-act="link"></button>'
      + '<button class="qsl-act" type="button" data-qsl-act="all"></button>'
      + '</div>'
      + '<p class="qsl-msg" id="qsl-msg" hidden></p>'
      + '<p class="qsl-note" id="qsl-note"></p>'
      + '</div>';
    document.body.appendChild(host);

    var layer = document.createElement('div');
    layer.id = 'qsl-print-layer';
    document.body.appendChild(layer);

    qslUI = {
      host: host,
      panel: host.querySelector('.qsl-panel'),
      title: host.querySelector('#qsl-title'),
      close: host.querySelector('[data-qsl-close]'),
      issued: host.querySelector('#qsl-issued'),
      canvas: host.querySelector('#qsl-canvas'),
      bgs: host.querySelector('#qsl-bgs'),
      acts: {
        png: host.querySelector('[data-qsl-act="png"]'),
        bg: host.querySelector('[data-qsl-act="bg"]'),
        bgLabel: host.querySelector('[data-qsl-bg-label]'),
        copy: host.querySelector('[data-qsl-act="copy"]'),
        print: host.querySelector('[data-qsl-act="print"]'),
        link: host.querySelector('[data-qsl-act="link"]'),
        all: host.querySelector('[data-qsl-act="all"]')
      },
      msg: host.querySelector('#qsl-msg'),
      note: host.querySelector('#qsl-note')
    };

    host.addEventListener('click', function (ev) {
      if (ev.target === host) { closeQsl(); return; }
      var node = ev.target;
      while (node && node !== host) {
        if (node.getAttribute && node.getAttribute('data-qsl-close') != null) { closeQsl(); return; }
        var bgi = node.getAttribute && node.getAttribute('data-qsl-bg');
        if (bgi != null) { selectQslBg(+bgi); return; }
        var act = node.getAttribute && node.getAttribute('data-qsl-act');
        if (act) { runQslAction(act); return; }
        node = node.parentNode;
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && qslUI && !qslUI.host.hidden) closeQsl();
    });

    return qslUI;
  }

  function paintQslUI() {
    if (!qslUI || !qslQ) return;
    var n = qslQ._n || 1;
    qslUI.title.innerHTML = t('qsl.title') + ' · <b>' + qslQ.call + '</b>'
      + (n > 1 ? ' <span class="qsl-nth">' + t('qsl.nth').replace('{o}', ordinalEn(n)).replace('{n}', n) + '</span>' : '');
    qslUI.close.setAttribute('aria-label', t('qsl.close'));
    qslUI.close.title = t('qsl.close');
    qslUI.acts.png.textContent = t('qsl.save');
    qslUI.acts.bgLabel.textContent = t('qsl.bgSwitch');
    qslUI.acts.bg.title = t('qsl.bgSwitchTitle');
    qslUI.acts.bg.setAttribute('aria-label', t('qsl.bgSwitchTitle'));
    qslUI.acts.copy.textContent = t('qsl.copy');
    qslUI.acts.print.textContent = t('qsl.print');
    qslUI.acts.link.textContent = t('qsl.link');
    if (qslUI.acts.all) {
      qslUI.acts.all.textContent = t('qsl.saveAll');
      qslUI.acts.all.title = t('qsl.saveAll');
      qslUI.acts.all.setAttribute('aria-label', t('qsl.saveAll'));
    }
    qslUI.note.textContent = t('qsl.note');
    renderQslBgChips();
  }

  function showIssuedBanner(rec) {
    if (!qslUI) return;
    if (!rec) {
      qslUI.issued.hidden = true;
      qslUI.issued.innerHTML = '';
      return;
    }
    qslUI.issued.hidden = false;
    qslUI.issued.innerHTML = '<span class="qsl-issued-ico" aria-hidden="true">✓</span>'
      + '<span class="qsl-issued-txt"><b>' + t('qsl.issuedBanner') + '</b>'
      + '<span>' + kstStamp(rec.t) + ' (KST) · ' + qslMethodName(rec.m) + '</span></span>';
  }

  var qslMsgTimer = null;
  function qslMsg(text, isErr) {
    if (!qslUI) return;
    qslUI.msg.hidden = false;
    qslUI.msg.textContent = text;
    qslUI.msg.className = 'qsl-msg' + (isErr ? ' is-err' : '');
    clearTimeout(qslMsgTimer);
    qslMsgTimer = setTimeout(function () {
      if (qslUI) qslUI.msg.hidden = true;
    }, 6000);
  }

  function openQsl(q) {
    var ui = ensureQslUI();
    qslQ = q;
    qslUserBg = false;
    buildQslBgList(q, true);
    paintQslUI();
    ui.host.hidden = false;
    document.documentElement.classList.add('qsl-open');
    ui.msg.hidden = true;
    drawQsl(ui.canvas, q);
    var idx = qslBgIdx;
    loadBgDesc(idx, function () {
      if (qslQ === q && qslBgIdx === idx) drawQsl(ui.canvas, q);
      prefetchQslBgs();
    });
    showIssuedBanner(issuedOf(q));
    /* 스샷 목록이 아직 안 왔으면, 도착하면 그 교신 스샷을 기본 배경으로 올린다 */
    if (!qslShotsLoaded) {
      loadQslShots(function () {
        if (qslQ === q && !qslUserBg) {
          buildQslBgList(q, true);
          paintQslUI();
          drawQsl(ui.canvas, q);
          loadBgDesc(qslBgIdx, function () { if (qslQ === q) drawQsl(ui.canvas, q); });
        }
      });
    }
    try { ui.close.focus(); } catch (e) { /* 포커스가 막혀도 열린다 */ }
  }

  function closeQsl() {
    if (!qslUI || qslUI.host.hidden) return;
    qslUI.host.hidden = true;
    document.documentElement.classList.remove('qsl-open');
    qslQ = null;
  }

  /* '배경 바꾸기' — 다음 배경으로 넘기고 카드·PNG 캐시를 바로 새로 그린다.
     아직 받지 않은 사진이면 받은 뒤에 그린다 — 앨범과 카드가 어긎나지 않게. */
  function switchQslBg() {
    if (!qslQ || !qslUI || !qslBgList.length) return;
    selectQslBg((qslBgIdx + 1) % qslBgList.length);
  }

  /* ── 동작 6가지 ─────────────────────────────────────── */
  function runQslAction(act) {
    if (!qslQ) return;
    if (act === 'png') savePng();
    else if (act === 'bg') switchQslBg();
    else if (act === 'copy') copyImage();
    else if (act === 'print') printCard();
    else if (act === 'link') copyLink();
    else if (act === 'all') saveAllPngs();
  }

  function qslFileName() {
    return 'DS2YTO_QSL_' + String(qslQ.call).replace(/[^A-Za-z0-9]/g, '') + '_' + qslQ.date + '.png';
  }

  function qslFileNameFor(bgIdx) {
    var d = qslBgList[bgIdx];
    return 'DS2YTO_QSL_' + String(qslQ.call).replace(/[^A-Za-z0-9]/g, '') + '_' + qslQ.date + '_' + bgCode(d, bgIdx) + '.png';
  }

  function downloadUrl(url, name) {
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  /* 배경별 모두 저장 — 배경을 하나씩 그려 PNG로 내려받는다 */
  function saveAllPngs() {
    if (!qslQ || !qslUI || qslAllBusy) return;
    var q = qslQ, n = qslBgList.length;
    qslAllBusy = true;
    qslUserBg = true;
    var i = 0;
    function next() {
      if (qslQ !== q) { qslAllBusy = false; return; }
      if (i >= n) {
        qslAllBusy = false;
        qslMsg(t('qsl.savedAll').replace('{n}', n), false);
        markIssued(q, 'png');
        return;
      }
      var at = i++;
      qslBgIdx = at;
      renderQslBgChips();
      loadBgDesc(at, function () {
        if (qslQ !== q) { qslAllBusy = false; return; }
        drawQsl(qslUI.canvas, q);
        var url = '';
        try { url = qslUI.canvas.toDataURL('image/png'); } catch (e) { url = ''; }
        if (url) downloadUrl(url, qslFileNameFor(at));
        setTimeout(next, 650);
      });
    }
    next();
  }

  /* 카드 그림은 한 번만 PNG 로 만들어 두고 저장·복사·인쇄가 함께 쓴다. */
  function qslCardUrl(q) {
    var key = rowKey(q);
    if (qslCache.key === key && qslCache.url) return qslCache.url;
    var url = '';
    try { url = qslUI.canvas.toDataURL('image/png'); } catch (e) { url = ''; }
    if (!url) return '';
    qslCache.key = key;
    qslCache.url = url;
    qslCache.blob = null;
    return url;
  }

  function qslCardBlob(q) {
    var url = qslCardUrl(q);
    if (!url) return null;
    if (qslCache.blob) return qslCache.blob;
    var comma = url.indexOf(',');
    if (comma < 0) return null;
    var bin = atob(url.slice(comma + 1));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    qslCache.blob = new Blob([bytes], { type: 'image/png' });
    return qslCache.blob;
  }

  function savePng() {
    var q = qslQ;
    var blob = qslCardBlob(q);
    if (!blob) { qslMsg(t('qsl.saveFail'), true); return; }
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = qslFileName();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    qslMsg(t('qsl.saved'), false);
    markIssued(q, 'png');
  }

  function copyImage() {
    var q = qslQ;
    if (!navigator.clipboard || !navigator.clipboard.write || !window.ClipboardItem) {
      qslMsg(t('qsl.copyUnsupported'), true);
      return;
    }
    var blob = qslCardBlob(q);
    if (!blob) { qslMsg(t('qsl.copyFail'), true); return; }

    /* 사파리는 사용자 손짓 안에서 ClipboardItem 을 만들어야 해서, 미리 만든 blob 으로 바로 만든다. */
    var item = null;
    try { item = new ClipboardItem({ 'image/png': blob }); }
    catch (e) {
      try { item = new ClipboardItem({ 'image/png': Promise.resolve(blob) }); }
      catch (e2) { qslMsg(t('qsl.copyUnsupported'), true); return; }
    }
    qslMsg(t('qsl.copying'), false);
    var done = false;
    var timer = setTimeout(function () {
      if (!done) { done = true; qslMsg(t('qsl.copyFail'), true); }
    }, 8000);
    navigator.clipboard.write([item]).then(function () {
      clearTimeout(timer);
      if (done) return;
      done = true;
      qslMsg(t('qsl.copyOk'), false);
      markIssued(q, 'copy');
    }, function () {
      clearTimeout(timer);
      if (done) return;
      done = true;
      qslMsg(t('qsl.copyFail'), true);
    });
  }

  function printCard() {
    var q = qslQ;
    var data = qslCardUrl(q);
    if (!data) { qslMsg(t('qsl.printFail'), true); return; }
    var layer = document.getElementById('qsl-print-layer');
    if (!layer) return;
    layer.innerHTML = '<img alt="DS2YTO QSL card · ' + q.call + '" src="' + data + '">';
    document.documentElement.classList.add('qsl-printing');
    function done() {
      document.documentElement.classList.remove('qsl-printing');
      window.removeEventListener('afterprint', done);
    }
    window.addEventListener('afterprint', done);
    markIssued(q, 'print');
    setTimeout(function () {
      try { window.print(); } catch (e) { done(); }
    }, 120);
  }

  function copyLink() {
    var q = qslQ;
    var url = 'https://jangsh1015.github.io/?qsl=' + encodeURIComponent(q.call) + '#logbook';
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-100px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      qslMsg(ok ? t('qsl.linkOk') : t('qsl.linkFail'), !ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        qslMsg(t('qsl.linkOk'), false);
      }, fallback);
    } else {
      fallback();
    }
  }

  /* ── ?qsl=콜사인 바로가기 ─────────────────────────────── */
  function maybeQslFromUrl() {
    if (qslUrlDone) return;
    var m = (location.search || '').match(/[?&]qsl=([^&#]*)/);
    if (!m) return;
    qslUrlDone = true;
    var call = m[1];
    try { call = decodeURIComponent(m[1]); } catch (e) { call = m[1]; }
    call = String(call).trim().toUpperCase();
    if (!call) return;
    if ((location.hash || '').toLowerCase() !== '#logbook') {
      try { location.hash = 'logbook'; } catch (e) { /* 해시가 안 바뀌어도 검색은 한다 */ }
    }
    if (el.search) el.search.value = call;
    state.q = call;
    state.page = 1;
    render();
    var hit = null;
    for (var i = 0; i < state.qsos.length; i++) {
      if (String(state.qsos[i].call).toUpperCase() === call) { hit = state.qsos[i]; break; }
    }
    if (hit) setTimeout(function () { openQsl(hit); }, 80);
  }

  /* ── 첫 화면 QSL 발급소 — 콜사인으로 내 교신과 QSL 카드를 바로 ── */
  var issueForm = document.getElementById('qsl-issue-form');
  var issueInput = document.getElementById('qsl-issue-call');
  var issueMsg = document.getElementById('qsl-issue-msg');
  var issueMsgTimer = null;
  var picker = null;

  function setIssuePlaceholder() {
    if (issueInput) issueInput.placeholder = t('qslIssue.placeholder');
  }

  function issueSay(text, isErr) {
    if (!issueMsg) return;
    issueMsg.hidden = false;
    issueMsg.textContent = text;
    issueMsg.className = 'ck-qsl-msg' + (isErr ? ' is-err' : '');
    clearTimeout(issueMsgTimer);
    issueMsgTimer = setTimeout(function () { if (issueMsg) issueMsg.hidden = true; }, 8000);
  }

  function closePicker() {
    if (!picker || picker.hidden) return;
    picker.hidden = true;
    if (!qslUI || qslUI.host.hidden) document.documentElement.classList.remove('qsl-open');
  }

  function ensurePicker() {
    if (picker) return picker;
    var host = document.createElement('div');
    host.className = 'qsl-picker';
    host.id = 'qsl-picker';
    host.hidden = true;
    host.innerHTML =
      '<div class="qsl-picker-panel" role="dialog" aria-modal="true" aria-labelledby="qsl-picker-title">'
      + '<div class="qsl-picker-head">'
      + '<p class="qsl-picker-title" id="qsl-picker-title"></p>'
      + '<button class="qsl-close" type="button" data-qsl-picker-close>'
      + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>'
      + '</button></div>'
      + '<ul class="qsl-picker-list" id="qsl-picker-list"></ul>'
      + '</div>';
    document.body.appendChild(host);
    host.addEventListener('click', function (ev) {
      if (ev.target === host) { closePicker(); return; }
      var node = ev.target;
      while (node && node !== host) {
        if (node.getAttribute && node.getAttribute('data-qsl-picker-close') != null) { closePicker(); return; }
        var pk = node.getAttribute && node.getAttribute('data-qsl-pick');
        if (pk != null) {
          var qq = qsoByKey(pk);
          closePicker();
          if (qq) openQsl(qq);
          return;
        }
        node = node.parentNode;
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && picker && !picker.hidden) closePicker();
    });
    picker = host;
    return host;
  }

  function openPicker(call, list) {
    var p = ensurePicker();
    var titleEl = p.querySelector('#qsl-picker-title');
    titleEl.innerHTML = qslEsc(t('qslIssue.pick')).replace('{call}', '<b>' + qslEsc(call) + '</b>').replace('{n}', list.length);
    var ul = p.querySelector('#qsl-picker-list');
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      var k = kstParts(q.date, q.time);
      var shot = shotFor(q);
      var when = k ? (k.key.replace(/-/g, '.') + ' ' + k.hm) : '–';
      html += '<li><button class="qsl-picker-row" type="button" data-qsl-pick="' + qslEsc(rowKey(q)) + '">'
        + '<span class="qsl-picker-main">'
        + '<span class="qsl-picker-when">' + qslEsc(when) + ' KST</span>'
        + '<span class="qsl-picker-band">' + qslEsc(q.band || '—') + '</span>'
        + (shot ? '<span class="qsl-picker-tag">\ud83d\udcf7 ' + qslEsc(t('qslIssue.hasShot')) + '</span>' : '')
        + '</span><span class="qsl-picker-go">QSL \u2192</span></button></li>';
    }
    ul.innerHTML = html;
    var cb = p.querySelector('[data-qsl-picker-close]');
    if (cb) cb.setAttribute('aria-label', t('qslIssue.pickClose'));
    p.hidden = false;
    document.documentElement.classList.add('qsl-open');
    try { (p.querySelector('.qsl-picker-row') || cb).focus(); } catch (e) { /* 포커스가 막혀도 열린다 */ }
  }

  function runIssueLookup(call) {
    var hits = [];
    for (var i = 0; i < state.qsos.length; i++) {
      if (String(state.qsos[i].call).toUpperCase() === call) hits.push(state.qsos[i]);
    }
    hits.sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); });
    if (!hits.length) {
      issueSay(t('qslIssue.notFound').replace('{call}', call), true);
      return;
    }
    if (issueMsg) issueMsg.hidden = true;
    if (hits.length === 1) { openQsl(hits[0]); return; }
    openPicker(call, hits);
  }

  function doIssueLookup() {
    if (!issueInput) return;
    var call = String(issueInput.value || '').toUpperCase().replace(/[^A-Z0-9\/]/g, '');
    if (!call) { issueSay(t('qslIssue.empty'), true); return; }
    var started = Date.now();
    (function waitLog() {
      if (state.qsos && state.qsos.length) { runIssueLookup(call); return; }
      if (Date.now() - started > 15000) { issueSay(t('qslIssue.waiting'), true); return; }
      issueSay(t('qslIssue.searching'), false);
      setTimeout(waitLog, 250);
    })();
  }

  if (issueForm) {
    issueForm.addEventListener('submit', function (ev) { ev.preventDefault(); doIssueLookup(); });
    setIssuePlaceholder();
  }

  /* ── 사건 ─────────────────────────────────────────────── */
  if (el.body) {
    /* 서랍 단추 — 누르면 그 콜사인의 전체 기록이 줄 아래로 펼쳐지고, 다시 누르면 접힌다. */
    el.body.addEventListener('click', function (ev) {
      var node = ev.target;
      while (node && node !== el.body) {
        if (node.classList && node.classList.contains('log-qsl-btn')) {
          var qq = qsoByKey(node.getAttribute('data-qsl-key'));
          if (qq) { ev.preventDefault(); openQsl(qq); }
          return;
        }
        if (node.classList && node.classList.contains('log-drawer-btn')) {
          setDrawer(node, !state.openRows[node.getAttribute('data-key')]);
          return;
        }
        node = node.parentNode;
      }
    });
  }

  if (el.search) {
    var timer = null;
    el.search.addEventListener('input', function () {
      clearTimeout(timer);
      var v = el.search.value;
      timer = setTimeout(function () {
        state.q = v;
        state.page = 1;
        render();
      }, 120);
    });
  }
  if (el.prev) {
    el.prev.addEventListener('click', function () {
      if (state.page > 1) { state.page--; render(); scrollTop(); }
    });
  }
  if (el.next) {
    el.next.addEventListener('click', function () {
      state.page++;
      render();
      scrollTop();
    });
  }
  function scrollTop() {
    var head = box.querySelector('.log-card');
    if (head) {
      try { head.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      catch (e) { head.scrollIntoView(); }
    }
  }

  if (el.adi) {
    /* QRZ 일괄 업로드용 .adi — 브라우저가 곧바로 내려받도록 파일로 만들어 준다 */
    el.adi.addEventListener('click', function (ev) {
      ev.preventDefault();
      fetch(ENDPOINT + '?action=logbook&format=adi&t=' + Date.now(), { cache: 'no-store' })
        .then(function (res) { return res.text(); })
        .then(function (text) {
          var d = new Date(Date.now() + 9 * 3600 * 1000);
          function two(n) { return n < 10 ? '0' + n : '' + n; }
          var name = 'DS2YTO_logbook_' + d.getUTCFullYear() + two(d.getUTCMonth() + 1)
            + two(d.getUTCDate()) + '.adi';
          var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = name;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        })
        .catch(function () { window.open(el.adi.href, '_blank'); });
    });
  }

  document.addEventListener('langchange', function () {
    if (el.search) el.search.placeholder = t('log.search');
    setIssuePlaceholder();
    render();
    if (qslUI && qslQ) { paintQslUI(); showIssuedBanner(issuedOf(qslQ)); }
  });

  if (el.search) el.search.placeholder = t('log.search');
  load();
  loadQslShots();
})();
