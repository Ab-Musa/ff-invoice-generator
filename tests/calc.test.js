import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, dayMonth, lookOf, moneyShort, owed, payLines, logoWidth, quantity, addDays, isBlank, nextNumber, problems, round2, statusOf, today, totals } from '../src/calc.js';
import { clean, copyInvoice, emptyDb, newInvoice, sampleDb } from '../src/store.js';

const inv = (o) => ({ ...newInvoice(emptyDb()), ...o });

test('totals apply discount before tax', () => {
  const t = totals(inv({ showDiscount: true, discount: '5', showTax: true, tax: '7.5', items: [{ qty: '1', rate: '2400' }, { qty: '6', rate: '320' }, { qty: '4.5', rate: '80' }] }));
  assert.deepEqual(t, { subtotal: 4680, discount: 234, tax: 333.45, total: 4779.45 });
});
test('hidden discount and tax do not count, and discount stops at 100%', () => {
  const items = [{ qty: '2', rate: '10' }];
  assert.equal(totals(inv({ items, discount: '50', tax: '20', showDiscount: false, showTax: false })).total, 20);
  assert.equal(totals(inv({ items, discount: '150', showDiscount: true, showTax: false })).total, 0);
});
test('rounding and bad numbers', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(totals(inv({ items: [{ qty: '', rate: '5' }, { qty: '-2', rate: '5' }, { qty: 'x', rate: '1' }] })).total, 0);
});
test('dates cross months, years and leap days', () => {
  assert.equal(addDays('2026-12-22', 30), '2027-01-21');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('', 30), '');
  assert.equal(today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});
