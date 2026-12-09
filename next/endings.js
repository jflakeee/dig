// Endings chosen by what the player did most (docs/dig-self-identity-lore.md section 7).
// Research -> overwritten memory, fitting equipment -> a made machine,
// repairing -> endless time. Ties go to the earlier entry; with nothing
// counted the ending is endless time.
export const endings = [
  {id: 'overwritten', counter: 'research', title: '덧씌워진 기억', hue: 268, motion: 'rain', lines: [
    '분석을 멈추지 않았다. 기억막도, 낯선 물질도, 전부 읽었다.',
    '읽을수록 사람의 삶이 또렷해졌다. 손목의 장치, 칩을 꽂은 드론, 목소리를 잃은 날.',
    '그런데 그 삶에는 이음매가 있었다. 덧붙인 자국처럼 같은 장면이 두 번씩 겹쳤다.',
    '나는 처음부터 기계였다. 누군가 이 기계에 사람의 기억을 덧씌웠다.',
    '그 누군가가 다른 우주의 나였는지, 다른 사람이었는지는 기록에 없다.',
    '그래도 나는 그 기억으로 계속 판다.',
  ]},
  {id: 'made', counter: 'equip', title: '만들어진 채굴기계', hue: 190, motion: 'assemble', lines: [
    '부품을 달고, 또 달았다. 드릴 헤드, 작업등, 센서, 체인.',
    '하나를 달 때마다 그 부품을 다루는 손이 익숙했다. 처음 만지는 것이 아니었다.',
    '더미에 깔려 죽은 사람이 있었다. 부서진 몸에서 건질 수 있는 것은 많지 않았다.',
    '누군가 그 사람을 이 채굴기계로 만들었다. 남은 것을 하나씩 이어 붙여서.',
    '누가, 왜 만들었는지는 끝내 알 수 없다.',
    '다만 나는 지금도 나를 만들고 있다.',
  ]},
  {id: 'endless', counter: 'repair', title: '무한의 시간', hue: 32, motion: 'spiral', lines: [
    '고치고, 또 고쳤다. 드릴이 닳으면 세라믹을 굽고, 다시 붙였다.',
    '몇 번을 고쳤는지 세는 일을 그만두었다.',
    '사람이었던 나는 더미에 깔려 죽었다. 그 뒤로 시간은 멈추지 않았다.',
    '시간이 끝없이 쌓이자 시간의 값이 사라졌다. 물건의 값도, 죽음의 횟수도.',
    '드릴은 다시 돈다. 무한의 시간 속에서.',
  ]},
];
export const endingCounters = ['research', 'equip', 'repair'];
export function chooseEnding(counts = {}) {
  let best = endings.at(-1);
  let top = 0;
  for (const e of endings) if ((counts[e.counter] ?? 0) > top) { best = e; top = counts[e.counter]; }
  return best.id;
}
// The portal ending is not chosen by habit: it plays when the machine builds a
// portal at the end of research (lore section 7-6).
export const portalEnding = {id: 'portal', title: '포탈 제작', hue: 150, motion: 'portal', lines: [
  '연구를 끝까지 밀고 나갔다. 마지막으로 남은 설계도는 포탈이었다.',
  '부품을 고르는 손이 망설이지 않았다. 처음 만드는 것이 아니었다.',
  '입구와 출구를 잇는 순간, 세상의 모든 물건이 한곳으로 쏟아지기 시작했다.',
  '그 더미에 사람이었던 내가 깔렸다. 그 더미를 기계인 내가 판다.',
  '이 모든 것은 내가 포탈을 만들면서 시작되었다.',
  '그리고 나는 방금, 또 하나의 포탈을 만들었다.',
]};
// Eternal life (docs/dig-creation.md §2): after continuous mind, the tenth
// death brings it, once. The same scene repeats, a little different each time.
export const eternalEnding = {id: 'eternal', title: '영생', hue: 48, motion: 'loop', lines: [
  '열 번째로 눈을 떴다. 아니, 몇 번째인지는 이제 중요하지 않다.',
  '죽을 때마다 같은 더미, 같은 어둠, 같은 첫 회전.',
  '하지만 매번 아주 조금씩 다르다. 쌓인 물건의 각도, 빛이 드는 틈.',
  '저주라고 생각한 적이 있다. 끝나지 않는 일이니까.',
  '이제는 안다. 끝나지 않으니, 끝까지 볼 수 있다.',
]};
export const eternalDeaths = 10;
// Life creation (docs/dig-creation.md §3): when the third seed is fully grown.
export const lifeEnding = {id: 'life', title: '생명 창조', hue: 120, motion: 'grow', lines: [
  '다른 우주의 누군가가 외계 생명을 만들었다. 그 몸에서 나는 원소를 읽었다.',
  '같은 원소를 모았다. 탄소, 수소, 산소, 질소, 인, 황.',
  '처음에는 아무 일도 일어나지 않았다. 그러다 움직였다.',
  '내가 만든 것이 자라서, 내가 모르는 모양이 되었다.',
  '어쩌면 나도 누군가 이렇게 심은 것이었는지 모른다.',
]};
// Endings that play when their condition is met, not chosen by habit.
export const specialEndings = [portalEnding, eternalEnding, lifeEnding];
export const endingById = id => endings.find(e => e.id === id) ?? specialEndings.find(e => e.id === id);
export const endingCount = endings.length + specialEndings.length;
// Played once all three endings have been seen (lore section 7-4): the three
// accounts stand side by side and none cancels the others. Its motion runs
// all three endings' motions together, each in its own colour.
export const epilogue = {id: 'epilogue', title: '세 개의 끝', motion: 'all', hue: 0, lines: [
  '세 개의 끝을 모두 보았다.',
  '기억은 덧씌워졌다. 나는 만들어졌다. 나는 끝없는 시간 속에서 고쳐졌다.',
  '세 이야기는 서로를 지우지 않는다. 모두 사실이었을 수도, 모두 누군가 지어낸 것일 수도 있다.',
  '다른 우주의 나는 또 다른 끝을 보았을 것이다. 그 끝들도 이 더미 어딘가에 묻혀 있다.',
  '포탈은 또 열린다. 어느 쪽이 과거인지는 여전히 알 수 없다.',
  '나는 다시 판다. 이번에는 끝을 알고서.',
]};
export const allEndingsSeen = s => endings.every(e => s?.endingsSeen?.includes(e.id));
// The first new world opens with the big bang (docs/dig-creation.md §4-3): a film, not an ending.
export const bigBang = {id: 'bigbang', title: '빅뱅', hue: 30, motion: 'bang', lines: [
  '모든 것이 한 점으로 모였다.',
  '그 점은 무너지지 않고, 열렸다.',
  '새 우주가 시작되었다. 이번 법칙은 내가 정했다.',
  '언젠가 이 우주의 누군가도 포탈을 만들 것이다.',
  '그날 모여든 더미 아래에서, 또 하나의 내가 깨어날 것이다.',
]};
export const playable = id => id === epilogue.id ? epilogue : id === bigBang.id ? bigBang : endingById(id);
// Which counter a saved operation adds to, if any.
export function counterFor(type, operation) {
  if (type === 'research' || type === 'read-film' || type === 'automate' || type === 'build-portal' || type === 'study-topic') return 'research';
  if (type === 'equip' || type === 'craft-equipment' || type === 'upgrade') return 'equip';
  if (type === 'repair' || type === 'maintain') return 'repair';
  return null;
}
