// 구글 Apps Script에 붙여넣는 코드. KEY는 저장소에 올리지 않는다.
const KEY = '여기에_비밀번호';

function sheet() {
  const p = PropertiesService.getScriptProperties();
  let id = p.getProperty('ID');
  if (!id) {
    const ss = SpreadsheetApp.create('지출 기록');
    ss.setSpreadsheetTimeZone('Asia/Seoul');
    ss.getSheets()[0].setName('지출').appendRow(['날짜', '항목', '금액', 'ID']);
    id = ss.getId();
    p.setProperty('ID', id);
  }
  return SpreadsheetApp.openById(id).getSheetByName('지출');
}

function rows(s) {
  const n = s.getLastRow() - 1;
  if (n < 1) return [];
  const v = s.getRange(2, 1, n, 4).getValues();
  const ids = v.map(r => [r[3] || (r[2] === '' ? '' : Utilities.getUuid())]);
  if (v.some((r, i) => r[3] !== ids[i][0])) s.getRange(2, 4, n, 1).setValues(ids);
  return v.map((r, i) => ({
    id: String(ids[i][0]),
    date: r[0] instanceof Date ? Utilities.formatDate(r[0], 'Asia/Seoul', 'yyyy-MM-dd') : String(r[0]),
    item: String(r[1]), amount: Number(r[2]), row: i + 2
  })).filter(r => r.id && r.date);
}

const text = t => ContentService.createTextOutput(t);
const num = a => Number(String(a).replace(/[,\s원]/g, ''));
const safe = t => { t = String(t || '').trim().slice(0, 100); return /^[=+\-@]/.test(t) ? "'" + t : t; };

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.key !== KEY) return text('거부');
    lock.waitLock(10000);
    const s = sheet();
    if (!d.action) {
      const a = num(d.amount), item = safe(d.item);
      if (!(a > 0) || !item) return text('저장 안 됨: 금액과 사용처를 확인하세요');
      s.appendRow([new Date(), item, a, Utilities.getUuid()]);
      return text(d.item + ' ' + a.toLocaleString('ko-KR') + '원 저장');
    }
    if (d.action !== 'list') {
      const r = rows(s).find(x => x.id === d.id);
      if (!r) throw new Error('이미 지워진 기록입니다.');
      if (d.action === 'delete') s.deleteRow(r.row);
      if (d.action === 'update') {
        const a = num(d.amount), item = safe(d.item), t = String(d.date).split('-').map(Number);
        if (!(a > 0) || !item || t.length !== 3) throw new Error('금액, 사용처, 날짜를 확인하세요.');
        s.getRange(r.row, 1, 1, 3).setValues([[new Date(Date.UTC(t[0], t[1] - 1, t[2], 3)), item, a]]);
      }
      SpreadsheetApp.flush();
    }
    return text(JSON.stringify({ ok: true, rows: rows(s).map(({ row, ...r }) => r) }));
  } catch (err) {
    return text(JSON.stringify({ ok: false, error: err.message }));
  } finally {
    lock.releaseLock();
  }
}
