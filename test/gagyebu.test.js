import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonth, average, dueItems, guessCat, level, markDuplicates, splitMom, thousands, validDate } from '../gagyebu/calc.js';
import { cellDate, fromIssue, parseCsv, parseTable, parseText } from '../gagyebu/importer.js';

const T = '2026-12-29';
const brief = (r) => r.list.map((x) => [x.date, x.item, x.amount]);

test('가계부: 달력 칸과 평균', () => {
  assert.equal(thousands(7700), '7.7'); assert.equal(thousands(10000), '10'); assert.equal(thousands(1234567), '1,235');
  assert.deepEqual([0, 1, 10000, 20000, 35000, 70000].map(level), [0, 1, 2, 3, 4, 5]);
  assert.equal(addMonth('2026-12', 1), '2027-01'); assert.ok(!validDate('2026-02-30'));
  assert.equal(average([{ amount: 500000 }], '2026-12', '2026-12-28'), 17900);
});
test('가계부: 분류는 전에 쓴 것을 먼저 따른다', () => {
  assert.equal(guessCat('스타벅스 강남'), '카페·간식'); assert.equal(guessCat('쿠팡이츠'), '식비'); assert.equal(guessCat('zzz'), '기타');
  assert.equal(guessCat('스타벅스', [{ kind: 'out', item: '스타벅스', cat: '선물·경조사', date: T }], '식비'), '선물·경조사');
  assert.deepEqual(splitMom('엄카 편의점'), { item: '편의점', mom: true }); assert.equal(splitMom('엄마 선물').mom, false);
});
test('가계부: 매달 반복은 오늘까지, 말일은 맞춰서 채운다', () => {
  const r = dueItems({ id: 'r', day: 31, next: '2026-11', kind: 'out', amount: 1, item: 'a' }, '2027-02-28');
  assert.deepEqual(r.items.map((x) => x.date), ['2026-11-30', '2026-12-31', '2027-01-31', '2027-02-28']); assert.equal(r.next, '2027-03');
});
test('가계부: 이미 있는 기록은 건수만큼만 중복으로 본다', () => {
  const x = { date: T, amount: 1500, kind: 'out', on: true };
  assert.deepEqual(markDuplicates([x, x], [x]).map((v) => v.on), [false, true]);
});
test('가계부: 직접 쓴 줄', () => {
  const r = parseText('12/3 점심 7,700\n12월 5일 엄카 편의점 3200원\n어제 택시 12000\n2025.11.02 신발 8만9천원\n30일 회식 1.5만\n커피 4천원', T);
  assert.deepEqual(brief(r), [['2026-12-03', '점심', 7700], ['2026-12-05', '편의점', 3200], ['2026-12-28', '택시', 12000], ['2025-11-02', '신발', 89000], ['2026-11-30', '회식', 15000], [T, '커피', 4000]]);
  assert.equal(r.list[1].card, 'mom'); assert.deepEqual(r.missed, []);
});
test('가계부: 카드 승인 문자', () => {
  const r = parseText('[Web발신]\n신한카드(1234)승인 홍*동 8,500원(일시불)12/28 13:05 스타벅스 누적1,234,567원\n[Web발신]\nKB국민카드1*2*승인\n홍*동님\n23,000원 일시불\n12/27 19:20\n교촌치킨\n누적 500,000원\n삼성1234승인 홍*동\n4,500원 일시불\n01/03 08:10 메가커피\n누적54,000원', T);
  assert.deepEqual(brief(r), [['2026-12-28', '스타벅스', 8500], ['2026-12-27', '교촌치킨', 23000], ['2026-01-03', '메가커피', 4500]]);
});
test('가계부: 취소 문자는 원래 결제와 함께 뺀다', () => {
  const r = parseText('[Web발신]\n신한카드(1234)승인 홍*동 8,500원(일시불)12/28 13:05 올리브영\n[Web발신]\n신한카드(1234)취소 홍*동 8,500원(일시불)12/28 13:15 올리브영', T);
  assert.deepEqual(r.list.map((x) => x.on), [false, false]);
});
test('가계부: 토스처럼 날짜 제목 아래 이름·금액이 나뉜 글', () => {
  const want = [['2026-12-28', '스타벅스', 8500], ['2026-12-28', '지하철', 1550], ['2026-12-27', '용돈', 50000]];
  const a = parseText('12월 28일 월요일\n스타벅스\n-8,500원\n지하철\n-1,550원\n12월 27일\n용돈\n+50,000원', T);
  assert.deepEqual(brief(a), want); assert.equal(a.list[2].kind, 'in'); assert.equal(a.list[2].on, false);
  assert.deepEqual(brief(parseText('12월 28일\n-8,500원\n스타벅스\n-1,550원\n지하철\n12월 27일\n+50,000원\n용돈', T)), want);
});
test('가계부: 카드사·통장 표', () => {
  const card = parseTable(parseCsv('이용내역,,,\n이용일자,이용가맹점,이용금액,취소여부\n2026.12.01,"스타벅스, 강남","8,500",\n2026.12.02,무신사,30000,취소\n합계,,38500,'));
  assert.deepEqual(brief(card), [['2026-12-01', '스타벅스, 강남', 8500], ['2026-12-02', '무신사', 30000]]); assert.equal(card.list[1].on, false);
  const bank = parseTable([['거래 일시', '적요', '거래 금액', '거래 후 잔액'], ['2026.12.01 10:00:00', '점심', '-9,000', '1'], ['2026.12.02 10:00:00', '월급', '100,000', '1']]);
  assert.deepEqual(bank.list.map((x) => [x.kind, x.amount]), [['out', 9000], ['in', 100000]]);
  const two = parseTable([['거래일자', '내용', '출금액', '입금액', '잔액'], ['20261201', '편의점', '1200', '0', '5'], ['20261202', '이자', '0', '30', '5']]);
  assert.deepEqual(two.list.map((x) => [x.date, x.kind, x.amount]), [['2026-12-01', 'out', 1200], ['2026-12-02', 'in', 30]]);
  assert.equal(cellDate('46357'), '2026-12-01'); assert.equal(parseTable([['a', 'b']]), null);
});
test('가계부: 단축어 기록', () => {
  const f = (title, body) => fromIssue({ number: 7, title, body, created_at: '2026-12-30T03:00:00Z' });
  assert.deepEqual(f('엄카 편의점', '3200'), { id: 'gh-7', date: '2026-12-30', kind: 'out', amount: 3200, item: '편의점', cat: '식비', card: 'mom', memo: '' });
  assert.equal(f('엄마 카드 마트', '3,200').card, 'mom'); assert.equal(f('엄마카드 마트', '1').item, '마트'); assert.equal(f('점심', '7700').card, 'me');
  assert.equal(f('점심', ''), null); assert.equal(f('점심', '0'), null);
});
