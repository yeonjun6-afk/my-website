import { state, save, uid } from './store.js';
import { addDays, sumMacros, ymd } from './calc.js';
import { ui, render, esc, num, dateLabel, macroText, openDialog, closeDialog, toast } from './ui.js';
import { analyzeMeal, getKey, shrinkPhoto } from './ai.js';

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

// ---- AI 칼로리 계산: 입력 중인 내용은 화면을 다시 그려도 남도록 여기에 둔다 ----
const ai = { slot: null, text: '', photo: '', busy: false, error: '', last: null };

// 지금 시각으로 끼니를 짐작한다
function guessSlot() {
  const h = new Date().getHours();
  return h < 11 ? '아침' : h < 16 ? '점심' : h < 21 ? '저녁' : '간식';
}

function aiCard() {
  const slot = ai.slot ?? (ui.date === ymd() ? guessSlot() : '점심');
  if (!getKey()) return `
    <section class="block">
      <p class="kicker">AI 칼로리 계산</p>
      <p class="dim">먹은 음식을 사진이나 글로 알려주면 칼로리와 탄단지를 계산해 바로 기록합니다. 사용하려면 설정에서 Claude API 키를 넣어 주세요.</p>
      <button class="btn main" data-act="settings">설정 열기</button>
    </section>`;
  return `
    <section class="block">
      <p class="kicker">AI 칼로리 계산</p>
      <div class="chips">${SLOTS.map((s) => `<button data-act="ai-slot" data-slot="${s}" aria-pressed="${s === slot}">${s}</button>`).join('')}</div>
      <textarea id="aitext" rows="3" maxlength="500" placeholder="예: 현미밥 한 공기, 닭가슴살 150g, 계란 2개" aria-label="먹은 음식">${esc(ai.text)}</textarea>
      ${ai.photo ? `<div class="photo"><img src="${ai.photo}" alt="올린 음식 사진"><button class="x" data-act="ai-photo-del" aria-label="사진 빼기">×</button></div>` : ''}
      <div class="row">
        <label class="btn">${ai.photo ? '사진 바꾸기' : '사진'}<input id="aiphoto" type="file" accept="image/*" hidden></label>
        <button class="btn main" data-act="ai-run" ${ai.busy ? 'disabled' : ''}>${ai.busy ? '계산 중…' : '계산하고 기록'}</button>
      </div>
      ${ai.error ? `<p class="err">${esc(ai.error)}</p>` : ''}
      ${ai.last ? lastCard() : ''}
    </section>`;
}

