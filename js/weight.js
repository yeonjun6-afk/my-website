// 체중 기록: 오늘 화면의 카드, 변화 그래프
import { state, save } from './store.js';
import { addDays, avgWeight, parseYmd, weeklyGain } from './calc.js';
import { render, num, toast } from './ui.js';

const sorted = () => [...state.weights].sort((a, b) => a.date.localeCompare(b.date));

// 최근 6주. 점은 그날 잰 값, 선은 7일 평균
function graph(ws, today) {
  const from = addDays(today, -41);
  const pts = ws.filter((w) => w.date >= from && w.date <= today);
  if (pts.length < 2) return '<p class="dim">매일 아침 같은 조건(화장실 다녀온 뒤, 먹기 전)에 재서 기록하면 변화 그래프가 그려집니다.</p>';
  const W = 320, H = 120, L = 34, R = 8, T = 10, B = 20;
  const avg = pts.map((p) => ({ date: p.date, kg: avgWeight(ws, p.date) }));
  const all = [...pts, ...avg].map((p) => p.kg);
  let lo = Math.min(...all), hi = Math.max(...all);
  if (hi - lo < 1) { const m = (hi + lo) / 2; lo = m - 0.5; hi = m + 0.5; }
  const t0 = +parseYmd(pts[0].date), t1 = +parseYmd(pts.at(-1).date);
  const x = (d) => L + ((+parseYmd(d) - t0) / (t1 - t0)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
  const line = avg.map((p) => `${x(p.date)},${y(p.kg)}`).join(' ');
  const base = H - B;
  return `
    <svg class="chart wchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 체중 변화, 7일 평균 ${num(avg.at(-1).kg)}kg">
      <defs><linearGradient id="wfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a27a" stop-opacity=".32"/><stop offset="1" stop-color="#c9a27a" stop-opacity="0"/></linearGradient></defs>
      ${[lo, hi].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')}
      <polygon class="area" points="${x(avg[0].date)},${base} ${line} ${x(avg.at(-1).date)},${base}"/>
      ${pts.map((p) => `<circle class="raw" cx="${x(p.date)}" cy="${y(p.kg)}" r="2.5"/>`).join('')}
      <polyline points="${line}"/>
      <circle class="now" cx="${x(avg.at(-1).date)}" cy="${y(avg.at(-1).kg)}" r="4"/>
      <text x="${L}" y="${H - 4}">${md(pts[0].date)}</text>
      <text x="${W - R}" y="${H - 4}" text-anchor="end">${md(pts.at(-1).date)}</text>
    </svg>`;
}

export function card(today) {
  const ws = sorted();
  const todayW = ws.find((w) => w.date === today);
  const last = ws.filter((w) => w.date <= today).at(-1);
  const val = todayW?.kg ?? last?.kg ?? 60;
  const avg = avgWeight(ws, today);
  const gain = weeklyGain(ws, today);
  const goal = state.goals.weight;
  const info = [
    avg != null && `7일 평균 <b>${num(avg)}kg</b>`,
    goal && avg != null && `목표까지 <b>${num(Math.abs(goal - avg))}kg</b>`,
  ].filter(Boolean).join(' · ');
  const delta = gain == null ? ''
    : `<span class="delta">${gain > 0 ? '▲' : gain < 0 ? '▼' : ''} ${num(Math.abs(gain))} this week</span>`;
  // 오늘 이미 기록했으면 입력 칸을 접고, EDIT를 누를 때만 연다
  const showForm = !todayW || editing;
  return `
    <section class="block">
      <div class="head"><p class="kicker">Bodyweight</p>${todayW && !editing ? '<button class="x text" data-act="w-edit">Edit</button>' : ''}</div>
      <div class="wbig"><span class="n">${last ? num(last.kg) : '—'}<small>kg</small></span>${delta}</div>
      ${graph(ws, today)}
      ${info ? `<p class="dim">${info}</p>` : ''}
      ${showForm ? `
      <form data-form="weight" data-date="${today}" class="wrow">
        <div class="stepper">
          <button type="button" data-act="w-step" data-n="-0.1" aria-label="0.1kg 줄이기">−</button>
          <label><input id="wkg" name="kg" type="number" inputmode="decimal" step="0.1" min="20" max="250" value="${val}" aria-label="오늘 체중 kg"><small>${todayW ? '오늘' : '오늘 체중'}</small></label>
          <button type="button" data-act="w-step" data-n="0.1" aria-label="0.1kg 늘리기">+</button>
        </div>
        <button class="btn main">${todayW ? '수정' : '기록'}</button>
      </form>` : ''}
    </section>`;
}

let editing = false;

export const actions = {
  'w-edit': () => { editing = true; render(); },
  'w-step': (el) => {
    const i = document.getElementById('wkg');
    i.value = Math.round(((Number(i.value) || 0) + Number(el.dataset.n)) * 10) / 10;
  },
};

export const forms = {
  weight: (form, d) => {
    const kg = Math.round(Number(d.kg) * 10) / 10;
    if (!(kg >= 20 && kg <= 250)) { alert('체중을 확인해 주세요.'); return; }
    const today = form.dataset.date;
    state.weights = state.weights.filter((w) => w.date !== today);
    state.weights.push({ date: today, kg });
    editing = false;
    save(); render(); toast(`체중 ${num(kg)}kg 기록`);
  },
};
