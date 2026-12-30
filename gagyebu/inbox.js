// 아이폰 단축어가 넣은 기록을 받아 온다. 단축어는 비공개 GitHub 저장소에 이슈를 하나 만든다: 제목 = 사용처, 본문 = 금액.
// 이슈는 지우거나 닫지 않는다(원본 보관). 이미 받은 것은 id 'gh-번호'로, 사용자가 지운 것은 db.gone으로 구분한다.
import { fromIssue } from './importer.js';
const KEY_STORE = 'gagyebu-inbox-key'; // 백업에 넣지 않는다
export const REPO = 'yeonjun6-afk/gagyebu-inbox';
export const getToken = () => localStorage.getItem(KEY_STORE) || '';
export const setToken = (t) => (t ? localStorage.setItem(KEY_STORE, t) : localStorage.removeItem(KEY_STORE));

// known: 이미 받았거나 지운 id의 Set → { items, bad }
export async function fetchInbox(known, token = getToken()) {
  const items = [], bad = [];
  for (let page = 1; ; page++) {
    let r;
    try { r = await fetch(`https://api.github.com/repos/${REPO}/issues?state=all&sort=created&direction=desc&per_page=100&page=${page}`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } }); }
    catch { throw Object.assign(new Error('인터넷 연결을 확인해 주세요.'), { offline: true }); }
    if (r.status === 401) throw new Error('단축어 열쇠가 틀렸거나 기한이 지났어요. 더보기에서 새 열쇠를 넣어 주세요.');
    if (r.status === 404 || r.status === 403) throw new Error('단축어 보관함을 열 수 없어요. 열쇠를 만들 때 gagyebu-inbox와 Issues 권한을 골랐는지 확인해 주세요.');
    if (!r.ok) throw Object.assign(new Error('GitHub가 잠시 응답하지 않아요.'), { offline: true });
    const all = await r.json(), fresh = all.filter((x) => !x.pull_request && !known.has(`gh-${x.number}`));
    for (const x of fresh) { const v = fromIssue(x); if (v) items.push(v); else bad.push({ id: `gh-${x.number}`, text: `${x.title} ${x.body ?? ''}`.trim() }); }
    if (all.length < 100 || !fresh.length) return { items, bad };
  }
}

export const GUIDE = `"가계부"라는 단축어를 만들어 줘. 아래 순서대로만 동작하게 해 줘.

1. "텍스트" 동작을 만들고 내용은 "여기에열쇠"라고 적어. 이 값을 "열쇠"라고 해.
2. "금액"이라고 물어보고 숫자로 입력받아. 이 값을 "금액"이라고 해.
3. "사용처"라고 물어보고 텍스트로 입력받아. 이 값을 "사용처"라고 해.
4. "URL 콘텐츠 가져오기" 동작을 넣어.
   - URL: https://api.github.com/repos/${REPO}/issues
   - 방법: POST
   - 헤더: 키는 Authorization, 값은 "Bearer " 뒤에 열쇠를 붙인 것 (Bearer 다음에 한 칸 띄우기)
   - 본문 요청: JSON
   - JSON 항목 1: 키는 title, 종류는 텍스트, 값은 사용처
   - JSON 항목 2: 키는 body, 종류는 텍스트, 값은 금액
5. 결과 사전에서 "number" 값을 가져와. 값이 있으면 "사용처 금액원 저장" 알림을 보여주고, 없으면 "저장 안 됨" 알림과 함께 받은 결과를 보여줘.

앱이나 웹페이지를 여는 동작, AI로 내용을 바꾸는 동작은 넣지 마.`;
