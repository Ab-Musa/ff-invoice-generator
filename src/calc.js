export const CURRENCIES = {
  USD: 'US dollar', EUR: 'Euro', GBP: 'British pound', NGN: 'Nigerian naira', INR: 'Indian rupee',
  CAD: 'Canadian dollar', AUD: 'Australian dollar', GHS: 'Ghanaian cedi', KES: 'Kenyan shilling', ZAR: 'South African rand'
};
// The first colour is the default: FutureForge's own blue.
export const COLORS = [['FutureForge blue', '#1b409d'], ['Bright blue', '#3367ee'], ['Navy', '#030e30'], ['Teal', '#0a5f68'], ['Claret', '#990f3d'], ['Black', '#1a1a1a']];
export const INK = '#1a1a1a';
export const TEMPLATES = ['Modern', 'Classic', 'Simple'];
const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) < 4.5; // too pale for white text
};
// Colours for each part of an invoice, on screen and in the PDF. Any accent stays readable.
export function lookOf({ template, accent }) {
  const on = light(accent) ? INK : '#ffffff', text = light(accent) ? INK : accent, modern = template === 'Modern', classic = template === 'Classic';
  return {
    headBg: modern ? accent : '#ffffff', headFg: modern ? on : INK, wordFg: modern ? on : classic ? text : INK, line: classic ? accent : '',
    markBg: modern ? on : accent, markFg: modern ? (on === INK ? '#ffffff' : accent) : on, text
  };
}

export const TERMS = { 0: 'Due on receipt', 7: '7 days', 14: '14 days', 30: '30 days', 60: '60 days', custom: 'Custom date' };

export const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : 0; };

// toPrecision removes binary noise first, so 1.005 rounds to 1.01.
export const round2 = (v) => Math.round(Number((v * 100).toPrecision(13))) / 100;

// How a line is charged. Lines made before this existed have no unit.
export const UNITS = { hours: 'Hours', days: 'Days', fixed: 'Fixed price', '': 'Items' };

export const lineAmount = (item) => round2((item.unit === 'fixed' ? 1 : num(item.qty)) * num(item.rate));

export function quantity(item) {
  if (item.unit === 'fixed') return 'Fixed price';
  const n = num(item.qty);
  return item.unit ? `${n} ${n === 1 ? item.unit.slice(0, -1) : item.unit}` : String(n);
}

// Where a client sends the money: field, label, hint.
export const PAY_FIELDS = [
  ['payBank', 'Bank name', ''], ['payName', 'Account name', ''], ['payNo', 'Account number or IBAN', ''],
  ['paySwift', 'SWIFT or BIC', 'For payments from abroad'], ['payOther', 'Other details', 'Routing number, branch or payment link']
];
// The filled-in payment details as [label, value], ready to print.
export function payLines(inv) {
  const v = (k) => (inv[k] || '').trim();
  return [['Bank', v('payBank')], ['Account name', v('payName')], [/^[a-z]{2}\d{2}/i.test(v('payNo')) ? 'IBAN' : 'Account no.', v('payNo')], ['SWIFT / BIC', v('paySwift')], ['', v('payOther')]].filter(([, value]) => value);
}

export const taxLine = (id) => (id.trim() ? 'Tax ID: ' + id.trim() : '');

export function totals(inv) {
  const subtotal = round2(inv.items.reduce((sum, i) => sum + lineAmount(i), 0));
  const discount = inv.showDiscount ? round2(subtotal * Math.min(100, num(inv.discount)) / 100) : 0;
  const tax = inv.showTax ? round2((subtotal - discount) * num(inv.tax) / 100) : 0;
  return { subtotal, discount, tax, total: round2(subtotal - discount + tax) };
}

export const money = (value, currency) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(value);

// For headlines: no cents when there are none.
export const moneyShort = (value, currency) => { const s = money(value, currency); return value % 1 ? s : s.replace(/\.00$/, ''); };

const pad = (n) => String(n).padStart(2, '0');
export const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parts = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m && m.slice(1).map(Number);
};
export function addDays(iso, days) {
  const p = parts(iso);
  return p ? new Date(Date.UTC(p[0], p[1] - 1, p[2] + Number(days))).toISOString().slice(0, 10) : '';
}
export function longDate(iso, month = 'long') {
  const p = parts(iso);
  return p ? new Date(Date.UTC(p[0], p[1] - 1, p[2])).toLocaleDateString('en-GB', { day: 'numeric', month, year: 'numeric', timeZone: 'UTC' }) : 'not set';
}

export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// 11 Dec, with the year only when it is not obvious.
export const dayMonth = (iso, now = today()) => (Math.abs(daysBetween(now, iso)) > 300 ? longDate(iso, 'short') : longDate(iso, 'short').replace(/ \d{4}$/, ''));

export const statusOf = (inv, now = today()) =>
  inv.status === 'Sent' && inv.due && inv.due < now ? 'Overdue' : inv.status;

// Unpaid invoices in one currency, soonest due first, with what is late.
export function owed(invoices, currency, now = today()) {
  const items = invoices.filter((i) => i.status === 'Sent' && i.currency === currency)
    .map((inv) => ({ inv, total: totals(inv).total, late: statusOf(inv, now) === 'Overdue', days: inv.due ? daysBetween(now, inv.due) : null }))
    .sort((a, b) => (a.inv.due || '9').localeCompare(b.inv.due || '9'));
  const add = (rows) => round2(rows.reduce((sum, r) => sum + r.total, 0));
  return { items, total: add(items), late: add(items.filter((i) => i.late)) };
}

// Keeps the prefix and zero padding of the highest-numbered invoice.
export function nextNumber(invoices) {
  let best = null;
  for (const { no } of invoices) {
    const m = /^(.*?)(\d+)$/.exec((no || '').trim());
    if (m && m[2].length < 16 && (!best || Number(m[2]) > best.n)) best = { prefix: m[1], n: Number(m[2]), width: m[2].length };
  }
  return best ? best.prefix + String(best.n + 1).padStart(best.width, '0') : 'INV-0001';
}

export const LOGO_SIZE = { min: 50, max: 250 };
// Width for a logo of any shape: at 100% it fits a 160 by 56 box.
export const logoWidth = (w, h, size) => Math.round(Math.min(160 / w, 56 / h) * w * size / 100);

// What stops an invoice being ready for a client.
export function problems(inv, invoices = []) {
  const out = [];
  if (!inv.from.trim()) out.push('Add your name or business name');
  if (!inv.to.trim()) out.push('Add the company you are billing');
  if (!inv.no.trim()) out.push('Add an invoice number');
  else if (invoices.some((x) => x.id !== inv.id && x.no.trim() === inv.no.trim())) out.push(`Another invoice is already numbered ${inv.no}`);
  if (!inv.issued) out.push('Add an issue date');
  if (!inv.due) out.push('Add a due date');
  else if (inv.issued && inv.due < inv.issued) out.push('The due date is before the issue date');
  if (!inv.items.some((i) => i.desc.trim() && lineAmount(i) > 0)) out.push('Add at least one line with a description and price');
  return out;
}

export const isBlank = (inv) =>
  inv.status === 'Draft' && !inv.to.trim() && !inv.toEmail.trim() && !inv.toAddr.trim() && !inv.po?.trim() && !inv.toTax?.trim() && !inv.items.some((i) => i.desc.trim() || num(i.rate));
