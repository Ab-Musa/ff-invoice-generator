export const CURRENCIES = {
  USD: 'US dollar', EUR: 'Euro', GBP: 'British pound', NGN: 'Nigerian naira', INR: 'Indian rupee',
  CAD: 'Canadian dollar', AUD: 'Australian dollar', GHS: 'Ghanaian cedi', KES: 'Kenyan shilling', ZAR: 'South African rand'
};
export const COLORS = [['Blue', '#1f56e0'], ['Teal', '#0f766e'], ['Plum', '#86198f'], ['Red', '#b91c1c'], ['Black', '#18181b']];
export const TEMPLATES = ['Modern', 'Classic', 'Simple'];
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

export const statusOf = (inv, now = today()) =>
  inv.status === 'Sent' && inv.due && inv.due < now ? 'Overdue' : inv.status;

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
