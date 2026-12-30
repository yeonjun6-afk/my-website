import { state, save, isValid, replaceAll } from './store.js';
import { ymd } from './calc.js';
import { getKey, setKey } from './ai.js';
import { openDialog, closeDialog, render, toast } from './ui.js';

const field = (name, label, value) => `<label>${label}
  <input name="${name}" type="number" inputmode="numeric" min="0" step="any" value="${Number(value) || ''}"></label>`;

function settingsDialog() {
  const key = getKey();
  openDialog(`
    <form data-form="settings">
      <div class="head"><h2>설정</h2><button type="button" class="x" data-act="close" aria-label="닫기">×</button></div>
      <p class="dim">하루 목표. 비워두면 합계만 표시합니다. 주간 평균 체중이 주 0.3~0.7kg씩 늘도록 조절하세요.</p>
      ${field('kcal', '칼로리 (kcal)', state.goals.kcal)}
      <div class="three">${field('c', '탄수화물 g', state.goals.c)}${field('p', '단백질 g', state.goals.p)}${field('f', '지방 g', state.goals.f)}</div>
      ${field('weight', '목표 체중 (kg). 비워도 됩니다', state.goals.weight)}
      <div class="row">${field('smm', '목표 골격근량 kg', state.goals.smm)}${field('bf', '목표 체지방률 %', state.goals.bf)}</div>
      <label class="checkrow"><input type="checkbox" name="timer" ${state.rest ? 'checked' : ''}>세트를 완료하면 휴식 타이머 시작</label>
      <p class="dim">휴식 시간은 종목마다 다릅니다. 운동 탭 → 종목 관리에서 종목별로 바꿀 수 있습니다.</p>

      <h2>AI 칼로리 계산</h2>
      <p class="dim">Claude API 키를 넣으면 식단 탭에서 사진이나 글로 칼로리를 계산합니다. 키는 platform.claude.com의 API Keys에서 만듭니다. 이 휴대폰에만 저장되고 백업 파일에도 들어가지 않습니다.</p>
      <label>Claude API 키 ${key ? `<span class="dim">(저장됨: …${key.slice(-4)}. 바꿀 때만 입력)</span>` : ''}
        <input name="apikey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-로 시작"></label>
      ${key ? '<button type="button" class="btn" data-act="key-copy">키 복사</button><button type="button" class="btn ghost" data-act="key-del">저장된 키 지우기</button>' : ''}

      <button class="btn main">저장</button>
      <h2>백업</h2>
      <p class="dim">기록은 이 기기에만 저장됩니다. 휴대폰을 바꾸거나 앱을 지우기 전에 백업하세요.</p>
      <div class="row"><button type="button" class="btn" data-act="export">백업 파일 저장</button>
      <label class="btn">백업 불러오기<input id="import" type="file" accept=".json,application/json" hidden></label></div>
    </form>`);
}

export const actions = {
  settings: settingsDialog,
  // 가계부에 같은 키를 넣을 때 쓴다(홈 화면 앱끼리는 저장 공간이 다르다). 창에 가려 토스트 대신 버튼 글자로 알린다.
  'key-copy': async () => {
    const b = document.querySelector('[data-act=key-copy]');
    try { await navigator.clipboard.writeText(getKey()); b.textContent = '복사했어요'; } catch { b.textContent = '복사하지 못했어요'; }
  },
  'key-del': () => {
    if (!confirm('저장된 API 키를 지울까요?')) return;
    setKey('');
    settingsDialog(); render();
  },
  export: async () => {
    const file = new File([JSON.stringify(state)], `health-log-${ymd()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};

export async function importFile(el) {
  let data = null;
  try { data = JSON.parse(await el.files[0].text()); } catch { /* 아래에서 안내 */ }
  el.value = '';
  if (!isValid(data)) { alert('이 앱의 백업 파일이 아닙니다.'); return; }
  if (!confirm(`식단 ${data.meals.length}건, 운동 ${data.sessions.length}건을 불러옵니다. 지금 기기의 기록은 모두 바뀝니다. 계속할까요?`)) return;
  replaceAll(data);
  closeDialog(); render(); toast('백업을 불러왔습니다');
}

export const forms = {
  settings: (form, d) => {
    for (const k of ['kcal', 'c', 'p', 'f', 'weight', 'smm', 'bf']) state.goals[k] = Number(d[k]) || 0;
    state.rest = d.timer === 'on' ? 1 : 0; // 휴식 타이머 켜기/끄기
    const key = (d.apikey || '').trim();
    if (key) setKey(key);
    save(); closeDialog(); render(); toast('설정 저장');
  },
};
