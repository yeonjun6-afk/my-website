import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, avgWeight, beats, daysBetween, e1rm, e1rmByDate, entriesFor, foodDay, improved, kcalFrom, lastEntry, lastSets, matchPrev, platesPerSide, scaleFood, byPart, partWeeks, warmupSet, sumMacros, volume, weekStart, weekly, weeklyGain } from '../js/calc.js';

const ses = (date, kg, reps = 10) => ({ date, items: [{ ex: 'squat', sets: [{ kg, reps }, { kg: kg - 10, reps }] }] });
const assisted = (date, kg) => ({ date, items: [{ ex: 'assist-pullup', assist: true, sets: [{ kg, reps: 8 }, { kg: kg + 5, reps: 8 }] }] });
const meal = (date, p) => ({ date, kcal: p * 4, c: 0, p, f: 0 });

test('식단의 하루는 새벽 4시에 바뀐다', () => {
  assert.equal(foodDay(new Date(2026, 11, 29, 1, 30)), '2026-12-28');
  assert.equal(foodDay(new Date(2026, 11, 29, 3, 59)), '2026-12-28');
  assert.equal(foodDay(new Date(2026, 11, 29, 4, 0)), '2026-12-29');
  assert.equal(foodDay(new Date(2027, 0, 1, 0, 10)), '2026-12-31');
});

