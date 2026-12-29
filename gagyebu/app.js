import { addMonth, average, category, daysIn, firstDay, isMom, level, nameOf, sum, thousands, withCard, won, ymd } from './calc.js';

// 원본은 구글 시트다. 폰에는 연결 정보와 마지막으로 받은 사본만 둔다.
const CONF = 'gagyebu-conn', COPY = 'gagyebu-copy';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 못 해도 화면은 동작한다 */ } };

let conn = read(CONF, null);
let rows = read(COPY, []);
let day = ymd(), ym = day.slice(0, 7), seenToday = day, state = '';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(t) {
  $('toast').textContent = t; $('toast').classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), 2000);
}

// 본문을 text/plain으로 보내야 브라우저가 사전 요청(OPTIONS)을 하지 않는다. Apps Script는 그 요청에 답하지 못한다.
async function api(body, c = conn) {
  let text;
  try {
    const r = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, key: c.key }) });
    text = await r.text();
  } catch { throw new Error('시트에 연결하지 못했습니다. 인터넷과 주소를 확인하세요.'); }
  if (text === '거부') throw new Error('비밀번호(key)가 다릅니다.');
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('시트 코드가 예전 버전입니다. 새 코드로 바꾸고 새 버전으로 배포하세요.'); }
  if (!d.ok) throw new Error(d.error || '저장하지 못했습니다.');
  return d.rows;
}
const accept = (r) => { rows = r; write(COPY, rows); };

let busy = false;
async function refresh() {
  if (!conn || busy) return;
  busy = true; state = '불러오는 중'; foot();
  try { accept(await api({ action: 'list' })); state = ''; }
  catch (e) { state = e.message; }
  busy = false;
  if (!$('dialog').open) view(); else foot();
}

const foot = () => { if ($('state')) $('state').textContent = state; };

function setup(error = '') {
  $('main').innerHTML = `
    <section class="setup">
      <h1>가계부 연결</h1>
      <p>구글 시트와 한 번만 연결하면 됩니다. 입력한 내용은 이 휴대폰에만 저장됩니다.</p>
      <form id="setup">
        <label>웹 앱 URL<input id="url" type="url" required autocomplete="off" autocapitalize="off" placeholder="https://script.google.com/…/exec" value="${esc(conn?.url)}"></label>
        <label>비밀번호 (key)<input id="key" type="password" required autocomplete="off" autocapitalize="off"></label>
        ${error ? `<p class="err">${esc(error)}</p>` : ''}
        <button class="btn">연결하기</button>
        ${conn ? '<button class="btn plain" type="button" data-act="back">취소</button>' : ''}
      </form>
    </section>`;
}

function view() {
  if (!conn) return setup();
  const today = ymd(), month = rows.filter((x) => x.date.startsWith(ym));
  const mom = month.filter((x) => isMom(x.item));
  const by = new Map();
  for (const x of month) by.set(x.date, (by.get(x.date) ?? 0) + x.amount);
  let cells = '<i></i>'.repeat(firstDay(ym));
  for (let n = 1; n <= daysIn(ym); n++) {
    const d = `${ym}-${String(n).padStart(2, '0')}`, a = by.get(d) ?? 0, off = d > today && !by.has(d);
    cells += `<button data-day="${d}" ${off ? 'disabled' : `class="l${level(a)}"`} aria-pressed="${d === day}" aria-label="${n}일${off ? '' : ` ${won(a)}원`}"><span>${n}</span><b>${off ? '' : thousands(a)}</b></button>`;
  }
  const list = month.filter((x) => x.date === day);
  const [y, m] = ym.split('-').map(Number), dn = Number(day.slice(8));
  $('main').innerHTML = `
    <header>
      <div class="row">
        <div class="month"><button data-act="prev" aria-label="이전 달">‹</button><span>${y === Number(today.slice(0, 4)) ? '' : `${y}년 `}${m}월</span><button data-act="next" aria-label="다음 달" ${ym >= today.slice(0, 7) ? 'disabled' : ''}>›</button></div>
        <span class="avg">하루 평균 ${won(average(month, ym, today))}원 씀</span>
      </div>
      <h1>${ym === today.slice(0, 7) ? '이번 달' : `${m}월에`} 쓴 돈</h1>
      <p class="total">${won(sum(month))}원</p>
      <div class="cards"><span>내 카드 <b>${won(sum(month) - sum(mom))}원</b></span><span>엄마 카드 <b>${won(sum(mom))}원</b></span></div>
    </header>
    <div class="week" aria-hidden="true">${[...'일월화수목금토'].map((c) => `<span>${c}</span>`).join('')}</div>
    <div class="days">${cells}</div>
    <p class="unit">단위: 천 원 · 진할수록 많이 쓴 날</p>
    <section class="list">
      <div class="row"><h2>${dn}일 ${'일월화수목금토'[new Date(y, m - 1, dn).getDay()]}요일</h2><span class="sum">${won(sum(list))}원</span></div>
      ${list.map((x) => `<button class="item row" data-id="${esc(x.id)}"><span><strong>${esc(nameOf(x.item))}</strong><small>${[isMom(x.item) ? '엄마 카드' : '내 카드', category(nameOf(x.item))].filter(Boolean).join(' · ')}</small></span><em>${won(x.amount)}원</em></button>`).join('')
        || '<p class="none">쓴 돈이 없어요.</p>'}
    </section>
    <footer class="foot row"><span id="state">${esc(state)}</span><button data-act="conn">연결 설정</button></footer>`;
}

