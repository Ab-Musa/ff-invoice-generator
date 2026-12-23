import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { clearIndexedDbPersistence, collection, connectFirestoreEmulator, doc, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, terminate, waitForPendingWrites, writeBatch } from 'firebase/firestore';
import userConfig from '../firebase-config.js';

const testing = import.meta.env.DEV && import.meta.env.VITE_EMULATOR;
const app = initializeApp(testing ? { apiKey: 'demo', projectId: 'demo-invoices', authDomain: 'localhost' } : userConfig);
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
// The cache keeps invoices available offline and sends changes once back online.
const store = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
if (testing) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(store, '127.0.0.1', 8080);
}

export const watchUser = (fn) => onAuthStateChanged(auth, fn);

export function signIn() {
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, google);
}

export function remoteFor(uid) {
  return {
    watch(onChange, onError) {
      const waiting = new Set(['settings', 'clients', 'invoices']);
      const stops = [...waiting].map((kind) => onSnapshot(collection(store, 'users', uid, kind), (snap) => {
        waiting.delete(kind);
        onChange(snap.docChanges().map((c) => ({ path: `${kind}/${c.doc.id}`, value: c.type === 'removed' ? null : c.doc.data() })), !waiting.size);
      }, onError));
      return () => stops.forEach((s) => s());
    },
    commit(ops) {
      const batch = writeBatch(store);
      for (const { path, value } of ops) {
        const ref = doc(store, 'users', uid, ...path.split('/'));
        if (value) batch.set(ref, value); else batch.delete(ref);
      }
      return batch.commit();
    }
  };
}

// False when changes are still waiting for a connection.
export const uploaded = (ms = 6000) => Promise.race([waitForPendingWrites(store).then(() => true, () => false), new Promise((r) => setTimeout(r, ms, false))]);

// Signs out and removes this account's invoices from the browser.
export async function leave() {
  await signOut(auth);
  try { await terminate(store); await clearIndexedDbPersistence(store); } catch { /* another tab still has it open */ }
  location.hash = '';
  location.reload();
}
