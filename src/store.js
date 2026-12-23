import { useEffect, useState } from 'react';
import { addDays, COLORS, CURRENCIES, LOGO_SIZE, nextNumber, PAY_FIELDS, TEMPLATES, TERMS, today, UNITS } from './calc.js';

export const KEY = 'invoice-generator:v1';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

const PAY_KEYS = PAY_FIELDS.map(([k]) => k);
const OLD_BLUE = '#1f56e0'; // the default before the redesign
const DEFAULTS = { from: '', fromAddr: '', fromTax: '', logo: '', logoSize: 100, template: 'Modern', accent: COLORS[0][1], currency: 'USD', terms: '30', tax: '', notes: '', ...Object.fromEntries(PAY_KEYS.map((k) => [k, ''])) };
export const emptyDb = () => ({ v: 1, settings: { ...DEFAULTS }, clients: [], invoices: [] });

const str = (v, fallback = '') => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : fallback);
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const look = (s) => ({
  from: str(s.from), fromAddr: str(s.fromAddr), fromTax: str(s.fromTax),
  logo: /^data:image\/(png|jpeg);base64,/.test(s.logo) ? s.logo : '',
  logoSize: Math.min(LOGO_SIZE.max, Math.max(LOGO_SIZE.min, Number(s.logoSize) || 100)),
  template: oneOf(s.template, TEMPLATES, 'Modern'),
  accent: /^#[0-9a-f]{6}$/i.test(s.accent) ? s.accent : COLORS[0][1],
  currency: oneOf(s.currency, Object.keys(CURRENCIES), 'USD'),
  terms: oneOf(str(s.terms), Object.keys(TERMS), '30'),
  tax: str(s.tax), notes: str(s.notes), ...Object.fromEntries(PAY_KEYS.map((k) => [k, str(s[k])]))
});
// Ids also name records in the account, which rules some characters out.
const goodId = (id) => /^[\w-]{1,64}$/.test(id) && !/^__.*__$/.test(id);
const uniqueIds = (rows) => {
  const seen = new Set();
  return rows.map((r) => { const id = goodId(r.id) && !seen.has(r.id) ? r.id : uid(); seen.add(id); return { ...r, id }; });
};

export const cleanSettings = (raw) => {
  const s = look(raw || {});
  return s.accent === OLD_BLUE ? { ...s, accent: COLORS[0][1] } : s;
};
export const cleanClient = (c) => ({ id: str(c.id), name: str(c.name), email: str(c.email), address: str(c.address), taxId: str(c.taxId) });
export const cleanInvoice = (i) => ({
  ...look(i), id: str(i.id), no: str(i.no), po: str(i.po), status: oneOf(i.status, ['Draft', 'Sent', 'Paid'], 'Draft'),
  issued: date(i.issued), due: date(i.due), paidOn: date(i.paidOn), to: str(i.to), toEmail: str(i.toEmail), toAddr: str(i.toAddr), toTax: str(i.toTax),
  discount: str(i.discount), showDiscount: !!i.showDiscount, showTax: !!i.showTax, showNotes: !!i.showNotes,
  items: uniqueIds(list(i.items).map((x) => ({ id: str(x.id), desc: str(x.desc), unit: oneOf(x.unit, Object.keys(UNITS), ''), qty: str(x.qty), rate: str(x.rate) })))
});

// Saved data and backup files both pass through here, so odd files can't break the app.
export function clean(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.invoices)) throw new Error('This is not an invoice backup file.');
  return {
    v: 1,
    settings: cleanSettings(raw.settings),
    clients: uniqueIds(list(raw.clients).map(cleanClient)),
    invoices: uniqueIds(list(raw.invoices).map(cleanInvoice))
  };
}

export const newItem = (unit = 'hours') => ({ id: uid(), desc: '', unit, qty: '1', rate: '' });

export function newInvoice(db) {
  const s = db.settings, issued = today();
  return {
    ...s, id: uid(), no: nextNumber(db.invoices), po: '', status: 'Draft', issued,
    due: addDays(issued, s.terms === 'custom' ? 30 : s.terms), paidOn: '', to: '', toEmail: '', toAddr: '', toTax: '',
    discount: '', showDiscount: false, showTax: !!s.tax, showNotes: true, items: [newItem()]
  };
}

