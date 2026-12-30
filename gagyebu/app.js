import { addMonth, average, CARDS, CATS, daysIn, firstDay, group, guessCat, IN_CATS, level, markDuplicates, sum, thousands, validDate, won, ymd } from './calc.js';
import { parseTable, parseText } from './importer.js';
import { readTable } from './files.js';
import { fetchInbox, getToken, GUIDE, REPO, setToken } from './inbox.js';
import { getKey, readFiles, setKey } from './ai.js';
import { backupText, commit, db, dropOld, oldRecords, reload, restore, runRules, uid } from './store.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let today = ymd(), day = today, ym = today.slice(0, 7), tab = 'home', card = '';
let find = { q: '', cat: '', ym: '' };
let draft = null; // 가져오기 확인 화면의 후보들

let undo = null;
function toast(t, back) {
  undo = back ?? null;
  $('toast').innerHTML = `${esc(t)}${back ? '<button data-act="undo">되돌리기</button>' : ''}`;
  $('toast').classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), back ? 6000 : 2200);
}
const dayName = (d) => { const [y, m, n] = d.split('-').map(Number); return `${y === Number(today.slice(0, 4)) ? '' : `${y}년 `}${m}월 ${n}일 ${'일월화수목금토'[new Date(y, m - 1, n).getDay()]}요일`; };
const monthName = (v) => { const [y, m] = v.split('-').map(Number); return `${y === Number(today.slice(0, 4)) ? '' : `${y}년 `}${m}월`; };
const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const outs = (l) => l.filter((x) => x.kind === 'out');

const nav = () => {
  const t = (k, n) => `<button data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}>${n}</button>`;
  $('nav').innerHTML = `${t('home', '달력')}${t('stats', '통계')}<button class="plus" data-act="add" aria-label="기록 추가">+</button>${t('find', '검색')}${t('more', '더보기')}`;
};
const monthBar = () => `<div class="month"><button data-act="prev" aria-label="이전 달">‹</button><span>${monthName(ym)}</span><button data-act="next" aria-label="다음 달" ${ym >= today.slice(0, 7) ? 'disabled' : ''}>›</button>${ym === today.slice(0, 7) ? '' : '<button class="now" data-act="now">오늘로</button>'}</div>`;
const row = (x, date) => `<button class="item row" data-id="${esc(x.id)}"><span><strong>${esc(x.item)}</strong><small>${[date && dayName(x.date), CARDS[x.card], esc(x.cat), esc(x.memo)].filter(Boolean).join(' · ')}</small></span><em class="${x.kind}">${x.kind === 'in' ? '+' : ''}${won(x.amount)}원</em></button>`;

