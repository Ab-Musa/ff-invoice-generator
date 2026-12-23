import { useState } from 'react';
import { addDays, CURRENCIES, lineAmount, lookOf, money, PAY_FIELDS, payLines, problems, statusOf, TEMPLATES, TERMS, today, totals, UNITS } from './calc.js';
import { LogoPicker } from './logo.jsx';
import { savePdf, Send } from './Mail.jsx';
import { FittedPaper } from './Paper.jsx';
import { newItem, uid } from './store.js';
import { Area, Colours, Confirm, Options } from './ui.jsx';

const DEFAULT_KEYS = ['from', 'fromAddr', 'fromTax', 'logo', 'logoSize', 'template', 'accent', 'currency', 'terms', 'tax', 'notes', ...PAY_FIELDS.map(([k]) => k)];
const TABS = [['client', 'Client'], ['work', 'Work'], ['pay', 'Payment'], ['style', 'Style']];
// Filling in one of these also shows it on the invoice; emptying it hides it.
const SHOWN = { discount: 'showDiscount', tax: 'showTax', notes: 'showNotes' };
const visible = (inv, k) => (inv[SHOWN[k]] ? inv[k] : '');

export default function Editor({ inv, db, setDb, patch, duplicate, remove, failed }) {
  const [tab, setTab] = useState(inv.to.trim() ? 'work' : 'client');
  const [seeing, setSeeing] = useState(false); // small screens show the form or the invoice
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [todo, setTodo] = useState([]);
  const [dialog, setDialog] = useState('');
  const [mine, setMine] = useState(!inv.from.trim());
  const state = statusOf(inv), cash = (v) => money(v, inv.currency);

  const edit = (o) => { setNote(''); setTodo([]); patch(o); };
  const field = (k) => ({ id: k, className: 'field', value: inv[k], onChange: (e) => edit({ [k]: e.target.value }) });
  const shown = (k) => ({ id: k, className: 'field', value: visible(inv, k), onChange: (e) => edit({ [k]: e.target.value, [SHOWN[k]]: e.target.value !== '' }) });
  const itemField = (it, k) => ({
    className: 'field', value: it[k],
    onChange: (e) => { const v = e.target.value; edit((i) => ({ items: i.items.map((x) => (x.id === it.id ? { ...x, [k]: v } : x)) })); }
  });
  const save = (o) => setDb((d) => ({ ...d, settings: { ...d.settings, ...o } }));

  // A logo added here is the brand logo, so new invoices get it too.
  const setLogo = (logo) => { edit({ logo }); save({ logo, logoSize: inv.logoSize }); };
  const setLogoSize = (logoSize) => { edit({ logoSize }); if (inv.logo === db.settings.logo) save({ logoSize }); };

  const ready = () => { const p = problems(inv, db.invoices); setTodo(p); if (p.length) { setSeeing(false); if (!inv.from.trim()) { setTab('client'); setMine(true); } scrollTo(0, 0); } return !p.length; };
  async function pdf() {
    if (busy || !ready()) return false;
    setBusy(true); setNote('Making the PDF');
    try { await savePdf(inv); setNote('PDF downloaded'); return true; }
    catch (e) { console.error(e); setNote('The PDF could not be made. Please try again.'); return false; }
    finally { setBusy(false); }
  }

  const client = db.clients.find((c) => c.name === inv.to.trim() && c.email === inv.toEmail && c.address === inv.toAddr && c.taxId === inv.toTax);
  const pickClient = (id) => {
    const c = db.clients.find((x) => x.id === id);
    edit(c ? { to: c.name, toEmail: c.email, toAddr: c.address, toTax: c.taxId } : { to: '', toEmail: '', toAddr: '', toTax: '' });
  };
  const saveClient = () => {
    const name = inv.to.trim(), o = { name, email: inv.toEmail, address: inv.toAddr, taxId: inv.toTax };
    setDb((d) => ({ ...d, clients: d.clients.some((c) => c.name === name) ? d.clients.map((c) => (c.name === name ? { ...c, ...o } : c)) : [...d.clients, { id: uid(), ...o }] }));
    setNote('Client saved');
  };
  const defaults = Object.fromEntries(DEFAULT_KEYS.map((k) => [k, k === 'terms' && inv.terms === 'custom' ? db.settings.terms : SHOWN[k] ? visible(inv, k) : inv[k]]));
  const isDefault = DEFAULT_KEYS.every((k) => defaults[k] === db.settings[k]);

  return (
    <div className={'editor' + (seeing ? ' seeing' : '')}>
      <header>
        <a className="link" href="#/"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 2 4 8l6 6" /></svg>Invoices</a>
        <div className="title"><h1>{inv.no || 'New invoice'}</h1><span role="status">{note || `${state === 'Overdue' ? 'Late' : state}${failed ? ', not saved' : ', saved'}`}</span></div>
        <div className="glance"><span>{inv.to.trim() || 'New invoice'}</span><strong>{cash(totals(inv).total)}</strong></div>
        <div className="acts">
          <button className="btn small-only" onClick={() => { setSeeing(!seeing); scrollTo(0, 0); }}>{seeing ? 'Back to editing' : 'See invoice'}</button>
          <button className="btn wide-only" disabled={busy} onClick={pdf}>Download PDF</button>
          <button className="btn primary" disabled={busy} onClick={() => ready() && setDialog('send')}>Send invoice</button>
        </div>
      </header>
      {todo.length > 0 && <div className="alert" role="alert">Before this can go out: {todo.join('. ')}.</div>}
      <main>
        <section className="panel" aria-label="Invoice details">
          <div className="tabs" role="group" aria-label="Invoice sections">{TABS.map(([k, n]) => <button key={k} aria-pressed={k === tab} onClick={() => setTab(k)}>{n}</button>)}</div>

          {tab === 'client' && <div className="fields">
            {db.clients.length > 0 && <label>Saved client<select className="field" id="client" value={client?.id || ''} onChange={(e) => pickClient(e.target.value)}><option value="">New client</option>{db.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
            <label>Company name<input {...field('to')} /></label>
            <label>Billing email<input type="email" {...field('toEmail')} /></label>
            <label>Address<Area min={2} {...field('toAddr')} /></label>
            <div className="cols"><label>Their tax or VAT ID<input placeholder="Optional" {...field('toTax')} /></label><label>PO number<input placeholder="Optional" {...field('po')} /></label></div>
            {!client && inv.to.trim() && <button className="link" onClick={saveClient}>Save {inv.to.trim()} for next time</button>}
            <div className="cols"><label>Invoice number<input {...field('no')} /></label><label>Currency<select {...field('currency')}><Options map={CURRENCIES} /></select></label></div>
            <div className="cols">
              <label>Issued<input type="date" {...field('issued')} onChange={(e) => { const v = e.target.value; edit((i) => (i.terms === 'custom' ? { issued: v } : { issued: v, due: addDays(v, i.terms) })); }} /></label>
              <label>Payment terms<select {...field('terms')} onChange={(e) => { const v = e.target.value; edit((i) => (v === 'custom' ? { terms: v } : { terms: v, due: addDays(i.issued, v) })); }}><Options map={TERMS} /></select></label>
              {inv.terms === 'custom' && <label>Due<input type="date" {...field('due')} /></label>}
            </div>
            <details open={mine} onToggle={(e) => setMine(e.target.open)}>
              <summary>Your details on this invoice</summary>
              <div className="fields">
                <label>Your name or business name<input {...field('from')} /></label>
                <label>Address and contact details<Area min={3} {...field('fromAddr')} /></label>
                <label>Your tax or VAT ID<input placeholder="Optional" {...field('fromTax')} /></label>
                {inv.from.trim() && !db.settings.from.trim() && <button className="link" onClick={() => { save({ from: inv.from, fromAddr: inv.fromAddr, fromTax: inv.fromTax }); setNote('Saved for new invoices'); }}>Use these on every new invoice</button>}
              </div>
            </details>
          </div>}

          {tab === 'work' && <div className="fields">
            {inv.items.map((it) => <div className="line" key={it.id}>
              <div className="desc"><label>Description<Area placeholder="What did you build?" {...itemField(it, 'desc')} /></label>
                <button className="x" aria-label={`Remove ${it.desc || 'line'}`} onClick={() => edit((i) => ({ items: i.items.filter((x) => x.id !== it.id) }))}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2"><path d="M2 2l12 12M14 2 2 14" /></svg></button></div>
              <div className="calc">
                <label>Charged by<select {...itemField(it, 'unit')}><Options map={UNITS} /></select></label>
                <label>Quantity<input type="number" min="0" step="any" {...itemField(it, 'qty')} {...(it.unit === 'fixed' && { value: '1', disabled: true })} /></label>
                <label>Price<input type="number" min="0" step="any" {...itemField(it, 'rate')} /></label>
                <strong>{cash(lineAmount(it))}</strong>
              </div>
            </div>)}
            <button className="btn" onClick={() => edit((i) => ({ items: [...i.items, newItem(i.items.at(-1)?.unit)] }))}>Add a line</button>
            <div className="cols"><label>Discount %<input type="number" min="0" max="100" step="any" placeholder="None" {...shown('discount')} /></label><label>Tax %<input type="number" min="0" step="any" placeholder="None" {...shown('tax')} /></label></div>
          </div>}

          {tab === 'pay' && <div className="fields">
            <p>{payLines(db.settings).length ? <>New invoices get these from <a href="#/settings">your settings</a>. Changes here only affect this invoice.</> : <>Save these in <a href="#/settings">your settings</a> to have them on every new invoice.</>}</p>
            {!payLines(inv).length && payLines(db.settings).length > 0 && <button className="btn" onClick={() => edit(Object.fromEntries(PAY_FIELDS.map(([k]) => [k, db.settings[k]])))}>Use my saved payment information</button>}
            <div className="cols">{PAY_FIELDS.slice(0, 4).map(([k, label]) => <label key={k}>{label}<input autoComplete="off" {...field(k)} /></label>)}</div>
            <label>{PAY_FIELDS[4][1]}<Area min={2} placeholder={PAY_FIELDS[4][2]} {...field('payOther')} /></label>
            <label>Notes<Area min={3} placeholder="Payment terms or a thank you" {...shown('notes')} /></label>
          </div>}

          {tab === 'style' && <div className="fields">
            <fieldset><legend>Template</legend><div className="templates">{TEMPLATES.map((n) => {
              const k = lookOf({ template: n, accent: inv.accent });
              return <button key={n} aria-pressed={n === inv.template} onClick={() => edit({ template: n })}><span className="thumb" aria-hidden="true"><b style={{ background: k.headBg, color: k.wordFg, borderBottom: k.line && `3px solid ${k.line}` }}>Invoice</b><i /><i /><i /></span>{n}</button>;
            })}</div></fieldset>
            <Colours label="Colour" value={inv.accent} onPick={(accent) => edit({ accent })} />
            <fieldset><legend>Logo</legend>
              <LogoPicker id="invoice-logo" logo={inv.logo} size={inv.logoSize} onSize={setLogoSize} onBrand={db.settings.logo && (() => edit({ logo: db.settings.logo, logoSize: db.settings.logoSize }))} onLogo={setLogo} onRemove={() => edit({ logo: '' })} removeLabel="Remove from this invoice" />
            </fieldset>
            {!isDefault && inv.from.trim() && <button className="link" onClick={() => { save(defaults); setNote('New invoices will start like this one'); }}>Start new invoices like this one</button>}
          </div>}

          <div className="more">
            {inv.status === 'Draft' ? <button className="link" onClick={() => ready() && patch({ status: 'Sent' })}>Mark as sent</button>
              : <button className="link" onClick={() => patch(inv.status === 'Paid' ? { status: 'Sent', paidOn: '' } : { status: 'Paid', paidOn: today() })}>{inv.status === 'Paid' ? 'Mark as unpaid' : 'Mark as paid'}</button>}
            <button className="link small-only" disabled={busy} onClick={pdf}>Download PDF</button>
            <button className="link" onClick={() => duplicate(inv)}>Duplicate</button>
            <button className="link red" onClick={() => setDialog('delete')}>Delete</button>
          </div>
        </section>
        <section className="desk" aria-label="Your invoice"><FittedPaper inv={inv} /></section>
      </main>
      {dialog === 'delete' && <Confirm title={`Delete ${inv.no || 'this invoice'}?`} text="This can't be undone." action="Delete invoice" onClose={() => setDialog('')} onYes={() => remove(inv.id)} />}
      {dialog === 'send' && <Send inv={inv} pdf={pdf} onClose={() => setDialog('')} onSent={() => { if (inv.status === 'Draft') patch({ status: 'Sent' }); setDialog(''); setNote('Marked as sent'); }} />}
    </div>
  );
}
