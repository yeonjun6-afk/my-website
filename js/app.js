import { state } from './store.js';
import { daysBetween, parseYmd, volume, weekStart, ymd } from './calc.js';
import { ui, setRender, render, esc, num, closeDialog } from './ui.js';
import * as food from './food.js';
import * as workout from './workout.js';
import * as history from './history.js';
import * as settings from './settings.js';
import * as weight from './weight.js';

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

// 오늘 화면: 운동, 체중, 식단 세 칸만 둔다
function today() {
  const d = ymd();
  const done = state.sessions.filter((s) => s.date === d);
  const last = state.sessions.filter((s) => s.date < d).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const week = state.sessions.filter((s) => s.date >= weekStart(d) && s.date <= d).length;
  const ago = last && daysBetween(last.date, d);
  const meta = [
    last && `지난 운동 ${ago === 1 ? '어제' : `${ago}일 전`} · ${esc(last.name)}`,
    `이번 주 ${week}회`,
  ].filter(Boolean).join(' · ');
  return `
    <header class="hero">
      <div><p class="kicker">${DAYS[parseYmd(d).getDay()]} · Today</p>
        <h1 class="date">${Number(d.slice(5, 7))}.${d.slice(8)}</h1></div>
      <button class="x text" data-act="settings">설정</button>
    </header>
    <section class="block">
      <p class="kicker">Training</p>
      ${done.map((s) => `<p><b>${esc(s.name)}</b> <span class="dim">${s.items.length}종목 · 볼륨 ${num(volume(s))}kg</span></p>`).join('')}
      ${state.draft
        ? `<button class="btn main hero" data-act="tab" data-tab="workout">이어서 하기 <small>${state.draft.items.length}종목 진행 중</small></button>`
        : `<button class="btn main hero" data-act="start">${done.length ? '한 번 더 시작' : '운동 시작'}</button>`}
      <p class="dim">${meta}</p>
    </section>
    ${weight.card(d)}
    ${food.fuel(d)}`;
}

const views = { today, workout: workout.view, food: food.view, history: history.view };

setRender(() => {
  document.getElementById('main').innerHTML = views[ui.tab]();
  for (const b of document.querySelectorAll('nav button'))
    b.toggleAttribute('aria-current', b.dataset.tab === ui.tab);
});

const actions = {
  tab: (el) => {
    const fromNav = !!el.closest('nav');
    if (el.dataset.tab === 'food' && (fromNav || ui.tab === 'today')) ui.date = ymd();
    ui.tab = el.dataset.tab;
    render(); scrollTo(0, 0);
  },
  close: closeDialog,
  ...food.actions, ...workout.actions, ...history.actions, ...settings.actions, ...weight.actions,
};
const forms = { ...food.forms, ...workout.forms, ...settings.forms, ...weight.forms };

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act]?.(el);
});
const inputs = { ...food.inputs, ...workout.inputs };
document.addEventListener('input', (e) => inputs[e.target.id]?.(e.target));
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.set) workout.setInput(el);
  else if (el.id === 'exercise') { ui.exercise = el.value; render(); }
  else if (el.id === 'import') settings.importFile(el);
  else if (el.id === 'aiphoto') food.photoInput(el);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  forms[e.target.dataset.form]?.(e.target, Object.fromEntries(new FormData(e.target)));
});
// 숫자 칸을 누르면 전체 선택해 바로 덮어쓸 수 있게 한다
document.addEventListener('focusin', (e) => { if (e.target.type === 'number') e.target.select(); });

// 앱을 켜둔 채 자정이 지나면 오늘 날짜로 다시 그린다
let shown = ymd();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || shown === ymd()) return;
  if (ui.date === shown) ui.date = ymd();
  shown = ymd();
  ui.month = shown.slice(0, 7);
  if (!document.getElementById('dialog').open) render();
});

render();
navigator.storage?.persist?.(); // 브라우저가 임의로 기록을 지우지 않도록 요청
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname))
  navigator.serviceWorker.register('sw.js');
