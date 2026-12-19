import { state, save, exById } from './store.js';
import { maxByDate, parseYmd, sumMacros, trainVsRest, volume, weekly, ymd } from './calc.js';
import { PARTS } from './exercises.js';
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

function chart() {
  const done = new Set(state.sessions.flatMap((s) => s.items.map((i) => i.ex)));
  const ids = [...done];
  if (!ids.length) return '<section class="block"><h2>종목별 최고 중량</h2><p class="dim">운동을 한 번 끝내면 여기에 변화가 표시됩니다.</p></section>';
  if (!ids.includes(ui.exercise)) ui.exercise = ids[0];
  const lower = exById(ui.exercise).kind === 'assist'; // 보조 머신은 낮을수록 발전
  const label = lower ? '최저 보조 무게' : '최고 중량';
  const options = PARTS.map((p) => {
    const list = state.exercises.filter((e) => e.part === p && done.has(e.id));
    return list.length ? `<optgroup label="${p}">${list.map((e) =>
      `<option value="${esc(e.id)}" ${e.id === ui.exercise ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</optgroup>` : '';
  }).join('');
  const pts = maxByDate(state.sessions, ui.exercise, lower).slice(-20);
  const W = 320, H = 130, L = 34, R = 12, T = 14, B = 24;
  const kgs = pts.map((p) => p.kg);
  let lo = Math.min(...kgs), hi = Math.max(...kgs);
  if (lo === hi) { lo = Math.max(0, lo - 5); hi += 5; }
  const t0 = +parseYmd(pts[0].date), t1 = +parseYmd(pts.at(-1).date);
  const x = (d) => (t0 === t1 ? (L + W - R) / 2 : L + ((+parseYmd(d) - t0) / (t1 - t0)) * (W - L - R));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const short = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
  return `
    <section class="block"><h2>종목별 기록 변화</h2>
      <select id="exercise" aria-label="종목 선택">${options}</select>
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(exById(ui.exercise).name)} ${label}, 최근 ${num(pts.at(-1).kg)}kg">
        ${[lo, hi].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')}
        <polyline points="${pts.map((p) => `${x(p.date)},${y(p.kg)}`).join(' ')}"/>
        ${pts.map((p) => `<circle cx="${x(p.date)}" cy="${y(p.kg)}" r="4"><title>${short(p.date)} ${num(p.kg)}kg</title></circle>`).join('')}
        <text x="${x(pts[0].date)}" y="${H - 6}" text-anchor="${t0 === t1 ? 'middle' : 'start'}">${short(pts[0].date)}</text>
        ${t0 === t1 ? '' : `<text x="${W - R}" y="${H - 6}" text-anchor="end">${short(pts.at(-1).date)}</text>`}
      </svg>
      <p>${label} 최근 <b>${num(pts.at(-1).kg)}kg</b> <span class="dim">(최근 ${pts.length}일)</span></p>
    </section>`;
}

function link() {
  const weeks = weekly(state, 8, ymd()).filter((w) => w.avg || w.count);
  const { train, rest } = trainVsRest(state);
  const cells = (a) => (a ? `<td>${num(a.kcal)}</td><td>${num(a.c)}</td><td>${num(a.p)}</td><td>${num(a.f)}</td>` : '<td>–</td><td>–</td><td>–</td><td>–</td>');
  return `
    <section class="block"><h2>식단과 운동 함께 보기</h2>
      <table><caption>주별 흐름</caption><thead><tr><th>주 시작</th><th>단백질/일</th><th>운동</th><th>볼륨 kg</th></tr></thead><tbody>
        ${weeks.map((w) => `<tr><th>${Number(w.from.slice(5, 7))}/${Number(w.from.slice(8))}</th><td>${w.avg ? num(w.avg.p) + 'g' : '–'}</td><td>${w.count}회</td><td>${num(w.volume)}</td></tr>`).join('') || '<tr><td colspan="4">기록이 쌓이면 표시됩니다.</td></tr>'}
      </tbody></table>
      <table><caption>하루 평균 섭취</caption><thead><tr><th></th><th>kcal</th><th>탄 g</th><th>단 g</th><th>지 g</th></tr></thead><tbody>
        <tr><th>운동한 날</th>${cells(train)}</tr><tr><th>쉰 날</th>${cells(rest)}</tr></tbody></table>
      <p class="dim">평균은 식단을 기록한 날만 계산합니다.</p>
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
  'session-del': (el) => {
    if (!confirm('이 운동 기록을 삭제할까요?')) return;
    state.sessions = state.sessions.filter((s) => s.id !== el.dataset.id);
    save(); render();
  },
};
