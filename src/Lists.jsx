import { useState } from 'react';
import { longDate, money, round2, statusOf, totals } from './calc.js';
import { uid } from './store.js';
import { Area, Confirm, Dialog } from './ui.jsx';

const sum = (rows) => round2(rows.reduce((a, r) => a + r.total, 0));
const PARTS = [['Overdue', 'Overdue', '#d5321c'], ['Sent', 'Not due yet', '#1f56e0'], ['Paid', 'Paid', '#a9b0bd']];

export function Invoices({ db, create, patch, missing, account, loadSample }) {
  const [filter, setFilter] = useState('All');
  const [q, setQ] = useState('');
  const [cur, setCur] = useState('');
  const all = db.invoices.map((i) => ({ ...i, state: statusOf(i), total: totals(i).total }))
    .sort((a, b) => b.issued.localeCompare(a.issued) || b.no.localeCompare(a.no, undefined, { numeric: true }));

  if (!all.length) return (
    <>
      <div className="head"><h1>Invoices</h1></div>
      {missing && <p>That invoice no longer exists.</p>}
      <section className="empty">
        <h2>Create your first invoice</h2>
        <p>Bill a company for your development work. Type straight onto the invoice, then download it as a PDF or email it. {account ? 'It saves to your account as you go.' : 'Everything stays in this browser.'}</p>
        <div className="row">
          <button className="btn primary" onClick={() => create()}>New invoice</button>
          {!db.clients.length && !db.settings.from && <button className="btn" onClick={loadSample}>Try it with sample data</button>}
        </div>
      </section>
    </>
  );

  const currencies = [...new Set(all.map((i) => i.currency))];
  const shown = currencies.includes(cur) ? cur : currencies[0];
  const inCur = all.filter((i) => i.currency === shown);
  const parts = PARTS.map(([state, label, color]) => ({ label, color, value: sum(inCur.filter((i) => i.state === state)) }));
  const rows = all.filter((i) => (filter === 'All' || i.state === filter) && `${i.no} ${i.to} ${i.po}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <div className="head"><h1>Invoices</h1><button className="btn primary" onClick={() => create()}>New invoice</button></div>
      {missing && <p>That invoice no longer exists.</p>}
      <section className="owed" aria-label="Money owed">
        <div className="head">
          <div><div className="soft">Outstanding</div><div className="big">{money(round2(parts[0].value + parts[1].value), shown)}</div></div>
          {currencies.length > 1 && <label className="soft">Currency <select className="field auto" value={shown} onChange={(e) => setCur(e.target.value)}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></label>}
        </div>
        <div className="bar" aria-hidden="true">{parts.filter((p) => p.value).map((p) => <div key={p.label} style={{ flex: `${p.value} 1 0`, background: p.color }} />)}</div>
        <div className="parts">{parts.map((p) => <div key={p.label}><i style={{ background: p.color }} /><div><div className="soft">{p.label}</div><div className="mid">{money(p.value, shown)}</div></div></div>)}</div>
      </section>
      <section>
        <div className="head">
          <div className="tabs" role="group" aria-label="Filter by status">
            {['All', 'Draft', 'Sent', 'Overdue', 'Paid'].map((f) => <button key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}>{f} {f === 'All' ? all.length : all.filter((i) => i.state === f).length}</button>)}
          </div>
          <input className="field search" type="search" aria-label="Search invoices" placeholder="Search client, number or PO" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {rows.length ? (
          <table className="list">
            <thead><tr><th>Client</th><th>Invoice</th><th>Status</th><th>Due</th><th className="r">Amount</th><th className="r">Action</th></tr></thead>
            <tbody>{rows.map((i) => (
              <tr key={i.id}>
                <th scope="row"><a href={'#/invoice/' + i.id}>{i.to || 'No client yet'}</a></th>
                <td className="soft">{i.no || 'No number'}</td>
                <td><span className={'chip ' + i.state}>{i.state}</span></td>
                <td>{longDate(i.due, 'short')}</td>
                <td className="r strong">{money(i.total, i.currency)}</td>
                <td className="r">{i.state === 'Draft' ? <a href={'#/invoice/' + i.id}>Continue editing</a>
                  : i.state === 'Paid' ? <button className="link" onClick={() => patch(i.id, { status: 'Sent' })}>Mark as unpaid</button>
                  : <button className="link" onClick={() => patch(i.id, { status: 'Paid' })}>Mark as paid</button>}</td>
              </tr>))}</tbody>
          </table>
        ) : <p>No invoices match. Try another status or search.</p>}
      </section>
    </>
  );
}

export function Clients({ db, setDb, create }) {
  const [edit, setEdit] = useState(null);
  const [gone, setGone] = useState(null);
  const save = (e) => {
    e.preventDefault();
    const c = { ...edit, name: edit.name.trim() };
    if (!c.name) return;
    setDb((d) => ({ ...d, clients: c.id ? d.clients.map((x) => (x.id === c.id ? c : x)) : [...d.clients, { ...c, id: uid() }] }));
    setEdit(null);
  };
  const field = (k) => ({ value: edit[k], onChange: (e) => setEdit({ ...edit, [k]: e.target.value }) });
  return (
    <>
      <div className="head"><h1>Clients</h1><button className="btn primary" onClick={() => setEdit({ id: '', name: '', email: '', address: '', taxId: '' })}>Add client</button></div>
      {db.clients.length ? (
        <table className="list">
          <thead><tr><th>Client</th><th>Email</th><th className="r">Invoices</th><th className="r">Action</th></tr></thead>
          <tbody>{[...db.clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
            <tr key={c.id}>
              <th scope="row">{c.name}</th><td>{c.email || '-'}</td>
              <td className="r">{db.invoices.filter((i) => i.to.trim() === c.name).length}</td>
              <td className="r"><span className="row end">
                <button className="link" onClick={() => create({ to: c.name, toEmail: c.email, toAddr: c.address, toTax: c.taxId })}>Invoice</button>
                <button className="link" aria-label={'Edit ' + c.name} onClick={() => setEdit(c)}>Edit</button>
                <button className="link red" aria-label={'Delete ' + c.name} onClick={() => setGone(c)}>Delete</button>
              </span></td>
            </tr>))}</tbody>
        </table>
      ) : <section className="empty"><h2>No saved clients</h2><p>Save the companies you bill often, then fill in an invoice with one choice.</p></section>}
      {edit && <Dialog title={edit.id ? 'Edit client' : 'Add client'} onClose={() => setEdit(null)}>
        <form onSubmit={save}>
          <label>Company name<input className="field" required autoFocus {...field('name')} /></label>
          <label>Billing email<input className="field" type="email" {...field('email')} /></label>
          <label>Address<Area className="field" min={3} {...field('address')} /></label>
          <label>Tax or VAT ID<input className="field" placeholder="Optional" {...field('taxId')} /></label>
          <div className="row end"><button type="button" className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn primary">Save client</button></div>
        </form>
      </Dialog>}
      {gone && <Confirm title={`Delete ${gone.name}?`} text="Their invoices stay as they are. This can't be undone." action="Delete client" onClose={() => setGone(null)} onYes={() => setDb((d) => ({ ...d, clients: d.clients.filter((c) => c.id !== gone.id) }))} />}
    </>
  );
}
