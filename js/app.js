import { state } from './store.js';
import { addDays, daysBetween, foodDay, parseYmd, volume, weekStart, ymd } from './calc.js';
import { ui, setRender, render, esc, num, closeDialog } from './ui.js';
import * as food from './food.js';
import * as workout from './workout.js';
import * as history from './history.js';
import * as settings from './settings.js';
import * as weight from './weight.js';

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// 오늘 화면의 운동 칸: 오늘 한 운동 또는 지난 운동, 이번 주 7칸 막대
function training(d) {
  const done = state.sessions.filter((s) => s.date === d);
  const last = state.sessions.filter((s) => s.date < d).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const ws = weekStart(d);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const trained = new Set(state.sessions.map((s) => s.date));
  const week = state.sessions.filter((s) => s.date >= ws && s.date <= d).length;
  const ago = last && daysBetween(last.date, d);
  const [big, sub] = done.length
    ? ['TODAY', `${done.map((s) => esc(s.name)).join(', ')} · 볼륨 ${num(done.reduce((a, s) => a + volume(s), 0))}kg`]
    : last
      ? [`${ago}<small>${ago === 1 ? 'day ago' : 'days ago'}</small>`,
        `${esc(last.name)} · 볼륨 ${num(state.sessions.filter((s) => s.date === last.date).reduce((a, s) => a + volume(s), 0))}kg · 이번 주 ${week}회`]
      : ['—', '첫 운동을 시작하세요'];
  return `
    <section class="block">
      <p class="kicker">Training</p>
      <span class="n">${big}</span>
      <span class="dim">${sub}</span>
      <span class="wk7">${days.map((x) => `<i class="${trained.has(x) ? 'on' : ''} ${x === d ? 'now' : ''}"></i>`).join('')}</span>
    </section>`;
}

// 오늘 화면: 체중, 식단·운동 두 칸, 운동 시작
function today() {
  const d = ymd();
  const date = parseYmd(d);
  return `
    <header class="hero">
      <div><p class="kicker">${DAYS[date.getDay()]}</p><h1>${MONTHS[date.getMonth()]} ${date.getDate()}</h1></div>
      <button class="x text" data-act="settings">Settings</button>
    </header>
    ${weight.card(d)}
    <div class="two">${food.fuel(foodDay())}${training(d)}</div>
    ${state.draft
      ? `<button class="btn main hero" data-act="tab" data-tab="workout">Continue <small>${state.draft.items.length}종목 진행 중</small></button>`
      : '<button class="btn main hero" data-act="start">Workout</button>'}`;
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
    if (el.dataset.tab === 'food' && (fromNav || ui.tab === 'today')) ui.date = foodDay();
    ui.tab = el.dataset.tab;
    render(); scrollTo(0, 0);
  },
  close: closeDialog,
  ...food.actions, ...workout.actions, ...history.actions, ...settings.actions, ...weight.actions,
};
const forms = { ...food.forms, ...workout.forms, ...settings.forms, ...weight.forms, ...history.forms };

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act]?.(el);
});
const inputs = { ...food.inputs, ...workout.inputs };
document.addEventListener('input', (e) => {
  if (e.target.dataset.note != null) workout.noteInput(e.target);
  else inputs[e.target.id]?.(e.target);
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.set) workout.setInput(el);
  else if (el.id === 'import') settings.importFile(el);
  else if (el.id === 'aiphoto') food.photoInput(el);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  forms[e.target.dataset.form]?.(e.target, Object.fromEntries(new FormData(e.target)));
});
// 숫자 칸을 누르면 전체 선택해 바로 덮어쓸 수 있게 한다
document.addEventListener('focusin', (e) => { if (e.target.type === 'number') e.target.select(); });

// 앱을 켜둔 채 자정(운동·체중)이나 새벽 4시(식단)가 지나면 오늘 날짜로 다시 그린다
let shown = ymd();
let shownFood = foodDay();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || (shown === ymd() && shownFood === foodDay())) return;
  if (ui.date === shownFood) ui.date = foodDay();
  shownFood = foodDay();
  if (shown !== ymd()) ui.month = ymd().slice(0, 7);
  shown = ymd();
  if (!document.getElementById('dialog').open) render();
});

render();
navigator.storage?.persist?.(); // 브라우저가 임의로 기록을 지우지 않도록 요청
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname))
  navigator.serviceWorker.register('sw.js');
