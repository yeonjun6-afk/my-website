// 은행·카드사에서 받은 파일(xlsx, csv, 표로 된 xls)을 줄·칸 배열로 읽는다. 라이브러리 없이 브라우저 기능만 쓴다.
import { parseCsv } from './importer.js';

export async function readTable(file) {
  const buf = await file.arrayBuffer(), b = new Uint8Array(buf);
  if (b[0] === 0x50 && b[1] === 0x4b) return readXlsx(buf);
  if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('비밀번호가 걸린 엑셀이거나 옛날 방식(.xls)이라 열 수 없어요. 엑셀에서 비밀번호 없이 xlsx나 CSV로 다시 저장해 주세요.');
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { text = new TextDecoder('euc-kr').decode(buf); }
  if (/<table/i.test(text)) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    return [...doc.querySelectorAll('tr')].map((r) => [...r.cells].map((c) => c.textContent));
  }
  return parseCsv(text);
}

async function unzip(buf) {
  const v = new DataView(buf), dec = new TextDecoder();
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('파일이 손상됐어요.');
  const files = new Map();
  for (let i = 0, p = v.getUint32(e + 16, true); i < v.getUint16(e + 10, true); i++) {
    const n = v.getUint16(p + 28, true);
    files.set(dec.decode(new Uint8Array(buf, p + 46, n)), { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async (name) => {
    const f = files.get(name);
    if (!f) return null;
    const start = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true);
    const raw = new Blob([new Uint8Array(buf, start, f.size)]);
    const text = await (f.method ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : raw).text();
    return new DOMParser().parseFromString(text, 'text/xml');
  };
}
async function readXlsx(buf) {
  const open = await unzip(buf), all = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const texts = (n) => all(n, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const ss = await open('xl/sharedStrings.xml'), shared = ss ? all(ss, 'si').map(texts) : [];
  const rels = await open('xl/_rels/workbook.xml.rels');
  const paths = rels ? all(rels, 'Relationship').filter((r) => /\/worksheet$/.test(r.getAttribute('Type'))).map((r) => r.getAttribute('Target')) : ['worksheets/sheet1.xml'];
  const rows = [];
  for (const p of paths) {
    const doc = await open(p.startsWith('/') ? p.slice(1) : `xl/${p}`);
    if (!doc) continue;
    for (const r of all(doc, 'row')) {
      const row = [];
      for (const c of all(r, 'c')) {
        const ref = c.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        const col = ref ? [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length;
        const t = c.getAttribute('t'), val = all(c, 'v')[0]?.textContent ?? '';
        row[col] = t === 's' ? shared[Number(val)] ?? '' : t === 'inlineStr' ? texts(c) : val;
      }
      rows.push(Array.from(row, (x) => x ?? ''));
    }
  }
  return rows;
}
