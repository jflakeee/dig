// In-place list updates for the menu. The game refreshes the menu many times
// a second; rebuilding rows each time threw away the button under a finger,
// keyboard focus and a screen reader's place. Here a row keeps its element
// for as long as its key lives: only text and attributes change, and an
// element moves only when the order really changes. Handlers read the row's
// current data from `node.row`, never from a value captured when made.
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
}
