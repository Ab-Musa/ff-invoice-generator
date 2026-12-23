import { useState } from 'react';
import { CURRENCIES, TERMS, today } from './calc.js';
import { clean } from './store.js';
import { Area, Confirm, Options, saveBlob } from './ui.jsx';

// Shrinks the logo so it doesn't fill the browser's storage.
async function readLogo(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || 400, h = img.naturalHeight || 400, k = Math.min(1, 400 / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const png = c.toDataURL('image/png');
    if (png.length < 300000) return png;
    // Photos are far smaller as JPG, which has no transparency, so put white behind.
    const x = c.getContext('2d');
    x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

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
    try { await fn(file); } catch (err) { setMsg(err instanceof SyntaxError ? 'This is not an invoice backup file.' : err.name === 'EncodingError' ? 'That image could not be read. Try a PNG or JPG.' : err.message); }
  };
  return (
    <>
      <div className="head"><h1>Settings</h1></div>
      <p className="soft lead">New invoices start with these details. Invoices you already made don't change.</p>
      <section className="form">
        <h2>Your business</h2>
        <label>Business name<input {...field('from')} /></label>
        <label>Address and contact details<Area min={3} {...field('fromAddr')} /></label>
        <div className="row">
          {s.logo && <img className="logo" src={s.logo} alt="Your logo" />}
          <label className="btn">{s.logo ? 'Change logo' : 'Add a logo'}<input id="logo" type="file" accept="image/*" onChange={pick(async (f) => set({ logo: await readLogo(f) }))} /></label>
          {s.logo && <button className="btn" onClick={() => set({ logo: '' })}>Remove logo</button>}
        </div>
      </section>
      <section className="form">
        <h2>Invoice defaults</h2>
        <div className="cols">
          <label>Currency<select {...field('currency')}><Options map={CURRENCIES} /></select></label>
          <label>Payment terms<select {...field('terms')}><Options map={Object.fromEntries(Object.entries(TERMS).filter(([k]) => k !== 'custom'))} /></select></label>
          <label>Tax %<input type="number" min="0" step="any" {...field('tax')} /></label>
        </div>
        <label>Notes and payment details<Area min={3} {...field('notes')} /></label>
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