function home() {
  const month = db.items.filter((x) => x.date.startsWith(ym)), out = outs(month);
  const seen = out.filter((x) => !card || x.card === card), by = group(seen, 'date'), isNow = ym === today.slice(0, 7);
  let cells = '<i></i>'.repeat(firstDay(ym));
  for (let n = 1; n <= daysIn(ym); n++) {
    const d = `${ym}-${String(n).padStart(2, '0')}`, a = by.get(d) ?? 0, off = d > today && !a;
    cells += `<button data-day="${d}" class="${off ? 'off' : `l${level(a)}`}${d === today ? ' today' : ''}" aria-pressed="${d === day}" aria-label="${n}일 ${won(a)}원"><span>${n}</span><b>${a ? thousands(a) : ''}</b></button>`;
  }
  const list = month.filter((x) => x.date === day && (!card || x.card === card)), dayOut = sum(outs(list)), dayIn = sum(list) - dayOut;
  const tabs = [['', '전체'], ['me', CARDS.me], ['mom', CARDS.mom], ...(card === 'cash' || out.some((x) => x.card === 'cash') ? [['cash', CARDS.cash]] : [])];
  const old = oldRecords().length;
  const stale = db.items.length >= 20 && (!db.lastBackup || db.lastBackup < `${addMonth(today.slice(0, 7), -1)}${today.slice(7)}`);
  return `
    <header>
      ${monthBar()}
      <h1>${isNow ? '오늘 쓴 돈' : `${monthName(ym)}에 쓴 돈`}</h1>
      <p class="total">${won(isNow ? by.get(today) ?? 0 : sum(seen))}원</p>
      <p class="sub">${isNow ? `이번 달 <b>${won(sum(seen))}원</b> · ` : ''}하루 평균 ${won(average(seen, ym, today))}원</p>
      <div class="seg">${tabs.map(([k, n]) => `<button data-card="${k}" aria-pressed="${card === k}">${n}<b>${won(sum(k ? out.filter((x) => x.card === k) : out))}</b></button>`).join('')}</div>
    </header>
    ${inboxErr ? `<div class="note"><p>${esc(inboxErr)}</p><button data-tab="more">더보기 열기</button></div>` : ''}
    ${old ? `<div class="note"><p>예전 가계부 앱이 이 휴대폰에 남긴 기록이 ${old}건 있어요.</p><button data-act="old">살펴보고 가져오기</button><button data-act="dropold">지우기</button></div>` : ''}
    ${!old && stale ? '<div class="note"><p>기록은 이 휴대폰에만 있어요. 백업해 두면 안전해요.</p><button data-act="backup">지금 백업</button></div>' : ''}
    <div class="week" aria-hidden="true">${[...'일월화수목금토'].map((c) => `<span>${c}</span>`).join('')}</div>
    <div class="days">${cells}</div>
    <p class="unit"><span>단위: 천 원</span><span>적게 ${[1, 2, 3, 4, 5].map((n) => `<i class="l${n}"></i>`).join('')} 많이</span></p>
    <section class="list">
      <div class="row"><h2>${dayName(day)}</h2><span class="sum">${won(dayOut)}원</span></div>
      ${dayIn ? `<p class="income">들어온 돈 +${won(dayIn)}원</p>` : ''}
      ${list.map((x) => row(x)).join('') || '<p class="none">기록이 없어요.</p>'}
      <button class="btn soft" data-act="add">${day === today ? '오늘' : `${Number(day.slice(8))}일에`} 기록 추가</button>
    </section>`;
}

function stats() {
  const month = db.items.filter((x) => x.date.startsWith(ym)), out = outs(month), total = sum(out), inc = sum(month) - total;
  const now = ym === today.slice(0, 7), prev = addMonth(ym, -1);
  const before = sum(outs(db.items).filter((x) => x.date.startsWith(prev) && (!now || x.date.slice(8) <= today.slice(8))));
  const cats = [...group(out, 'cat')].sort((a, b) => b[1] - a[1]), days = [...group(out, 'date')].sort((a, b) => b[1] - a[1]);
  const six = [-5, -4, -3, -2, -1, 0].map((n) => { const m = addMonth(ym, n), l = outs(db.items).filter((x) => x.date.startsWith(m)); return [m, sum(l), sum(l.filter((x) => x.card === 'mom'))]; });
  const top = Math.max(1, ...six.map((v) => v[1])), diff = total - before;
  return `
    <header>${monthBar()}<h1>쓴 돈</h1><p class="total">${won(total)}원</p>
      <p class="sub">${before ? `지난달${now ? ' 이맘때' : ''}보다 ${won(Math.abs(diff))}원 ${diff > 0 ? '더' : '덜'} 썼어요` : '비교할 지난달 기록이 없어요'}</p></header>
    <section class="block"><h2>카드별</h2>
      ${Object.entries(CARDS).map(([k, n]) => `<p class="row line"><span>${n}</span><b>${won(sum(out.filter((x) => x.card === k)))}원</b></p>`).join('')}
      ${inc ? `<p class="row line"><span>들어온 돈</span><b>+${won(inc)}원</b></p>` : ''}
      ${days.length ? `<p class="row line"><span>가장 많이 쓴 날</span><b>${Number(days[0][0].slice(8))}일 ${won(days[0][1])}원</b></p>` : ''}</section>
    <section class="block"><h2>분류별</h2>
      ${cats.map(([c, a]) => `<button class="bar" data-cat="${esc(c)}"><span class="row"><span>${esc(c)} <small>${Math.round(a / total * 100)}%</small></span><b>${won(a)}원</b></span><i style="width:${Math.max(1, a / cats[0][1] * 100)}%"></i></button>`).join('') || '<p class="none">기록이 없어요.</p>'}</section>
    <section class="block"><h2>최근 6개월</h2>
      <div class="six">${six.map(([m, a, mom]) => `<button data-ym="${m}" aria-pressed="${m === ym}" aria-label="${monthName(m)} ${won(a)}원, 엄마 카드 ${won(mom)}원"><b>${a ? won(a / 10000) : ''}</b><i style="height:${a / top * 110}px"><u style="height:${a ? mom / a * 100 : 0}%"></u></i><span>${Number(m.slice(5))}월</span></button>`).join('')}</div>
      <p class="unit"><span>단위: 만 원</span><span><i class="l5"></i> 엄마 카드 <i class="l3"></i> 나머지</span></p></section>`;
}

