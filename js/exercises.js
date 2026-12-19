// 기본 종목 목록. id는 기록이 연결되는 고유번호라 절대 바꾸지 않는다.
// 이름은 바꿔도 된다. 새 종목은 끝에 추가하면 기존 사용자에게도 자동으로 더해진다.

export const PARTS = ['가슴', '등', '하체', '어깨', '팔', '복근', '기타'];

// 무게 기록 방식 (Strong, Hevy 같은 운동 기록 앱의 관례를 따른다)
// step: +/- 버튼 한 번에 바뀌는 무게, start: 처음 하는 종목의 시작 무게
export const KINDS = {
  barbell: { label: '바벨', hint: '봉 포함 총 무게', unit: 'kg', step: 2.5, start: 20 },
  dumbbell: { label: '덤벨', hint: '덤벨 1개 무게', unit: 'kg', step: 2, start: 10 },
  plate: { label: '원판 머신', hint: '양쪽 원판 합계 (기구 무게 제외)', unit: 'kg', step: 5, start: 20 },
  smith: { label: '스미스', hint: '양쪽 원판 합계 (봉 제외)', unit: 'kg', step: 5, start: 20 },
  pin: { label: '핀 머신', hint: '핀 꽂은 무게', unit: 'kg', step: 5, start: 20 },
  cable: { label: '케이블', hint: '핀 꽂은 무게', unit: 'kg', step: 5, start: 20 },
  body: { label: '맨몸', hint: '추가 중량 (없으면 0)', unit: '+kg', step: 2.5, start: 0 },
  assist: { label: '보조 머신', hint: '보조 무게. 낮을수록 발전', unit: '보조kg', step: 5, start: 30 },
};

// [id, 이름, 부위, 기구]
export const CATALOG = [
  ['bench', '바벨 벤치프레스', '가슴', 'barbell'],
  ['incline-bench', '인클라인 바벨 벤치프레스', '가슴', 'barbell'],
  ['db-bench', '덤벨 벤치프레스', '가슴', 'dumbbell'],
  ['incline-db-press', '인클라인 덤벨프레스', '가슴', 'dumbbell'],
  ['chest-press', '체스트프레스 머신', '가슴', 'pin'],
  ['plate-chest-press', '원판 체스트프레스', '가슴', 'plate'],
  ['seated-incline-press', '시티드 인클라인 프레스 머신', '가슴', 'plate'],
  ['incline-press-machine', '인클라인 벤치프레스 머신 (누워서)', '가슴', 'plate'],
  ['pec-deck', '펙덱 플라이', '가슴', 'pin'],
  ['cable-cross', '케이블 크로스오버', '가슴', 'cable'],
  ['lateral-machine-fly', '레터럴 머신 체스트 플라이', '가슴', 'pin'],
  ['assist-dips', '어시스트 딥스', '가슴', 'assist'],
  ['pushup', '푸시업', '가슴', 'body'],

  ['pullup', '풀업', '등', 'body'],
  ['assist-pullup', '어시스트 풀업', '등', 'assist'],
  ['lat-pulldown', '랫풀다운 (일반 바)', '등', 'cable'],
  ['lat-pulldown-mag-narrow', '랫풀다운 (맥그립 좁은 그립)', '등', 'cable'],
  ['lat-pulldown-mag-wide', '랫풀다운 (맥그립 넓은 그립)', '등', 'cable'],
  ['plate-pulldown', '원판 랫풀다운', '등', 'plate'],
  ['barbell-row', '바벨로우', '등', 'barbell'],
  ['smith-row', '스미스 바벨로우', '등', 'smith'],
  ['db-row', '원암 덤벨로우', '등', 'dumbbell'],
  ['cable-row-narrow', '시티드 케이블로우 (좁은 그립)', '등', 'cable'],
  ['cable-row-mag', '시티드 케이블로우 (맥그립)', '등', 'cable'],
  ['cable-row-wide', '시티드 케이블로우 (와이드 그립)', '등', 'cable'],
  ['plate-row', '원판 로우 머신', '등', 'plate'],
  ['pin-row', '핀 로우 머신', '등', 'pin'],
  ['deadlift', '데드리프트', '등', 'barbell'],

  ['squat', '바벨 스쿼트', '하체', 'barbell'],
  ['smith-squat', '스미스머신 스쿼트', '하체', 'smith'],
  ['hack-squat', '핵스쿼트', '하체', 'plate'],
  ['hack-slide', '핵슬라이드', '하체', 'plate'],
  ['leg-press', '레그프레스', '하체', 'plate'],
  ['rdl', '루마니안 데드리프트', '하체', 'barbell'],
  ['bulgarian', '불가리안 스플릿 스쿼트', '하체', 'dumbbell'],
  ['leg-ext', '레그 익스텐션', '하체', 'pin'],
  ['leg-curl', '레그컬', '하체', 'pin'],
  ['smith-calf', '스미스 카프레이즈', '하체', 'smith'],

  ['ohp', '오버헤드프레스', '어깨', 'barbell'],
  ['db-shoulder-press', '덤벨 숄더프레스', '어깨', 'dumbbell'],
  ['shoulder-press', '숄더프레스 머신', '어깨', 'pin'],
  ['plate-shoulder-press', '원판 숄더프레스', '어깨', 'plate'],
  ['db-lateral', '사이드 레터럴 레이즈', '어깨', 'dumbbell'],
  ['lateral-machine', '레터럴 레이즈 머신', '어깨', 'pin'],
  ['rear-delt-machine', '리어 델트 플라이 (머신)', '어깨', 'pin'],
  ['incline-rear-delt', '인클라인 리어 델트 레이즈', '어깨', 'dumbbell'],
  ['face-pull', '페이스풀', '어깨', 'cable'],

  ['barbell-curl', '바벨컬', '팔', 'barbell'],
  ['db-curl', '덤벨컬', '팔', 'dumbbell'],
  ['hammer-curl', '해머컬', '팔', 'dumbbell'],
  ['preacher-curl', '프리처컬', '팔', 'barbell'],
  ['pushdown', '케이블 푸시다운', '팔', 'cable'],
  ['cable-oh-ext', '오버헤드 트라이셉스 익스텐션', '팔', 'cable'],
  ['lying-ext', '라잉 트라이셉스 익스텐션', '팔', 'barbell'],
  ['dips', '딥스', '팔', 'body'],

  ['hanging-leg-raise', '행잉 레그레이즈', '복근', 'body'],
  ['cable-crunch', '케이블 크런치', '복근', 'cable'],
];

// v1에서 이름이 달랐던 종목 (띄어쓰기는 따로 무시한다)
export const ALIAS = { 벤치프레스: 'bench', 스쿼트: 'squat', 랫풀다운: 'lat-pulldown' };