test('먹은 양에 맞춰 탄단지를 환산한다', () => {
  assert.deepEqual(scaleFood({ base: 100, kcal: 165, c: 0, p: 31, f: 3.6 }, 150), { kcal: 248, c: 0, p: 46.5, f: 5.4 });
  assert.deepEqual(scaleFood({ base: 40, kcal: 160, c: 4, p: 30, f: 2 }, 20), { kcal: 80, c: 2, p: 15, f: 1 });
});
test('칼로리 계산과 합계', () => {
  assert.equal(kcalFrom(10, 20, 5), 165);
  assert.deepEqual(sumMacros([{ kcal: 100, c: 0.1, p: 1, f: 0 }, { kcal: 50, c: 0.2, p: 2, f: 3 }]), { kcal: 150, c: 0.3, p: 3, f: 3 });
});
test('날짜는 월과 해를 넘어간다', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(weekStart('2026-12-18'), '2026-12-14');
  assert.equal(weekStart('2026-12-20'), '2026-12-14');
});
test('가장 최근 날짜의 세트를 불러온다', () => {
  assert.deepEqual(lastSets([ses('2026-12-10', 80), ses('2026-12-01', 60)], 'squat')[0], { kg: 80, reps: 10 });
  assert.equal(lastSets([], 'squat'), null);
});
test('볼륨', () => {
  assert.equal(volume(ses('2026-12-10', 80)), 1500);
});
test('추정 1RM: 날짜별로 가장 높게 나온 세트', () => {
  assert.equal(e1rm(100, 1), 100);
  assert.equal(e1rm(60, 10), 80);
  assert.equal(e1rm(60, 0), 0);
  const s = { date: '2026-12-12', items: [{ ex: 'squat', sets: [{ kg: 60, reps: 10 }, { kg: 70, reps: 5 }] }] };
  assert.deepEqual(e1rmByDate([s, ses('2026-12-01', 60)], 'squat'), [
    { date: '2026-12-01', rm: 80, kg: 60, reps: 10 },
    { date: '2026-12-12', rm: 81.7, kg: 70, reps: 5 },
  ]);
});
test('보조 머신은 볼륨에서 뺀다', () => {
  assert.equal(volume(assisted('2026-12-10', 25)), 0);
});
test('지난번과 비교해 기록 경신을 판단한다', () => {
  assert.equal(beats({ kg: 62.5, reps: 6 }, { kg: 60, reps: 8 }), true);
  assert.equal(beats({ kg: 60, reps: 9 }, { kg: 60, reps: 8 }), true);
  assert.equal(beats({ kg: 60, reps: 8 }, { kg: 60, reps: 8 }), false);
  assert.equal(beats({ kg: 25, reps: 8 }, { kg: 30, reps: 8 }, true), true);
  assert.equal(beats({ kg: 60, reps: 8 }, undefined), false);
  assert.equal(improved([{ kg: 60, reps: 10 }], [{ kg: 62.5, reps: 6 }]), true); // 추정 1RM 80 > 75
  assert.equal(improved([{ kg: 60, reps: 8 }], [{ kg: 60, reps: 8 }]), false);
  assert.equal(improved([{ kg: 0, reps: 12 }], [{ kg: 0, reps: 10 }]), true);
  assert.equal(improved([{ kg: 25, reps: 8 }], [{ kg: 30, reps: 8 }], true), true);
  assert.equal(improved([{ kg: 60, reps: 8 }], null), false);
  assert.deepEqual(lastEntry([ses('2026-12-10', 80)], 'squat').date, '2026-12-10');
});
test('워밍업 세트는 볼륨·1RM·기록 비교에서 빠지고, 같은 종류끼리 짝짓는다', () => {
  const sets = [{ kg: 20, reps: 10, w: true }, { kg: 100, reps: 1, w: true }, { kg: 60, reps: 8 }];
  const s = { date: '2026-12-19', items: [{ ex: 'squat', sets }] };
  assert.equal(volume(s), 480);
  assert.deepEqual(e1rmByDate([s], 'squat').map((x) => x.kg), [60]);
  assert.equal(improved(sets, [{ kg: 60, reps: 8 }]), false);
  assert.deepEqual(lastSets([s], 'squat')[0], { kg: 20, reps: 10, w: true });
  const prev = [{ kg: 20, reps: 10, w: true }, { kg: 55, reps: 8 }, { kg: 55, reps: 7 }];
  const cur = [{ kg: 60, reps: 8 }, { kg: 30, reps: 6, w: true }, { kg: 60, reps: 8 }];
  assert.deepEqual(matchPrev(prev, cur, 0), { kg: 55, reps: 8 });
  assert.deepEqual(matchPrev(prev, cur, 1), { kg: 20, reps: 10, w: true });
  assert.deepEqual(matchPrev(prev, cur, 2), { kg: 55, reps: 7 });
  assert.equal(matchPrev(null, cur, 0), undefined);
});
test('워밍업 무게는 본 세트의 40·60·80%를 기구 단위로 반올림', () => {
  assert.deepEqual(warmupSet(60, 0, 2.5, 20), { kg: 25, reps: 10, w: true });
  assert.deepEqual(warmupSet(60, 1, 2.5, 20), { kg: 35, reps: 7, w: true });
  assert.deepEqual(warmupSet(30, 0, 2.5, 20), { kg: 20, reps: 10, w: true }); // 봉보다 가볍게는 안 된다
});
test('원판 계산: 한쪽에 끼울 원판', () => {
  assert.deepEqual(platesPerSide(80), { plates: [20, 10], rest: 0 });
  assert.deepEqual(platesPerSide(62.5), { plates: [20, 1.25], rest: 0 });
  assert.deepEqual(platesPerSide(20), { plates: [], rest: 0 });
  assert.equal(platesPerSide(15), null);
  assert.deepEqual(platesPerSide(61, 20), { plates: [20], rest: 1 });
  assert.deepEqual(platesPerSide(70, 0), { plates: [20, 15], rest: 0 });
});
test('부위별 세트 수와 볼륨은 기간 안의 본 세트만 센다', () => {
  const ss = [
    { date: '2026-12-15', items: [
      { ex: 'squat', sets: [{ kg: 20, reps: 10, w: true }, { kg: 60, reps: 8 }, { kg: 60, reps: 8 }] },
      { ex: 'bench', sets: [{ kg: 50, reps: 8 }] },
      { ex: 'assist-pullup', assist: true, sets: [{ kg: 30, reps: 8 }] },
    ] },
    { date: '2026-12-08', items: [{ ex: 'squat', sets: [{ kg: 60, reps: 8 }] }] },
  ];
  const part = { squat: '하체', bench: '가슴', 'assist-pullup': '등' };
  assert.deepEqual(byPart(ss, (ex) => part[ex], '2026-12-14', '2026-12-20'), {
    하체: { sets: 2, vol: 960 }, 가슴: { sets: 1, vol: 400 }, 등: { sets: 1, vol: 0 },
  });
});
test('부위별 주간 흐름은 오래된 주부터, 기록 없는 주는 0', () => {
  const ss = [
    { date: '2026-12-15', items: [{ ex: 'bench', sets: [{ kg: 50, reps: 10 }] }] },
    { date: '2026-12-02', items: [{ ex: 'bench', sets: [{ kg: 50, reps: 8 }, { kg: 50, reps: 8 }] }] },
  ];
  const weeks = partWeeks(ss, () => '가슴', '가슴', '2026-12-19', 3);
  assert.deepEqual(weeks, [
    { from: '2026-11-30', sets: 2, vol: 800 },
    { from: '2026-12-07', sets: 0, vol: 0 },
    { from: '2026-12-14', sets: 1, vol: 500 },
  ]);
});
test('종목 기록 목록은 최근 것부터, 메모와 체감을 함께', () => {
  const ss = [
    { date: '2026-12-01', items: [{ ex: 'bench', sets: [{ kg: 50, reps: 8 }] }] },
    { date: '2026-12-10', items: [{ ex: 'bench', note: '1개 더 가능', feel: 1, sets: [{ kg: 55, reps: 8 }] }] },
  ];
  const list = entriesFor(ss, 'bench');
  assert.deepEqual(list.map((x) => x.date), ['2026-12-10', '2026-12-01']);
  assert.equal(list[0].note, '1개 더 가능');
  assert.equal(lastEntry(ss, 'bench').feel, 1);
  assert.equal(entriesFor(ss, 'bench', 1).length, 1);
});
test('주별 평균은 기록한 날만 나눈다', () => {
  const s = { meals: [meal('2026-12-14', 100), meal('2026-12-15', 140)], sessions: [ses('2026-12-14', 80)] };
  const [w] = weekly(s, 1, '2026-12-18');
  assert.deepEqual([w.avg.p, w.count, w.volume], [120, 1, 1500]);
});
test('체중 7일 평균과 지난주 대비 변화', () => {
  const ws = [
    { date: '2026-12-05', kg: 59 }, { date: '2026-12-08', kg: 59.4 },
    { date: '2026-12-13', kg: 59.6 }, { date: '2026-12-15', kg: 60 }, { date: '2026-12-19', kg: 60.2 },
  ];
  assert.equal(avgWeight(ws, '2026-12-19'), 59.9); // 12/13~19: 59.6, 60, 60.2
  assert.equal(weeklyGain(ws, '2026-12-19'), 0.5); // 59.93 - 59.4 (12/6~12 평균)
  assert.equal(weeklyGain([{ date: '2026-12-19', kg: 60 }], '2026-12-19'), null);
  assert.equal(avgWeight([], '2026-12-19'), null);
  assert.equal(daysBetween('2026-12-16', '2026-12-19'), 3);
});