function results() {
  const q = find.q.trim().toLowerCase(), num = q.replace(/[,원]/g, '');
  const l = db.items.filter((x) => (!find.cat || x.cat === find.cat) && (!find.ym || x.date.startsWith(find.ym))
    && (!q || `${x.item} ${x.memo ?? ''} ${x.cat} ${CARDS[x.card]}`.toLowerCase().includes(q) || String(x.amount) === num)).sort(byDate);
  return `<p class="row line"><span>${l.length}건</span><b>${won(sum(outs(l)))}원</b></p>${l.slice(0, 200).map((x) => row(x, true)).join('') || '<p class="none">찾는 기록이 없어요.</p>'}${l.length > 200 ? '<p class="none">최근 200건만 보여요. 검색어로 좁혀 보세요.</p>' : ''}`;
}
const finder = () => `<section class="page"><h1>검색</h1><input id="q" type="search" placeholder="사용처, 메모, 금액" autocomplete="off" value="${esc(find.q)}">
  ${find.cat || find.ym ? `<button class="chipx" data-act="clearfind">${[find.ym && monthName(find.ym), esc(find.cat)].filter(Boolean).join(' · ')} ✕</button>` : ''}<div id="results">${results()}</div></section>`;

function more() {
  const ids = db.items.findLast((x) => x.batch)?.batch, n = ids ? db.items.filter((x) => x.batch === ids).length : 0;
  const link = `https://github.com/settings/personal-access-tokens/new?name=gagyebu&description=${encodeURIComponent('가계부 단축어')}&expires_in=none&issues=write`;
  return `<section class="page"><h1>더보기</h1>
    <h2>단축어 연결</h2>${getToken() ? `<p class="hint">연결돼 있어요. 단축어로 넣은 기록은 가계부를 열 때 자동으로 들어와요.</p>
    <button class="btn" data-act="guide">1. 단축어 만들 글 복사</button>
    <button class="btn" data-act="token">2. 열쇠 복사</button>
    <p class="hint">1번 글로 단축어를 만든 뒤, 맨 위 ‘여기에열쇠’를 지우고 2번을 붙여넣으세요.</p>
    <button class="btn plain" data-act="sync">지금 가져오기</button>
    <button class="btn plain" data-act="unlink">연결 끊기</button>` : `<p class="hint">동작 버튼으로 금액과 사용처만 넣으면 기록되게 해요. 한 번만 하면 돼요. 아래에서 열쇠를 만들 때 ‘Only select repositories’에서 ${REPO.split('/')[1]}만 고르세요.</p>
    <a class="btn plain" href="${link}" target="_blank" rel="noopener">GitHub에서 열쇠 만들기</a>
    <form id="tokenform"><input id="token" type="password" autocomplete="off" aria-label="단축어 열쇠" placeholder="github_pat_…"><p class="err" id="tokenerr"></p><button class="btn">연결하기</button></form>`}
    <h2>기록 가져오기</h2><button class="btn" data-act="import">여러 건 한꺼번에 가져오기</button>
    ${n ? `<button class="btn plain" data-act="unimport">마지막으로 가져온 ${n}건 취소</button>` : ''}
    <h2>매달 반복</h2>${db.rules.map((r) => `<p class="row line"><span>${esc(r.item)}<small>매달 ${r.day}일 · ${CARDS[r.card]} · ${won(r.amount)}원</small></span><button class="text" data-rule="${esc(r.id)}">그만하기</button></p>`).join('') || '<p class="hint">기록을 추가할 때 ‘매달 반복’을 켜면 여기에 보여요.</p>'}
    <h2>백업</h2><p class="hint">기록은 이 휴대폰에만 저장돼요. 앱을 지우거나 휴대폰을 바꾸기 전에 백업하세요.${db.lastBackup ? ` 마지막 백업: ${dayName(db.lastBackup)}` : ''}</p>
    <button class="btn" data-act="backup">백업 파일 만들기</button>
    <label class="btn plain">백업 파일 불러오기<input id="restore" type="file" accept=".json,application/json" hidden></label>
    <button class="btn plain" data-act="csv">엑셀용 CSV로 내보내기</button>
    <h2>캡처 읽기용 Claude 키</h2><p class="hint">토스 캡처를 읽을 때만 써요. sk-ant-로 시작하는 Claude 키이고, 위의 단축어 열쇠(github_pat_)와는 달라요. 읽을 때마다 크레딧이 조금 나가요.</p>
    <form id="keyform"><input id="apikey" type="password" autocomplete="off" aria-label="Claude API 키" placeholder="${getKey() ? '저장돼 있음 (바꾸려면 새로 입력)' : 'sk-ant-…'}"><button class="btn plain">키 저장</button></form></section>`;
}

