import { state, save, uid, exById } from './store.js';
import { beats, e1rm, entriesFor, improved, lastEntry, lastSets, matchPrev, platesPerSide, volume, warmupSet, workSets, ymd } from './calc.js';
import { KINDS, PARTS, defaultRest, mmss, restOf } from './exercises.js';
import { ui, render, esc, num, openDialog, closeDialog, toast, setsText, FEEL } from './ui.js';

const kindOf = (ex) => KINDS[exById(ex).kind] ?? KINDS.barbell;
const stepOf = (ex) => exById(ex).step || kindOf(ex).step;
// 원판 계산을 보여줄 기구와 봉 무게 (스미스·원판 머신은 입력한 무게가 이미 원판 합계)
const BAR = { barbell: 20, smith: 0, plate: 0 };
const md = (date) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;

const newItem = (ex) => {
  const start = kindOf(ex).start;
  const sets = lastSets(state.sessions, ex) ?? Array.from({ length: 3 }, () => ({ kg: start, reps: 10 }));
  return { ex, sets: sets.map((s) => ({ ...s, done: false })) };
};

// 세션 이름은 한 종목들의 부위로 만든다 (예: 가슴·팔)
const partsName = (items) =>
  [...new Set(items.map((i) => exById(i.ex).part))].join('·') || '오늘의 운동';

export function view() {
  const d = state.draft;
  if (!d) return `
    <header><p class="kicker">Workout</p><h1>운동</h1></header>
    <button class="btn main hero" data-act="start">Start</button>
    <p class="dim">시작한 뒤 종목을 하나씩 추가합니다. 지난번 무게와 횟수가 자동으로 채워집니다.</p>
    <button class="btn ghost" data-act="ex-manage">종목 관리</button>`;

  const step = (i, j, k, n, label) =>
    `<button data-act="step" data-i="${i}" data-j="${j}" data-k="${k}" data-n="${n}" aria-label="${label}">${n > 0 ? '+' : '−'}</button>`;
  // prev: 지난번 같은 세트의 값. 있으면 칸 아래에 '지난 60'으로 보여주고, 넘으면 초록색(up)
  const cell = (i, j, s, k, n, unit, prev, up) => `
    <div class="stepper ${up ? 'up' : ''}">${step(i, j, k, -n, `${unit} 줄이기`)}
      <label><input type="number" inputmode="decimal" step="any" min="0" data-set="${i},${j},${k}" value="${Number(s[k])}" aria-label="${j + 1}세트 ${unit}${prev != null ? `, 지난번 ${num(prev)}` : ''}"><small>${prev != null ? `지난 ${num(prev)}` : unit}</small></label>
      ${step(i, j, k, n, `${unit} 늘리기`)}</div>`;

  return `
    <header><p class="kicker">In session</p><h1>${esc(partsName(d.items))}</h1></header>
    ${d.items.length ? '' : '<p class="empty">아래 종목 추가를 눌러 첫 종목을 고르세요.</p>'}
    ${d.items.map((it, i) => {
      const k = kindOf(it.ex);
      const lower = exById(it.ex).kind === 'assist';
      const last = lastEntry(state.sessions, it.ex);
      const doneSets = it.sets.filter((s) => s.done);
      const pr = improved(doneSets, last?.sets, lower);
      const nWork = workSets(it.sets).length, nWarm = it.sets.length - nWork;
      let no = 0; // 본 세트 번호 (워밍업은 W로 표시)
      return `
      <section class="block">
        <div class="head"><div><h2>${esc(exById(it.ex).name)}${pr ? ' <span class="badge">기록 경신</span>' : ''}</h2>
          <p class="dim">${esc(k.hint)} · 휴식 ${mmss(restOf(exById(it.ex)))}</p>
          <p class="dim">${last ? `지난번 ${md(last.date)}: ${setsText(last.sets)}${last.feel ? ` · ${FEEL[last.feel]}` : ''}` : '처음 하는 종목'}</p>
          ${last?.note ? `<p class="dim">지난 메모: <b>${esc(last.note)}</b></p>` : ''}</div>
          <button class="x text" data-act="item-del" data-i="${i}" aria-label="종목 빼기">Remove</button></div>
        <div class="tools"><button class="x text" data-act="ex-history" data-id="${esc(it.ex)}">History</button>
          ${exById(it.ex).kind in BAR ? `<button class="x text" data-act="plates" data-i="${i}">Plates</button>` : ''}</div>
        ${it.sets.map((s, j) => {
          const p = matchPrev(last?.sets, it.sets, j);
          const kgUp = !!p && (lower ? s.kg < p.kg : s.kg > p.kg);
          const kgDown = !!p && (lower ? s.kg > p.kg : s.kg < p.kg);
          const repsUp = !!p && s.reps > p.reps && !kgDown;
          const label = s.w ? 'W' : ++no;
          const name = s.w ? '워밍업 세트' : `${no}세트`;
          return `
          <div class="set ${s.w ? 'warm' : ''} ${s.done ? 'done' : ''} ${s.done && !s.w && beats(s, p, lower) ? 'pr' : ''}">
            <button class="check" data-act="done" data-i="${i}" data-j="${j}" aria-pressed="${!!s.done}" aria-label="${name} 완료">${s.done ? '✓' : label}</button>
            ${cell(i, j, s, 'kg', stepOf(it.ex), k.unit, p?.kg, !s.w && kgUp)}${cell(i, j, s, 'reps', 1, '회', p?.reps, !s.w && repsUp)}
          </div>`;
        }).join('')}
        <div class="row"><button class="btn" data-act="set-add" data-i="${i}">세트 추가</button>
          <button class="btn" data-act="warm-add" data-i="${i}">워밍업 추가</button></div>
        ${nWork > 1 || nWarm ? `<div class="row">
          ${nWork > 1 ? `<button class="btn ghost" data-act="set-del" data-i="${i}">마지막 세트 삭제</button>` : ''}
          ${nWarm ? `<button class="btn ghost" data-act="warm-del" data-i="${i}">워밍업 삭제</button>` : ''}</div>` : ''}
        <div class="chips feel" role="group" aria-label="체감 난이도">${Object.entries(FEEL).map(([v, t]) =>
          `<button data-act="feel" data-i="${i}" data-v="${v}" aria-pressed="${it.feel === Number(v)}">${t}</button>`).join('')}</div>
        <input data-note="${i}" maxlength="100" placeholder="메모 (예: 1개 더 가능, 자세 무너짐)" aria-label="${esc(exById(it.ex).name)} 메모" value="${esc(it.note)}">
      </section>`;
    }).join('')}
    <button class="btn" data-act="ex-pick" data-for="draft">종목 추가</button>
    <button class="btn main" data-act="finish">운동 끝내기</button>
    <button class="btn danger" data-act="discard">기록하지 않고 취소</button>`;
}

