import { useEffect, useState } from 'react';
import { isBlank } from './calc.js';
import { copyInvoice, newInvoice, sampleDb } from './store.js';
import Editor from './Editor.jsx';
import { Clients, Invoices } from './Lists.jsx';
import Settings from './Settings.jsx';
import { Mark } from './ui.jsx';

const route = () => location.hash.replace(/^#\/?/, '');
export const go = (to) => { location.hash = '/' + to; };

export default function App({ db, setDb, error, notice, account }) {
  const [path, setPath] = useState(route);
  useEffect(() => {
    const move = () => { setPath(route()); scrollTo(0, 0); };
    addEventListener('hashchange', move);
    return () => removeEventListener('hashchange', move);
  }, []);
  const editing = path.startsWith('invoice/') ? path.slice(8) : null;
  // Leaving an untouched new invoice throws it away.
  useEffect(() => {
    setDb((d) => (d.invoices.some((i) => i.id !== editing && isBlank(i)) ? { ...d, invoices: d.invoices.filter((i) => i.id === editing || !isBlank(i)) } : d));
  }, [editing]);

  const patchInvoice = (id, o) => setDb((d) => ({ ...d, invoices: d.invoices.map((i) => (i.id === id ? { ...i, ...(typeof o === 'function' ? o(i) : o) } : i)) }));
  const open = (inv) => { setDb((d) => ({ ...d, invoices: [...d.invoices, inv] })); go('invoice/' + inv.id); };
  const create = (o = {}) => open({ ...newInvoice(db), ...o });
  const duplicate = (inv) => open(copyInvoice(db, inv));
  const remove = (id) => { setDb((d) => ({ ...d, invoices: d.invoices.filter((i) => i.id !== id) })); go(''); };

  const inv = editing && db.invoices.find((i) => i.id === editing);
  const alert = error && <div className="alert" role="alert">{error}</div>;
  if (inv) return <>{alert}<Editor failed={!!error} key={inv.id} inv={inv} db={db} setDb={setDb} patch={(o) => patchInvoice(inv.id, o)} duplicate={duplicate} remove={remove} /></>;

  const view = ['clients', 'settings'].includes(path) ? path : '';
  return (
    <>
      {alert}{notice}
      <header className="bar">
        <a className="brand" href="#/"><Mark /><span>Invoice Generator</span></a>
        <nav aria-label="Main">{[['', 'Invoices'], ['clients', 'Clients'], ['settings', 'Settings']].map(([to, label]) => <a key={to} href={'#/' + to} aria-current={view === to ? 'page' : undefined}>{label}</a>)}</nav>
        <button className="btn primary" onClick={() => create()}>New invoice</button>
      </header>
      <main className="page">
        {view === 'clients' ? <Clients db={db} setDb={setDb} create={create} />
          : view === 'settings' ? <Settings db={db} setDb={setDb} account={account} />
          : <Invoices db={db} create={create} patch={patchInvoice} missing={!!editing} account={account} loadSample={() => setDb(sampleDb())} />}
      </main>
    </>
  );
}
