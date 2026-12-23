import { Fragment, useState } from 'react';
import { dayMonth, money, moneyShort, owed, round2, statusOf, today, totals } from './calc.js';
import { Remind, savePdf } from './Mail.jsx';
import { uid } from './store.js';
import { Area, Confirm, Dialog } from './ui.jsx';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const when = (i) => (i.days === null ? 'no due date' : i.late ? plural(-i.days, 'day') + ' late' : i.days === 0 ? 'today' : 'in ' + plural(i.days, 'day'));
// One amount per currency, since they can't be added together.
const sums = (rows) => {
  const by = new Map();
  for (const r of rows) by.set(r.currency, round2((by.get(r.currency) || 0) + r.total));
  return [...by].map(([c, v]) => money(v, c)).join(' + ');
};

function Timeline({ items, currency }) {
  const max = Math.max(...items.map((i) => i.total)), first = items.findIndex((i) => !i.late);
  const at = first < 0 ? items.length : first;
  const marks = [...items.slice(0, at), null, ...items.slice(at)];
  let last = null;
  return (
    <div className="scroll"><ol className="timeline">
      {marks.map((i) => {
        const day = i ? i.days ?? last : 0, gap = last === null ? null : Math.max(0, day - last);
        last = day;
        return <Fragment key={i ? i.inv.id : 'today'}>
          {gap !== null && <li className="gap" aria-hidden="true" style={{ flexGrow: gap }} />}
          {i ? <li className={i.late ? 'late' : ''}>
            <a href={'#/invoice/' + i.inv.id}><strong>{moneyShort(i.total, currency)}</strong><span>{i.inv.to || 'No client yet'}</span></a>
            <i style={{ height: Math.max(6, Math.round((i.total / max) * 150)) }} />
            <b>{i.inv.due ? dayMonth(i.inv.due) : 'Not set'}</b><small>{when(i)}</small>
          </li> : <li className="now"><i /><b>Today</b><b>{dayMonth(today())}</b></li>}
        </Fragment>;
      })}
    </ol></div>
  );
}