function view() {
  $('main').innerHTML = { home, stats, find: finder, more }[tab]();
  nav();
}

// ── 입력 화면
const chips = (name, list, on) => `<div class="chips">${list.map(([v, n]) => `<label><input type="radio" name="${name}" value="${esc(v)}" ${v === on ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('')}</div>`;
const pairs = (l) => l.map((v) => [v, v]);
const show = (html) => { $('dialog').innerHTML = html; if (!$('dialog').open) $('dialog').showModal(); $('dialog').scrollTop = 0; };
function recents() {
  const m = new Map();
  for (const x of outs(db.items).slice(-300)) { const k = x.item, v = m.get(k) ?? { n: 0 }; m.set(k, { n: v.n + 1, x }); }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 8).map((v) => v.x);
}
// at: 가져오기 후보의 순서. 있으면 저장하지 않고 후보만 고친다.
function form(x, at) {
  const isNew = !x, v = x ?? { kind: 'out', amount: '', item: '', cat: '', card: card || db.last.card, date: tab === 'home' ? day : today, memo: '' }, rec = isNew ? recents() : [];
  show(`
    <div class="row"><h2>${isNew ? '기록 추가' : '기록 고치기'}</h2><button class="x" data-act="${at === undefined ? 'close' : 'review'}" aria-label="닫기">✕</button></div>
    <form id="edit" data-id="${esc(x?.id)}" ${at === undefined ? '' : `data-at="${at}"`} ${isNew ? '' : 'data-touched="1"'}>
      ${chips('kind', [['out', '지출'], ['in', '수입']], v.kind)}
      <label>금액<input id="amount" class="big" inputmode="numeric" autocomplete="off" placeholder="0" value="${v.amount ? won(v.amount) : ''}"></label>
      <label>사용처<input id="item" maxlength="60" autocomplete="off" placeholder="예: 점심, 스타벅스" value="${esc(v.item)}"></label>
      ${rec.length ? `<div class="recent">${rec.map((r) => `<button type="button" data-recent="${esc(r.id)}">${esc(r.item)}</button>`).join('')}</div>` : ''}
      <div class="field"><span>카드</span>${chips('card', Object.entries(CARDS), v.card)}</div>
      <div class="field"><span>분류</span><div id="cats">${chips('cat', pairs(v.kind === 'in' ? IN_CATS : CATS), v.cat)}</div></div>
      <label>날짜<input id="date" type="date" value="${v.date}"></label>
      <label>메모 (선택)<input id="memo" maxlength="100" autocomplete="off" value="${esc(v.memo)}"></label>
      ${isNew ? '<label class="check"><input id="repeat" type="checkbox"> 매달 반복 (구독료, 월세 등)</label>' : ''}
      <p class="err" id="err"></p>
      <button class="btn">저장</button>
      ${isNew ? '<button class="btn plain" name="again" value="1">저장하고 하나 더</button><button class="btn plain" type="button" data-act="import">여러 건 한꺼번에 가져오기</button>' : ''}
      ${x?.id ? '<button class="btn del" type="button" data-act="del">이 기록 삭제</button>' : ''}
    </form>`);
  if (isNew) $('amount').focus();
}
const radio = (n) => document.querySelector(`#edit input[name=${n}]:checked`)?.value;
const fail = (t) => { $('err').textContent = t; $('err').scrollIntoView({ block: 'center' }); };
function save(f, again) {
  const kind = radio('kind'), amount = Number($('amount').value.replace(/\D/g, '')), date = $('date').value;
  if (!(amount > 0) || amount > 1e10) return fail('금액을 확인해 주세요.');
  if (!validDate(date)) return fail('날짜를 확인해 주세요.');
  const cat = radio('cat') || (kind === 'in' ? '기타' : guessCat($('item').value, db.items));
  const x = { kind, amount, date, item: $('item').value.trim() || cat, cat, card: radio('card'), memo: $('memo').value.trim() };
  if (f.dataset.at) { const o = draft.list[f.dataset.at]; draft.list[f.dataset.at] = { ...o, ...x, on: true, why: '', touched: true }; return review(); }
  const id = f.dataset.id;
  const ok = commit((d) => {
    if (id) { const o = d.items.find((r) => r.id === id); if (o) Object.assign(o, x); return; }
    const nid = uid(); d.items.push({ id: nid, ...x }); d.last.card = x.card;
    if ($('repeat').checked) { const { date: _, ...r } = x; d.rules.push({ id: `r${nid}`, ...r, day: Number(date.slice(8)), next: addMonth(date.slice(0, 7), 1) }); }
  });
  if (!ok) return;
  runRules(today);
  day = date; ym = date.slice(0, 7); view();
  if (again) { form(); $('date').value = date; $('err').textContent = `저장했어요: ${x.item} ${won(amount)}원`; }
  else { $('dialog').close(); toast(id ? '고쳤어요' : '저장했어요'); }
}