export function copyInvoice(db, inv) {
  const issued = today();
  return {
    ...inv, id: uid(), no: nextNumber(db.invoices), status: 'Draft', issued, paidOn: '',
    due: addDays(issued, inv.terms === 'custom' ? 30 : inv.terms), items: inv.items.map((i) => ({ ...i, id: uid() }))
  };
}

export function sampleDb() {
  const db = emptyDb();
  db.settings = { ...db.settings, from: 'Sam Carter', fromAddr: 'Freelance software developer\n14 Quay Street, Bristol BS1 4RD\nsam@carter.example', fromTax: 'GB 123 4567 89', payBank: 'Example Bank', payName: 'Sam Carter', payNo: '0123 4567 8901', paySwift: 'EXMPGB2L', tax: '7.5', notes: 'Please quote the invoice number when you pay.\nThank you for your business.' };
  db.clients = [
    ['Northgate Software Ltd', 'accounts@northgate.example', '82 Mill Road\nCambridge CB1 2AS'],
    ['Harlow Health', 'billing@harlow.example', '5 Station Parade\nLeeds LS1 4DT'],
    ['Fenwick Logistics', 'accounts@fenwick.example', 'Unit 3, Dock Lane\nHull HU1 2PQ']
  ].map(([name, email, address], i) => ({ id: uid(), name, email, address, taxId: i ? '' : 'GB 987 6543 21' }));
  const make = (client, ago, status, items, extra) => {
    const c = db.clients[client], issued = addDays(today(), -ago);
    db.invoices.push({
      ...newInvoice(db), issued, due: addDays(issued, 30), paidOn: status === 'Paid' ? addDays(issued, 21) : '', status, to: c.name, toEmail: c.email, toAddr: c.address, toTax: c.taxId,
      items: items.map(([desc, unit, qty, rate]) => ({ id: uid(), desc, unit, qty, rate })), showTax: false, ...extra
    });
  };
  make(1, 74, 'Paid', [['Website speed fixes', 'fixed', '1', '1250']]);
  make(0, 55, 'Paid', [['Bug fixing', 'days', '5', '290']]);
  make(2, 40, 'Sent', [['Booking system, first milestone', 'fixed', '1', '2650']]);
  make(1, 7, 'Sent', [['API integration', 'days', '4', '460']]);
  make(0, 18, 'Sent', [['Reporting dashboard', 'fixed', '1', '3200']]);
  make(0, 0, 'Draft', [['Customer portal', 'fixed', '1', '2400'], ['Extra features', 'days', '6', '320'], ['Support', 'hours', '4.5', '80']], { showTax: true, showDiscount: true, discount: '5', po: 'PO-20418' });
  return db;
}

function load() {
  const raw = localStorage.getItem(KEY);
  return raw ? clean(JSON.parse(raw)) : emptyDb();
}

// Invoices made in this browser before logging in, if there are any.
export function readLocal() {
  try { const db = load(); return db.invoices.length || db.clients.length ? db : null; } catch { return null; }
}

export function useDb() {
  const [boot] = useState(() => {
    try { return { db: load(), error: '' }; }
    catch { return { db: emptyDb(), error: 'Your saved invoices could not be read. Nothing has been overwritten yet. Restore a backup in Settings, or making a change will start fresh.' }; }
  });
  const [db, setDb] = useState(boot.db);
  const [error, setError] = useState(boot.error);
  useEffect(() => {
    if (db === boot.db) return;
    try { localStorage.setItem(KEY, JSON.stringify(db)); setError(''); }
    catch { setError('Your changes are not being saved: browser storage is full or blocked. Download a backup in Settings now.'); }
  }, [db]);
  useEffect(() => {
    // Another tab changed the data: show it here too, so tabs don't overwrite each other.
    const sync = (e) => { if (e.key === KEY && e.newValue) try { setDb(clean(JSON.parse(e.newValue))); } catch { /* keep what we have */ } };
    addEventListener('storage', sync);
    return () => removeEventListener('storage', sync);
  }, []);
  return { db, setDb, error };
}
