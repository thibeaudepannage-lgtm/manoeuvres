'use strict';
/* =========================================================================
   Synchronisation en ligne (Google Firebase : Authentication + Firestore).
   Offre gratuite « Spark » : jamais mise en pause, sans carte bancaire.
   - Tablette : envoie automatiquement les modifications dès qu'une connexion
     Internet est disponible (partage de connexion). La tablette reste la
     référence : rien n'est jamais effacé localement par la synchro.
   - Consultation à distance : télécharge toutes les données (lecture seule).
   Chaque enregistrement = un document « records/{id} » :
     { kind, data (texte JSON), updated_at }
   ========================================================================= */
const Sync = (() => {
  const status = { state: 'off', pending: 0, last: null, message: '' };
  const listeners = new Set();
  let busy = false, soonTimer = null;

  const C = () => window.APP_CONFIG || {};
  const EP = () => ({
    auth: 'https://identitytoolkit.googleapis.com/v1',
    token: 'https://securetoken.googleapis.com/v1',
    firestore: 'https://firestore.googleapis.com/v1',
    ...(C().endpoints || {})            // (uniquement pour les tests)
  });
  const notify = () => listeners.forEach(fn => { try { fn(status); } catch (e) { console.error(e); } });

  async function settings() {
    const s = (await DB.getLocal('cloud')) || {};
    return {
      project: String(s.project || C().firebaseProjectId || '').trim(),
      key: String(s.key || C().firebaseApiKey || '').trim(),
      email: s.email || C().adminEmail || '',
      refresh: s.refresh, access: s.access, exp: s.exp || 0
    };
  }
  async function configured() { const s = await settings(); return !!(s.project && s.key && s.refresh); }

  async function post(url, body, form = false) {
    let r;
    try {
      r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' },
        body: form ? new URLSearchParams(body).toString() : JSON.stringify(body)
      });
    } catch (e) { throw new Error('Pas de connexion Internet.'); }
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, j };
  }
  async function saveTokens(base, idToken, refresh, expiresIn) {
    await DB.setLocal('cloud', {
      project: base.project, key: base.key, email: base.email,
      refresh, access: idToken, exp: Date.now() + (Math.max(120, +expiresIn || 3600) - 60) * 1000
    });
  }

  async function login(project, key, email, password) {
    project = String(project || '').trim(); key = String(key || '').trim(); email = String(email || '').trim();
    if (!project || !key || !email || !password) throw new Error('Tous les champs sont obligatoires.');
    const { ok, j } = await post(`${EP().auth}/accounts:signInWithPassword?key=${encodeURIComponent(key)}`, { email, password, returnSecureToken: true });
    if (!ok) {
      const m = j.error?.message || '';
      if (/API_KEY|API key/i.test(m)) throw new Error('Clé API Firebase incorrecte.');
      if (/TOO_MANY/i.test(m)) throw new Error('Trop d’essais : patientez quelques minutes.');
      throw new Error('E-mail ou code incorrect.');
    }
    await saveTokens({ project, key, email }, j.idToken, j.refreshToken, j.expiresIn);
    // Vérifie l'accès à la base (identifiant de projet et règles de sécurité)
    await api('GET', '/records?pageSize=1');
  }
  async function logout() {
    const s = await settings();
    await DB.setLocal('cloud', { project: s.project, key: s.key, email: s.email });
    status.state = 'off'; notify();
  }
  async function session() {
    const s = await settings();
    if (!s.project || !s.key || !s.refresh) throw new Error('Synchronisation non configurée.');
    if (s.access && s.exp > Date.now()) return s;
    const { ok, j } = await post(`${EP().token}/token?key=${encodeURIComponent(s.key)}`, { grant_type: 'refresh_token', refresh_token: s.refresh }, true);
    if (!ok) throw new Error('Session en ligne expirée : reconnectez-vous dans Paramètres.');
    await saveTokens(s, j.id_token, j.refresh_token, j.expires_in);
    return settings();
  }
  const docsBase = s => `${EP().firestore}/projects/${encodeURIComponent(s.project)}/databases/(default)/documents`;
  const docName = (s, id) => `projects/${s.project}/databases/(default)/documents/records/${id}`;

  async function api(method, path, body) {
    const s = await session();
    let r;
    try {
      r = await fetch(docsBase(s) + path, {
        method, headers: { Authorization: 'Bearer ' + s.access, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (e) { throw new Error('Pas de connexion Internet.'); }
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      if (r.status === 403) throw new Error('Accès refusé par Firebase : vérifiez les règles de sécurité (adresse e-mail).');
      if (r.status === 404) throw new Error('Base Firestore introuvable : vérifiez l’identifiant du projet et que Firestore est bien créé.');
      throw new Error(`Erreur du serveur (${r.status}) ${t.slice(0, 160)}`);
    }
    return r.json().catch(() => ({}));
  }

  const strip = r => { const o = {}; for (const k in r) if (!k.startsWith('_') && k !== 'id' && k !== 'kind') o[k] = r[k]; return o; };

  /** Envoie les modifications locales (par paquets, chaque paquet est atomique). */
  async function push() {
    const dirty = await DB.getDirty();
    const s = await session();
    for (let i = 0; i < dirty.length; i += 15) {
      const chunk = dirty.slice(i, i + 15);
      const writes = chunk.map(r => r._del
        ? { delete: docName(s, r.id) }
        : { update: { name: docName(s, r.id), fields: {
            kind: { stringValue: r.kind },
            data: { stringValue: JSON.stringify(strip(r)) },
            updated_at: { stringValue: r._u }
          } } });
      await api('POST', ':commit', { writes });
      await DB.markClean(chunk);
      status.pending = Math.max(0, dirty.length - i - chunk.length); notify();
    }
  }

  /** Télécharge toutes les données en ligne. */
  async function pull() {
    const out = []; let token = '';
    do {
      const j = await api('GET', `/records?pageSize=100${token ? '&pageToken=' + encodeURIComponent(token) : ''}`);
      (j.documents || []).forEach(d => {
        const f = d.fields || {};
        let data = {};
        try { data = JSON.parse(f.data?.stringValue || '{}'); } catch (e) { console.warn('Document illisible', d.name); }
        out.push({ ...data, id: d.name.split('/').pop(), kind: f.kind?.stringValue, _u: f.updated_at?.stringValue });
      });
      token = j.nextPageToken || '';
    } while (token);
    return out;
  }

  /** Synchronisation de la tablette (envoi). */
  async function run({ manual = false } = {}) {
    if (busy) return;
    if (!(await configured())) { status.state = 'off'; status.pending = await DB.countDirty(); notify(); return; }
    status.pending = await DB.countDirty();
    if (!navigator.onLine) { status.state = 'offline'; notify(); return; }
    if (!status.pending && !manual) { status.state = 'ok'; notify(); return; }
    busy = true; status.state = 'busy'; notify();
    try {
      await push();
      status.state = 'ok'; status.last = new Date(); status.message = '';
      await DB.setLocal('lastSync', status.last.toISOString());
    } catch (e) {
      status.state = navigator.onLine ? 'error' : 'offline'; status.message = e.message;
      if (manual) throw e;
    } finally {
      busy = false; status.pending = await DB.countDirty(); notify();
    }
  }
  function soon() { clearTimeout(soonTimer); soonTimer = setTimeout(() => run().catch(() => {}), 2500); }

  async function start() {
    const l = await DB.getLocal('lastSync'); if (l) status.last = new Date(l);
    window.addEventListener('online', () => run().catch(() => {}));
    window.addEventListener('offline', () => { status.state = 'offline'; notify(); });
    setInterval(() => run().catch(() => {}), 60 * 1000);
    run().catch(() => {});
  }

  return { status, onChange: fn => listeners.add(fn), settings, configured, login, logout, session, push, pull, run, soon, start };
})();