// ── 가져오기
function importer(text = '', err = '') {
  draft = null;
  show(`
    <div class="row"><h2>여러 건 가져오기</h2><button class="x" data-act="close" aria-label="닫기">✕</button></div>
    <p class="err" id="err">${esc(err)}</p>
    <form id="paste">
      <h3>1. 글 붙여넣기</h3>
      <p class="hint">카드 승인 문자나 알림을 여러 개 붙여도 되고, 직접 써도 돼요. 엄마 카드는 앞에 ‘엄카’라고 쓰면 돼요.</p>
      <textarea id="text" rows="6" aria-label="붙여넣을 글" placeholder="12/3 점심 7,700&#10;12/3 엄카 편의점 3,200&#10;어제 택시 12000">${esc(text)}</textarea>
      <button class="btn">기록으로 바꾸기</button>
      <button class="btn plain" type="button" data-act="clip">복사한 글 바로 읽기</button>
    </form>
    <h3>2. 토스 화면 캡처</h3>
    <p class="hint">토스 소비 내역을 캡처해서 여러 장 고르세요. 거래내역서 PDF도 돼요. 고른 파일은 Claude로 보내서 읽고, 크레딧이 조금 나가요.</p>
    <label class="btn">캡처·PDF 고르기<input id="shots" type="file" accept="image/*,application/pdf" multiple hidden></label>
    <h3>3. 은행·카드사 파일</h3>
    <p class="hint">엑셀(xlsx)이나 CSV 거래내역이에요. 이 휴대폰 안에서만 읽어요.</p>
    <label class="btn">파일 고르기<input id="table" type="file" accept=".xlsx,.xls,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" hidden></label>`);
}
function propose({ list, missed = [], note = '' }, from = '') {
  if (!list.length) return importer(from, `기록을 찾지 못했어요. ${note || '날짜와 금액이 들어 있는지 확인해 주세요.'}`);
  const l = list.map((x) => ({ memo: '', ...x, cat: x.kind === 'in' ? '기타' : guessCat(x.item, db.items, x.cat) }));
  draft = { list: markDuplicates(l, db.items).sort(byDate), missed, note, card: 'me' };
  review();
}
const cardOf = (x) => x.card ?? draft.card;
function review() {
  const on = draft.list.filter((x) => x.on);
  show(`
    <div class="row"><h2>${draft.list.length}건을 찾았어요</h2><button class="x" data-act="close" aria-label="닫기">✕</button></div>
    ${draft.note ? `<p class="hint">${esc(draft.note)}</p>` : ''}
    ${draft.missed.length ? `<p class="hint">읽지 못한 글: ${esc(draft.missed.slice(0, 5).join(' / '))}${draft.missed.length > 5 ? ` 외 ${draft.missed.length - 5}개` : ''}</p>` : ''}
    <div class="field"><span>어느 카드로 쓴 내역인가요?</span>${chips('all', Object.entries(CARDS), draft.card)}</div>
    <p class="hint">체크한 것만 저장해요. 내용을 누르면 고칠 수 있어요.</p>
    <div class="cand">${draft.list.map((x, i) => `<div class="${x.on ? '' : 'skip'}"><label><input type="checkbox" data-on="${i}" ${x.on ? 'checked' : ''} aria-label="${esc(x.item)} 가져오기"></label><button class="item row" data-at="${i}"><span><strong>${esc(x.item)}</strong><small>${[dayName(x.date), CARDS[cardOf(x)], esc(x.cat)].join(' · ')}</small>${x.why ? `<small class="why">${esc(x.why)}</small>` : ''}</span><em class="${x.kind}">${x.kind === 'in' ? '+' : ''}${won(x.amount)}원</em></button></div>`).join('')}</div>
    <div class="stick"><button class="btn" data-act="take" ${on.length ? '' : 'disabled'}>${on.length}건 저장 · 지출 ${won(sum(outs(on)))}원</button></div>`);
}
async function reading(el, label, work) {
  const files = [...el.files]; el.value = '';
  if (!files.length) return;
  show(`<h2>${label}</h2><p class="hint">잠시만 기다려 주세요.</p><div class="load"></div><button class="btn plain" data-act="close">그만두기</button>`);
  const mine = reading.now = {};
  let r, err;
  try { r = await work(files); } catch (e) { err = e.message || '파일을 읽지 못했어요.'; }
  if (reading.now !== mine || !$('dialog').open) return;
  if (err) importer('', err); else propose(r);
}

