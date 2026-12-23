import { isBlank } from './calc.js';
import { cleanClient, cleanInvoice, cleanSettings, emptyDb } from './store.js';

// Compares records whatever order their fields arrive in.
export const stable = (v) => JSON.stringify(v, (_, x) =>
  (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));

const CLEAN = { invoices: cleanInvoice, clients: cleanClient, settings: cleanSettings };
const split = (path) => path.split('/');

// The app's data as one record per path: settings/main, clients/{id}, invoices/{id}.
export function flatten(db) {
  const out = new Map([['settings/main', db.settings]]);
  for (const c of db.clients) out.set('clients/' + c.id, c);
  for (const i of db.invoices) if (!isBlank(i)) out.set('invoices/' + i.id, i);
  return out;
}

// `known` holds what the account is believed to contain, so only real changes are sent.
export const newKnown = () => new Map([['settings/main', stable(emptyDb().settings)]]);

export function changes(db, known) {
  const flat = flatten(db), ops = [];
  for (const [path, value] of flat) if (known.get(path) !== stable(value)) ops.push({ path, value });
  for (const path of known.keys()) if (!flat.has(path)) ops.push({ path, value: null });
  return ops;
}

// Brings in changes from the account, keeping anything edited here and not sent yet.
export function merge(db, known, incoming) {
  const flat = flatten(db);
  let next = db;
  for (const { path, value } of incoming) {
    const [kind, id] = split(path);
    const mine = flat.get(path), before = known.get(path);
    const edited = (mine === undefined ? undefined : stable(mine)) !== before;
    const theirs = value === null ? null : kind === 'settings' ? cleanSettings(value) : { ...CLEAN[kind](value), id };
    if (theirs === null) known.delete(path); else known.set(path, stable(theirs));
    if (edited || (theirs !== null && mine !== undefined && stable(mine) === stable(theirs))) continue;
    if (kind === 'settings') next = { ...next, settings: theirs || emptyDb().settings };
    else {
      const rest = next[kind], has = rest.some((x) => x.id === id);
      next = { ...next, [kind]: theirs === null ? rest.filter((x) => x.id !== id) : has ? rest.map((x) => (x.id === id ? theirs : x)) : [...rest, theirs] };
    }
  }
  return next;
}

// Firestore limits the size of one request, so big restores go up in parts.
export function chunks(ops, maxOps = 400, maxChars = 4e6) {
  const out = [];
  let size = 0;
  for (const op of ops) {
    const n = op.value ? stable(op.value).length : 0;
    if (!out.length || out.at(-1).length >= maxOps || size + n > maxChars) { out.push([]); size = 0; }
    out.at(-1).push(op); size += n;
  }
  return out;
}

// Adds this browser's older invoices to an account without replacing what is there.
export function addLocal(db, local) {
  const add = (mine, theirs) => [...mine, ...theirs.filter((t) => !mine.some((m) => m.id === t.id))];
  return {
    ...db,
    settings: stable(db.settings) === stable(emptyDb().settings) ? local.settings : db.settings,
    clients: add(db.clients, local.clients),
    invoices: add(db.invoices, local.invoices)
  };
}

/**
 * Keeps one account's data in step. `remote.watch(onChange, onError)` reports
 * [{path, value|null}] and returns a stop function; `remote.commit(ops)` saves.
 */
export function createSync(remote, { onDb, onReady, onError, onSaved, wait = 700 }) {
  const known = newKnown();
  let db = emptyDb(), timer = 0;
  const flush = async () => {
    clearTimeout(timer); timer = 0;
    const ops = changes(db, known);
    if (!ops.length) return;
    // Marked as known now, so typing during a save is seen as a newer change.
    const before = new Map(ops.map(({ path }) => [path, known.get(path)]));
    for (const { path, value } of ops) if (value) known.set(path, stable(value)); else known.delete(path);
    // Sent together: offline, a save waits for a connection and must not hold up the rest.
    await Promise.all(chunks(ops).map(async (part) => {
      try { await remote.commit(part); onSaved?.(); }
      catch (e) {
        // Put it back as unsent, unless the account has moved on since.
        for (const { path, value } of part) {
          if (known.get(path) !== (value ? stable(value) : undefined)) continue;
          const old = before.get(path);
          if (old === undefined) known.delete(path); else known.set(path, old);
        }
        onError(e, 'save');
      }
    }));
  };
  const stop = remote.watch((incoming, ready) => {
    const next = merge(db, known, incoming);
    if (next !== db) { db = next; onDb(db); }
    if (ready) onReady();
  }, (e) => onError(e, 'load'));
  return {
    set(change) {
      const next = typeof change === 'function' ? change(db) : change;
      if (next === db) return;
      db = next; onDb(db);
      clearTimeout(timer); timer = setTimeout(flush, wait);
    },
    flush,
    pending: () => changes(db, known).length > 0,
    stop() { clearTimeout(timer); stop(); }
  };
}
