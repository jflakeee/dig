import test from 'node:test';
import assert from 'node:assert/strict';
import { syncRows, setText } from '../next/rows.js';

// A minimal element: children, dataset, text, insertBefore and remove.
class Node {
  constructor() { this.children = []; this.dataset = {}; this.textContent = ''; this.parent = null; }
  get lastElementChild() { return this.children.at(-1) ?? null; }
  insertBefore(n, ref) {
    if (n.parent) n.remove();
    const i = ref ? this.children.indexOf(ref) : -1;
    this.children.splice(i < 0 ? this.children.length : i, 0, n);
    n.parent = this;
    n.moves = (n.moves ?? 0) + 1;
  }
  remove() { this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; }
}
const make = () => new Node();
const update = (n, r) => setText(n, r.text);

test('rows keep their elements across refreshes and only text changes', () => {
  const list = new Node();
  syncRows(list, [{key: 'a', text: 'A 10초'}, {key: 'b', text: 'B'}], make, update);
  const [a, b] = list.children;
  syncRows(list, [{key: 'a', text: 'A 9초'}, {key: 'b', text: 'B'}], make, update);
  assert.equal(list.children[0], a);
  assert.equal(list.children[1], b);
  assert.equal(a.textContent, 'A 9초');
  assert.equal(a.moves, 1);
  assert.equal(a.row.text, 'A 9초');
});

test('new keys are made, gone keys removed, order follows the rows', () => {
  const list = new Node();
  syncRows(list, [{key: 1, text: 'x'}, {key: 2, text: 'y'}, {key: 3, text: 'z'}], make, update);
  const [one, , three] = list.children;
  syncRows(list, [{key: 3, text: 'z'}, {key: 4, text: 'w'}, {key: 1, text: 'x'}], make, update);
  assert.deepEqual(list.children.map(n => n.dataset.key), ['3', '4', '1']);
  assert.equal(list.children[0], three);
  assert.equal(list.children[2], one);
  syncRows(list, [], make, update);
  assert.equal(list.children.length, 0);
});

test('an unchanged list moves nothing', () => {
  const list = new Node();
  const rows = [{key: 'a', text: '1'}, {key: 'b', text: '2'}];
  syncRows(list, rows, make, update);
  syncRows(list, rows, make, update);
  assert.ok(list.children.every(n => n.moves === 1));
});
