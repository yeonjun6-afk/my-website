import { state, save, exById } from './store.js';
import { addDays, e1rmByDate, parseYmd, byPart, partWeeks, sumMacros, volume, weekStart, weekly, ymd } from './calc.js';
import { PARTS } from './exercises.js';
import { ui, render, esc, num, dateLabel, macroText, setsText, FEEL, openDialog, closeDialog, toast } from './ui.js';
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
          ${s.items.map((i) => `<p class="dim">${esc(exById(i.ex).name)}: ${setsText(i.sets)}${i.feel ? ` · ${FEEL[i.feel]}` : ''}${i.note ? ` · ${esc(i.note)}` : ''}</p>`).join('')}</div>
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

// 부위별 주간 세트 수와 볼륨. 근육 성장에는 부위당 주 10~20세트가 흔히 쓰는 기준이다.
function partSets() {
  const from = weekStart(ymd());
  const partOf = (ex) => exById(ex).part;
  const now = byPart(state.sessions, partOf, from, addDays(from, 6));
  const prev = byPart(state.sessions, partOf, addDays(from, -7), addDays(from, -1));
  // 최근 8주 안에 한 번이라도 한 부위는 표에 남긴다 (이번 주에 안 했어도 눌러서 그래프를 볼 수 있게)
  const recent = byPart(state.sessions, partOf, addDays(from, -49), addDays(from, 6));
  const rows = PARTS.filter((p) => recent[p]);
  if (!rows.includes(ui.part)) ui.part = rows.find((p) => now[p]) ?? rows[0];
  const z = { sets: 0, vol: 0 };
  return `
    <section class="block"><h2>부위별 세트·볼륨</h2>
      <table class="parts"><thead><tr><th>부위</th><th>세트</th><th>볼륨 kg</th><th>지난주 kg</th></tr></thead><tbody>
        ${rows.map((p) => {
          const a = now[p] ?? z, b = prev[p] ?? z;
          return `<tr><th><button class="pick" data-act="part" data-part="${p}" aria-pressed="${p === ui.part}">${p}</button></th>
            <td class="${a.sets >= 10 ? 'ok' : 'lo'}">${a.sets}<small>지난 ${b.sets}</small></td>
            <td>${num(a.vol)}</td><td class="lo">${num(b.vol)}</td></tr>`;
        }).join('') || '<tr><td colspan="4">최근 8주 운동 기록이 없습니다.</td></tr>'}
      </tbody></table>
      ${rows.length ? partChart(ui.part, partOf) : ''}
      <p class="dim">이번 주 기준이고 워밍업은 뺍니다. 근육을 키우려면 부위당 주 10~20세트가 일반적인 기준이라, 10세트 이상은 청동색으로 표시합니다. 볼륨은 그 부위 안에서도 고른 종목에 따라 달라지니 흐름만 보세요.</p>
    </section>`;
}

// 고른 부위의 최근 8주 볼륨 막대. 이번 주는 진행 중이라 흐리게.
function partChart(part, partOf) {
  const weeks = partWeeks(state.sessions, partOf, part, ymd(), 8);
  const W = 320, H = 150, T = 18, B = 22, gap = 8;
  const max = Math.max(...weeks.map((w) => w.vol), 1);
  const bw = (W - gap * (weeks.length - 1)) / weeks.length;
  const short = (v) => (v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${Math.round(v / 100) / 10}k` : num(v));
  const bars = weeks.map((w, i) => {
    const x = i * (bw + gap), h = (w.vol / max) * (H - T - B), y = H - B - h;
    const last = i === weeks.length - 1;
    return `<rect class="${last ? 'cur' : ''}" x="${x}" y="${y}" width="${bw}" height="${Math.max(h, w.vol ? 2 : 0)}" rx="4"><title>${w.from.slice(5).replace('-', '/')} 주 ${num(w.vol)}kg, ${w.sets}세트</title></rect>
      ${w.vol ? `<text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle">${short(w.vol)}</text>` : ''}
      <text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${last ? '이번 주' : `${Number(w.from.slice(5, 7))}/${Number(w.from.slice(8))}`}</text>`;
  }).join('');
  return `
    <p class="dim"><b>${part}</b> 주간 볼륨 (최근 8주, 아래 날짜는 주 시작 월요일)</p>
    <svg class="chart bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${part} 최근 8주 볼륨, 이번 주 ${num(weeks.at(-1).vol)}kg">
      <line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}"/>${bars}</svg>`;
}

// ---- 인바디: 자주 재지 않아서 그래프 없이 표로만 본다 ----
const IB = [['kg', '체중', 'kg'], ['smm', '골격근', 'kg'], ['bf', '체지방', '%']];

