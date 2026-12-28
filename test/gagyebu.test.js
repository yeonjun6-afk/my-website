import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonth, average, category, daysIn, firstDay, level, thousands } from '../gagyebu/calc.js';

test('가계부: 달력 계산', () => {
  assert.equal(daysIn('2028-02'), 29); assert.equal(firstDay('2026-12'), 2);
  assert.equal(addMonth('2026-12', 1), '2027-01'); assert.equal(addMonth('2027-01', -1), '2026-12');
});
test('가계부: 하루 평균은 이번 달이면 오늘까지로 나눈다', () => {
  const l = [{ amount: 500000 }];
  assert.equal(average(l, '2026-12', '2026-12-28'), 17900); assert.equal(average(l, '2026-11', '2026-12-28'), 16700);
});
test('가계부: 칸 표시와 분류', () => {
  assert.equal(thousands(14300), '14.3'); assert.equal(thousands(1234567), '1,235'); assert.equal(level(0), 0); assert.equal(level(54000), 4);
  assert.equal(category('스타벅스 라떼'), '카페'); assert.equal(category('점심 국밥'), '식비'); assert.equal(category('회비'), '');
});