test('only sent invoices past their due date are overdue', () => {
  const at = (status, due) => statusOf({ status, due }, '2026-12-22');
  assert.equal(at('Sent', '2026-12-21'), 'Overdue');
  assert.equal(at('Sent', '2026-12-22'), 'Sent');
  assert.equal(at('Paid', '2026-01-01'), 'Paid');
  assert.equal(at('Draft', '2026-01-01'), 'Draft');
});
test('invoice numbers continue from the highest', () => {
  assert.equal(nextNumber([]), 'INV-0001');
  assert.equal(nextNumber([{ no: 'INV-0009' }, { no: 'INV-0003' }]), 'INV-0010');
  assert.equal(nextNumber([{ no: '2026/99' }]), '2026/100');
});
test('problems cover missing details and repeated numbers', () => {
  const ok = inv({ from: 'Me', to: 'You', items: [{ desc: 'Work', qty: '1', rate: '5' }] });
  assert.deepEqual(problems(ok, [ok]), []);
  assert.equal(problems(ok, [ok, { ...ok, id: 'other' }]).length, 1);
  assert.equal(problems({ ...ok, due: '2000-01-01' }).length, 1);
  assert.ok(problems(inv({})).length >= 3);
  assert.ok(isBlank(inv({})) && !isBlank(ok));
});
test('a backup survives a round trip', () => {
  const db = sampleDb();
  assert.deepEqual(clean(JSON.parse(JSON.stringify(db))), db);
});
test('damaged backups are rejected or repaired', () => {
  assert.throws(() => clean({ hello: 1 }));
  assert.throws(() => clean(null));
  const db = clean({ invoices: [{ id: 'a', accent: 'red;x', logo: 'https://x.test/a.png', currency: 'ZZZ', items: null }, { id: 'a' }] });
  assert.equal(db.invoices[0].accent, '#1b409d');
  assert.equal(db.invoices[0].logo, '');
  assert.equal(db.invoices[0].currency, 'USD');
  assert.notEqual(db.invoices[0].id, db.invoices[1].id);
});
test('logos keep their shape, and odd sizes are repaired', () => {
  assert.equal(logoWidth(1600, 400, 100), 160);
  assert.equal(logoWidth(1600, 400, 250), 400);
  assert.equal(logoWidth(500, 500, 100), 56);
  const size = (logoSize) => clean({ invoices: [], settings: { logoSize } }).settings.logoSize;
  assert.deepEqual([undefined, 'x', 9999, 1, 150].map(size), [100, 100, 250, 50, 150]);
});
test('hours, days and fixed prices', () => {
  assert.equal(totals(inv({ items: [{ unit: 'hours', qty: '4.5', rate: '80' }, { unit: 'days', qty: '2', rate: '300' }, { unit: 'fixed', qty: '9', rate: '1000' }] })).subtotal, 1960);
  assert.deepEqual([['hours', '1'], ['days', '2.5'], ['fixed', '3'], ['', '3']].map(([unit, qty]) => quantity({ unit, qty })), ['1 hour', '2.5 days', 'Fixed price', '3']);
});
test('older invoices and clients gain the newer fields without changing totals', () => {
  const db = clean({ clients: [{ id: 'c', name: 'Old' }], invoices: [{ id: 'a', items: [{ id: 'x', desc: 'Work', qty: '3', rate: '10' }] }] });
  const i = db.invoices[0];
  assert.deepEqual([i.po, i.toTax, i.fromTax, i.items[0].unit, db.clients[0].taxId], ['', '', '', '', '']);
  assert.equal(totals(i).total, 30);
});
test('payment information prints only what is filled in', () => {
  assert.deepEqual(payLines(inv({})), []);
  assert.deepEqual(payLines(inv({ payNo: ' GB29 NWBK 6016 ', payOther: 'Branch 4' })), [['IBAN', 'GB29 NWBK 6016'], ['', 'Branch 4']]);
  const db = clean({ invoices: [{ id: 'a' }], settings: { payBank: 'My Bank', payNo: 12345 } });
  assert.equal(newInvoice(db).payBank, 'My Bank');
  assert.deepEqual(payLines(newInvoice(db)), [['Bank', 'My Bank'], ['Account no.', '12345']]);
  assert.deepEqual(payLines(db.invoices[0]), []);
});
test('a copy is a new draft', () => {
  const db = sampleDb(), c = copyInvoice(db, db.invoices[0]);
  assert.equal(c.status, 'Draft');
  assert.equal(c.no, 'INV-0007');
  assert.equal(c.issued, today());
});
test('what is owed: late first, one currency at a time', () => {
  const at = (o, rate) => inv({ status: 'Sent', items: [{ unit: 'fixed', qty: '1', rate }], ...o });
  const r = owed([at({ due: '2027-01-04' }, '3200'), at({ due: '2026-12-11' }, '1840.5'), at({ due: '2026-12-23', currency: 'EUR' }, '9'), at({ due: '2026-12-23' }, '10'), at({ status: 'Paid' }, '7'), at({ status: 'Draft' }, '7')], 'USD', '2026-12-23');
  assert.deepEqual([r.total, r.late], [5050.5, 1840.5]);
  assert.deepEqual(r.items.map((i) => [i.days, i.late]), [[-12, true], [0, false], [12, false]]);
  assert.deepEqual(owed([at({ due: '' }, '5')], 'USD').items.map((i) => [i.days, i.late]), [[null, false]]);
});
test('headline money and short dates', () => {
  assert.deepEqual([moneyShort(8350, 'USD'), moneyShort(8350.5, 'USD')], ['$8,350', '$8,350.50']);
  assert.deepEqual([dayMonth('2027-01-04', '2026-12-23'), dayMonth('2025-01-04', '2026-12-23')], ['4 Jan', '4 Jan 2025']);
});
test('pale colours get dark text', () => {
  assert.deepEqual([lookOf({ template: 'Modern', accent: '#ffca09' }).headFg, lookOf({ template: 'Classic', accent: '#ffca09' }).text], ['#1a1a1a', '#1a1a1a']);
  for (const [, accent] of COLORS) assert.equal(lookOf({ template: 'Modern', accent }).headFg, '#ffffff');
});
test('the new default colour reaches settings but not invoices already made', () => {
  const db = clean({ settings: { accent: '#1f56e0' }, invoices: [{ id: 'a', accent: '#1f56e0' }] });
  assert.deepEqual([db.settings.accent, db.invoices[0].accent, emptyDb().settings.accent], ['#1b409d', '#1f56e0', '#1b409d']);
  assert.equal(clean({ settings: { accent: '#b91c1c' }, invoices: [] }).settings.accent, '#b91c1c');
});