async function give(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
const copy = async (t, done) => { try { await navigator.clipboard.writeText(t); toast(done); } catch { toast('복사하지 못했어요'); } };

// ── 단축어로 넣은 기록 받아 오기
let syncing = false, stale = false, inboxErr = '';
async function sync(say) {
  if (!getToken() || syncing) return;
  syncing = true;
  try {
    const { items, bad } = await fetchInbox(new Set([...db.items.map((x) => x.id), ...db.gone]));
    inboxErr = '';
    // 받는 동안 바뀐 것이 있을 수 있어 저장 직전에 다시 거른다
    const have = new Set([...db.items.map((x) => x.id), ...db.gone]), add = items.filter((x) => !have.has(x.id)).reverse();
    if (add.length || bad.length) commit((d) => { d.items.push(...add.map((x) => ({ ...x, cat: guessCat(x.item, d.items) }))); d.gone.push(...bad.map((x) => x.id)); });
    if (bad.length) toast(`금액을 못 읽은 기록이 있어요: ${bad[0].text.slice(0, 20)}`);
    else if (add.length) toast(`단축어 기록 ${add.length}건이 들어왔어요`);
    else if (say) toast('새 기록이 없어요');
  } catch (e) { if (!e.offline) inboxErr = e.message; if (say) toast(e.message); }
  syncing = false;
  if ($('dialog').open) stale = true;
  else if (tab !== 'find' && !(document.activeElement?.closest('main input'))) view();
}

const removeItems = (test, done) => {
  const gone = db.items.filter(test);
  if (commit((d) => { d.items = d.items.filter((x) => !test(x)); d.gone.push(...gone.map((x) => x.id).filter((v) => v.startsWith('gh-'))); })) { view(); toast(done, () => { commit((d) => { d.items.push(...gone); }); view(); }); }
};
const go = (m) => { ym = m; day = ym === today.slice(0, 7) ? today : `${ym}-01`; view(); };
const acts = {
  prev: () => go(addMonth(ym, -1)), next: () => go(addMonth(ym, 1)), now: () => go(today.slice(0, 7)),
  add: () => form(), close: () => { reading.now = null; draft = null; $('dialog').close(); }, import: () => importer(), review,
  undo: () => { undo?.(); undo = null; $('toast').classList.remove('on'); },
  del: () => { const { id } = $('edit').dataset; $('dialog').close(); removeItems((x) => x.id === id, '삭제했어요'); },
  clip: async () => {
    try { $('text').value = await navigator.clipboard.readText(); } catch { return fail('복사한 글을 읽지 못했어요. 칸을 길게 눌러 붙여넣어 주세요.'); }
    propose(parseText($('text').value, today), $('text').value);
  },
  take: () => {
    const batch = uid(), add = draft.list.filter((x) => x.on).map((x) => ({ id: uid(), date: x.date, kind: x.kind, amount: x.amount, item: x.item, cat: x.cat, card: cardOf(x), memo: x.memo, batch }));
    const wasOld = draft.old;
    if (!commit((d) => { d.items.push(...add); })) return;
    if (wasOld) dropOld();
    acts.close(); tab = 'home'; day = add[0].date; ym = day.slice(0, 7);
    view(); toast(`${add.length}건 저장했어요`);
  },
  unimport: () => { const b = db.items.findLast((x) => x.batch)?.batch; removeItems((x) => x.batch === b, '가져온 기록을 뺐어요'); },
  old: () => { propose({ list: oldRecords() }); draft.old = true; },
  dropold: () => { if (confirm('예전 앱에 남은 기록을 지울까요? 되돌릴 수 없어요.')) { dropOld(); view(); } },
  guide: () => copy(GUIDE, '단축어 만들 글을 복사했어요'), token: () => copy(getToken(), '열쇠를 복사했어요'), sync: () => sync(true),
  unlink: () => { if (confirm('단축어 연결을 끊을까요? 이미 들어온 기록은 그대로 있어요.')) { setToken(''); inboxErr = ''; view(); } },
  clearfind: () => { find.cat = ''; find.ym = ''; view(); },
  backup: async () => { if (await give(`gagyebu-${today}.json`, backupText(), 'application/json')) { commit((d) => { d.lastBackup = today; }); view(); } },
  csv: () => {
    const q = (s) => `"${String(s ?? '').replace(/^(?=[=+@-])/, "'").replace(/"/g, '""')}"`;
    const l = [...db.items].sort(byDate).map((x) => [x.date, x.kind === 'in' ? '수입' : '지출', CARDS[x.card], x.cat, x.item, x.amount, x.memo].map(q).join(','));
    give(`gagyebu-${today}.csv`, `\uFEFF날짜,구분,카드,분류,사용처,금액,메모\r\n${l.join('\r\n')}`, 'text/csv');
  },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const s = b.dataset;
  if (s.act) acts[s.act]();
  else if (s.tab) { tab = s.tab; if (tab === 'find') find = { q: '', cat: '', ym: '' }; view(); scrollTo(0, 0); }
  else if (s.day) { day = s.day; view(); }
  else if (s.card !== undefined) { card = s.card; view(); }
  else if (s.ym) go(s.ym);
  else if (s.cat) { tab = 'find'; find = { q: '', cat: s.cat, ym }; view(); scrollTo(0, 0); }
  else if (s.at) { const x = draft.list[s.at]; form({ ...x, id: '', card: cardOf(x) }, s.at); }
  else if (s.id) { const x = db.items.find((r) => r.id === s.id); if (x) form(x); }
  else if (s.rule) { if (confirm('앞으로 자동으로 기록하지 않을까요? 이미 기록된 것은 그대로 있어요.')) { commit((d) => { d.rules = d.rules.filter((r) => r.id !== s.rule); }); view(); } }
  else if (s.recent) {
    const x = db.items.find((r) => r.id === s.recent);
    $('item').value = x.item; if (!$('amount').value) $('amount').value = won(x.amount);
    pickCat(x.cat); $('edit').querySelector(`[name=card][value=${x.card}]`).checked = true;
  }
});
const pickCat = (c) => { for (const r of document.querySelectorAll('#edit [name=cat]')) r.checked = r.value === c; };
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'amount') { const n = t.value.replace(/\D/g, '').slice(0, 11); t.value = n ? won(Number(n)) : ''; }
  else if (t.id === 'item' && !$('edit').dataset.touched && radio('kind') === 'out') pickCat(t.value.trim() ? guessCat(t.value, db.items) : '');
  else if (t.id === 'q') { find.q = t.value; $('results').innerHTML = results(); }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.name === 'kind') $('cats').innerHTML = chips('cat', pairs(t.value === 'in' ? IN_CATS : CATS), t.value === 'in' ? '' : guessCat($('item').value, db.items));
  else if (t.name === 'cat') $('edit').dataset.touched = 1;
  else if (t.name === 'all') { draft.card = t.value; const top = $('dialog').scrollTop; review(); $('dialog').scrollTop = top; }
  else if (t.dataset.on) { draft.list[t.dataset.on].on = t.checked; const top = $('dialog').scrollTop; review(); $('dialog').scrollTop = top; }
  else if (t.id === 'shots') reading(t, '캡처를 읽고 있어요', (f) => readFiles(f, today));
  else if (t.id === 'table') reading(t, '파일을 읽고 있어요', async ([f]) => { const r = parseTable(await readTable(f)); if (!r) throw new Error('날짜와 금액 칸을 찾지 못했어요. 거래내역 파일이 맞는지 확인해 주세요.'); return r; });
  else if (t.id === 'restore') {
    const f = t.files[0]; t.value = '';
    if (f) try { const n = restore(await f.text()); runRules(today); view(); toast(`${n}건을 불러왔어요`); } catch (err) { alert(err.message); }
  }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (e.target.id === 'edit') save(e.target, e.submitter?.name === 'again');
  else if (e.target.id === 'paste') propose(parseText($('text').value, today), $('text').value);
  else if (e.target.id === 'tokenform') {
    const t = $('token').value.trim(), b = e.submitter;
    if (!t) return;
    if (b) b.disabled = true;
    try { await fetchInbox(new Set([...db.items.map((x) => x.id), ...db.gone]), t); setToken(t); view(); toast('연결됐어요'); sync(); }
    catch (err) { $('tokenerr').textContent = err.message; if (b) b.disabled = false; }
  } else if (e.target.id === 'keyform') { const k = $('apikey').value.trim(); if (isPat(k)) { setToken(k); view(); scrollTo(0, 0); toast('이건 단축어 열쇠예요. 캡처에는 Claude 키가 필요해요'); sync(); } else if (k) { setKey(k); view(); toast('키를 저장했어요'); } }
});
$('dialog').addEventListener('close', () => { reading.now = null; if (stale) { stale = false; if (tab !== 'find') view(); } });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const t = ymd();
  if (t !== today) { if (day === today) { day = t; ym = t.slice(0, 7); } today = t; runRules(today); if (!$('dialog').open) view(); }
  sync();
});
addEventListener('storage', (e) => { if (e.key === 'gagyebu-data') { reload(); if (!$('dialog').open) view(); } });

// 단축어 열쇠를 캡처용 Claude 키 칸에 잘못 넣었으면 제자리로 옮긴다
const isPat = (k) => /^github_pat_|^ghp_/.test(k);
if (isPat(getKey())) { if (!getToken()) setToken(getKey()); setKey(''); }
runRules(today); view(); sync();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
