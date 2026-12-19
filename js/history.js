import { state, save, exById } from './store.js';
import { e1rmByDate, parseYmd, sumMacros, volume, weekly, ymd } from './calc.js';
import { ui, render, esc, num, dateLabel, macroText } from './ui.js';
import { mealsOn } from './food.js';

function calendar() {
  const [y, m] = ui.month.split('-').map(Number);
  const blank = new Date(y, m - 1, 1).getDay();
  const last = new Date(y, m, 0).getDate();
  const fed = new Set(state.meals.map((x) => x.date));
  const trained = new Set(state.sessions.map((x) => x.date));
  let cells = '<span></span>'.repeat(blank);
  for (let d = 1; d <= last; d++) {
    const s = `${ui.month}-${String(d).padStart(2, '0')}`;
    const note = [trained.has(s) && '운동', fed.has(s) && '식단'].filter(Boolean).join(', ');
    cells += `<button data-act="select" data-date="${s}" aria-pressed="${s === ui.date}" ${s > ymd() ? 'disabled' : ''}
      aria-label="${d}일${note ? ` ${note} 기록 있음` : ''}">${d}<i>${trained.has(s) ? '<b class="t"></b>' : ''}${fed.has(s) ? '<b class="d"></b>' : ''}</i></button>`;
  }
  return `
    <header class="daynav"><button data-act="month" data-n="-1" aria-label="이전 달">‹</button>
      <div><p class="kicker">History</p><h1>${y}년 ${m}월</h1></div><button data-act="month" data-n="1" aria-label="다음 달" ${ui.month >= ymd().slice(0, 7) ? 'disabled' : ''}>›</button></header>
    <div class="cal">${[...'일월화수목금토'].map((w) => `<em>${w}</em>`).join('')}${cells}</div>
    <p class="legend"><b class="t"></b>운동 <b class="d"></b>식단</p>`;
}

function dayDetail() {
  const meals = mealsOn(ui.date);
  const ss = state.sessions.filter((s) => s.date === ui.date);
  const t = sumMacros(meals);
  return `
    <section class="block">
      <h2>${dateLabel(ui.date)}</h2>
      ${meals.length ? `<p><b>${num(t.kcal)} kcal</b> <span class="mt">${macroText(t)}</span></p>` : ''}
      ${ss.map((s) => `
        <div class="line"><div><b>${esc(s.name)}</b> <span class="dim">볼륨 ${num(volume(s))}kg</span>
          ${s.items.map((i) => `<p class="dim">${esc(exById(i.ex).name)}:${i.sets.map((x) => `${num(x.kg)}×${num(x.reps)}`).join(', ')}</p>`).join('')}</div>
          <button class="x" data-act="session-del" data-id="${esc(s.id)}" aria-label="${esc(s.name)} 기록 삭제">×</button></div>`).join('')}
      ${!meals.length && !ss.length ? '<p class="dim">이 날은 기록이 없습니다.</p>' : ''}
      <button class="btn" data-act="tab" data-tab="food">이 날 식단 열기</button>
    </section>`;
}

// 3대 운동만 추정 1RM으로 보여준다 (기록한 무게×횟수로 계산, Epley 공식)
const BIG3 = ['squat', 'bench', 'deadlift'];

function chart() {
  if (!BIG3.includes(ui.exercise)) ui.exercise = BIG3.find((id) => e1rmByDate(state.sessions, id).length) ?? BIG3[0];
  const name = exById(ui.exercise).name;
  const chips = `<div class="chips">${BIG3.map((id) =>
    `<button data-act="lift" data-id="${id}" aria-pressed="${id === ui.exercise}">${esc(exById(id).name)}</button>`).join('')}</div>`;
  const all = e1rmByDate(state.sessions, ui.exercise);
  const head = '<h2>3대 운동 1RM</h2>';
  if (!all.length) return `<section class="block">${head}${chips}<p class="dim">${esc(name)} 기록이 생기면 추정 1RM이 표시됩니다.</p></section>`;
  const best = all.reduce((a, b) => (b.rm > a.rm ? b : a));
  const pts = all.slice(-20).map((p) => ({ ...p, kg: p.rm }));
  const last = all.at(-1);
  const W = 320, H = 130, L = 34, R = 12, T = 14, B = 24;
  const kgs = pts.map((p) => p.kg);
  let lo = Math.min(...kgs), hi = Math.max(...kgs);
  if (lo === hi) { lo = Math.max(0, lo - 5); hi += 5; }
  const t0 = +parseYmd(pts[0].date), t1 = +parseYmd(pts.at(-1).date);
  const x = (d) => (t0 === t1 ? (L + W - R) / 2 : L + ((+parseYmd(d) - t0) / (t1 - t0)) * (W - L - R));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const short = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
  return `
    <section class="block">${head}${chips}
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)} 추정 1RM, 최근 ${num(last.rm)}kg">
        ${[lo, hi].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')}
        <polyline points="${pts.map((p) => `${x(p.date)},${y(p.kg)}`).join(' ')}"/>
        ${pts.map((p) => `<circle cx="${x(p.date)}" cy="${y(p.kg)}" r="4"><title>${short(p.date)} ${num(p.kg)}kg</title></circle>`).join('')}
        <text x="${x(pts[0].date)}" y="${H - 6}" text-anchor="${t0 === t1 ? 'middle' : 'start'}">${short(pts[0].date)}</text>
        ${t0 === t1 ? '' : `<text x="${W - R}" y="${H - 6}" text-anchor="end">${short(pts.at(-1).date)}</text>`}
      </svg>
      <p>최근 <b>${num(last.rm)}kg</b> <span class="dim">${short(last.date)} ${num(last.kg)}kg×${num(last.reps)}회</span></p>
      <p>최고 <b>${num(best.rm)}kg</b> <span class="dim">${short(best.date)} ${num(best.kg)}kg×${num(best.reps)}회</span></p>
      <p class="dim">추정 1RM = 무게 × (1 + 횟수 ÷ 30). 1회는 든 무게 그대로, 10회 넘는 세트는 덜 정확합니다.</p>
    </section>`;
}

function link() {
  const weeks = weekly(state, 8, ymd()).filter((w) => w.avg || w.count);
  return `
    <section class="block"><h2>주별 흐름</h2>
      <table><thead><tr><th>주 시작</th><th>단백질/일</th><th>운동</th><th>볼륨 kg</th></tr></thead><tbody>
        ${weeks.map((w) => `<tr><th>${Number(w.from.slice(5, 7))}/${Number(w.from.slice(8))}</th><td>${w.avg ? num(w.avg.p) + 'g' : '–'}</td><td>${w.count}회</td><td>${num(w.volume)}</td></tr>`).join('') || '<tr><td colspan="4">기록이 쌓이면 표시됩니다.</td></tr>'}
      </tbody></table>
      <p class="dim">단백질은 식단을 기록한 날만 평균 냅니다.</p>
    </section>`;
}

export const view = () => calendar() + dayDetail() + chart() + link();

export const actions = {
  month: (el) => {
    const [y, m] = ui.month.split('-').map(Number);
    ui.month = ymd(new Date(y, m - 1 + Number(el.dataset.n), 1)).slice(0, 7);
    render();
  },
  select: (el) => { ui.date = el.dataset.date; render(); },
  lift: (el) => { ui.exercise = el.dataset.id; render(); },
  'session-del': (el) => {
    if (!confirm('이 운동 기록을 삭제할까요?')) return;
    state.sessions = state.sessions.filter((s) => s.id !== el.dataset.id);
    save(); render();
  },
};
