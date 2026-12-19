// 사진이나 글로 받은 식사를 Claude API로 분석해 음식별 영양값을 돌려준다.
// 서버가 없는 앱이라 휴대폰 브라우저에서 사용자 본인의 API 키로 직접 호출한다.
// (빌드 도구 없이 유지하는 원칙 때문에 SDK 대신 fetch를 쓴다)
// API 키는 백업 파일에 들어가지 않도록 기록 데이터와 따로 저장한다.

const KEY_STORE = 'health-log-claude-key';
localStorage.removeItem('health-log-gemini-key'); // 잠깐 썼던 Gemini 키는 지운다
export const getKey = () => localStorage.getItem(KEY_STORE) || '';
export const setKey = (k) => (k ? localStorage.setItem(KEY_STORE, k) : localStorage.removeItem(KEY_STORE));

const MODEL = 'claude-opus-5-5';

const SYSTEM = `너는 한국인 사용자의 식단 기록을 돕는 영양 분석가다.
사용자가 먹은 음식을 사진 또는 글로 알려주면, 음식별로 먹은 양(g)과 칼로리, 탄수화물, 단백질, 지방(g)을 추정한다.

규칙:
- 사용자가 양을 적었으면(예: 150g, 2개, 한 공기) 그대로 따른다. 없으면 한국의 일반적인 1인분 기준으로 추정한다.
- 사진이면 그릇 크기, 담긴 양을 보고 추정한다. 같이 적힌 글이 있으면 글을 우선한다.
- 영양값은 식약처 식품영양성분 데이터베이스 수준의 일반적인 값을 기준으로 한다. 조리법(튀김, 볶음, 소스)을 반영한다.
- 상품명(예: 편의점 제품, 프로틴 음료)이 나오면 그 제품의 영양성분표 기준으로 추정한다.
- 음식 이름은 짧은 한국어로 쓴다(예: "현미밥", "닭가슴살 구이").
- 여러 음식이 섞인 한 그릇(비빔밥, 김치찌개)은 하나의 항목으로 둔다.
- 음식이 아닌 것만 있거나 알아볼 수 없으면 items를 빈 배열로 두고 note에 이유를 쓴다.
- note에는 추정에 쓴 중요한 가정만 한 문장으로 쓴다(예: "밥 한 공기를 210g으로 봤습니다.").`;

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          g: { type: 'number' },
          kcal: { type: 'number' },
          c: { type: 'number' },
          p: { type: 'number' },
          f: { type: 'number' },
        },
        required: ['name', 'g', 'kcal', 'c', 'p', 'f'],
        additionalProperties: false,
      },
    },
    note: { type: 'string' },
  },
  required: ['items', 'note'],
  additionalProperties: false,
};

// 휴대폰 사진은 크므로 긴 변 1280px JPEG로 줄여 보낸다 (요금과 전송 시간 절약)
export async function shrinkPhoto(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return canvas.toDataURL('image/jpeg', 0.82); // data:image/jpeg;base64,...
}

const r1 = (n) => Math.round(Math.max(0, Number(n) || 0) * 10) / 10;

// text: 사용자가 쓴 글, photo: shrinkPhoto 결과(dataURL) → { items, note }
export async function analyzeMeal({ text, photo }) {
  const key = getKey();
  if (!key) throw new Error('설정에서 Claude API 키를 먼저 넣어 주세요.');
  const content = [];
  if (photo) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: photo.split(',')[1] } });
  content.push({ type: 'text', text: text ? `먹은 것: ${text}` : '사진 속 음식을 분석해 주세요.' });

  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2026-10-21',
        'anthropic-beta': 'server-side-fallback-2026-07-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 16000,
        system: SYSTEM,
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
        fallbacks: 'default', // 안전 판단으로 거절되면 서버가 다른 모델로 다시 시도한다
        messages: [{ role: 'user', content }],
      }),
    });
  } catch {
    throw new Error('인터넷에 연결되지 않았습니다. 연결을 확인하고 다시 시도하세요.');
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.error?.message ?? '';
    if (res.status === 401) throw new Error('API 키가 올바르지 않습니다. 설정에서 키를 확인하세요.');
    if (res.status === 429) throw new Error('요청이 너무 많습니다. 잠시 뒤 다시 시도하세요.');
    if (res.status === 529 || res.status >= 500) throw new Error('Claude 서버가 바쁩니다. 잠시 뒤 다시 시도하세요.');
    if (/credit/i.test(msg)) throw new Error('API 잔액이 부족합니다. Claude Console에서 크레딧을 충전하세요.');
    throw new Error(`분석하지 못했습니다 (${res.status}) ${msg}`);
  }
  if (data.stop_reason === 'refusal') throw new Error('이 요청은 분석할 수 없습니다. 다른 사진이나 글로 시도하세요.');

  const json = (data.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  let out;
  try { out = JSON.parse(json); } catch { throw new Error('분석 결과를 읽지 못했습니다. 다시 시도하세요.'); }
  const items = (out.items ?? [])
    .filter((x) => x && typeof x.name === 'string' && x.name.trim())
    .map((x) => ({ name: x.name.trim().slice(0, 40), g: r1(x.g), kcal: Math.round(r1(x.kcal)), c: r1(x.c), p: r1(x.p), f: r1(x.f) }));
  return { items, note: String(out.note ?? '') };
}
