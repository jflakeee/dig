// Size tiers of finds (docs/dig-genre-mechanics.md §5-3). Each stage of the
// machine (upgrades.js stageOf) finds things one size up: n stages up, a find
// has 8^n times the mass, value and parts, and an item of matching scale
// replaces the small one. A sized kind is `kind@n`; kinds without @ are size 0,
// which keeps old saves as they were. Small kinds no longer drop past stage 0.
export const maxSize = 40;
const pattern = /^([a-z0-9_]+)@([1-9]\d?)$/;
export const sizeOf = id => {
  const m = typeof id === 'string' && pattern.exec(id);
  return m && +m[2] <= maxSize ? +m[2] : 0;
};
export const baseOf = id => typeof id === 'string' && pattern.test(id) ? id.replace(/@\d+$/, '') : id;
export const sized = (id, n) => n > 0 ? id + '@' + Math.min(n, maxSize) : id;
export const sizeFactor = id => 8 ** sizeOf(id);
// Words for the size of anything without its own name at that size.
const words = ['', '대형', '거대', '초거대', '극대형'];
export const sizeWord = n => n < words.length ? words[n] : words.at(-1) + ' ×' + 2 ** (n - words.length + 1);
// Mined minerals: a piece, a lump, a boulder, a block, bedrock.
const pieces = ['조각', '덩어리', '바위', '암괴', '암반'];
export const pieceWord = n => n < pieces.length ? pieces[n] : pieces.at(-1) + ' ×' + 2 ** (n - pieces.length + 1);
// Everyday items and alien life at each size, by base kind (sizes 1 to 4).
const named = {
  desk_fan: ['산업용 환풍기', '발전소 냉각팬', '풍력 발전기', '풍력 단지 터빈'],
  spoon: ['스테인리스 싱크대', '스테인리스 저장 탱크', '화학 플랜트 반응기', '정유탑'],
  lunch_box: ['알루미늄 냉장고', '알루미늄 컨테이너', '여객기 동체', '알루미늄 격납고'],
  teacup: ['깨진 도자기 욕조', '도자기 가마', '타일 외벽 건물', '도자기 공장'],
  brown_bottle: ['갈색 유리 수조', '유리 온실', '유리 외벽 빌딩', '유리 돔 경기장'],
  desk_clock: ['괘종시계', '시계탑', '천문 시계탑', '기어 구동 수문'],
  handkerchief: ['면 이불', '면 천막', '서커스 텐트', '범선 돛 한 벌'],
  earphones: ['고장 난 스피커 앰프', '공연장 음향 장비', '방송 송신탑', '전파 망원경'],
  alien_limb: ['관절이 이어진 외계 개체', '거대 외계 보행체', '외계 보행 군체', '보행 군체 둥지'],
  alien_eye: ['겹눈 외계 개체', '거대 겹눈 감시체', '외계 감시 군체', '감시 군체 둥지'],
  alien_nerve: ['신호를 흘리는 외계 개체', '거대 외계 신경체', '외계 신경망 군체', '신경망 군체 둥지'],
  alien_shell: ['금속 껍질 외계 개체', '거대 외계 갑각체', '외계 갑각 군체', '갑각 군체 둥지'],
  alien_heart: ['박동기 둘인 외계 개체', '거대 외계 박동체', '외계 박동 군체', '박동 군체 둥지'],
  alien_bone: ['번호 새긴 외계 골격', '거대 외계 골격', '외계 골격 군체', '골격 군체 묘지'],
};
// The name of a kind at a size: its own name up to size 4, then the largest
// with how many times longer it is; otherwise the size word before the name.
export function sizedName(base, name, n) {
  if (!n) return name;
  const own = named[base];
  if (own) return n <= own.length ? own[n - 1] : own.at(-1) + ' ×' + 2 ** (n - own.length);
  return sizeWord(n) + ' ' + name;
}
// A sized definition from its base: same category and makeup, 8^n the grams,
// never rolled on its own. Cached per id.
export function sizedDefinition(id, byId, cache) {
  if (cache.has(id)) return cache.get(id);
  const n = sizeOf(id), base = n ? byId(baseOf(id)) : null;
  const ok = base && !['equipment', 'cause'].includes(base.category);
  const def = ok ? {...base, id, base: base.id, size: n, name: sizedName(base.id, base.name, n), weight: 0,
    grams: base.grams == null ? base.grams : base.grams * 8 ** n,
    variants: base.variants.map(v => ({...v, label: v.label === base.name ? sizedName(base.id, base.name, n) : v.label}))} : undefined;
  cache.set(id, def);
  return def;
}
