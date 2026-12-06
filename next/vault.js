// The sorting portal (docs/dig-world-expansion.md §4): once studied, chosen
// kinds of mineral go through a small portal into one store as they are
// mined. The store does not weigh on the hold; upgrades and crafting draw on
// it after the hold. Every hundredth piece sent is the portal's fee. Trial values.
import { mineralIds } from './minerals.js';
export const sortTopic = 'sort_portal';
export const vaultFee = 100;
export const freshVault = () => ({route: [], minerals: {}, moved: 0});
export const inVault = (s, id) => s?.vault?.minerals?.[id] ?? 0;
export const routes = (s, id) => !!s?.topics?.done?.includes(sortTopic) && !!s?.vault?.route?.includes(id);
// Kinds sorted into the store: the more, the tidier the warehouse.
export const tidiness = s => (s?.vault?.route ?? []).length;
export const validVault = v => !!v && typeof v === 'object' && Object.keys(v).length === 3 &&
  Array.isArray(v.route) && v.route.every(id => mineralIds.includes(id)) && new Set(v.route).size === v.route.length &&
  !!v.minerals && typeof v.minerals === 'object' && Object.entries(v.minerals).every(([id, n]) => mineralIds.includes(id) && Number.isSafeInteger(n) && n > 0) &&
  Number.isSafeInteger(v.moved) && v.moved >= 0;
