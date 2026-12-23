import { useState } from 'react';
import { CURRENCIES, PAY_FIELDS, TERMS, today } from './calc.js';
import { LogoPicker } from './logo.jsx';
import { clean } from './store.js';
import { Area, Confirm, Options, saveBlob } from './ui.jsx';

export default function Settings({ db, setDb, account }) {
  const [msg, setMsg] = useState('');
  const [restore, setRestore] = useState(null);
  const s = db.settings;
  const set = (o) => setDb((d) => ({ ...d, settings: { ...d.settings, ...o } }));
  const field = (k) => ({ className: 'field', value: s[k], onChange: (e) => set({ [k]: e.target.value }) });
  const pick = (fn) => async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setMsg('');
    try { await fn(file); } catch (err) { setMsg(err instanceof SyntaxError ? 'This is not an invoice backup file.' : err.message); }
  };
  return (
    <>
      <div className="head"><h1>Settings</h1></div>
      <p className="soft lead">New invoices start with these details. Invoices you already made don't change.</p>
      <section className="form">
        <h2>Your details</h2>
        <label>Your name or business name<input {...field('from')} /></label>
        <label>Address and contact details<Area min={3} {...field('fromAddr')} /></label>
        <label>Tax or VAT ID<input {...field('fromTax')} placeholder="Optional" /></label>
      </section>
      <section className="form">
        <h2>Brand logo</h2>
        <p>Your logo appears at the top of new invoices and their PDFs. PNG or JPG works best.</p>
        <LogoPicker id="logo" logo={s.logo} sized size={s.logoSize} onSize={(logoSize) => set({ logoSize })} onLogo={(logo) => set({ logo })} onRemove={() => set({ logo: '' })} />
      </section>
      <section className="form">
        <h2>Payment information</h2>
        <p>Where clients send your money. This is printed on new invoices, and anything left empty is not shown.</p>
        <div className="cols two">{PAY_FIELDS.slice(0, 4).map(([k, label, hint]) => <label key={k}>{label}<input placeholder={hint} autoComplete="off" {...field(k)} /></label>)}</div>
        <label>{PAY_FIELDS[4][1]}<Area min={2} placeholder={PAY_FIELDS[4][2]} {...field('payOther')} /></label>
      </section>
      <section className="form">
        <h2>Invoice defaults</h2>
        <div className="cols">
          <label>Currency<select {...field('currency')}><Options map={CURRENCIES} /></select></label>
          <label>Payment terms<select {...field('terms')}><Options map={Object.fromEntries(Object.entries(TERMS).filter(([k]) => k !== 'custom'))} /></select></label>
          <label>Tax %<input type="number" min="0" step="any" {...field('tax')} /></label>
        </div>
        <label>Notes<Area min={3} {...field('notes')} /></label>
      </section>
      <section className="form">
        <h2>Backup</h2>
        <p>{account ? 'Your invoices are saved to your account. A backup is a copy you keep yourself.' : 'Your invoices are saved only in this browser. Clearing its data deletes them, so keep a backup.'}</p>
        <div className="row">
          <button className="btn" onClick={() => saveBlob(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }), `invoices-backup-${today()}.json`)}>Download backup</button>
          <label className="btn">Restore backup<input id="restore" type="file" accept=".json,application/json" onChange={pick(async (f) => setRestore(clean(JSON.parse(await f.text()))))} /></label>
        </div>
      </section>
      <div role="status" className="red">{msg}</div>
      {restore && <Confirm title="Replace everything with this backup?" text={`The backup has ${restore.invoices.length} invoices and ${restore.clients.length} clients. It replaces the ${db.invoices.length} invoices and ${db.clients.length} clients here now.`} action="Restore backup" onClose={() => setRestore(null)} onYes={() => { setDb(restore); setMsg(''); }} />}
    </>
  );
}