function edit(x) {
  $('dialog').innerHTML = `
    <h2>기록 고치기</h2>
    <form id="edit" data-id="${esc(x.id)}">
      <label>금액<input id="amount" inputmode="numeric" required value="${x.amount}"></label>
      <label>사용처<input id="item" required maxlength="100" autocomplete="off" value="${esc(nameOf(x.item))}"></label>
      <label>카드<select id="card"><option value="">내 카드</option><option value="mom" ${isMom(x.item) ? 'selected' : ''}>엄마 카드</option></select></label>
      <label>날짜<input id="date" type="date" required value="${x.date}"></label>
      <p class="err" id="editerr"></p>
      <button class="btn">저장</button>
      <button class="btn plain" type="button" data-act="close">닫기</button>
      <button class="btn del" type="button" data-act="del">이 기록 삭제</button>
    </form>`;
  $('dialog').showModal();
}

async function change(body, done) {
  const btns = $('dialog').querySelectorAll('button');
  btns.forEach((b) => { b.disabled = true; });
  try { accept(await api(body)); $('dialog').close(); view(); toast(done); }
  catch (e) { $('editerr').textContent = e.message; btns.forEach((b) => { b.disabled = false; }); }
}

const go = (n) => { ym = addMonth(ym, n); const t = ymd(); day = ym === t.slice(0, 7) ? t : `${ym}-01`; view(); };
const acts = {
  prev: () => go(-1), next: () => go(1), conn: () => setup(), back: view, close: () => $('dialog').close(),
  del: (b) => {
    if (b.dataset.sure) return change({ action: 'delete', id: $('edit').dataset.id }, '삭제했어요');
    b.dataset.sure = 1; b.textContent = '한 번 더 누르면 삭제됩니다';
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.act) acts[b.dataset.act](b);
  else if (b.dataset.day) { day = b.dataset.day; view(); }
  else if (b.dataset.id) { const x = rows.find((r) => r.id === b.dataset.id); if (x) edit(x); }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (e.target.id === 'edit') {
    const amount = Number($('amount').value.replace(/[,\s원]/g, '')), item = withCard($('item').value, $('card').value === 'mom');
    if (!(amount > 0) || !item) { $('editerr').textContent = '금액과 사용처를 확인하세요.'; return; }
    change({ action: 'update', id: e.target.dataset.id, amount, item, date: $('date').value }, '고쳤어요');
  } else if (e.target.id === 'setup') {
    const c = { url: $('url').value.trim(), key: $('key').value.trim() };
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(c.url)) return setupErr('주소는 https://script.google.com/으로 시작해 /exec로 끝나야 합니다.');
    const b = e.target.querySelector('.btn'); b.disabled = true; b.textContent = '연결하는 중';
    try { const r = await api({ action: 'list' }, c); conn = c; write(CONF, c); accept(r); state = ''; view(); toast('연결됐어요'); }
    catch (err) { b.disabled = false; b.textContent = '연결하기'; setupErr(err.message); }
  }
});
function setupErr(t) {
  let p = $('setup').querySelector('.err');
  if (!p) { p = document.createElement('p'); p.className = 'err'; $('setup').querySelector('.btn').before(p); }
  p.textContent = t;
}

// 단축어로 기록하고 앱을 다시 열면 바로 새로 받는다
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const t = ymd();
  if (t !== seenToday) { if (day === seenToday) { day = t; ym = t.slice(0, 7); } seenToday = t; }
  if (conn && !$('setup')) refresh();
});

view(); refresh();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
