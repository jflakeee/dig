// Constraint challenges (docs/dig-challenges.md): a cycle that forbids one
// ending's habit, or the automations. Finishing the cycle (the ending fixed)
// with the ban kept earns a lasting reward. Trial values.
export const challenges = {
  no_research: {label: '기억 없이', counter: 'research', ban: '분석·판독·자동화 연구·주제 연구·포탈 제작', reward: '분석·주제 연구 원소 비용 −50%'},
  no_equip: {label: '맨몸', counter: 'equip', ban: '장착·장비 제작·강화', reward: '장착 칸 +1'},
  no_repair: {label: '고치지 않고', counter: 'repair', ban: '드릴 수리·정비', reward: '드릴 마모 ×0.75'},
  by_hand: {label: '손으로만', counter: null, ban: '자동화 스위치', reward: '신세계에서도 자동화 연구 유지'},
};
export const challengeIds = Object.keys(challenges);
export const freshChallenge = () => ({active: null, done: []});
export const validChallenge = c => !!c && typeof c === 'object' && Object.keys(c).length === 2 &&
  (c.active === null || challengeIds.includes(c.active)) && Array.isArray(c.done) &&
  c.done.every(id => challengeIds.includes(id)) && new Set(c.done).size === c.done.length && !c.done.includes(c.active);
export const cleared = (s, id) => !!s?.challenge?.done?.includes(id);
export const inChallenge = (s, id) => s?.challenge?.active === id;
// Why an operation is refused under the running challenge, or null.
export function banned(s, counter, type, operation) {
  const id = s?.challenge?.active;
  if (!id) return null;
  const c = challenges[id];
  if ((counter && counter === c.counter) || (id === 'by_hand' && type === 'automation-switch' && operation?.on === true))
    return '도전 중 · ' + c.label + ': ' + c.ban + ' 금지';
  return null;
}
// Rewards.
export const researchScale = s => cleared(s, 'no_research') ? 0.5 : 1;
export const researchCost = (s, cost) => researchScale(s) === 1 ? cost :
  Object.fromEntries(Object.entries(cost).map(([e, g]) => [e, g * researchScale(s)]));
export const mountReward = s => cleared(s, 'no_equip') ? 1 : 0;
export const wearReward = s => cleared(s, 'no_repair') ? 0.75 : 1;
