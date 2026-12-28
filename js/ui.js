import { foodDay, ymd, parseYmd } from './calc.js';

// 화면 사이에서 공유하는 임시 상태 (저장하지 않음)
export const ui = { tab: 'today', date: foodDay(), month: ymd().slice(0, 7), exercise: '', part: '' };

let renderFn = () => {};
export const setRender = (fn) => { renderFn = fn; };
export const render = () => renderFn();

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const num = (n) => (Number(n) || 0).toLocaleString('ko-KR', { maximumFractionDigits: 1 });

// 세트 목록 글자: "W 20×10, 60×8"
export const setsText = (sets) => sets.map((x) => `${x.w ? 'W ' : ''}${num(x.kg)}×${num(x.reps)}`).join(', ');
// 종목 체감 난이도 (세트마다 적으면 느려서 종목 단위로 하나만 고른다)
export const FEEL = { 1: '여유', 2: '적당', 3: '한계' };

export function dateLabel(s) {
  const d = parseYmd(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`;
}

export const macroText = (m) =>
  `<span class="mc">탄 ${num(m.c)}</span><span class="mp">단 ${num(m.p)}</span><span class="mf">지 ${num(m.f)}</span>`;

const dlg = () => document.getElementById('dialog');
export function openDialog(html) {
  dlg().innerHTML = html;
  if (!dlg().open) dlg().showModal();
  dlg().scrollTop = 0;
}
export const closeDialog = () => dlg().close();

export function toast(msg, ms = 1800) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), ms);
}
