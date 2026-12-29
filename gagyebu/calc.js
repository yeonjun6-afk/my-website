// 순수 계산만 둔다. 날짜는 기기 현지 시각의 'YYYY-MM-DD', 달은 'YYYY-MM'.
// 기록 한 건: {id, date, kind: 'out'|'in', amount, item, cat, card: 'me'|'mom'|'cash', memo}
const p2 = (n) => String(n).padStart(2, '0');
export const ymd = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const won = (n) => Math.round(n).toLocaleString('ko-KR');
export const sum = (list) => list.reduce((a, x) => a + x.amount, 0);
export const daysIn = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const firstDay = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).getDay(); };
export function addMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  return ymd(new Date(y, m - 1 + n, 1)).slice(0, 7);
}
export function addDay(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + n));
}
export function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s ?? '')) return false;
  const [y, m, d] = s.split('-').map(Number);
  return y >= 2000 && ymd(new Date(y, m - 1, d)) === s;
}
// 하루 평균: 이번 달은 오늘까지, 지난달은 그 달 전체 날수로 나눈다. 100원 단위.
export function average(list, ym, today) {
  const days = ym === today.slice(0, 7) ? Number(today.slice(8)) : daysIn(ym);
  return Math.round(sum(list) / days / 100) * 100;
}
// 달력 칸 진하기 0~5. 색은 style.css의 .l0~.l5 (모두 연한 파랑)
export const LEVELS = [10000, 20000, 35000, 70000];
export const level = (n) => (n <= 0 ? 0 : 1 + LEVELS.filter((v) => n >= v).length);
// 달력 칸 금액: 천 원 단위 (7,700원 → 7.7). 100 이상은 정수로.
export const thousands = (n) => { const k = n / 1000; return (k >= 100 ? Math.round(k) : Math.round(k * 10) / 10).toLocaleString('ko-KR'); };

export const CARDS = { me: '내 카드', mom: '엄마 카드', cash: '현금·이체' };
export const CATS = ['식비', '카페·간식', '교통', '쇼핑', '생활', '구독·통신', '의료', '문화·여가', '선물·경조사', '기타'];
export const IN_CATS = ['용돈', '급여', '기타'];

const WORDS = [
  ['구독·통신', /넷플릭스|netflix|유튜브|youtube|구독|통신|skt|kt(?!x)|lgu|유플러스|알뜰폰|apple\.com|애플|openai|claude|멜론|왓챠|티빙/i],
  ['카페·간식', /커피|카페|라떼|아메리카노|스타벅스|스벅|투썸|메가엠지씨|메가mgc|컴포즈|빽다방|이디야|폴바셋|디저트|케이크|베이커리|파리바게|뚜레쥬르|베스킨|음료|간식/i],
  ['교통', /버스|지하철|택시|기차|코레일|ktx|srt|교통|티머니|캐시비|주유|주차|고속도로|하이패스|킥보드/i],
  ['의료', /병원|의원|약국|치과|한의원|안과|피부과|내과/],
  ['문화·여가', /헬스|운동|필라테스|영화|cgv|메가박스|롯데시네마|게임|노래|피씨방|pc방|스팀|공연|전시|서점|문고|도서|크레아틴|프로틴|보충제|여행|호텔|숙박/i],
  ['선물·경조사', /선물|축의|부의|조의|경조|꽃/],
  ['쇼핑', /옷|니트|바지|신발|쿠팡(?!이츠)|무신사|올리브영|다이소|화장품|지그재그|에이블리|네이버페이|11번가|지마켓|백화점|아울렛|유니클로|자라/],
  ['생활', /월세|관리비|미용실|헤어|세탁|전기|가스|수도|보험|샴푸|세제/],
  ['식비', /밥|점심|저녁|아침|식당|치킨|피자|버거|맥도날드|롯데리아|맘스터치|국수|라면|김밥|고기|닭|돈까스|돈가스|파스타|떡볶이|편의점|마트|배달|배민|우아한형제|요기요|쿠팡이츠|찌개|샌드위치|서브웨이|식사|식품|분식|국밥|초밥|스시|cu|gs25|지에스25|세븐일레븐|이마트|홈플러스/i],
];
const key = (s) => String(s ?? '').toLowerCase().replace(/[\s()[\]·.,_-]/g, '');
// 같은 사용처를 전에 분류한 적이 있으면 그 분류를, 없으면 fallback이나 단어로 짐작한다.
export function guessCat(item, items = [], fallback = '') {
  const k = key(item);
  if (!k) return '기타';
  let last;
  for (const x of items) if (x.kind === 'out' && key(x.item) === k && (!last || x.date >= last.date)) last = x;
  return last?.cat ?? (fallback || WORDS.find(([, re]) => re.test(item))?.[0] || '기타');
}

// '엄카 편의점'처럼 쓰면 엄마 카드로 본다. '엄마 선물'은 아니다.
const MOM = /^엄카\s*|\s+엄카$|^엄마\s?카드\s*|\s+엄마\s?카드$/;
export const splitMom = (item) => { const s = String(item).trim(); return { item: s.replace(MOM, '').trim(), mom: MOM.test(s) }; };

export function group(list, by) {
  const m = new Map();
  for (const x of list) m.set(x[by], (m.get(x[by]) ?? 0) + x.amount);
  return m;
}

// 가져올 기록 중 이미 있는 것 표시: 날짜·금액이 같은 기존 기록 한 건당 한 건만 중복으로 본다.
export function markDuplicates(list, items) {
  const k = (x) => `${x.date}|${x.amount}|${x.kind}`, left = new Map();
  for (const x of items) left.set(k(x), (left.get(k(x)) ?? 0) + 1);
  return list.map((x) => {
    const n = left.get(k(x)) ?? 0;
    if (!n) return x;
    left.set(k(x), n - 1);
    return { ...x, on: false, why: '이미 있는 기록' };
  });
}

// 매달 반복: 오늘까지 지난 날짜만 채운다. 31일은 그 달 마지막 날로. id가 정해져 있어 두 번 들어가지 않는다.
export function dueItems(rule, today) {
  const out = [];
  let ym = rule.next;
  for (; ; ym = addMonth(ym, 1)) {
    const date = `${ym}-${p2(Math.min(rule.day, daysIn(ym)))}`;
    if (date > today) break;
    const { kind, amount, item, cat, card, memo } = rule;
    out.push({ id: `${rule.id}-${ym}`, date, kind, amount, item, cat, card, memo });
  }
  return { items: out, next: ym };
}
