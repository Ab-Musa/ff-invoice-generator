import { useState } from 'react';
import { CURRENCIES, PAY_FIELDS, TERMS, today } from './calc.js';
import { LogoPicker } from './logo.jsx';
import { clean } from './store.js';
import { Area, Colours, Confirm, Options, saveBlob } from './ui.jsx';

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
  const part = (title, text, body) => <section className="part"><div><h2>{title}</h2><p>{text}</p></div><div className="fields">{body}</div></section>;
  return (
    <>
      <section className="hero"><h1>Fill this in once</h1><p>Every new invoice starts with these details. Invoices you already made don't change.</p></section>
      <div className="body parts">
        {part('You', 'Shown at the top of your invoices.', <>
          <div className="cols"><label>Your name or business name<input {...field('from')} /></label><label>Tax or VAT ID<input placeholder="Optional" {...field('fromTax')} /></label></div>
          <label>Address and contact details<Area min={3} {...field('fromAddr')} /></label>
        </>)}
        {part('Logo', 'PNG, SVG or JPG. Transparent logos stay transparent.',
          <LogoPicker id="logo" logo={s.logo} sized size={s.logoSize} onSize={(logoSize) => set({ logoSize })} onLogo={(logo) => set({ logo })} onRemove={() => set({ logo: '' })} />)}
        {part('Getting paid', 'Where companies send your money. Empty fields aren’t printed.', <>
          <div className="cols two">{PAY_FIELDS.slice(0, 4).map(([k, label, hint]) => <label key={k}>{label}<input placeholder={hint} autoComplete="off" {...field(k)} /></label>)}</div>
          <label>{PAY_FIELDS[4][1]}<Area min={2} placeholder={PAY_FIELDS[4][2]} {...field('payOther')} /></label>
        </>)}
        {part('Invoice defaults', 'You can change these on any invoice.', <>
          <div className="cols three">
            <label>Currency<select {...field('currency')}><Options map={CURRENCIES} /></select></label>
            <label>Payment terms<select {...field('terms')}><Options map={Object.fromEntries(Object.entries(TERMS).filter(([k]) => k !== 'custom'))} /></select></label>
            <label>Tax %<input type="number" min="0" step="any" placeholder="None" {...field('tax')} /></label>
          </div>
          <Colours label="Invoice colour" value={s.accent} onPick={(accent) => set({ accent })} />
          <label>Notes<Area min={2} {...field('notes')} /></label>
        </>)}
        {part('Backup', account ? 'Your invoices are saved to your account. A backup is a copy you keep yourself.' : 'Your invoices are saved only in this browser. Clearing its data deletes them, so keep a backup.', <>
          <div className="row">
            <button className="btn" onClick={() => saveBlob(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }), `invoices-backup-${today()}.json`)}>Download backup</button>
            <label className="btn">Restore backup<input id="restore" type="file" accept=".json,application/json" onChange={pick(async (f) => setRestore(clean(JSON.parse(await f.text()))))} /></label>
          </div>
          <div role="alert" className="red">{msg}</div>
        </>)}
        {account && <section className="signed"><p>Logged in as <b>{account.email}</b></p><button className="btn" onClick={account.logOut}>Log out</button></section>}
      </div>
      {restore && <Confirm title="Replace everything with this backup?" text={`The backup has ${restore.invoices.length} invoices and ${restore.clients.length} clients. It replaces the ${db.invoices.length} invoices and ${db.clients.length} clients here now.`} action="Restore backup" onClose={() => setRestore(null)} onYes={() => { setDb(restore); setMsg(''); }} />}
    </>
  );
}
