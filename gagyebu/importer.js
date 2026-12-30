// 글(카드 알림 문자, 토스 내역 복사, 직접 쓴 줄)과 표(CSV·엑셀)를 기록 후보로 바꾼다. 화면·저장과 무관한 순수 함수.
// 결과 한 건: {date, amount, kind, item, on, why?}  on=false면 기본으로 가져오지 않는다.
import { addDay, guessCat, splitMom, validDate, ymd } from './calc.js';

const p2 = (n) => String(n).padStart(2, '0');
const toNum = (s) => Number(String(s ?? '').replace(/[,\s원₩]/g, ''));
// 연도가 없으면 오늘이나 오늘 이전 중 가장 가까운 날로 본다
function md(m, d, today) {
  const y = Number(today.slice(0, 4)), s = (yy) => `${yy}-${p2(m)}-${p2(d)}`;
  if (validDate(s(y)) && s(y) <= today) return s(y);
  return validDate(s(y - 1)) ? s(y - 1) : null;
}

function finish(x) {
  const { item, mom } = splitMom(x.item);
  const r = { ...x, item: (item || '이름 없음').slice(0, 60), on: x.on ?? true };
  if (mom) r.card = 'mom';
  if (r.on && /카드\s?(대금|결제대금)|카드값/.test(item)) { r.on = false; r.why = '카드값 (이중 기록 방지)'; }
  return r;
}

// 취소 건은 가져오지 않고, 같은 묶음에 있는 원래 결제도 함께 뺀다
function dropCancelled(list) {
  for (const c of list.filter((x) => x.cancel)) {
    c.on = false; c.why = '취소된 결제';
    const same = list.filter((x) => !x.cancel && x.on && x.kind === 'out' && x.amount === c.amount && x.date <= c.date);
    const o = same.find((x) => x.item === c.item);
    if (o) { o.on = false; o.why = '취소된 결제'; }
  }
  return list.map(({ cancel, ...x }) => x);
}

const NOISE = /\[?web발신\]?|\(?일시불\)?|\(?할부\)?|\(?\d{1,2}개월\)?|승인취소|취소승인|승인|취소|결제|체크카드|[가-힣]\*[가-힣]?님?/gi;
function parseSms(text, today) {
  const t = text.replace(/(누적|잔액|합계|총액|한도)[^\d\n]{0,8}-?[\d,]+\s*원?/g, '');
  const a = t.match(/([\d,]+)\s*원/);
  const d = t.match(/(?:(20\d\d)[/.-])?(\d{1,2})[/.-](\d{1,2})[\s,]*(?:\([월화수목금토일]\))?\s*\d{1,2}:\d{2}(?::\d{2})?/);
  if (!a || !d) return null;
  const date = d[1] ? `${d[1]}-${p2(d[2])}-${p2(d[3])}` : md(d[2], d[3], today);
  const amount = toNum(a[1]);
  if (!validDate(date) || !(amount > 0)) return null;
  const clean = (s) => s.replace(a[0], ' ').replace(NOISE, ' ').split(/\n|\s\/\s/).map((v) => v.replace(/^[\s/|,()]+|[\s/|,()]+$/g, '').replace(/\s+/g, ' ')).filter(Boolean);
  const after = clean(t.slice(d.index + d[0].length));
  const item = after[0] ?? clean(t.slice(0, d.index)).filter((v) => !/카드|체크|\d{4}/.test(v)).pop() ?? '카드 결제';
  return finish({ date, amount, kind: 'out', item, cancel: /취소/.test(text) });
}

