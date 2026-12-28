// 순수 계산 함수만 둔다. 화면(DOM)이나 저장소를 건드리지 않는다.

export const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

export function ymd(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 식단의 하루는 새벽 4시에 바뀐다. 자정 넘어 먹은 것은 전날 기록이 된다(사용자 요청: 새벽 2시쯤 잔다).
export const FOOD_DAY_START = 4;
export const foodDay = (d = new Date()) => (d.getHours() < FOOD_DAY_START ? addDays(ymd(d), -1) : ymd(d));

export function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s, n) {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}

// 탄수화물 4, 단백질 4, 지방 9 kcal/g
export const kcalFrom = (c, p, f) => Math.round(c * 4 + p * 4 + f * 9);

// food의 영양값은 food.base(g) 기준. 먹은 양 g에 맞춰 환산한다.
export function scaleFood(food, g) {
  const k = g / food.base;
  return {
    kcal: Math.round(food.kcal * k),
    c: round1(food.c * k),
    p: round1(food.p * k),
    f: round1(food.f * k),
  };
}

export function sumMacros(list) {
  const t = { kcal: 0, c: 0, p: 0, f: 0 };
  for (const m of list) for (const k in t) t[k] += Number(m[k]) || 0;
  return { kcal: Math.round(t.kcal), c: round1(t.c), p: round1(t.p), f: round1(t.f) };
}

// 세트: {kg, reps, w?}. w가 true면 워밍업 세트라 볼륨·기록 비교·1RM에서 뺀다.
export const workSets = (sets) => sets.filter((s) => !s.w);
const copySet = ({ kg, reps, w }) => (w ? { kg, reps, w: true } : { kg, reps });

// 해당 종목(id)의 기록을 최근 것부터 n개: [{date, sets, note?, feel?}]
export function entriesFor(sessions, ex, n = Infinity) {
  const out = [];
  for (const s of sessions)
    for (const i of s.items)
      if (i.ex === ex) out.push({ date: s.date, sets: i.sets.map(copySet), ...(i.note ? { note: i.note } : {}), ...(i.feel ? { feel: i.feel } : {}) });
  // 같은 날 두 번 했으면 나중에 저장한 것이 먼저 오게 뒤집은 뒤 정렬한다
  return out.reverse().sort((a, b) => b.date.localeCompare(a.date)).slice(0, n);
}

// 해당 종목(id)을 마지막으로 했을 때의 {date, sets, note?, feel?}
export const lastEntry = (sessions, ex) => entriesFor(sessions, ex, 1)[0] ?? null;
export const lastSets = (sessions, ex) => lastEntry(sessions, ex)?.sets ?? null;

// sets[j]와 비교할 지난번 세트: 워밍업은 워밍업끼리, 본 세트는 본 세트끼리 순서대로 짝짓는다
export function matchPrev(prevSets, sets, j) {
  if (!prevSets) return undefined;
  const w = !!sets[j].w;
  const k = sets.slice(0, j).filter((s) => !!s.w === w).length;
  return prevSets.filter((s) => !!s.w === w)[k];
}

// 워밍업 세트 무게: 본 세트 첫 무게의 40% → 60% → 80%를 기구 단위(step)로 반올림, 횟수는 10 → 6 → 4
export function warmupSet(workKg, n, step, minKg = 0) {
  const pct = Math.min(0.4 + 0.2 * n, 0.9);
  const kg = Math.max(minKg, Math.round((workKg * pct) / step) * step);
  return { kg: Math.round(kg * 100) / 100, reps: Math.max(3, 10 - 3 * n), w: true };
}

// 원판 계산: 한쪽에 끼울 원판. bar는 봉 무게(스미스·원판 머신은 0, 입력한 무게가 양쪽 합계).
export function platesPerSide(total, bar = 20, plates = [20, 15, 10, 5, 2.5, 1.25]) {
  let side = (total - bar) / 2;
  if (side < 0) return null;
  const out = [];
  for (const p of plates) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return { plates: out, rest: Math.round(side * 2 * 100) / 100 }; // rest: 원판으로 맞출 수 없는 무게(양쪽 합계)
}

// 기간 [from, to] 동안 부위별 {sets: 본 세트 수, vol: 볼륨 kg}. partOf(ex) → 부위 이름
// 볼륨은 세션 볼륨과 같은 기준(워밍업·보조 머신 제외)
export function byPart(sessions, partOf, from, to) {
  const out = {};
  for (const s of sessions)
    if (s.date >= from && s.date <= to)
      for (const i of s.items) {
        const p = (out[partOf(i.ex)] ??= { sets: 0, vol: 0 });
        const ws = workSets(i.sets);
        p.sets += ws.length;
        if (!i.assist) p.vol += ws.reduce((a, x) => a + x.kg * x.reps, 0);
      }
  return out;
}