// 방금 기록한 결과: 확인하고, 틀렸으면 되돌린다
function lastCard() {
  const { items, note, slot } = ai.last;
  const t = sumMacros(items);
  return `
    <div class="result">
      <p><b>${slot}에 ${items.length}개 기록</b> <span class="dim">${num(t.kcal)} kcal</span></p>
      ${items.map((m) => `<p class="dim">${esc(m.name)} ${num(m.g)}g · ${num(m.kcal)} kcal · 단 ${num(m.p)}g</p>`).join('')}
      ${note ? `<p class="dim">${esc(note)}</p>` : ''}
      <button class="btn ghost" data-act="ai-undo">되돌리기</button>
    </div>`;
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
    ${aiCard()}
    ${SLOTS.map((slot) => {
      const list = meals.filter((m) => m.slot === slot);
      const prev = state.meals.some((m) => m.slot === slot && m.date === addDays(ui.date, -1));
      if (!list.length && !prev) return '';
      return `
      <section class="block">
        <div class="head"><h2>${slot}</h2>${list.length ? `<span>${num(sumMacros(list).kcal)} kcal</span>` : ''}</div>
        ${list.map((m) => `
          <div class="line">
            <button class="pick" data-act="meal-edit" data-id="${esc(m.id)}"><b>${esc(m.name)}</b> <span class="dim">${num(m.g)}g · ${num(m.kcal)} kcal</span>
              <span class="mt">${macroText(m)}</span></button>
            <button class="x" data-act="meal-del" data-id="${esc(m.id)}" aria-label="${esc(m.name)} 삭제">×</button>
          </div>`).join('')}
        ${!list.length && prev ? `<button class="btn ghost" data-act="copy" data-slot="${slot}">전날 ${slot}과 같게</button>` : ''}
      </section>`;
    }).join('')}`;
}

// 기록한 음식의 양을 고치면 영양값을 같은 비율로 바꾼다
function mealDialog(m) {
  openDialog(`
    <form data-form="meal" data-id="${esc(m.id)}">
      <div class="head"><h2>${esc(m.name)}</h2><button type="button" class="x" data-act="close" aria-label="닫기">×</button></div>
      <label>이름<input name="name" required maxlength="40" autocomplete="off" value="${esc(m.name)}"></label>
      <label>먹은 양 (g). 바꾸면 칼로리와 탄단지가 같은 비율로 바뀝니다
        <input name="g" class="big" type="number" inputmode="decimal" step="any" min="1" required value="${Number(m.g)}"></label>
      <p class="mt">${num(m.kcal)} kcal ${macroText(m)}</p>
      <button class="btn main">저장</button>
    </form>`);
}

export const actions = {
  day: (el) => { ui.date = addDays(ui.date, Number(el.dataset.n)); ai.last = null; render(); },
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
  'meal-edit': (el) => {
    const m = state.meals.find((x) => x.id === el.dataset.id);
    if (m) mealDialog(m);
  },
  'ai-slot': (el) => { ai.slot = el.dataset.slot; render(); },
  'ai-photo-del': () => { ai.photo = ''; render(); },
  'ai-run': async () => {
    if (ai.busy) return;
    if (!ai.text.trim() && !ai.photo) { ai.error = '먹은 음식을 적거나 사진을 올려 주세요.'; render(); return; }
    const slot = ai.slot ?? (ui.date === ymd() ? guessSlot() : '점심');
    const date = ui.date;
    ai.busy = true; ai.error = ''; ai.last = null; render();
    try {
      const { items, note } = await analyzeMeal({ text: ai.text.trim(), photo: ai.photo });
      if (!items.length) throw new Error(note || '음식을 찾지 못했습니다. 사진이나 글을 바꿔 다시 시도하세요.');
      const added = items.map((x) => ({ id: uid(), date, slot, ai: true, ...x }));
      state.meals.push(...added);
      save();
      ai.last = { ids: added.map((m) => m.id), items, note, slot };
      ai.text = ''; ai.photo = '';
      toast(`${slot}에 ${num(sumMacros(items).kcal)} kcal 기록`);
    } catch (e) {
      ai.error = e.message;
    } finally {
      ai.busy = false;
      render();
    }
  },
  'ai-undo': () => {
    if (!ai.last) return;
    const ids = new Set(ai.last.ids);
    state.meals = state.meals.filter((m) => !ids.has(m.id));
    ai.last = null;
    save(); render(); toast('기록을 되돌렸습니다');
  },
};

export const inputs = {
  aitext: (el) => { ai.text = el.value; },
};

// 사진을 고르면 줄여서 보관한다 (기록에는 저장하지 않음)
export async function photoInput(el) {
  const file = el.files?.[0];
  el.value = '';
  if (!file) return;
  try { ai.photo = await shrinkPhoto(file); ai.error = ''; } catch { ai.error = '사진을 읽지 못했습니다. 다른 사진으로 시도하세요.'; }
  render();
}

export const forms = {
  meal: (form, d) => {
    const m = state.meals.find((x) => x.id === form.dataset.id);
    if (!m) return;
    const g = Number(d.g);
    if (g > 0 && m.g > 0 && g !== m.g) {
      const k = g / m.g;
      m.kcal = Math.round(m.kcal * k);
      for (const key of ['c', 'p', 'f']) m[key] = Math.round(m[key] * k * 10) / 10;
      m.g = g;
    }
    m.name = d.name.trim() || m.name;
    save(); closeDialog(); render();
  },
};
