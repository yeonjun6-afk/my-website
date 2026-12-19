import { state, save, uid } from './store.js';
import { addDays, kcalFrom, scaleFood, sumMacros, ymd } from './calc.js';
import { ui, render, esc, num, dateLabel, macroText, openDialog, closeDialog, toast } from './ui.js';

const SLOTS = ['아침', '점심', '저녁', '간식'];
export const mealsOn = (date) => state.meals.filter((m) => m.date === date);

// 하루 합계. 목표가 있으면 달성 막대, 없으면 합계만 보여준다.
export function summary(date) {
  const t = sumMacros(mealsOn(date));
  const g = state.goals;
  const row = (key, label, cls) => `
    <div class="macro ${cls}">
      <span>${label}</span>
      <strong>${num(t[key])}<small>${g[key] ? ` / ${num(g[key])}` : ''} g</small></strong>
      ${g[key] ? `<i style="--v:${Math.min(100, (t[key] / g[key]) * 100)}%"></i>` : ''}
    </div>`;
  return `
    <section class="summary" aria-label="하루 섭취 합계">
      <p class="kcal"><strong>${num(t.kcal)}</strong> ${g.kcal ? `/ ${num(g.kcal)} ` : ''}kcal</p>
      <div class="macros">${row('c', '탄수화물', 'mc')}${row('p', '단백질', 'mp')}${row('f', '지방', 'mf')}</div>
    </section>`;
}

// 오늘 화면용: 증량에 중요한 칼로리와 단백질을 '남은 양'으로 크게 보여준다
export function fuel(date) {
  const t = sumMacros(mealsOn(date));
  const g = state.goals;
  const big = (key, unit, label) => {
    const name = [unit, label].filter(Boolean).join(' ');
    if (!g[key]) return `<div class="fuel-n"><strong>${num(t[key])}</strong><small>${name} 섭취</small></div>`;
    const left = g[key] - t[key];
    return `
      <div class="fuel-n ${left < 0 ? 'over' : ''}">
        <strong>${num(Math.abs(left))}</strong><small>${name} ${left < 0 ? '초과' : '남음'}</small>
        <i style="--v:${Math.min(100, (t[key] / g[key]) * 100)}%"></i>
        <span class="dim">${num(t[key])} / ${num(g[key])}</span>
      </div>`;
  };
  return `
    <section class="block">
      <p class="kicker">Fuel</p>
      <div class="fuel">${big('kcal', 'kcal', '')}${big('p', 'g', '단백질')}</div>
      <p class="mt">${macroText(t)}</p>
      ${!g.kcal && !g.p ? '<p class="dim">설정에서 하루 목표를 정하면 남은 양이 보입니다.</p>' : ''}
      <button class="btn" data-act="tab" data-tab="food">식단 기록</button>
    </section>`;
}

export function view() {
  const meals = mealsOn(ui.date);
  return `
    <header class="daynav">
      <button data-act="day" data-n="-1" aria-label="전날">‹</button>
      <div><p class="kicker">Nutrition</p><h1>${ui.date === ymd() ? '오늘' : dateLabel(ui.date)}</h1></div>
      <button data-act="day" data-n="1" aria-label="다음 날" ${ui.date >= ymd() ? 'disabled' : ''}>›</button>
    </header>
    ${summary(ui.date)}
    ${SLOTS.map((slot) => {
      const list = meals.filter((m) => m.slot === slot);
      const prev = state.meals.some((m) => m.slot === slot && m.date === addDays(ui.date, -1));
      return `
      <section class="block">
        <div class="head"><h2>${slot}</h2>${list.length ? `<span>${num(sumMacros(list).kcal)} kcal</span>` : ''}</div>
        ${list.map((m) => `
          <div class="line">
            <div><b>${esc(m.name)}</b> <span class="dim">${num(m.g)}g · ${num(m.kcal)} kcal</span>
              <p class="mt">${macroText(m)}</p></div>
            <button class="x" data-act="meal-del" data-id="${esc(m.id)}" aria-label="${esc(m.name)} 삭제">×</button>
          </div>`).join('')}
        <div class="row">
          <button class="btn" data-act="pick" data-slot="${slot}">음식 추가</button>
          ${!list.length && prev ? `<button class="btn ghost" data-act="copy" data-slot="${slot}">전날과 같게</button>` : ''}
        </div>
      </section>`;
    }).join('')}`;
}

let slot = '아침';

function foodList(q = '') {
  const s = q.trim().toLowerCase();
  const list = state.foods
    .filter((f) => f.name.toLowerCase().includes(s))
    .sort((a, b) => b.usedAt - a.usedAt || a.name.localeCompare(b.name, 'ko'));
  if (!list.length) return '<p class="empty">찾는 음식이 없습니다. 새 음식으로 등록하세요.</p>';
  return list.map((f) => `
    <div class="line">
      <button class="pick" data-act="amount" data-id="${esc(f.id)}"><b>${esc(f.name)}</b>
        <span class="mt">${num(f.base)}g당 ${num(f.kcal)} kcal ${macroText(f)}</span></button>
      <button class="x text" data-act="food-edit" data-id="${esc(f.id)}" aria-label="${esc(f.name)} 수정">수정</button>
    </div>`).join('');
}