// ---- 종목 고르기 ----
const pick = { part: PARTS[0], q: '' };

function pickList() {
  const q = pick.q.replace(/\s+/g, '').toLowerCase();
  const taken = new Set(state.draft.items.map((i) => i.ex));
  const list = state.exercises.filter((e) => !e.hidden &&
    (q ? e.name.replace(/\s+/g, '').toLowerCase().includes(q) : e.part === pick.part));
  if (!list.length) return '<p class="empty">찾는 종목이 없습니다. 운동 탭의 종목 관리에서 새로 등록하세요.</p>';
  return list.map((e) => `
    <button class="line exitem" data-act="ex-add" data-id="${esc(e.id)}" ${taken.has(e.id) ? 'disabled' : ''}>
      <b>${esc(e.name)}</b><span class="dim">${taken.has(e.id) ? '추가됨' : KINDS[e.kind]?.label ?? ''}</span></button>`).join('');
}

function pickDialog() {
  const parts = PARTS.filter((p) => state.exercises.some((e) => e.part === p && !e.hidden));
  openDialog(`
    <div class="head"><h2>종목 추가</h2><button class="x" data-act="close" aria-label="닫기">×</button></div>
    <input id="exq" type="search" placeholder="종목 이름 검색" aria-label="종목 이름 검색" autocomplete="off">
    <div class="chips">${parts.map((p) => `<button data-act="ex-part" data-part="${p}" aria-pressed="${p === pick.part}">${p}</button>`).join('')}</div>
    <div id="exlist">${pickList()}</div>`);
}

