import test from 'node:test';
import assert from 'node:assert/strict';
import { addLocal, changes, chunks, createSync, stable } from '../src/sync.js';
import { emptyDb, newInvoice, sampleDb } from '../src/store.js';

const pause = (ms = 15) => new Promise((r) => setTimeout(r, ms));
// A tiny stand-in for the account: echoes saves to every device, like Firestore.
function cloud() {
  const docs = new Map(), devices = new Set();
  const c = {
    docs, fail: false, commits: 0,
    async commit(ops) {
      c.commits++;
      await pause(2);
      if (c.fail) throw new Error('denied');
      for (const { path, value } of ops) if (value) docs.set(path, structuredClone(value)); else docs.delete(path);
      for (const d of devices) d(ops.map((o) => ({ path: o.path, value: o.value && JSON.parse(stable(o.value)) })), true);
    },
    watch(fn) { devices.add(fn); queueMicrotask(() => fn([...docs].map(([path, value]) => ({ path, value })), true)); return () => devices.delete(fn); }
  };
  return c;
}
async function device(c) {
  const d = { db: emptyDb(), errors: 0 };
  d.sync = createSync(c, { wait: 3, onDb: (x) => { d.db = x; }, onReady: () => { d.ready = true; }, onError: () => { d.errors++; } });
  await pause(5);
  return d;
}
const named = (db, to) => ({ ...newInvoice(db), to });
const patch = (id, o) => (db) => ({ ...db, invoices: db.invoices.map((i) => (i.id === id ? { ...i, ...o } : i)) });

test('invoices appear on a second device, and nothing is sent back needlessly', async () => {
  const c = cloud(), a = await device(c);
  a.sync.set(sampleDb()); await pause(30);
  const sent = c.commits, b = await device(c); await pause(20);
  assert.equal(b.db.invoices.length, 5);
  assert.equal(stable(b.db.settings), stable(a.db.settings));
  assert.equal(c.commits, sent);
});
test('opening an empty device never changes the account', async () => {
  const c = cloud(), a = await device(c);
  await pause(20);
  assert.equal(c.commits, 0);
  a.sync.set((d) => ({ ...d, invoices: [newInvoice(d)] })); await pause(20);
  assert.equal(c.commits, 0, 'an untouched new invoice is not saved');
});
test('edits, deletes and different invoices edited at once all merge', async () => {
  const c = cloud(), a = await device(c), b = await device(c);
  const one = named(a.db, 'One'), two = named(a.db, 'Two');
  a.sync.set((d) => ({ ...d, invoices: [one, two] })); await pause(25);
  a.sync.set(patch(one.id, { notes: 'from a' })); b.sync.set(patch(two.id, { notes: 'from b' })); await pause(40);
  for (const d of [a, b]) assert.deepEqual(d.db.invoices.map((i) => i.notes), ['from a', 'from b']);
  a.sync.set((d) => ({ ...d, invoices: d.invoices.filter((i) => i.id !== one.id) })); await pause(30);
  assert.equal(b.db.invoices.length, 1);
  assert.ok(!c.docs.has('invoices/' + one.id));
});
test('typing during a save is not undone', async () => {
  const c = cloud(), a = await device(c), inv = named(a.db, 'A');
  a.sync.set((d) => ({ ...d, invoices: [inv] }));
  for (const to of ['Ab', 'Abc', 'Abcd', 'Abcde', 'Abcdef']) { await pause(4); a.sync.set(patch(inv.id, { to })); assert.equal(a.db.invoices[0].to, to); }
  await pause(40);
  assert.equal(a.db.invoices[0].to, 'Abcdef');
  assert.equal(c.docs.get('invoices/' + inv.id).to, 'Abcdef');
  assert.equal(a.sync.pending(), false);
});
test('a failed save is reported, kept and sent with the next change', async () => {
  const c = cloud(), a = await device(c), inv = named(a.db, 'Keep me');
  c.fail = true; a.sync.set((d) => ({ ...d, invoices: [inv] })); await pause(25);
  assert.equal(a.errors, 1); assert.ok(a.sync.pending()); assert.equal(a.db.invoices.length, 1);
  c.fail = false; await a.sync.flush();
  assert.equal(c.docs.size, 1); assert.equal(a.sync.pending(), false);
});
test('big restores are split and lose nothing', () => {
  const db = emptyDb();
  db.invoices = Array.from({ length: 950 }, (_, k) => ({ ...named(db, 'C' + k), id: 'i' + k }));
  const ops = changes(db, new Map());
  assert.deepEqual(chunks(ops).map((x) => x.length), [400, 400, 151]);
  assert.equal(chunks(ops, 400, 5000).flat().length, ops.length);
});
test('older local invoices join an account without replacing its settings', () => {
  const mine = emptyDb(), local = sampleDb();
  assert.equal(addLocal(mine, local).settings.from, 'Marlow Design Studio');
  mine.settings.from = 'Me'; mine.invoices = [local.invoices[0]];
  const out = addLocal(mine, local);
  assert.equal(out.settings.from, 'Me');
  assert.equal(out.invoices.length, 5);
});