export function Invoices({ db, create, patch, missing, account, loadSample }) {
  const [q, setQ] = useState('');
  const [cur, setCur] = useState('');
  const [allPaid, setAllPaid] = useState(false);
  const [remind, setRemind] = useState(null);
  const [msg, setMsg] = useState('');
  const all = db.invoices.map((i) => ({ ...i, state: statusOf(i), total: totals(i).total }));

  if (!all.length) return (
    <section className="hero empty">
      <h1>Create your first invoice</h1>
      {missing && <p>That invoice no longer exists.</p>}
      <p>Bill a company for your development work, then download the invoice as a PDF or email it. {account ? 'It saves to your account as you go.' : 'Everything stays in this browser.'}</p>
      <div className="row">
        <button className="btn primary" onClick={() => create()}>New invoice</button>
        {!db.clients.length && !db.settings.from && <button className="btn" onClick={loadSample}>Try it with sample data</button>}
      </div>
    </section>
  );

  const unpaid = all.filter((i) => i.status === 'Sent');
  const currencies = [...new Set((unpaid.length ? unpaid : all).map((i) => i.currency))];
  const shown = currencies.includes(cur) ? cur : currencies[0];
  const due = owed(db.invoices, shown), worst = due.items.find((i) => i.late), lastDue = due.items.at(-1)?.inv.due;
  const short = (v) => moneyShort(v, shown);

  const text = q.trim().toLowerCase();
  const found = all.filter((i) => `${i.no} ${i.to} ${i.po}`.toLowerCase().includes(text));
  const byDue = (a, b) => (a.due || '9').localeCompare(b.due || '9');
  const newest = (k) => (a, b) => (b[k] || b.issued).localeCompare(a[k] || a.issued) || b.no.localeCompare(a.no, undefined, { numeric: true });
  const groups = [
    ['Late', 'late', found.filter((i) => i.state === 'Overdue').sort(byDue)],
    ['Waiting', 'waiting', found.filter((i) => i.state === 'Sent').sort(byDue)],
    ['Draft', '', found.filter((i) => i.state === 'Draft').sort(newest('issued'))],
    ['Paid', '', found.filter((i) => i.state === 'Paid').sort(newest('paidOn'))]
  ].filter(([, , rows]) => rows.length);
  const biggest = Math.max(1, ...due.items.map((i) => i.total));
  const download = async (inv) => { setMsg(''); try { await savePdf(inv); } catch (e) { console.error(e); setMsg('The PDF could not be made. Please try again.'); } };
  const date = (i) => (i.state === 'Draft' ? 'Not sent yet' : i.state === 'Paid' ? (i.paidOn ? 'Paid ' + dayMonth(i.paidOn) : 'Paid') : i.due ? 'Due ' + dayMonth(i.due) : 'No due date');

  return (
    <>
      <section className="hero">
        {missing && <p>That invoice no longer exists.</p>}
        <div className="head">
          <div>
            <h1>{due.items.length ? <>You’re owed {short(due.total)}</> : all.some((i) => i.state === 'Paid') ? 'You’re all paid up' : 'Nothing sent yet'}</h1>
            <p>{!due.items.length ? 'Invoices you send appear here with the day they are due.' : <>
              {due.late > 0 && <strong className="red">{short(due.late)} is late. </strong>}
              {due.late < due.total && lastDue && <>{due.late > 0 ? 'The rest is' : 'It’s all'} due by {dayMonth(lastDue)}.</>}</>}</p>
          </div>
          <div className="row">
            {currencies.length > 1 && <label className="inline">Currency<select className="field" value={shown} onChange={(e) => setCur(e.target.value)}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></label>}
            {worst && <button className="btn" onClick={() => setRemind(worst.inv)}>Remind {worst.inv.to}</button>}
          </div>
        </div>
        {due.items.length > 0 && <Timeline items={due.items} currency={shown} />}
      </section>
      <section className="body">
        <label className="find">Find an invoice<input className="field" type="search" placeholder="Client, invoice or PO number" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div role="alert" className="red">{msg}</div>
        {groups.map(([name, tone, rows]) => {
          const few = name === 'Paid' && !allPaid && !text ? rows.slice(0, 5) : rows;
          return <section className="group" key={name}>
            <div className={'grouphead ' + tone}><h2>{name}</h2><span>{sums(rows)}</span></div>
            <table className="list invoices"><colgroup><col style={{ width: '27%' }} /><col style={{ width: '13%' }} /><col style={{ width: '17%' }} /><col style={{ width: '17%' }} /><col /></colgroup><thead className="sr"><tr><th>Client</th><th>Invoice</th><th>Date</th><th>Amount</th><th>Actions</th></tr></thead><tbody>{few.map((i) => <tr key={i.id} className={tone}>
              <th scope="row"><a href={'#/invoice/' + i.id}>{i.to || 'No client yet'}</a></th>
              <td>{i.no || 'No number'}</td>
              <td className="date">{tone && i.currency === shown && <i aria-hidden="true" style={{ width: `${Math.max(3, (i.total / biggest) * 100)}%` }} />}{date(i)}</td>
              <td className="amount">{money(i.total, i.currency)}</td>
              <td className="do">{i.state === 'Draft' ? <a className="link" href={'#/invoice/' + i.id}>Continue</a>
                : i.state === 'Paid' ? <button className="link" aria-label={`Download PDF of ${i.no}`} onClick={() => download(i)}>Download PDF</button>
                : <>{tone === 'late' && <button className="link" aria-label={`Remind ${i.to} about ${i.no}`} onClick={() => setRemind(i)}>Remind</button>}<button className="link" aria-label={`Mark ${i.no} as paid`} onClick={() => patch(i.id, { status: 'Paid', paidOn: today() })}>Mark as paid</button></>}</td>
            </tr>)}</tbody></table>
            {few.length < rows.length && <button className="btn" onClick={() => setAllPaid(true)}>Show all {rows.length} paid invoices</button>}
          </section>;
        })}
        {!groups.length && <p>No invoices match that search.</p>}
      </section>
      {remind && <Remind inv={remind} onClose={() => setRemind(null)} />}
    </>
  );
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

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
  const field = (k) => ({ className: 'field', value: edit[k], onChange: (e) => setEdit({ ...edit, [k]: e.target.value }) });
  const n = db.clients.length;
  const all = db.invoices.map((i) => ({ to: i.to.trim(), currency: i.currency, state: statusOf(i), total: totals(i).total }));
  return (
    <>
      <section className="hero"><div className="head">
        <h1>{n ? `${WORDS[n] || n} ${n === 1 ? 'company' : 'companies'} you invoice` : 'No saved clients yet'}</h1>
        <button className="btn" onClick={() => setEdit({ id: '', name: '', email: '', address: '', taxId: '' })}>Add a client</button>
      </div>{!n && <p>Save the companies you bill often, then fill in an invoice with one choice.</p>}</section>
      {n > 0 && <section className="body">
        <table className="list clients">
          <thead><tr><th>Company</th><th className="amount">Owes you</th><th className="amount">Paid so far</th><th><span className="sr">Actions</span></th></tr></thead>
          <tbody>{[...db.clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => {
            const mine = all.filter((i) => i.to === c.name), late = mine.some((i) => i.state === 'Overdue');
            return <tr key={c.id}>
              <th scope="row">{c.name}<span className="soft">{c.email}</span></th>
              <td className="amount" data-label="Owes you"><span className={late ? 'red' : ''}>{sums(mine.filter((i) => i.state === 'Sent' || i.state === 'Overdue')) || 'Nothing'}{late && <small>late</small>}</span></td>
              <td className="amount plain" data-label="Paid so far">{sums(mine.filter((i) => i.state === 'Paid')) || 'Nothing yet'}</td>
              <td className="do">
                <button className="link" aria-label={'Invoice ' + c.name} onClick={() => create({ to: c.name, toEmail: c.email, toAddr: c.address, toTax: c.taxId })}>Invoice them</button>
                <button className="link" aria-label={'Edit ' + c.name} onClick={() => setEdit(c)}>Edit</button>
                <button className="link red" aria-label={'Delete ' + c.name} onClick={() => setGone(c)}>Delete</button>
              </td>
            </tr>;
          })}</tbody>
        </table>
      </section>}
      {edit && <Dialog title={edit.id ? 'Edit client' : 'Add a client'} onClose={() => setEdit(null)}>
        <form onSubmit={save}>
          <label>Company name<input required autoFocus {...field('name')} /></label>
          <label>Billing email<input type="email" {...field('email')} /></label>
          <label>Address<Area min={3} {...field('address')} /></label>
          <label>Tax or VAT ID<input placeholder="Optional" {...field('taxId')} /></label>
          <div className="row end"><button type="button" className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn primary">Save client</button></div>
        </form>
      </Dialog>}
      {gone && <Confirm title={`Delete ${gone.name}?`} text="Their invoices stay as they are. This can't be undone." action="Delete client" onClose={() => setGone(null)} onYes={() => setDb((d) => ({ ...d, clients: d.clients.filter((c) => c.id !== gone.id) }))} />}
    </>
  );
}
