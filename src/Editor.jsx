import { useState } from 'react';
import { addDays, COLORS, CURRENCIES, lineAmount, longDate, money, PAY_FIELDS, payLines, problems, quantity, statusOf, taxLine, TEMPLATES, TERMS, totals, UNITS } from './calc.js';
import { LogoPicker, SizedLogo } from './logo.jsx';
import { newItem, uid } from './store.js';
import { Area, Confirm, Dialog, Options, saveBlob } from './ui.jsx';

const DEFAULT_KEYS = ['from', 'fromAddr', 'fromTax', 'logo', 'logoSize', 'template', 'accent', 'currency', 'terms', 'tax', 'notes', ...PAY_FIELDS.map(([k]) => k)];
const X = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg>;

export default function Editor({ inv, db, setDb, patch, duplicate, remove }) {
  const [preview, setPreview] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [todo, setTodo] = useState([]);
  const [dialog, setDialog] = useState('');
  const t = totals(inv), state = statusOf(inv), cash = (v) => money(v, inv.currency);

  const edit = (o) => { setNote(''); setTodo([]); patch(o); };
  const field = (k) => ({ id: k, value: inv[k], readOnly: preview, onChange: (e) => edit({ [k]: e.target.value }) });
  const itemField = (it, k) => ({
    value: it[k], readOnly: preview,
    onChange: (e) => { const v = e.target.value; edit((i) => ({ items: i.items.map((x) => (x.id === it.id ? { ...x, [k]: v } : x)) })); }
  });
  const toggle = (k, label) => <label className="check"><input id={k} type="checkbox" checked={inv[k]} onChange={(e) => edit({ [k]: e.target.checked })} />{label}</label>;

  // A logo added here is the brand logo, so new invoices get it too.
  const setLogo = (logo) => { edit({ logo }); setDb((d) => ({ ...d, settings: { ...d.settings, logo, logoSize: inv.logoSize } })); };
  const setLogoSize = (logoSize) => { edit({ logoSize }); if (inv.logo === db.settings.logo) setDb((d) => ({ ...d, settings: { ...d.settings, logoSize } })); };

  const ready = () => { const p = problems(inv, db.invoices); setTodo(p); return !p.length; };
  async function pdf() {
    if (busy || !ready()) return false;
    setBusy(true); setNote('Making the PDF');
    try {
      const { makePdf } = await import('./pdf.jsx');
      saveBlob(await makePdf(inv), `${inv.no} ${inv.to}`.replace(/[\\/:*?"<>|\n]+/g, '-').trim() + '.pdf');
      setNote('PDF downloaded');
      return true;
    } catch (e) {
      console.error(e);
      setNote('The PDF could not be made. Please try again.');
      return false;
    } finally { setBusy(false); }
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
  const defaults = Object.fromEntries(DEFAULT_KEYS.map((k) => [k, k === 'terms' && inv.terms === 'custom' ? db.settings.terms : k === 'tax' && !inv.showTax ? '' : inv[k]]));
  const isDefault = DEFAULT_KEYS.every((k) => defaults[k] === db.settings[k]);

  return (
    <div className="editor">
      <header>
        <a className="back" href="#/" aria-label="Back to invoices"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4l-6 6 6 6" /></svg></a>
        <div className="title"><h1>{inv.no || 'New invoice'}</h1><div role="status" className="soft small">{note || `${state}, changes save automatically`}</div></div>
        <div className="row">
          <button className="btn" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Back to editing' : 'Preview'}</button>
          <button className="btn" disabled={busy} onClick={pdf}>Download PDF</button>
          <button className="btn primary" disabled={busy} onClick={() => ready() && setDialog('send')}>Send invoice</button>
        </div>
      </header>
      {todo.length > 0 && <div className="alert" role="alert">Before this can go out: {todo.join('. ')}.</div>}
      <main>
        <div className="desk">
          <article className={`paper ${inv.template} ${preview ? 'pv' : ''}`} style={{ '--accent': inv.accent }}>
            <div className="top">
              <div className="who">
                {inv.logo ? <SizedLogo src={inv.logo} size={inv.logoSize} />
                  : !preview ? <button className="mark" onClick={() => document.getElementById('invoice-logo').click()}>Add logo</button>
                  : <span className="mark" aria-hidden="true">{(inv.from.trim()[0] || '?').toUpperCase()}</span>}
                <div>
                  <input className="e name" aria-label="Your name or business name" placeholder="Your name or business name" {...field('from')} />
                  <Area className="e" min={preview ? 1 : 3} aria-label="Your address and contact details" placeholder={preview ? '' : 'Your address and contact details'} {...field('fromAddr')} />
                  {preview ? inv.fromTax.trim() && <span className="e">{taxLine(inv.fromTax)}</span> : <input className="e" aria-label="Your tax or VAT ID" placeholder="Your tax or VAT ID, if you have one" {...field('fromTax')} />}
                </div>
              </div>
              <div className="due"><div className="word">INVOICE</div><div>Amount due</div><div className="total">{cash(t.total)}</div><div>by {longDate(inv.due)}</div></div>
            </div>
            <div className="sheet">
              <div className="cols2">
                <div className="to">
                  <h2>Bill to</h2>
                  <input className="e strong" aria-label="Company name" placeholder="Company name" {...field('to')} />
                  {(!preview || inv.toEmail) && <input className="e" type="email" aria-label="Billing email" placeholder="Billing email" {...field('toEmail')} />}
                  {(!preview || inv.toAddr) && <Area className="e" min={preview ? 1 : 2} aria-label="Company address" placeholder="Company address" {...field('toAddr')} />}
                  {preview ? inv.toTax.trim() && <span className="e">{taxLine(inv.toTax)}</span> : <input className="e" aria-label="Company tax or VAT ID" placeholder="Company tax or VAT ID, if needed" {...field('toTax')} />}
                </div>
                <div className="meta">
                  <label htmlFor="no">Invoice no.</label><input className="e" {...field('no')} />
                  {(!preview || inv.po.trim()) && <><label htmlFor="po">PO number</label><input className="e" placeholder="Optional" {...field('po')} /></>}
                  <label htmlFor="issued">Issued</label>
                  {preview ? <span className="e">{longDate(inv.issued)}</span> : <input className="e" type="date" {...field('issued')} onChange={(e) => { const v = e.target.value; edit((i) => (i.terms === 'custom' ? { issued: v } : { issued: v, due: addDays(v, i.terms) })); }} />}
                  {!preview && <><label htmlFor="terms">Terms</label><select className="e" id="terms" value={inv.terms} onChange={(e) => { const v = e.target.value; edit((i) => (v === 'custom' ? { terms: v } : { terms: v, due: addDays(i.issued, v) })); }}><Options map={TERMS} /></select></>}
                  <label htmlFor="due">Due</label>
                  {preview ? <span className="e">{longDate(inv.due)}</span> : <input className="e" type="date" {...field('due')} onChange={(e) => edit({ due: e.target.value, terms: 'custom' })} />}
                </div>
              </div>
              <div>
                <table className="items">
                  <thead><tr><th>Description</th><th className={preview ? 'r' : undefined}>Quantity</th><th className="r">Price</th><th className="r">Amount</th>{!preview && <th aria-label="Remove" />}</tr></thead>
                  <tbody>{inv.items.map((it) => (
                    <tr key={it.id}>
                      <td><Area className="e" aria-label="Description" placeholder="What did you build? Example: API integration" {...itemField(it, 'desc')} /></td>
                      <td>{preview ? <span className="e r">{quantity(it)}</span> : <div className="qty">
                        {it.unit !== 'fixed' && <input className="e r" type="number" min="0" step="any" aria-label="Quantity" placeholder="0" {...itemField(it, 'qty')} />}
                        <select className="e" aria-label="Charged by" {...itemField(it, 'unit')} readOnly={undefined}><Options map={UNITS} /></select>
                      </div>}</td>
                      <td><input className="e r" type="number" min="0" step="any" aria-label="Price" placeholder="Price" {...itemField(it, 'rate')} /></td>
                      <td className="r amount">{cash(lineAmount(it))}</td>
                      {!preview && <td className="r"><button className="x" aria-label={`Remove ${it.desc || 'line'}`} onClick={() => edit((i) => ({ items: i.items.filter((x) => x.id !== it.id) }))}><X /></button></td>}
                    </tr>))}</tbody>
                </table>
                {!preview && <button className="add" onClick={() => edit((i) => ({ items: [...i.items, newItem(i.items.at(-1)?.unit)] }))}>Add a line</button>}
              </div>
              <div className="cols2">
                <div className="extras">
                  {preview ? payLines(inv).length > 0 && <div><h2>Payment information</h2><div className="meta">{payLines(inv).map(([label, value]) => (label ? [<span className="soft" key={label}>{label}</span>, <span className="e" key={label + 1}>{value}</span>] : <span className="e wide" key="other">{value}</span>))}</div></div>
                    : <div><h2>Payment information</h2>
                      <div className="pay">
                        {PAY_FIELDS.slice(0, 4).map(([k, label]) => <input className="e" key={k} aria-label={label} placeholder={label} autoComplete="off" {...field(k)} />)}
                        <Area className="e" aria-label={PAY_FIELDS[4][1]} placeholder={PAY_FIELDS[4][2]} {...field('payOther')} />
                      </div>
                      {!payLines(inv).length && payLines(db.settings).length > 0 && <button className="link" onClick={() => edit(Object.fromEntries(PAY_FIELDS.map(([k]) => [k, db.settings[k]])))}>Use my saved payment information</button>}
                    </div>}
                  {inv.showNotes && (!preview || inv.notes) && <div><h2><label htmlFor="notes">Notes</label></h2><Area className="e" min={preview ? 1 : 4} placeholder="Payment terms or a thank you" {...field('notes')} /></div>}</div>
                <div className="sums">
                  <div><span>Subtotal</span><span>{cash(t.subtotal)}</span></div>
                  {inv.showDiscount && <div><label>Discount % <input className="e" type="number" min="0" max="100" step="any" placeholder="0" {...field('discount')} /></label><span>−{cash(t.discount)}</span></div>}
                  {inv.showTax && <div><label>Tax % <input className="e" type="number" min="0" step="any" placeholder="0" {...field('tax')} /></label><span>{cash(t.tax)}</span></div>}
                  <div className="grand"><span>Total due</span><strong>{cash(t.total)}</strong></div>
                </div>
              </div>
            </div>
          </article>
        </div>
        <aside aria-label="Invoice settings">
          <section><h2>Brand logo</h2>
            <LogoPicker id="invoice-logo" logo={inv.logo} size={inv.logoSize} onSize={setLogoSize} onBrand={db.settings.logo && (() => edit({ logo: db.settings.logo, logoSize: db.settings.logoSize }))} onLogo={setLogo} onRemove={() => edit({ logo: '' })} removeLabel="Remove from this invoice" />
            {!inv.logo && !db.settings.logo && <p className="soft small">Shown on this invoice and new ones.</p>}
          </section>
          <section><h2>Template</h2>
            <div className="templates">{TEMPLATES.map((n) => <button key={n} aria-pressed={n === inv.template} onClick={() => edit({ template: n })}><span aria-hidden="true" className={'thumb ' + n} style={{ '--accent': inv.accent }}><i /><b /><u /><u /><s /></span>{n}</button>)}</div>
          </section>
          <section><h2>Colour</h2>
            <div className="swatches">{COLORS.map(([n, hex]) => <button key={n} aria-label={n} aria-pressed={hex === inv.accent} onClick={() => edit({ accent: hex })}><span style={{ background: hex }} /></button>)}</div>
          </section>
          <section><h2><label htmlFor="client">Saved client</label></h2>
            <select className="field" id="client" value={client?.id || ''} onChange={(e) => pickClient(e.target.value)}><option value="">New client</option>{db.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            {!client && inv.to.trim() && <button className="link" onClick={saveClient}>Save {inv.to.trim()} for next time</button>}
          </section>
          <section><h2><label htmlFor="currency">Currency</label></h2>
            <select className="field" id="currency" value={inv.currency} onChange={(e) => edit({ currency: e.target.value })}>{Object.entries(CURRENCIES).map(([k, v]) => <option key={k} value={k}>{v} ({k})</option>)}</select>
          </section>
          <section><h2>Show on invoice</h2>{toggle('showDiscount', 'Discount')}{toggle('showTax', 'Tax')}{toggle('showNotes', 'Notes')}</section>
          <section className="actions">
            {!isDefault && inv.from.trim() && <button className="link" onClick={() => { setDb((d) => ({ ...d, settings: { ...d.settings, ...defaults } })); setNote('New invoices will start like this one'); }}>Start new invoices like this one</button>}
            {inv.status === 'Draft' ? <button className="link" onClick={() => ready() && patch({ status: 'Sent' })}>Mark as sent</button>
              : <button className="link" onClick={() => patch({ status: inv.status === 'Paid' ? 'Sent' : 'Paid' })}>{inv.status === 'Paid' ? 'Mark as unpaid' : 'Mark as paid'}</button>}
            <button className="link" onClick={() => duplicate(inv)}>Duplicate invoice</button>
            <button className="link red" onClick={() => setDialog('delete')}>Delete invoice</button>
          </section>
        </aside>
      </main>
      {dialog === 'delete' && <Confirm title={`Delete ${inv.no || 'this invoice'}?`} text="This can't be undone." action="Delete invoice" onClose={() => setDialog('')} onYes={() => remove(inv.id)} />}
      {dialog === 'send' && <Send inv={inv} total={cash(t.total)} pdf={pdf} busy={busy} onClose={() => setDialog('')} onSent={() => { if (inv.status === 'Draft') patch({ status: 'Sent' }); setDialog(''); setNote('Marked as sent'); }} />}
    </div>
  );
}

function Send({ inv, total, pdf, busy, onClose, onSent }) {
  const [to, setTo] = useState(inv.toEmail);
  const [subject, setSubject] = useState(`Invoice ${inv.no} from ${inv.from}`);
  const [body, setBody] = useState(`Hi ${inv.to},\n\nPlease find invoice ${inv.no}${inv.po.trim() ? ` (PO ${inv.po.trim().replace(/^PO[\s:#-]*/i, '')})` : ''} for ${total} attached. It is due by ${longDate(inv.due)}.\n\nThank you,\n${inv.from}`);
  const [opened, setOpened] = useState(false);
  const start = async (e) => {
    e.preventDefault();
    if (!(await pdf())) return;
    location.href = `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
    setOpened(true);
  };
  return (
    <Dialog title="Send invoice" onClose={onClose}>
      {opened ? <>
        <p>The PDF is in your downloads and your email app should be open. Attach the PDF, then send the email.</p>
        <p>If no email app opened, email the PDF to {to} yourself.</p>
        <div className="row end"><button className="btn" onClick={onClose}>Not sent yet</button><button className="btn primary" onClick={onSent}>I sent it</button></div>
      </> : <form onSubmit={start}>
        <label>To<input className="field" type="email" required value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label>Subject<input className="field" value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
        <label>Message<Area className="field" min={7} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <p className="soft small">This downloads the PDF and opens the message in your email app. You attach the PDF and press send.</p>
        <div className="row end"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy}>{busy ? 'Making the PDF' : 'Download PDF and open email'}</button></div>
      </form>}
    </Dialog>
  );
}
