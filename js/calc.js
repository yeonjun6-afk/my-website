// 순수 계산 함수만 둔다. 화면(DOM)이나 저장소를 건드리지 않는다.

export const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

export function ymd(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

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

// 해당 종목(id)을 마지막으로 했을 때의 {date, sets}
export function lastEntry(sessions, ex) {
  const hits = sessions.filter((s) => s.items.some((i) => i.ex === ex));
  if (!hits.length) return null;
  const last = hits.reduce((a, b) => (b.date >= a.date ? b : a));
  return { date: last.date, sets: last.items.find((i) => i.ex === ex).sets.map(({ kg, reps }) => ({ kg, reps })) };
}
export const lastSets = (sessions, ex) => lastEntry(sessions, ex)?.sets ?? null;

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

// 보조 머신 종목(assist)은 무게가 들어 올린 무게가 아니라서 볼륨에서 뺀다
export const volume = (session) =>
  session.items.reduce((a, i) => (i.assist ? a : a + i.sets.reduce((b, s) => b + s.kg * s.reps, 0)), 0);

// [{date, rm, kg, reps}] 날짜별 추정 1RM. 그날 1RM이 가장 높게 나온 세트를 함께 돌려준다.
export function e1rmByDate(sessions, ex) {
  const map = new Map();
  for (const s of sessions)
    for (const i of s.items)
      if (i.ex === ex)
        for (const x of i.sets) {
          const rm = round1(e1rm(x.kg, x.reps));
          if (rm > 0 && rm > (map.get(s.date)?.rm ?? 0)) map.set(s.date, { date: s.date, rm, kg: x.kg, reps: x.reps });
        }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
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
