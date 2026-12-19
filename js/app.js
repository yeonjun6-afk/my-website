import { state } from './store.js';
import { volume, ymd } from './calc.js';
import { ui, setRender, render, esc, num, dateLabel, closeDialog } from './ui.js';
import * as food from './food.js';
import * as workout from './workout.js';
import * as history from './history.js';
import * as settings from './settings.js';

function today() {
  const d = ymd();
  const done = state.sessions.filter((s) => s.date === d);
  return `
    <header class="head top"><div><p class="kicker">Today</p><h1>${dateLabel(d)}</h1></div>
      <button class="x text" data-act="settings">설정</button></header>
    <section class="block"><h2>운동</h2>
      ${done.map((s) => `<p><b>${esc(s.name)}</b> <span class="dim">${s.items.length}종목, 볼륨 ${num(volume(s))}kg</span></p>`).join('')}
      ${state.draft
        ? `<p>운동 진행 중 <span class="dim">${state.draft.items.length}종목</span></p><button class="btn main hero" data-act="tab" data-tab="workout">이어서 하기</button>`
        : `<button class="btn main hero" data-act="start">${done.length ? '운동 하나 더 시작' : '운동 시작'}</button>`}
    </section>
    ${food.summary(d)}
    <button class="btn" data-act="tab" data-tab="food">식단 기록</button>`;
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
  ...food.actions, ...workout.actions, ...history.actions, ...settings.actions,
};
const forms = { ...food.forms, ...workout.forms, ...settings.forms };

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
