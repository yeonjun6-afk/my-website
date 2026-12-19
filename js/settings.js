import { state, save, isValid, replaceAll } from './store.js';
import { ymd } from './calc.js';
import { openDialog, closeDialog, render, toast } from './ui.js';

const field = (name, label, value) => `<label>${label}
  <input name="${name}" type="number" inputmode="numeric" min="0" step="any" value="${Number(value) || ''}"></label>`;

export const actions = {
  settings: () => openDialog(`
    <form data-form="settings">
      <div class="head"><h2>설정</h2><button type="button" class="x" data-act="close" aria-label="닫기">×</button></div>
      <p class="dim">하루 목표. 비워두면 합계만 표시합니다. 증량 기준 추천: 2,800~3,000kcal, 단백질 120~130g</p>
      ${field('kcal', '칼로리 (kcal)', state.goals.kcal)}
      <div class="three">${field('c', '탄수화물 g', state.goals.c)}${field('p', '단백질 g', state.goals.p)}${field('f', '지방 g', state.goals.f)}</div>
      ${field('weight', '목표 체중 (kg). 비워도 됩니다', state.goals.weight)}
      ${field('rest', '세트 사이 휴식 (초). 비우면 타이머 끔', state.rest)}
      <button class="btn main">저장</button>
      <h2>백업</h2>
      <p class="dim">기록은 이 기기에만 저장됩니다. 휴대폰을 바꾸거나 앱을 지우기 전에 백업하세요.</p>
      <div class="row"><button type="button" class="btn" data-act="export">백업 파일 저장</button>
      <label class="btn">백업 불러오기<input id="import" type="file" accept=".json,application/json" hidden></label></div>
    </form>`),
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
    for (const k of ['kcal', 'c', 'p', 'f', 'weight']) state.goals[k] = Number(d[k]) || 0;
    state.rest = Number(d.rest) || 0;
    save(); closeDialog(); render(); toast('설정 저장');
  },
};