function pickDialog() {
  openDialog(`
    <div class="head"><h2>${slot}에 추가</h2><button class="x" data-act="close" aria-label="닫기">×</button></div>
    <input id="q" type="search" placeholder="음식 이름 검색" aria-label="음식 이름 검색" autocomplete="off">
    <button class="btn" data-act="food-new">새 음식 등록</button>
    <div id="foods">${foodList()}</div>`);
}

const findFood = (id) => state.foods.find((f) => f.id === id);

const preview = (f, g) => {
  const m = scaleFood(f, g);
  return `<strong>${num(m.kcal)} kcal</strong> <span class="mt">${macroText(m)}</span>`;
};

function editDialog(f) {
  const field = (k, label, req = true) => `<label>${label}
    <input name="${k}" type="number" inputmode="decimal" step="any" min="${k === 'base' ? 1 : 0}" ${req ? 'required' : ''} value="${f ? Number(f[k]) : k === 'base' ? 100 : ''}"></label>`;
  openDialog(`
    <form data-form="food" data-id="${esc(f?.id ?? '')}">
      <div class="head"><h2>${f ? '음식 수정' : '새 음식 등록'}</h2><button type="button" class="x" data-act="close" aria-label="닫기">×</button></div>
      <label>이름<input name="name" required maxlength="40" autocomplete="off" value="${esc(f?.name)}"></label>
      ${field('base', '영양성분표의 기준량 (g)')}
      <div class="three">${field('c', '탄수화물 g')}${field('p', '단백질 g')}${field('f', '지방 g')}</div>
      ${field('kcal', '칼로리 (비우면 탄단지로 계산)', false)}
      <button class="btn main">저장</button>
      ${f ? `<button type="button" class="btn danger" data-act="food-del" data-id="${esc(f.id)}">이 음식 삭제</button>` : ''}
    </form>`);
}

export const actions = {
  day: (el) => { ui.date = addDays(ui.date, Number(el.dataset.n)); render(); },
  pick: (el) => { slot = el.dataset.slot; pickDialog(); },
  copy: (el) => {
    const s = el.dataset.slot;
    const prev = state.meals.filter((m) => m.slot === s && m.date === addDays(ui.date, -1));
    state.meals.push(...prev.map((m) => ({ ...m, id: uid(), date: ui.date })));
    save(); render();
  },
  'meal-del': (el) => {
    const m = state.meals.find((x) => x.id === el.dataset.id);
    if (!m || !confirm(`${m.name} 기록을 삭제할까요?`)) return;
    state.meals = state.meals.filter((x) => x !== m);
    save(); render();
  },
  amount: (el) => {
    const f = findFood(el.dataset.id);
    openDialog(`
      <form data-form="amount" data-id="${esc(f.id)}">
        <div class="head"><h2>${esc(f.name)}</h2><button type="button" class="x" data-act="close" aria-label="닫기">×</button></div>
        <label>먹은 양 (g)<input id="g" name="g" class="big" type="number" inputmode="decimal" step="any" min="0.1" required value="${Number(f.lastG || f.base)}"></label>
        <div class="row">${[-50, -10, 10, 50].map((n) => `<button type="button" class="btn" data-act="g" data-n="${n}">${n > 0 ? '+' : '−'}${Math.abs(n)}</button>`).join('')}</div>
        <p id="preview">${preview(f, f.lastG || f.base)}</p>
        <button class="btn main">${slot}에 추가</button>
      </form>`);
  },
  g: (el) => {
    const i = document.getElementById('g');
    i.value = Math.max(1, (Number(i.value) || 0) + Number(el.dataset.n));
    i.dispatchEvent(new Event('input', { bubbles: true }));
  },
  'food-new': () => editDialog(null),
  'food-edit': (el) => editDialog(findFood(el.dataset.id)),
  'food-del': (el) => {
    if (!confirm('음식 목록에서 삭제할까요? 이미 기록한 식단은 그대로 남습니다.')) return;
    state.foods = state.foods.filter((f) => f.id !== el.dataset.id);
    save(); pickDialog();
  },
};

export const inputs = {
  q: (el) => { document.getElementById('foods').innerHTML = foodList(el.value); },
  g: (el) => {
    const f = findFood(el.form.dataset.id);
    document.getElementById('preview').innerHTML = preview(f, Number(el.value) || 0);
  },
};

export const forms = {
  amount: (form, d) => {
    const f = findFood(form.dataset.id);
    const g = Number(d.g);
    state.meals.push({ id: uid(), date: ui.date, slot, name: f.name, g, ...scaleFood(f, g) });
    f.lastG = g;
    f.usedAt = Date.now();
    save(); closeDialog(); render(); toast(`${f.name} ${num(g)}g 추가`);
  },
  food: (form, d) => {
    const [base, c, p, f] = [d.base, d.c, d.p, d.f].map(Number);
    const data = { name: d.name.trim(), base, c, p, f, kcal: d.kcal === '' ? kcalFrom(c, p, f) : Number(d.kcal) };
    const old = findFood(form.dataset.id);
    if (old) Object.assign(old, data);
    else state.foods.push({ id: uid(), lastG: base, usedAt: Date.now(), ...data });
    save(); pickDialog();
  },
};
