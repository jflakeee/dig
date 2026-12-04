// In-place list updates for the menu. The game refreshes the menu many times
// a second; rebuilding rows each time threw away the button under a finger,
// keyboard focus and a screen reader's place. Here a row keeps its element
// for as long as its key lives: only text and attributes change, and an
// element moves only when the order really changes. Handlers read the row's
// current data from `node.row`, never from a value captured when made.
import { formatNumber } from './numbers.js';
export const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
export function syncRows(list, rows, make, update) {
  const old = new Map();
  for (const n of list.children) if (n.dataset.key !== undefined) old.set(n.dataset.key, n);
  rows.forEach((row, i) => {
    const key = String(row.key);
    let node = old.get(key);
    if (node) old.delete(key);
    else {
      node = make(row);
      node.dataset.key = key;
    }
    node.row = row;
    update?.(node, row);
    if (list.children[i] !== node) list.insertBefore(node, list.children[i] ?? null);
  });
  for (const n of old.values()) n.remove();
  while (list.children.length > rows.length) list.lastElementChild.remove();
}
// Plain text rows (logs, records), one <li> per line.
export function syncLines(list, lines) {
  syncRows(list, lines.map((text, i) => ({key: i, text})), () => document.createElement('li'), (li, r) => setText(li, r.text));
}
// A label span, then action buttons: the common menu row.
export function actionRow(...buttons) {
  const li = document.createElement('li');
  li.append(document.createElement('span'), ...buttons.flatMap(b => [' ', b]));
  return li;
}
// Select options updated by position. An open (focused) select is never
// refilled under the finger; it catches up once focus leaves.
export function syncOptions(select, options) {
  if (select.ownerDocument.activeElement === select) return;
  const chosen = select.value;
  options.forEach(([value, label], i) => {
    const o = select.options[i] ?? select.appendChild(new Option(label, value));
    if (o.value !== value) o.value = value;
    if (o.text !== label) o.text = label;
  });
  while (select.options.length > options.length) select.remove(select.options.length - 1);
  if (options.some(([value]) => value === chosen)) select.value = chosen;
  syncPicker(select);
}
// Pickers replace dropdowns on screen: every choice is a visible row (or a
// segment), one tap to choose. The <select> stays, hidden, as the value the
// game reads, so choosing is still a change event on it.
export function syncPicker(select) {
  const picker = select.ownerDocument.getElementById(select.id + '-picker');
  if (!picker) return;
  const rows = [...select.options].map(o => ({key: o.value, text: o.text}));
  syncRows(picker, rows, () => {
    const b = select.ownerDocument.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.onclick = () => {
      if (select.value !== b.row.key) {
        select.value = b.row.key;
        select.dispatchEvent(new Event('change'));
      }
      syncPicker(select);
    };
    return b;
  }, (b, r) => {
    setText(b, r.text);
    b.setAttribute('aria-checked', String(r.key === select.value));
  });
  picker.dataset.empty = String(!rows.length);
}
// Requirement chips, one per cost: "철광 2/3". A short chip also says how
// much is missing, so the state never rests on colour alone. Info chips
// (time) carry no have/need.
export function syncChips(box, chips) {
  syncRows(box, chips.map(c => ({key: c.label, ...c})), () => document.createElement('span'), (s, c) => {
    const info = c.need === undefined, short = !info && c.have < c.need;
    s.className = 'chip' + (info ? ' info' : short ? ' short' : '');
    const unit = c.unit ?? '';
    const n = v => formatNumber(Math.floor(v));
    setText(s, info ? c.label : c.label + ' ' + n(Math.min(c.have, c.need)) + '/' + n(c.need) + unit +
      (short ? ' · ' + n(Math.ceil(c.need - c.have)) + unit + ' 부족' : ''));
  });
}
// A menu row: label, requirement chips, then its buttons.
export function costRow(...buttons) {
  const li = actionRow(...buttons);
  const chips = document.createElement('span');
  chips.className = 'chips';
  li.firstChild.after(chips);
  return li;
}
// An action in one of five states. Ready acts. Short (missing materials or
// energy) and locked (waiting on something else) stay focusable and explain
// themselves on tap; busy and done (or max) are plainly disabled.
export const actionStates = ['ready', 'short', 'locked', 'busy', 'done'];
export function setAction(btn, state, label, reason = '') {
  setText(btn, label);
  const explain = state === 'short' || state === 'locked';
  btn.dataset.state = state;
  btn.disabled = !(state === 'ready' || explain);
  if (explain) btn.setAttribute('aria-disabled', 'true');
  else btn.removeAttribute('aria-disabled');
  btn.dataset.reason = explain ? reason : '';
}
// For click handlers: a short or locked action says why and does nothing.
export function blocked(btn, say) {
  if (btn.getAttribute('aria-disabled') !== 'true') return false;
  say(btn.dataset.reason);
  return true;
}
