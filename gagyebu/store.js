// 모든 기록은 이 휴대폰(localStorage)에만 있다. 구조를 바꾸면 v를 올리고 옛 데이터를 변환한다.
import { dueItems, splitMom, validDate } from './calc.js';

const KEY = 'gagyebu-data', OLD = 'gagyebu-copy';
localStorage.removeItem('gagyebu-conn'); // 구글 시트를 쓰던 예전 앱의 연결 정보
const blank = () => ({ v: 1, items: [], rules: [], gone: [], lastBackup: null, last: { card: 'me' } });
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return blank();
  try { const d = JSON.parse(raw); if (Array.isArray(d.items)) return { ...blank(), ...d }; } catch { /* 아래에서 원본을 남긴다 */ }
  localStorage.setItem(`${KEY}-broken`, raw);
  return blank();
}
export let db = load();
export const reload = () => { db = load(); };

// 저장에 실패하면 화면 데이터도 되돌리고 알린다
export function commit(fn) {
  const before = JSON.stringify(db);
  try { fn(db); localStorage.setItem(KEY, JSON.stringify(db)); return true; }
  catch (e) { db = JSON.parse(before); console.error(e); alert('저장하지 못했어요. 휴대폰 저장 공간을 확인해 주세요.'); return false; }
}

export function runRules(today) {
  if (!db.rules.some((r) => dueItems(r, today).items.length)) return;
  commit((d) => {
    const ids = new Set(d.items.map((x) => x.id));
    for (const r of d.rules) { const { items, next } = dueItems(r, today); d.items.push(...items.filter((x) => !ids.has(x.id))); r.next = next; }
  });
}

const goodItem = (x) => x && typeof x.id === 'string' && validDate(x.date) && x.amount > 0 && ['out', 'in'].includes(x.kind);
// 백업 불러오기는 합치기다. 지금 있는 기록은 지우지 않는다.
export function restore(text) {
  let b; try { b = JSON.parse(text); } catch { b = null; }
  if (b?.app !== 'gagyebu' || !Array.isArray(b.items)) throw new Error('가계부 백업 파일이 아니에요.');
  const ids = new Set(db.items.map((x) => x.id)), add = b.items.filter((x) => goodItem(x) && !ids.has(x.id));
  const rid = new Set(db.rules.map((r) => r.id)), rules = (b.rules ?? []).filter((r) => r?.id && !rid.has(r.id) && /^\d{4}-\d{2}$/.test(r.next) && r.day >= 1 && r.day <= 31 && r.amount > 0);
  return commit((d) => { d.items.push(...add); d.rules.push(...rules); d.gone = [...new Set([...d.gone, ...(Array.isArray(b.gone) ? b.gone : [])])]; }) ? add.length : 0;
}
export const backupText = () => JSON.stringify({ app: 'gagyebu', v: db.v, items: db.items, rules: db.rules, gone: db.gone }, null, 1);

// 예전 앱이 이 휴대폰에 남긴 사본. 가져오거나 버릴지는 사용자가 고른다.
export function oldRecords() {
  try {
    return JSON.parse(localStorage.getItem(OLD) ?? '[]').filter((x) => validDate(x.date) && x.amount > 0)
      .map((x) => { const { item, mom } = splitMom(x.item); return { date: x.date, amount: x.amount, kind: 'out', item: item || '이름 없음', card: mom ? 'mom' : 'me', on: true }; });
  } catch { return []; }
}
export const dropOld = () => localStorage.removeItem(OLD);