function takeDate(line, today) {
  const cut = (m, date) => ({ date, rest: line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length) });
  let m = line.match(/(?<!\d)(?:20)?(\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})(?!\d)\s*[일.]?/);
  if (m) { const s = `20${m[1]}-${p2(m[2])}-${p2(m[3])}`; if (validDate(s)) return cut(m, s); }
  m = line.match(/(?<!\d)(\d{1,2})월\s*(\d{1,2})일/) ?? line.match(/^\s*(\d{1,2})[/.-](\d{1,2})(?![\d,]|\s*(?:만|천|원))/);
  if (m) { const s = md(m[1], m[2], today); if (s) return cut(m, s); }
  m = line.match(/^\s*(\d{1,2})일(?=\s|$)/);
  if (m) {
    const [y, mo] = today.split('-');
    let s = `${y}-${mo}-${p2(m[1])}`;
    if (!validDate(s) || s > today) { const prev = addDay(`${y}-${mo}-01`, -1).slice(0, 7); s = `${prev}-${p2(m[1])}`; }
    if (validDate(s)) return cut(m, s);
  }
  m = line.match(/(?:^|\s)(오늘|어제|그저께|그제)(?=\s|$)/);
  if (m) return cut(m, addDay(today, { 오늘: 0, 어제: -1 }[m[1]] ?? -2));
  return { date: null, rest: line };
}
function takeAmount(line) {
  const num = '\\d{1,3}(?:,\\d{3})+|\\d+';
  const cut = (m, n) => ({ amount: Math.round(n), plus: m[1] === '+', rest: line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length) });
  let m = line.match(/([-+−]?)\s*(?:₩\s*)?(\d+(?:\.\d+)?)\s*만\s*(?:(\d+)\s*천)?\s*원?(?![가-힣])/);
  if (m) return cut(m, Number(m[2]) * 10000 + Number(m[3] ?? 0) * 1000);
  m = line.match(/([-+−]?)\s*(\d+(?:\.\d+)?)\s*천\s*원?(?![가-힣])/);
  if (m) return cut(m, Number(m[2]) * 1000);
  m = line.match(new RegExp(`([-+−]?)\\s*₩?\\s*(${num})\\s*원`)) ?? line.match(new RegExp(`([-+−]?)₩\\s*(${num})`));
  if (m) return cut(m, toNum(m[2]));
  const all = [...line.matchAll(new RegExp(`(?<![\\w가-힣,.])([-+−]?)(${num})(?![\\w가-힣,.])`, 'g'))].filter((v) => toNum(v[2]) >= 100);
  m = all.at(-1);
  return m ? cut(m, toNum(m[2])) : null;
}

export function parseText(text, today) {
  const list = [], missed = [];
  // 알림 문자는 [Web발신]이나 빈 줄, 또는 두 번째 '승인'에서 나뉜다
  const chunks = [];
  for (const block of text.replace(/\r/g, '').split(/(?=\[Web발신\])|\n\s*\n/i)) {
    let cur = [];
    const ok = (ls) => /승인|취소|결제|사용/.test(ls.join('\n')) && /\d\s*원/.test(ls.join('\n')) && /\d{1,2}[/.-]\d{1,2}[\s,]*(\([가-힣]\))?\s*\d{1,2}:\d{2}/.test(ls.join('\n'));
    for (const l of block.split('\n')) {
      if (/승인|취소/.test(l) && ok(cur)) { chunks.push(cur); cur = []; }
      cur.push(l);
    }
    chunks.push(cur);
  }
  let head = null, name = null, waiting = null;
  const flush = () => { if (name) missed.push(name); name = null; waiting = null; };
  for (const ls of chunks) {
    const s = ls.join('\n');
    if (/승인|취소|결제|사용/.test(s) && /\d{1,2}:\d{2}/.test(s)) {
      const x = parseSms(s, today);
      if (x) { flush(); list.push(x); continue; }
    }
    for (const raw of ls) {
      const line = raw.replace(/\[Web발신\]/gi, '').trim();
      if (!line || /^(잔액|누적|합계|총)/.test(line)) continue;
      const d = takeDate(line, today);
      const a = takeAmount(d.rest);
      const rest = (a?.rest ?? d.rest)
        .replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ').replace(/\([월화수목금토일]\)|(^|\s)[월화수목금토일]요일(?=\s|$)/g, ' ')
        .replace(/(에서)?\s*(승인|결제(완료|했어요)?|사용)(?=\s|$)/g, ' ').replace(/에서(?=\s|$)/g, ' ')
        .replace(/\s+/g, ' ').replace(/^[\s|·,:/-]+|[\s|·,:/-]+$/g, '');
      if (!a) {
        if (d.date && !rest) { flush(); head = d.date; continue; }
        if (!rest) continue;
        if (waiting) { Object.assign(waiting, finish({ ...waiting, item: rest })); waiting = null; continue; }
        if (name) missed.push(name);
        name = rest; if (d.date) head = d.date;
        continue;
      }
      if (!(a.amount > 0)) continue;
      const x = finish({ date: d.date ?? head ?? today, amount: a.amount, kind: a.plus ? 'in' : 'out', item: rest || name || '', cancel: /취소/.test(line) });
      if (a.plus) { x.on = false; x.why = '들어온 돈'; }
      if (rest && name) missed.push(name);
      waiting = rest || name ? null : x;
      name = null;
      list.push(x);
    }
  }
  flush();
  return { list: dropCancelled(list), missed };
}

