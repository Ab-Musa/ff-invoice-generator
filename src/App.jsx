import { useEffect, useState } from 'react';
import { isBlank } from './calc.js';
import { copyInvoice, newInvoice, sampleDb } from './store.js';
import Editor from './Editor.jsx';
import { Clients, Invoices } from './Lists.jsx';
import Settings from './Settings.jsx';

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
  if (inv) return <>{alert}<Editor key={inv.id} inv={inv} db={db} setDb={setDb} patch={(o) => patchInvoice(inv.id, o)} duplicate={duplicate} remove={remove} /></>;

  const view = ['clients', 'settings'].includes(path) ? path : '';
  const tabs = [['', 'Invoices', db.invoices.length], ['clients', 'Clients', db.clients.length], ['settings', 'Settings', '']];
  const name = db.settings.from || 'Your business';
  return (
    <>
      {alert}{notice}
      <div className="shell">
        <div className="side">
          <div className="brand">{db.settings.logo ? <img className="logo" src={db.settings.logo} alt="" /> : <span className="mark" aria-hidden="true">{name[0].toUpperCase()}</span>}<strong>{name}</strong></div>
          <nav aria-label="Main">
            {tabs.map(([to, label, count]) => <a key={to} href={'#/' + to} aria-current={view === to ? 'page' : undefined}><span>{label}</span><span className="count">{count}</span></a>)}
          </nav>
          {account && <div className="account"><div className="small soft">Logged in as{' '}<br />{account.email}</div><button className="link" onClick={account.logOut}>Log out</button></div>}
        </div>
        <main>
          {view === 'clients' ? <Clients db={db} setDb={setDb} create={create} />
            : view === 'settings' ? <Settings db={db} setDb={setDb} account={account} />
            : <Invoices db={db} create={create} patch={patchInvoice} missing={!!editing} account={account} loadSample={() => setDb(sampleDb())} />}
        </main>
      </div>
    </>
  );
}
