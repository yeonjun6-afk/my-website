// 순수 계산만 둔다. 기록 한 건: {id, date: 'YYYY-MM-DD', item, amount}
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
// 실제 하루 평균: 이번 달은 오늘까지, 지난달은 그 달 전체 날수로 나눈다. 100원 단위.
export function average(list, ym, today) {
  const days = ym === today.slice(0, 7) ? Number(today.slice(8)) : daysIn(ym);
  return Math.round(sum(list) / days / 100) * 100;
}
// 달력 칸 진하기
export const level = (n) => (n <= 0 ? 0 : n < 10000 ? 1 : n < 20000 ? 2 : n < 35000 ? 3 : 4);
// 달력 칸 금액: 천 원 단위. 100 이상은 정수로.
export const thousands = (n) => { const k = n / 1000; return (Math.abs(k) >= 100 ? Math.round(k) : Math.round(k * 10) / 10).toLocaleString('ko-KR'); };

// 카드 구분은 사용처 글자에 담는다: '엄카 편의점' = 엄마 카드, 표시가 없으면 내 카드.
// 시트와 단축어를 고치지 않으려고 이렇게 한다. '엄마 선물'은 엄마 카드가 아니다.
const MOM = /^엄카\s*|\s+엄카$/;
export const isMom = (item) => MOM.test(item.trim());
export const nameOf = (item) => item.trim().replace(MOM, '').trim() || '엄마 카드';
export const withCard = (name, mom) => { const n = name.trim().replace(MOM, '').trim(); return mom && n ? `엄카 ${n}` : n; };

const WORDS = [
  ['카페', /커피|카페|라떼|아메리카노|스타벅스|스벅|투썸|메가|컴포즈|빽다방|이디야|디저트|케이크|음료/],
  ['교통', /버스|지하철|택시|기차|ktx|srt|교통|주유|주차/i],
  ['쇼핑', /옷|니트|바지|신발|샴푸|쿠팡|무신사|올리브영|다이소|화장품/],
  ['운동·취미', /헬스|운동|pt|영화|게임|노래방|피씨방|pc방|크레아틴|프로틴|보충제/i],
  ['생활', /통신|요금|월세|관리비|병원|약국|미용실|세탁|구독|넷플릭스|유튜브/],
  ['식비', /밥|점심|저녁|아침|식당|치킨|피자|햄버거|버거|국수|라면|김밥|고기|닭|돈가스|파스타|떡볶이|편의점|마트|배달|배민|찌개|샌드위치|간식|식사/],
];
export const category = (item) => WORDS.find(([, re]) => re.test(item))?.[0] ?? '';
