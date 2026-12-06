'use strict';
/* =========================================================================
   Stockage local (IndexedDB) — fonctionne entièrement hors ligne.
   Chaque enregistrement : { id, kind, ...champs, _u (date modif), _dirty (à synchroniser) }
   kinds : config | agent | man (manœuvre) | sig (émargement) | log (journal)
   ========================================================================= */
const DB = (() => {
  const COLL = { agent: 'agents', man: 'manoeuvres', sig: 'emargements', log: 'journal' };
  const state = { config: {}, agents: new Map(), manoeuvres: new Map(), emargements: new Map(), journal: new Map() };
  let idb = null;

  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const done = t => new Promise((res, rej) => {
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('Enregistrement annulé'));
  });

  async function open(mode) {
    const name = mode === 'consultation' ? 'manoeuvres-consultation' : 'manoeuvres-caserne';
    idb = await new Promise((res, rej) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('local')) d.createObjectStore('local', { keyPath: 'key' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('Base de données bloquée : fermez les autres onglets de l’application.'));
    });
    await loadAll();
  }

  function clearMemory() {
    state.config = {};
    Object.values(COLL).forEach(c => state[c].clear());
  }
  function toMemory(rec) {
    if (rec._del) return;
    if (rec.kind === 'config') state.config = rec;
    else if (COLL[rec.kind]) state[COLL[rec.kind]].set(rec.id, rec);
  }
  function dropMemory(rec) {
    if (rec.kind === 'config') state.config = {};
    else if (COLL[rec.kind]) state[COLL[rec.kind]].delete(rec.id);
  }

  async function loadAll() {
    clearMemory();
    const all = await req(idb.transaction('records').objectStore('records').getAll());
    all.forEach(toMemory);
  }

  /** Enregistre plusieurs enregistrements dans UNE transaction (tout ou rien). */
  async function putMany(recs, { dirty = true } = {}) {
    const now = new Date().toISOString();
    const t = idb.transaction('records', 'readwrite');
    const s = t.objectStore('records');
    const saved = recs.map(r => {
      const x = { ...r, _u: now, _dirty: dirty ? 1 : 0 };
      delete x._del;
      s.put(x);
      return x;
    });
    await done(t);
    saved.forEach(toMemory);
    return saved;
  }
  const put = async (rec, o) => (await putMany([rec], o))[0];

  /** Insère seulement si l'identifiant n'existe pas encore (empêche la double signature). */
  async function insertNew(rec) {
    const now = new Date().toISOString();
    const t = idb.transaction('records', 'readwrite');
    const s = t.objectStore('records');
    const x = { ...rec, _u: now, _dirty: 1 };
    let exists = false;
    const g = s.get(rec.id);
    g.onsuccess = () => {
      if (g.result && !g.result._del) { exists = true; return; }
      s.put(x);
    };
    await done(t);
    if (exists) throw new Error('DEJA');
    toMemory(x);
    return x;
  }

  /** Suppression : on garde une « pierre tombale » le temps de la synchroniser. */
  async function removeMany(recs) {
    const now = new Date().toISOString();
    const t = idb.transaction('records', 'readwrite');
    const s = t.objectStore('records');
    recs.forEach(r => s.put({ id: r.id, kind: r.kind, _del: 1, _dirty: 1, _u: now }));
    await done(t);
    recs.forEach(dropMemory);
  }

  async function getDirty() {
    const all = await req(idb.transaction('records').objectStore('records').getAll());
    return all.filter(r => r._dirty);
  }
  async function countDirty() { return (await getDirty()).length; }

  /** Après envoi réussi : marque comme synchronisé (si pas modifié entre-temps). */
  async function markClean(sent) {
    const t = idb.transaction('records', 'readwrite');
    const s = t.objectStore('records');
    sent.forEach(r => {
      const g = s.get(r.id);
      g.onsuccess = () => {
        const cur = g.result;
        if (!cur || cur._u !== r._u) return;
        if (cur._del) s.delete(r.id);
        else { cur._dirty = 0; s.put(cur); }
      };
    });
    await done(t);
  }

  /** Remplace toutes les données (consultation à distance, restauration). */
  async function replaceAll(records, { dirty = false } = {}) {
    const t = idb.transaction('records', 'readwrite');
    const s = t.objectStore('records');
    s.clear();
    const now = new Date().toISOString();
    records.forEach(r => { const x = { ...r, _u: r._u || now, _dirty: dirty ? 1 : 0 }; delete x._del; s.put(x); });
    await done(t);
    await loadAll();
  }

  async function allRecords() {
    const all = await req(idb.transaction('records').objectStore('records').getAll());
    return all.filter(r => !r._del);
  }

  async function getLocal(key) {
    const r = await req(idb.transaction('local').objectStore('local').get(key));
    return r ? r.value : undefined;
  }
  async function setLocal(key, value) {
    const t = idb.transaction('local', 'readwrite');
    if (value === undefined) t.objectStore('local').delete(key);
    else t.objectStore('local').put({ key, value });
    await done(t);
  }

  return { state, open, put, putMany, insertNew, removeMany, getDirty, countDirty, markClean, replaceAll, allRecords, getLocal, setLocal, loadAll };
})();