// ---- 종목 관리: 추가, 이름·기구 수정, 숨기기 (기록이 있어서 삭제는 하지 않는다) ----
function manageDialog() {
  openDialog(`
    <div class="head"><h2>종목 관리</h2><button class="x" data-act="close" aria-label="닫기">×</button></div>
    <p class="dim">이름을 바꿔도 지난 기록은 이어집니다. 숨긴 종목은 추가 목록에 나오지 않습니다.</p>
    <button class="btn" data-act="ex-new">새 종목 등록</button>
    ${PARTS.map((p) => {
      const list = state.exercises.filter((e) => e.part === p);
      return list.length ? `<h2>${p}</h2>${list.map((e) => `
        <div class="line"><div><b class="${e.hidden ? 'dim' : ''}">${esc(e.name)}</b>
          <span class="dim">${KINDS[e.kind]?.label ?? ''}${e.hidden ? ' · 숨김' : ''}</span></div>
          <button class="x text" data-act="ex-edit" data-id="${esc(e.id)}">수정</button></div>`).join('')}` : '';
    }).join('')}`);
}

function exDialog(e) {
  const kind = e?.kind ?? 'pin';
  openDialog(`
    <form data-form="exercise" data-id="${esc(e?.id ?? '')}">
      <div class="head"><h2>${e ? '종목 수정' : '새 종목 등록'}</h2><button type="button" class="x" data-act="ex-manage" aria-label="뒤로">×</button></div>
      <label>이름<input name="name" required maxlength="40" autocomplete="off" value="${esc(e?.name)}"></label>
      <label>부위<select name="part">${PARTS.map((p) => `<option ${p === (e?.part ?? pick.part) ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
      <label>기구 (무게 적는 방법)<select name="kind">${Object.entries(KINDS).map(([k, v]) =>
        `<option value="${k}" ${k === kind ? 'selected' : ''}>${v.label}: ${v.hint}</option>`).join('')}</select></label>
      <label>+/− 한 번에 바뀌는 무게 kg (비우면 기구 기본값)
        <input name="step" type="number" inputmode="decimal" step="any" min="0.5" value="${e?.step ?? ''}"></label>
      <label>세트 사이 휴식 (초). 비우면 기본값${e ? ` ${mmss(defaultRest(e))}` : ''}
        <input name="rest" type="number" inputmode="numeric" step="15" min="15" value="${e?.rest ?? ''}"></label>
      ${e ? `<label class="checkrow"><input type="checkbox" name="hidden" ${e.hidden ? 'checked' : ''}>추가 목록에서 숨기기</label>` : ''}
      <button class="btn main">저장</button>
    </form>`);
}

// ---- 종목별 지난 기록 (최근 10번) ----
function historyDialog(ex) {
  const e = exById(ex);
  const list = entriesFor(state.sessions, ex, 10);
  const best = (sets) => Math.max(0, ...workSets(sets).map((s) => e1rm(s.kg, s.reps)));
  openDialog(`
    <div class="head"><h2>${esc(e.name)}</h2><button class="x" data-act="close" aria-label="닫기">×</button></div>
    ${list.length ? list.map((x) => `
      <div class="line"><div><b>${md(x.date)}</b> ${x.feel ? `<span class="dim">${FEEL[x.feel]}</span>` : ''}
        <p class="dim">${setsText(x.sets)}</p>${x.note ? `<p class="dim">메모: ${esc(x.note)}</p>` : ''}</div>
        ${e.kind !== 'assist' && best(x.sets) ? `<span class="dim">1RM <b>${num(best(x.sets))}</b></span>` : ''}</div>`).join('')
      : '<p class="empty">아직 끝낸 기록이 없습니다.</p>'}`);
}

// ---- 원판 계산: 이 종목에 적힌 무게마다 한쪽에 끼울 원판 ----
function platesDialog(it) {
  const e = exById(it.ex);
  const bar = BAR[e.kind];
  const kgs = [...new Set(it.sets.map((s) => s.kg))].sort((a, b) => a - b);
  const rows = kgs.map((kg) => {
    const r = platesPerSide(kg, bar);
    const txt = !r ? `봉(${bar}kg)보다 가볍습니다` : r.plates.length ? r.plates.map(num).join(' + ') : '원판 없음';
    return `<div class="line"><b class="n plate-kg">${num(kg)}kg</b><span>${txt}${r?.rest ? ` <span class="dim">(${num(r.rest)}kg 못 맞춤)</span>` : ''}</span></div>`;
  }).join('');
  openDialog(`
    <div class="head"><h2>원판 계산</h2><button class="x" data-act="close" aria-label="닫기">×</button></div>
    <p class="dim">${bar ? `봉 ${bar}kg 포함 총 무게 기준.` : '양쪽 원판 합계 기준.'} 한쪽에 끼울 원판입니다. (20·15·10·5·2.5·1.25kg)</p>
    ${rows}`);
}

// ---- 휴식 타이머: 끝나는 시각을 기준으로 계산해 화면을 껐다 켜도 맞다 ----
let endAt = 0, tick = 0, audio = null;

function paintTimer() {
  const el = document.getElementById('timer');
  const left = Math.ceil((endAt - Date.now()) / 1000);
  if (left <= 0) {
    stopTimer();
    if (left > -3) beep();
    toast('휴식 끝. 다음 세트를 시작하세요');
    return;
  }
  el.hidden = false;
  document.body.classList.add('resting');
  el.querySelector('output').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
// sec: 종목별 휴식 시간. state.rest는 타이머 켜기/끄기 (0이면 끔)
function startTimer(sec) {
  if (!state.rest) return;
  audio ??= window.AudioContext ? new AudioContext() : null; // 소리는 터치한 순간에 준비해야 재생된다
  audio?.resume();
  endAt = Date.now() + sec * 1000;
  clearInterval(tick);
  tick = setInterval(paintTimer, 250);
  paintTimer();
}
function stopTimer() {
  clearInterval(tick);
  document.getElementById('timer').hidden = true;
  document.body.classList.remove('resting');
}
function beep() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  g.gain.value = 0.15;
  o.frequency.value = 880;
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.4);
}

export const actions = {
  start: () => {
    state.draft = { id: uid(), date: ymd(), items: [] };
    ui.tab = 'workout';
    save(); render(); scrollTo(0, 0);
    pick.q = ''; pickDialog(); // 시작하자마자 첫 종목을 고른다
  },
  step: (el) => {
    const { i, j, k, n } = el.dataset;
    const s = state.draft.items[i].sets[j];
    s[k] = Math.max(0, Math.round((s[k] + Number(n)) * 100) / 100);
    save(); render(); // 지난번과 비교한 색을 다시 칠한다
  },
  done: (el) => {
    const it = state.draft.items[el.dataset.i];
    const s = it.sets[el.dataset.j];
    s.done = !s.done;
    save(); render();
    // 워밍업 뒤에는 짧게 쉰다
    if (s.done) startTimer(s.w ? Math.min(60, restOf(exById(it.ex))) : restOf(exById(it.ex)));
  },
  'set-add': (el) => {
    const { sets } = state.draft.items[el.dataset.i];
    const base = workSets(sets).at(-1) ?? sets.at(-1);
    sets.push({ kg: base.kg, reps: base.reps, done: false });
    save(); render();
  },
  'set-del': (el) => {
    const { sets } = state.draft.items[el.dataset.i];
    const j = sets.findLastIndex((s) => !s.w);
    if (sets[j].done && !confirm('완료한 세트입니다. 삭제할까요?')) return;
    sets.splice(j, 1);
    save(); render();
  },
  // 워밍업은 본 세트 앞에 쌓는다. 무게는 첫 본 세트의 40% → 60% → 80%
  'warm-add': (el) => {
    const it = state.draft.items[el.dataset.i];
    const n = it.sets.filter((s) => s.w).length;
    const work = workSets(it.sets)[0] ?? it.sets[0];
    const k = exById(it.ex).kind;
    const s = k === 'assist' || k === 'body'
      ? { kg: work.kg, reps: Math.max(3, 10 - 3 * n), w: true }
      : warmupSet(work.kg, n, stepOf(it.ex), k === 'barbell' ? 20 : 0);
    it.sets.splice(n, 0, { ...s, done: false });
    save(); render();
  },
  'warm-del': (el) => {
    const { sets } = state.draft.items[el.dataset.i];
    const j = sets.findLastIndex((s) => s.w);
    if (sets[j].done && !confirm('완료한 워밍업 세트입니다. 삭제할까요?')) return;
    sets.splice(j, 1);
    save(); render();
  },
  feel: (el) => {
    const it = state.draft.items[el.dataset.i];
    const v = Number(el.dataset.v);
    it.feel = it.feel === v ? undefined : v; // 다시 누르면 해제
    save(); render();
  },
  'ex-history': (el) => historyDialog(el.dataset.id),
  plates: (el) => platesDialog(state.draft.items[el.dataset.i]),
  'item-del': (el) => {
    const it = state.draft.items[el.dataset.i];
    if (it.sets.some((s) => s.done) && !confirm(`완료한 세트가 있습니다. ${exById(it.ex).name}을(를) 뺄까요?`)) return;
    state.draft.items.splice(el.dataset.i, 1);
    save(); render();
  },
  finish: () => {
    const d = state.draft;
    const items = d.items
      .map((i) => ({
        ex: i.ex,
        ...(exById(i.ex).kind === 'assist' ? { assist: true } : {}),
        ...(i.note?.trim() ? { note: i.note.trim() } : {}),
        ...(i.feel ? { feel: i.feel } : {}),
        sets: i.sets.filter((s) => s.done).map(({ kg, reps, w }) => (w ? { kg, reps, w: true } : { kg, reps })),
      }))
      .filter((i) => workSets(i.sets).length); // 워밍업만 한 종목은 기록하지 않는다
    if (!items.length) { toast('완료 표시한 세트가 없습니다'); return; }
    const left = d.items.flatMap((i) => i.sets).filter((s) => !s.done).length;
    if (left && !confirm(`완료하지 않은 ${left}세트는 기록되지 않습니다. 끝낼까요?`)) return;
    // 저장하기 전에 지난번 기록과 비교한다
    const prs = items.filter((i) => improved(i.sets, lastSets(state.sessions, i.ex), !!i.assist))
      .map((i) => exById(i.ex).name);
    const session = { id: d.id, date: d.date, name: partsName(items), items };
    state.sessions.push(session);
    state.draft = null;
    stopTimer();
    ui.tab = 'today';
    save(); render(); scrollTo(0, 0);
    toast(prs.length
      ? `운동 저장. 기록 경신 ${prs.length}종목: ${prs.join(', ')}`
      : `운동 저장. 총 볼륨 ${num(volume(session))}kg`, prs.length ? 4000 : 1800);
  },
  discard: () => {
    if (!confirm('이번 운동을 기록하지 않고 지울까요?')) return;
    state.draft = null;
    stopTimer(); save(); render();
  },

  'ex-pick': () => { pick.q = ''; pickDialog(); },
  'ex-part': (el) => { pick.part = el.dataset.part; pick.q = ''; pickDialog(); },
  'ex-add': (el) => {
    const id = el.dataset.id;
    state.draft.items.push(newItem(id));
    save(); closeDialog(); render();
    scrollTo(0, document.body.scrollHeight); // 방금 추가한 종목이 보이게
    toast(`${exById(id).name} 추가`);
  },

  'ex-manage': manageDialog,
  'ex-new': () => exDialog(null),
  'ex-edit': (el) => exDialog(exById(el.dataset.id)),

  'timer-add': () => { endAt += 30000; paintTimer(); },
  'timer-stop': stopTimer,
};

export const inputs = {
  exq: (el) => { pick.q = el.value; document.getElementById('exlist').innerHTML = pickList(); },
};

// 종목 메모. 입력 중에 다시 그리면 글자가 끊기므로 저장만 한다
export function noteInput(el) {
  state.draft.items[el.dataset.note].note = el.value;
  save();
}

// 중량·횟수를 키보드로 직접 고친 경우
export function setInput(el) {
  const [i, j, k] = el.dataset.set.split(',');
  const v = Math.max(0, Number(el.value) || 0);
  state.draft.items[i].sets[j][k] = v;
  save(); render();
}

export const forms = {
  exercise: (form, d) => {
    const name = d.name.trim();
    const key = (s) => s.replace(/\s+/g, '').toLowerCase();
    const id = form.dataset.id;
    // 띄어쓰기만 다른 같은 종목이 생기지 않게 막는다
    if (state.exercises.some((e) => e.id !== id && key(e.name) === key(name))) {
      alert('같은 이름의 종목이 이미 있습니다. 숨긴 종목이라면 종목 관리에서 숨기기를 풀어 주세요.');
      return;
    }
    const data = { name, part: d.part, kind: d.kind, step: Number(d.step) || undefined, rest: Number(d.rest) || undefined, hidden: d.hidden === 'on' };
    const old = state.exercises.find((e) => e.id === id);
    if (old) Object.assign(old, data);
    else state.exercises.push({ id: 'c' + uid(), ...data });
    save(); render(); manageDialog();
  },
};