// 세트 하나가 지난번 같은 세트보다 나은지. lower면 무게가 낮을수록 낫다(보조 머신).
// 무게가 같으면 횟수가 많을수록 낫다.
export function beats(cur, prev, lower = false) {
  if (!prev) return false;
  if (cur.kg !== prev.kg) return lower ? cur.kg < prev.kg : cur.kg > prev.kg;
  return cur.reps > prev.reps;
}

// 추정 1RM (Epley). 무게와 횟수가 달라도 비교할 수 있게 한다. 1회는 든 무게 그대로.
export const e1rm = (kg, reps) => (reps > 1 ? kg * (1 + reps / 30) : reps === 1 ? kg : 0);

// 종목 단위로 지난번보다 나아졌는지: 가장 좋은 세트끼리 비교한다
export function improved(curSets, prevSets, lower = false) {
  curSets = workSets(curSets);
  prevSets = prevSets && workSets(prevSets);
  if (!curSets.length || !prevSets?.length) return false;
  if (lower) {
    const best = (ss) => ss.reduce((a, b) => (beats(b, a, true) ? b : a));
    return beats(best(curSets), best(prevSets), true);
  }
  const top = (ss) => Math.max(...ss.map((s) => e1rm(s.kg, s.reps)));
  const t1 = top(curSets), t0 = top(prevSets);
  if (t1 || t0) return t1 > t0 + 1e-9;
  // 추가 중량 없는 맨몸 운동은 최대 횟수로 비교한다
  return Math.max(...curSets.map((s) => s.reps)) > Math.max(...prevSets.map((s) => s.reps));
}

// 보조 머신 종목(assist)은 무게가 들어 올린 무게가 아니라서, 워밍업은 본 운동이 아니라서 볼륨에서 뺀다
export const volume = (session) =>
  session.items.reduce((a, i) => (i.assist ? a : a + workSets(i.sets).reduce((b, s) => b + s.kg * s.reps, 0)), 0);

// [{date, rm, kg, reps}] 날짜별 추정 1RM. 그날 1RM이 가장 높게 나온 세트를 함께 돌려준다.
export function e1rmByDate(sessions, ex) {
  const map = new Map();
  for (const s of sessions)
    for (const i of s.items)
      if (i.ex === ex)
        for (const x of workSets(i.sets)) {
          const rm = round1(e1rm(x.kg, x.reps));
          if (rm > 0 && rm > (map.get(s.date)?.rm ?? 0)) map.set(s.date, { date: s.date, rm, kg: x.kg, reps: x.reps });
        }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// 한 부위의 최근 n주 [{from, sets, vol}], 오래된 주부터
export function partWeeks(sessions, partOf, part, today, n = 8) {
  const first = weekStart(today);
  return Array.from({ length: n }, (_, i) => {
    const from = addDays(first, -7 * (n - 1 - i));
    const r = byPart(sessions, partOf, from, addDays(from, 6))[part] ?? { sets: 0, vol: 0 };
    return { from, ...r };
  });
}

// 월요일 시작
export const weekStart = (s) => addDays(s, -((parseYmd(s).getDay() + 6) % 7));

function dailyAverage(meals) {
  const days = new Set(meals.map((m) => m.date)).size;
  if (!days) return null;
  const t = sumMacros(meals);
  return {
    days,
    kcal: Math.round(t.kcal / days),
    c: round1(t.c / days),
    p: round1(t.p / days),
    f: round1(t.f / days),
  };
}

// 최근 n주: 기록한 날 기준 하루 평균 섭취 + 운동 횟수와 볼륨
export function weekly({ meals, sessions }, n, today) {
  const first = weekStart(today);
  return Array.from({ length: n }, (_, i) => {
    const from = addDays(first, -7 * i);
    const to = addDays(from, 6);
    const inWeek = (x) => x.date >= from && x.date <= to;
    const ss = sessions.filter(inWeek);
    return {
      from,
      avg: dailyAverage(meals.filter(inWeek)),
      count: ss.length,
      volume: ss.reduce((a, s) => a + volume(s), 0),
    };
  });
}

// 체중: date까지 최근 days일 동안 잰 값의 평균. 하루 체중은 물·식사로 출렁여서 평균으로 본다.
function rawAvg(weights, date, days) {
  const from = addDays(date, -(days - 1));
  const w = weights.filter((x) => x.date >= from && x.date <= date);
  return w.length ? w.reduce((a, x) => a + x.kg, 0) / w.length : null;
}
export const avgWeight = (weights, date, days = 7) => {
  const v = rawAvg(weights, date, days);
  return v == null ? null : round1(v);
};

// 지난주 대비 변화: 이번 7일 평균 − 그 전 7일 평균
export function weeklyGain(weights, date) {
  const a = rawAvg(weights, date, 7), b = rawAvg(weights, addDays(date, -7), 7);
  return a == null || b == null ? null : round1(a - b);
}

// 마지막 날짜 기준 며칠 전인지
export const daysBetween = (from, to) => Math.round((parseYmd(to) - parseYmd(from)) / 86400000);