function inbody() {
  const list = [...(state.inbody ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  const g = state.goals;
  const goal = [g.smm && `골격근 ${num(g.smm)}kg`, g.bf && `체지방 ${num(g.bf)}%`].filter(Boolean).join(' · ');
  // 바로 전 기록과의 차이
  const diff = (i, k) => {
    const cur = list[i][k], before = list.slice(i + 1).find((x) => x[k] != null)?.[k];
    if (cur == null || before == null || cur === before) return '';
    const d = Math.round((cur - before) * 10) / 10;
    return `<small class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'}${num(Math.abs(d))}</small>`;
  };
  return `
    <section class="block"><div class="head"><h2>인바디</h2><button class="x text" data-act="ib-add">Add</button></div>
      ${list.length ? `<table class="ib"><thead><tr><th>날짜</th>${IB.map(([, t, u]) => `<th>${t} ${u}</th>`).join('')}</tr></thead><tbody>
        ${list.slice(0, 10).map((x, i) => `<tr><th><button class="pick" data-act="ib-edit" data-date="${x.date}" aria-label="${dateLabel(x.date)} 인바디 수정">${x.date.slice(2).replaceAll('-', '.')}</button></th>
          ${IB.map(([k]) => `<td>${x[k] != null ? num(x[k]) : '–'}${diff(i, k)}</td>`).join('')}</tr>`).join('')}
      </tbody></table>` : '<p class="dim">인바디를 잰 날 Add를 눌러 기록하세요. 날짜를 누르면 고칠 수 있습니다.</p>'}
      ${goal ? `<p class="dim">목표: ${goal}</p>` : ''}
    </section>`;
}

function inbodyDialog(date) {
  const x = state.inbody.find((r) => r.date === date);
  const field = (k, label, unit) => `<label>${label} ${unit}
    <input name="${k}" type="number" inputmode="decimal" step="0.1" min="0" value="${x?.[k] ?? ''}"></label>`;
  openDialog(`
    <form data-form="inbody" data-old="${x?.date ?? ''}">
      <div class="head"><h2>${x ? '인바디 수정' : '인바디 기록'}</h2><button type="button" class="x" data-act="close" aria-label="닫기">×</button></div>
      <label>잰 날<input name="date" type="date" required max="${ymd()}" value="${x?.date ?? ymd()}"></label>
      <div class="three">${IB.map(([k, t, u]) => field(k, t, u)).join('')}</div>
      <p class="dim">결과지에 있는 값만 적어도 됩니다.</p>
      <button class="btn main">저장</button>
      ${x ? `<button type="button" class="btn danger" data-act="ib-del" data-date="${x.date}">이 기록 삭제</button>` : ''}
    </form>`);
}

export const view = () => calendar() + dayDetail() + chart() + partSets() + inbody() + link();

export const forms = {
  inbody: (form, d) => {
    const rec = { date: d.date };
    for (const [k] of IB) if (d[k] !== '' && Number(d[k]) > 0) rec[k] = Math.round(Number(d[k]) * 10) / 10;
    if (Object.keys(rec).length < 2) { alert('값을 하나 이상 적어 주세요.'); return; }
    if (rec.bf > 70 || rec.kg > 250) { alert('값을 확인해 주세요.'); return; }
    state.inbody = state.inbody.filter((r) => r.date !== form.dataset.old && r.date !== rec.date);
    state.inbody.push(rec);
    save(); closeDialog(); render(); toast('인바디 저장');
  },
};

export const actions = {
  month: (el) => {
    const [y, m] = ui.month.split('-').map(Number);
    ui.month = ymd(new Date(y, m - 1 + Number(el.dataset.n), 1)).slice(0, 7);
    render();
  },
  select: (el) => { ui.date = el.dataset.date; render(); },
  lift: (el) => { ui.exercise = el.dataset.id; render(); },
  part: (el) => { ui.part = el.dataset.part; render(); },
  'ib-add': () => inbodyDialog(null),
  'ib-edit': (el) => inbodyDialog(el.dataset.date),
  'ib-del': (el) => {
    if (!confirm('이 인바디 기록을 삭제할까요?')) return;
    state.inbody = state.inbody.filter((r) => r.date !== el.dataset.date);
    save(); closeDialog(); render();
  },
  'session-del': (el) => {
    if (!confirm('이 운동 기록을 삭제할까요?')) return;
    state.sessions = state.sessions.filter((s) => s.id !== el.dataset.id);
    save(); render();
  },
};