// 표에서 날짜·금액·사용처 칸을 제목으로 찾는다. 은행·카드사마다 제목 줄 위치와 이름이 다르다.
const pick = (row, re, not) => row.findIndex((c) => re.test(c) && !(not && not.test(c)));
export function cellDate(v) {
  const s = String(v ?? '').trim();
  if (/^\d{5}(\.\d+)?$/.test(s)) { // 엑셀 날짜 숫자(1899-12-30부터의 날수)
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 864e5);
    return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
  }
  const m = s.match(/^(\d{4}|\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/) ?? s.match(/^(\d{4})(\d{2})(\d{2})(?!\d{3,5}$)/);
  if (!m) return null;
  const r = `${m[1].length === 2 ? '20' : ''}${m[1]}-${p2(m[2])}-${p2(m[3])}`;
  return validDate(r) ? r : null;
}
export function parseTable(rows) {
  rows = rows.map((r) => r.map((c) => String(c ?? '').trim()));
  let h = -1, c;
  for (let i = 0; i < Math.min(rows.length, 40) && h < 0; i++) {
    const r = rows[i].map((v) => v.replace(/\s/g, ''));
    const no = /누적|잔액|수수료|할인|포인트|적립|외화|해외|현지|부가|봉사|취소금액/;
    c = {
      date: pick(r, /거래일|이용일|승인일|사용일|결제일시|매출일|날짜|일자|일시/),
      out: pick(r, /출금|찾으신|지출금액/, no),
      in: pick(r, /입금(?!처|자|인)|맡기신/, no),
      amt: pick(r, /이용금액|승인금액|결제금액|사용금액|거래금액|금액/, no),
      item: pick(r, /가맹점명?$|사용처|이용처|이용하신곳|이용가맹점|상호|항목/),
      card: pick(r, /^카드$/), kind: pick(r, /^(구분|거래구분|거래유형)$/), state: pick(r, /상태|취소|승인구분|매출구분/),
    };
    c.shop = c.item >= 0;
    if (c.item < 0) c.item = pick(r, /내용|적요|거래처|받는|기재|메모/);
    if (c.date >= 0 && (c.out >= 0 || c.amt >= 0)) h = i;
  }
  if (h < 0) return null;
  const body = rows.slice(h + 1), at = (r, i) => (i >= 0 ? r[i] ?? '' : '');
  // 통장 내역의 '거래금액'은 나간 돈이 음수다. 카드 내역의 음수는 취소다.
  const signed = c.out < 0 && !c.shop && body.some((r) => toNum(at(r, c.amt)) < 0);
  const list = [];
  for (const r of body) {
    const date = cellDate(at(r, c.date));
    if (!date) continue;
    let n = toNum(at(r, c.out >= 0 ? c.out : c.amt)) || 0, kind = 'out', cancel = /취소|환불/.test(at(r, c.state));
    if (c.out >= 0) { if (!n && toNum(at(r, c.in)) > 0) { n = toNum(at(r, c.in)); kind = 'in'; } }
    else if (signed) kind = n < 0 ? 'out' : 'in';
    else if (n < 0) cancel = true;
    if (/^(수입|입금)/.test(at(r, c.kind))) kind = 'in';
    if (!n) continue;
    const x = finish({ date, amount: Math.abs(Math.round(n)), kind, item: at(r, c.item), cancel });
    if (/엄마|엄카/.test(at(r, c.card))) x.card = 'mom';
    if (kind === 'in' && x.on) { x.on = false; x.why = '들어온 돈'; }
    list.push(x);
  }
  return { list: dropCancelled(list), missed: [] };
}

export function parseCsv(text) {
  const t = text.replace(/^\uFEFF/, ''), first = t.slice(0, 3000);
  const sep = (first.match(/\t/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? '\t' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch !== '"') cell += ch; else if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
    else if (ch === '"' && !cell) q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
  return rows;
}

// 단축어가 만든 이슈 한 건(제목 = 사용처, 본문 = 금액) → 기록. 금액을 읽을 수 없으면 null.
export function fromIssue({ number, title, body, created_at }, items = []) {
  const amount = Math.round(toNum(body)), date = ymd(new Date(created_at));
  if (!(amount > 0) || amount > 1e10 || !validDate(date)) return null;
  const { item, mom } = splitMom(title ?? '');
  const cat = guessCat(item, items);
  return { id: `gh-${number}`, date, kind: 'out', amount, item: (item || (mom ? '엄마 카드' : '이름 없음')).slice(0, 60), cat, card: mom ? 'mom' : 'me', memo: '' };
}
