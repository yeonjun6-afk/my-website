// 모든 데이터는 이 기기의 localStorage 한 곳에 저장된다.
import { ALIAS, CATALOG } from './exercises.js';

const KEY = 'health-log';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// 100g 기준 참고값. 실제 제품은 포장지 영양성분표로 고쳐 쓴다.
const seedFoods = [
  ['흰쌀밥', 130, 28.7, 2.4, 0.2, 210],
  ['닭가슴살 (익힌 것)', 165, 0, 31, 3.6, 100],
  ['달걀', 143, 0.7, 12.6, 9.5, 100],
  ['고구마 (구운 것)', 90, 20.7, 2, 0.2, 150],
  ['바나나', 89, 22.8, 1.1, 0.3, 100],
  ['오트밀 (건조)', 379, 67.7, 13.2, 6.5, 40],
  ['우유', 61, 4.8, 3.2, 3.3, 200],
  ['아몬드', 579, 21.6, 21.2, 49.9, 25],
].map(([name, kcal, c, p, f, lastG], i) => ({
  id: 'seed' + i, name, base: 100, kcal, c, p, f, lastG, usedAt: 0,
}));

// {id,name,part,kind,step?,hidden?} step이 없으면 기구 기본값을 쓴다
const catalog = () => CATALOG.map(([id, name, part, kind]) => ({ id, name, part, kind }));

const initial = () => ({
  v: 5,
  goals: { kcal: 0, c: 0, p: 0, f: 0, weight: 0, smm: 0, bf: 0 }, // 0이면 목표 없음. smm 골격근량 kg, bf 체지방률 %
  weights: [], // {date, kg} 하루에 하나
  inbody: [], // {date, kg?, smm?, bf?} 인바디 잰 날만. 하루에 하나
  rest: 90,
  foods: seedFoods,
  meals: [], // {id,date,at?,name,g,kcal,c,p,f} 기록 당시 값을 그대로 보관. at은 기록 시각. 예전 기록에는 안 쓰는 slot(끼니)이 남아 있다
  exercises: catalog(),
  routines: [], // 지금은 쓰지 않는다. 운동은 매번 종목을 하나씩 추가한다.
  // {id,date,name,items:[{ex,assist?,note?,feel?,sets:[{kg,reps,w?}]}]}
  // w: 워밍업 세트, note: 종목 메모, feel: 체감 1 여유 / 2 적당 / 3 한계
  sessions: [],
  draft: null, // 진행 중인 운동. 앱을 닫아도 남는다.
});

export function isValid(d) {
  return !!d && [1, 2, 3, 4, 5].includes(d.v) && !!d.goals &&
    ['foods', 'meals', 'routines', 'sessions'].every((k) => Array.isArray(d[k])) &&
    (d.v === 1 || Array.isArray(d.exercises));
}

// v1은 종목을 이름 글자로 저장했다. v2는 종목 id로 저장한다.
function migrate(d) {
  if (d.v === 1) {
    const exercises = catalog();
    const key = (s) => String(s).replace(/\s+/g, '');
    const ids = new Map(exercises.map((e) => [key(e.name), e.id]));
    for (const [name, id] of Object.entries(ALIAS)) ids.set(key(name), id);
    // 목록에 없는 이름은 '기타' 종목으로 만들어 기록을 살린다
    const idFor = (name) => {
      const k = key(name);
      if (!ids.has(k)) {
        const id = 'c' + uid();
        exercises.push({ id, name: String(name).trim(), part: '기타', kind: 'barbell' });
        ids.set(k, id);
      }
      return ids.get(k);
    };
    d.sessions = d.sessions.map((s) => ({ ...s, items: s.items.map(({ name, sets }) => ({ ex: idFor(name), sets })) }));
    if (d.draft) d.draft.items = d.draft.items.map(({ name, sets }) => ({ ex: idFor(name), sets }));
    d.routines = d.routines.map((r) => ({ id: r.id, name: r.name, ex: [...new Set(r.exercises.map(idFor))] }));
    d.exercises = exercises;
    d.v = 2;
  }
  // v3: 체중 기록 추가
  if (d.v === 2) {
    d.weights = [];
    d.v = 3;
  }
  // v4: 인바디 기록 추가. 세트의 워밍업 표시(w)와 종목 메모는 없어도 되는 값이라 변환하지 않는다.
  if (d.v === 3) {
    d.inbody = [];
    d.v = 4;
  }
  // v5: '팔'을 이두·삼두로 나누고 딥스를 가슴으로 옮긴다. 기록은 종목 id로 연결돼 그대로 따라온다.
  if (d.v === 4) {
    const part = new Map(CATALOG.map(([id, , p]) => [id, p]));
    for (const e of d.exercises) {
      if (e.id === 'dips' || (e.part === '팔' && part.has(e.id))) e.part = part.get(e.id);
      // 직접 등록한 팔 종목은 이름으로 짐작한다. 틀리면 종목 관리에서 고친다.
      else if (e.part === '팔') e.part = /컬|curl/i.test(e.name) ? '이두' : '삼두';
    }
    d.v = 5;
  }
  // 앱 업데이트로 기본 종목이 늘었으면 빠진 것만 더한다
  const have = new Set(d.exercises.map((e) => e.id));
  for (const e of catalog()) if (!have.has(e.id)) d.exercises.push(e);
  return d;
}

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return initial();
  try {
    const d = JSON.parse(raw);
    if (isValid(d)) {
      if (d.v === 1) localStorage.setItem(KEY + '-v1-backup', raw); // 변환 전 원본을 남겨 둔다
      return migrate(d);
    }
  } catch { /* 아래에서 처리 */ }
  // 읽을 수 없는 데이터는 지우지 않고 따로 보관한다.
  localStorage.setItem(KEY + '-broken-' + Date.now(), raw);
  return initial();
}

export const state = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    alert('저장 공간이 부족해 저장하지 못했습니다. 설정에서 백업 파일을 먼저 내려받으세요.');
  }
}
save(); // 변환한 데이터를 바로 저장한다

export function replaceAll(d) {
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, initial(), migrate(d));
  save();
}

export const exById = (id) =>
  state.exercises.find((e) => e.id === id) ?? { id, name: '알 수 없는 종목', part: '기타', kind: 'barbell' };
