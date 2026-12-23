import { useEffect, useRef, useState } from 'react';
import App from './App.jsx';
import { leave, remoteFor, signIn, uploaded, watchUser } from './firebase.js';
import Paper from './Paper.jsx';
import { emptyDb, KEY, readLocal, sampleDb } from './store.js';
import { addLocal, createSync } from './sync.js';
import { Mark } from './ui.jsx';

const EXAMPLE = { ...sampleDb().invoices.at(-1), accent: '#3367ee' };

const SIGN_IN_ERRORS = {
  'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/user-cancelled': '',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.',
  'auth/network-request-failed': 'Google could not be reached. Check your connection and try again.',
  'auth/unauthorized-domain': `This address (${location.hostname}) is not allowed to use Google login yet. Add it in Firebase under Authentication, Settings, Authorized domains.`,
  'auth/operation-not-allowed': 'Google login is not switched on yet. Turn it on in Firebase under Authentication, Sign-in method.',
  'auth/configuration-not-found': 'Google login is not switched on yet. Turn it on in Firebase under Authentication, Sign-in method.',
  'auth/user-disabled': 'This account has been turned off.'
};

export default function CloudApp() {
  const [user, setUser] = useState();
  useEffect(() => watchUser(setUser), []);
  if (user === undefined) return <Loading />;
  return user ? <Account key={user.uid} user={user} /> : <Login />;
}

const Loading = () => <div className="center"><p role="status">Loading your invoices</p></div>;

function Login() {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true); setMsg('');
    try { await signIn(); }
    catch (e) { console.error(e); setMsg(SIGN_IN_ERRORS[e.code] ?? 'Google login did not work. Please try again.'); setBusy(false); }
  };
  return (
    <main className="login">
      <div>
        <div className="brand"><Mark /><span>FF Invoice Generator</span></div>
        <div className="pitch">
          <h1>You built it.<br />Now bill it.</h1>
          <p>Invoices for solo developers who work with companies.</p>
          <button className="btn primary" disabled={busy} onClick={start}>
            <span className="google"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg></span>
            {busy ? 'Waiting for Google' : 'Continue with Google'}
          </button>
          <div role="alert" className="red">{msg}</div>
        </div>
        <p className="soft">Your invoices are saved to your account, so you can open them on any device.</p>
      </div>
      <div className="poster" aria-hidden="true" inert><Paper inv={EXAMPLE} /></div>
    </main>
  );
}

function Account({ user }) {
  const [db, show] = useState(emptyDb);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [local, setLocal] = useState(readLocal);
  const sync = useRef();
  useEffect(() => {
    const s = createSync(remoteFor(user.uid), {
      onDb: show, onReady: () => setReady(true), onSaved: () => setError(''),
      onError: (e, when) => {
        console.error(e);
        setError(e.code === 'permission-denied' ? 'The database refused access. If you run this app, publish the rules from firestore.rules in Firebase.' : when === 'load' ? 'Your invoices could not be loaded. Reload the page, or log in again.' : 'Your latest changes are not saved to your account. Keep this page open and download a backup in Settings.');
        if (when === 'load') setReady(true);
      }
    });
    sync.current = s;
    const save = () => { s.flush(); };
    const hidden = () => { if (document.hidden) save(); };
    const warn = (e) => { if (s.pending()) { save(); e.preventDefault(); } };
    addEventListener('pagehide', save); addEventListener('visibilitychange', hidden); addEventListener('beforeunload', warn);
    return () => { save(); s.stop(); removeEventListener('pagehide', save); removeEventListener('visibilitychange', hidden); removeEventListener('beforeunload', warn); };
  }, []);
  if (!ready) return <Loading />;

  const moveIn = () => {
    sync.current.set((d) => addLocal(d, local));
    // Kept under another name as a safety copy, but not offered again.
    localStorage.setItem(KEY + ':moved', localStorage.getItem(KEY));
    localStorage.removeItem(KEY);
    setLocal(null);
  };
  const logOut = async () => {
    sync.current.flush();
    if (sync.current.pending() || !(await uploaded())) { setError('Some changes have not reached your account yet. Reconnect to the internet, then log out.'); return; }
    localStorage.removeItem(KEY + ':moved'); // everything has reached the account by now
    await leave();
  };
  const offer = local && (
    <div className="notice">
      <span>This browser has {local.invoices.length} {local.invoices.length === 1 ? 'invoice' : 'invoices'} from before you logged in.</span>
      <span className="row"><button className="link" onClick={moveIn}>Add to my account</button><button className="link" onClick={() => setLocal(null)}>Not now</button></span>
    </div>
  );
  return <App db={db} setDb={sync.current.set} error={error} notice={offer} account={{ name: user.displayName || user.email, email: user.email, logOut }} />;
}
