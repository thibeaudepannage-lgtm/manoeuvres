'use strict';
/* =========================================================================
   Gestion des manœuvres & émargement — application principale
   ========================================================================= */
const S = DB.state;
let MODE = localStorage.getItem('mode'); // 'tablette' | 'consultation' | null
const RO = () => MODE === 'consultation';
const app = document.getElementById('app');

/* ------------------------------ Utilitaires ------------------------------ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = () => new Date().toISOString();
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const curYear = () => new Date().getFullYear();
function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map(x => x.toString(16).padStart(2, '0')).join('');
}
const dateLong = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
const dateShort = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR') : '';
const dateMed = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const timeStr = isoStr => isoStr ? new Date(isoStr).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
const dateTime = isoStr => isoStr ? `${new Date(isoStr).toLocaleDateString('fr-FR')} à ${timeStr(isoStr)}` : '';
const pct = x => x == null || isNaN(x) ? '—' : (Math.round(x * 1000) / 10).toString().replace('.', ',') + ' %';
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

function go(path) { const h = '#/' + path; if (location.hash === h) render(); else location.hash = h; }
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name.replace(/[\\/:*?"<>|]+/g, '-');
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');

/* ------------------------------ Icônes ------------------------------ */
const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  pen: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z"/><path d="M14 6l3 3"/>',
  chart: '<path d="M4 20V11M10 20V4M16 20v-7M2 20h20"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7"/><path d="M16 4a4 4 0 010 8M22 21c0-3-2-6-5-7"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 017.5-2"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 17V5M7 10l5-5 5 5M4 21h16"/>',
  cloud: '<path d="M7 18h10a4 4 0 000-8 6 6 0 00-11.5 1.5A3.5 3.5 0 007 18z"/>',
  cloudoff: '<path d="M7 18h10a4 4 0 001.5-7.7M14.5 6.3A6 6 0 005.5 11.5 3.5 3.5 0 007 18"/><path d="M3 3l18 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>',
  refresh: '<path d="M20 12a8 8 0 11-2.3-5.7M20 4v5h-5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
};
const ic = (n, s = 24) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ------------------------------ Toast & modales ------------------------------ */
function toast(msg, type = '') {
  const el = document.createElement('div'); el.className = 'toast ' + type; el.textContent = msg;
  $('#toast').appendChild(el); setTimeout(() => el.remove(), type === 'err' ? 6000 : 3500);
}
function modal(html, { wide = false, full = false, closable = true } = {}) {
  const back = document.createElement('div'); back.className = 'modal-back';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''} ${full ? 'full' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  $('#modal-root').appendChild(back);
  const close = () => back.remove();
  back.addEventListener('click', e => { if (e.target.closest('[data-close]') || (closable && e.target === back)) close(); });
  return { el: back, close };
}
function confirmBox({ title, body = '', ok = 'Confirmer', danger = false, icon = 'alert' }) {
  return new Promise(res => {
    const m = modal(`<h2 class="mh">${ic(icon)} ${esc(title)}</h2><div class="mb">${body}</div>
      <div class="row end"><button class="btn ghost" data-r="0">Annuler</button><button class="btn ${danger ? 'red' : ''}" data-r="1">${esc(ok)}</button></div>`, { closable: false });
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { m.close(); res(b.dataset.r === '1'); } });
  });
}
async function guard(fn, btn) {
  if (btn) btn.disabled = true;
  try { return await fn(); }
  catch (e) { console.error(e); toast(e.message || 'Une erreur est survenue.', 'err'); }
  finally { if (btn) btn.disabled = false; }
}

/* ------------------------------ Données métier ------------------------------ */
const yearOf = m => +m.date.slice(0, 4);
const sigId = (manId, agentId) => `${manId}__${agentId}`;
const sigOf = (manId, agentId) => S.emargements.get(sigId(manId, agentId));
const agentName = a => a ? `${(a.nom || '').toUpperCase()} ${a.prenom || ''}`.trim() : 'Agent supprimé';
const cmpAgents = (a, b) => (a?.nom || '').localeCompare(b?.nom || '', 'fr') || (a?.prenom || '').localeCompare(b?.prenom || '', 'fr');
const sortedAgents = (all = false) => [...S.agents.values()].filter(a => all || a.actif).sort(cmpAgents);
const sortedMans = () => [...S.manoeuvres.values()].sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));
const agentsOf = m => m.agentIds.map(id => S.agents.get(id) || { id, nom: 'Agent supprimé', prenom: '' }).sort(cmpAgents);
const openMans = () => sortedMans().filter(m => m.statut === 'ouverte');

function manCounts(m) {
  let p = 0, a = 0, w = 0;
  for (const id of m.agentIds) {
    const s = sigOf(m.id, id);
    if (s && s.statut === 'present') p++;
    else if ((s && s.statut === 'absent') || m.statut === 'cloturee') a++;
    else w++;
  }
  return { conv: m.agentIds.length, p, a, w, taux: (p + a) ? p / (p + a) : null };
}
/** Statistiques sur les manœuvres CLÔTURÉES. year = nombre ou null (toutes années). */
function computeStats(year) {
  const mans = sortedMans().filter(m => m.statut === 'cloturee' && (!year || yearOf(m) === year));
  const perAgent = new Map(); let P = 0, A = 0;
  for (const m of mans) {
    for (const id of m.agentIds) {
      const pres = sigOf(m.id, id)?.statut === 'present';
      const e = perAgent.get(id) || { conv: 0, p: 0, a: 0 };
      e.conv++; pres ? e.p++ : e.a++;
      perAgent.set(id, e); pres ? P++ : A++;
    }
  }
  return { mans, P, A, taux: (P + A) ? P / (P + A) : null, perAgent, last: mans[mans.length - 1] };
}
function monthly(year) {
  const out = Array.from({ length: 12 }, () => ({ P: 0, A: 0, n: 0, taux: null }));
  computeStats(year).mans.forEach(m => {
    const k = manCounts(m); const o = out[+m.date.slice(5, 7) - 1];
    o.P += k.p; o.A += k.a; o.n++;
  });
  out.forEach(o => { o.taux = (o.P + o.A) ? o.P / (o.P + o.A) : null; });
  return out;
}
function years() {
  const set = new Set([curYear()]);
  const start = +S.config.anneeDepart || curYear();
  for (let y = start; y <= curYear(); y++) set.add(y);
  S.manoeuvres.forEach(m => set.add(yearOf(m)));
  return [...set].sort((a, b) => b - a);
}
function logRec(m, action, details, motif) {
  return { id: uid(), kind: 'log', at: iso(), manId: m ? m.id : null, year: m ? yearOf(m) : null,
    manLabel: m ? `${dateShort(m.date)} — ${m.theme}` : '', action, details: details || '', motif: motif || '' };
}
async function save(recs) { const r = await DB.putMany(recs); if (MODE === 'tablette') Sync.soon(); return r; }

/* ------------------------------ Session administrateur ------------------------------ */
const ADMIN_TTL = 15 * 60 * 1000;
const Session = {
  ok() { return MODE === 'consultation' ? !!S.cloudOk : +sessionStorage.getItem('adminUntil') > Date.now(); },
  start() { sessionStorage.setItem('adminUntil', String(Date.now() + ADMIN_TTL)); },
  touch() { if (MODE === 'tablette' && this.ok()) this.start(); },
  end() { sessionStorage.removeItem('adminUntil'); }
};
const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function hashPwd(pwd, saltB64) {
  if (!crypto.subtle) throw new Error('Connexion non sécurisée : l’application doit être ouverte en https.');
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pwd), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256);
  return { salt: b64(salt), hash: b64(new Uint8Array(bits)) };
}

/* ------------------------------ Images (logo) ------------------------------ */
function fileToJpeg(file, max = 500) {
  return new Promise((res, rej) => {
    if (!file.type.startsWith('image/')) return rej(new Error('Le fichier choisi n’est pas une image.'));
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Image illisible.')); };
    img.src = url;
  });
}
const DEFAULT_LOGO = 'icons/logo.png';
function defaultLogoJpeg() { return fetch(DEFAULT_LOGO).then(r => r.blob()).then(b => fileToJpeg(b)).catch(() => null); }
function hero(sub) {
  const cfg = S.config || {};
  return `<div class="hero"><img src="${cfg.logo || DEFAULT_LOGO}" alt="Logo"><div><div class="hero-t">${esc(cfg.caserne || 'Sapeurs-Pompiers d’Épieds-en-Beauce')}</div><div class="hero-s">${sub}</div></div></div>`;
}
function readFileText(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(file); }); }

/* ------------------------------ Barre supérieure ------------------------------ */
function syncBadge() {
  if (MODE !== 'tablette') return '';
  const s = Sync.status;
  const map = {
    off: ['cloudoff', 'Synchro non configurée', 'gray'],
    offline: ['cloudoff', s.pending ? `Hors ligne · ${s.pending} à envoyer` : 'Hors ligne · à jour', s.pending ? 'orange' : 'gray'],
    busy: ['refresh', 'Synchronisation…', 'blue'],
    ok: ['cloud', s.pending ? `${s.pending} à envoyer` : `Synchronisé${s.last ? ' ' + timeStr(s.last.toISOString()) : ''}`, s.pending ? 'orange' : 'green'],
    error: ['alert', 'Erreur de synchro', 'red']
  };
  const [i, t, c] = map[s.state] || map.off;
  return `<span class="sync ${c}" title="${esc(s.message || '')}">${ic(i, 20)}<span class="hide-sm">${esc(t)}</span></span>`;
}
function renderTopbar(path) {
  const cfg = S.config;
  const kiosk = path.startsWith('emargement');
  const logo = `<img src="${cfg.logo || DEFAULT_LOGO}" alt="">`;
  let right = '';
  if (MODE) {
    right += `<span id="syncbadge">${syncBadge()}</span>`;
    if (RO()) right += `<span class="tag-ro">${ic('eye', 18)}<span class="hide-sm">Consultation</span></span>`;
    if (path !== '') right += `<a class="tbtn" href="#/">${ic('home')}<span class="hide-sm">Accueil</span></a>`;
    if (!kiosk && MODE === 'tablette' && S.config.caserne) {
      right += Session.ok()
        ? `<button class="tbtn" id="lockbtn">${ic('lock')}<span class="hide-sm">Verrouiller</span></button>`
        : `<a class="tbtn" href="#/connexion">${ic('unlock')}<span class="hide-sm">Administrateur</span></a>`;
    }
  }
  $('#topbar').innerHTML = `<a class="brand" href="#/">${logo}<span class="bt">${esc(cfg.caserne || 'Gestion des manœuvres')}<small>Manœuvres &amp; émargement</small></span></a><div class="top-actions">${right}</div>`;
  $('#lockbtn')?.addEventListener('click', () => { Session.end(); toast('Espace administrateur verrouillé.'); go(''); });
}
Sync.onChange(() => { const b = $('#syncbadge'); if (b) b.innerHTML = syncBadge(); });

/* ------------------------------ Routeur ------------------------------ */
const routes = [
  [/^$/, viewHome],
  [/^bienvenue$/, viewWelcome, { any: 1 }],
  [/^installation$/, viewSetup, { any: 1 }],
  [/^connexion$/, viewLogin, { any: 1 }],
  [/^emargement$/, viewEmargList, { tablet: 1 }],
  [/^emargement\/([\w-]+)$/, viewEmarg, { tablet: 1 }],
  [/^manoeuvres$/, viewManList, { admin: 1 }],
  [/^manoeuvre\/nouvelle$/, viewManForm, { admin: 1, write: 1 }],
  [/^manoeuvre\/([\w-]+)\/modifier$/, viewManForm, { admin: 1, write: 1 }],
  [/^manoeuvre\/([\w-]+)$/, viewManDetail, { admin: 1 }],
  [/^agents$/, viewAgents, { admin: 1 }],
  [/^agent\/([\w-]+)$/, viewAgent, { admin: 1 }],
  [/^statistiques$/, viewStats, { admin: 1 }],
  [/^export$/, viewExport, { admin: 1 }],
  [/^archives$/, viewArchives, { admin: 1 }],
  [/^archives\/(\d{4})$/, viewArchiveYear, { admin: 1 }],
  [/^parametres$/, viewSettings, { admin: 1 }],
  [/^journal$/, viewJournal, { admin: 1 }]
];
function parseHash() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [path, qs] = h.split('?');
  return { path: path || '', q: Object.fromEntries(new URLSearchParams(qs || '')) };
}
async function render() {
  const { path, q } = parseHash();
  $('#modal-root').innerHTML = '';
  if (!MODE) { if (path !== 'bienvenue') return go('bienvenue'); }
  else if (MODE === 'tablette' && !S.config.caserne && path !== 'installation') return go('installation');
  else if (MODE === 'consultation' && !Session.ok() && path !== 'connexion' && path !== 'bienvenue') return go('connexion');
  for (const [re, fn, opt = {}] of routes) {
    const m = path.match(re);
    if (!m) continue;
    if (opt.admin && !Session.ok()) { sessionStorage.setItem('afterLogin', path + (location.hash.includes('?') ? '?' + location.hash.split('?')[1] : '')); return go('connexion'); }
    if (opt.write && RO()) { toast('Mode consultation : modification impossible.'); return go(''); }
    if (opt.tablet && RO()) { toast('L’émargement se fait uniquement sur la tablette.'); return go(''); }
    renderTopbar(path);
    window.scrollTo(0, 0);
    try { await fn(...m.slice(1), q); }
    catch (e) { console.error(e); app.innerHTML = `<div class="alert danger">${ic('alert')} ${esc(e.message)}</div>`; }
    return;
  }
  go('');
}
window.addEventListener('hashchange', render);

/* =========================================================================
   VUES
   ========================================================================= */

/* ---------- Bienvenue (choix du mode) ---------- */
function viewWelcome() {
  renderTopbar('bienvenue');
  app.innerHTML = `
  ${hero('Manœuvres &amp; émargement')}
  <h1>Bienvenue</h1>
  <p class="lead">Comment cet appareil va-t-il être utilisé&nbsp;?</p>
  <div class="tiles">
    <button class="tile" data-mode="tablette"><span class="ic">${ic('pen', 34)}</span>
      <div><strong>Tablette de la caserne</strong><span>Installation principale : création des manœuvres, émargement des agents, statistiques. Fonctionne sans Internet.</span></div></button>
    <button class="tile" data-mode="consultation"><span class="ic">${ic('chart', 34)}</span>
      <div><strong>Consultation à distance</strong><span>Depuis chez vous : statistiques, tableaux, PDF et Excel à partir des données synchronisées (Internet nécessaire).</span></div></button>
  </div>
  <p class="muted small center">Ce choix est mémorisé sur cet appareil.</p>`;
  $$('[data-mode]').forEach(b => b.addEventListener('click', () => { localStorage.setItem('mode', b.dataset.mode); location.hash = '#/'; location.reload(); }));
}

/* ---------- Installation initiale (tablette) ---------- */
function viewSetup() {
  if (S.config.caserne) return go('');
  let logo = null;
  app.innerHTML = `
  <h1>Paramétrage initial</h1>
  <p class="lead">Ces informations pourront être modifiées plus tard dans les paramètres.</p>
  <form id="setup" class="card" autocomplete="off">
    <h2 class="first">1. La caserne</h2>
    <label class="f">Nom de la caserne<input name="caserne" required maxlength="80" value="Sapeurs-Pompiers d’Épieds-en-Beauce"></label>
    <div class="f"><b>Logo de la caserne</b> <span class="muted small">(facultatif)</span>
      <div class="row mt"><div id="logoprev" class="logo-prev">${ic('shield', 40)}</div>
      <label class="btn secondary">${ic('upload')} Choisir une image<input type="file" accept="image/*" id="logofile" hidden></label></div></div>
    <label class="f">Année de départ<input name="annee" type="number" min="2000" max="2100" required value="${curYear()}"></label>

    <h2>2. Accès administrateur</h2>
    <p class="muted small">Seul l’administrateur peut créer et clôturer les manœuvres, gérer les agents, consulter les statistiques et exporter. Les agents n’ont besoin d’aucun code.</p>
    <label class="f">Identifiant<input name="user" required minlength="3" maxlength="40" autocapitalize="none"></label>
    <div class="grid2">
      <label class="f">Mot de passe (6 caractères minimum)<input name="pwd" type="password" required minlength="6"></label>
      <label class="f">Confirmer le mot de passe<input name="pwd2" type="password" required minlength="6"></label>
    </div>

    <h2>3. Liste des agents</h2>
    <p class="muted small">Un agent par ligne, sous la forme <b>NOM Prénom</b>. Vous pourrez aussi les ajouter plus tard.</p>
    <label class="f"><textarea name="agents" rows="8" placeholder="DUPONT Jean&#10;MARTIN Claire"></textarea></label>

    <button class="btn big green" type="submit">${ic('check')} Terminer l’installation</button>
  </form>
  <div class="card">
    <h2 class="first">Réinstallation</h2>
    <p class="muted">Vous changez de tablette ? Restaurez un fichier de sauvegarde (.json) exporté depuis l’application.</p>
    <label class="btn secondary">${ic('upload')} Restaurer une sauvegarde<input type="file" accept=".json,application/json" id="restorefile" hidden></label>
  </div>
  <p class="center"><button class="linkbtn" id="chgmode">Changer le mode de cet appareil</button></p>`;
  $('#chgmode').addEventListener('click', () => { localStorage.removeItem('mode'); location.reload(); });
  defaultLogoJpeg().then(d => { if (d && !logo) { logo = d; $('#logoprev').innerHTML = `<img src="${logo}" alt="Logo">`; } });
  $('#logofile').addEventListener('change', e => guard(async () => {
    const f = e.target.files[0]; if (!f) return;
    logo = await fileToJpeg(f); $('#logoprev').innerHTML = `<img src="${logo}" alt="Logo">`;
  }));
  $('#restorefile').addEventListener('change', e => guard(() => restoreBackup(e.target.files[0])));
  $('#setup').addEventListener('submit', e => {
    e.preventDefault();
    guard(async () => {
      const f = new FormData(e.target);
      if (f.get('pwd') !== f.get('pwd2')) throw new Error('Les deux mots de passe ne correspondent pas.');
      const agents = parseAgentLines(f.get('agents'));
      const h = await hashPwd(f.get('pwd'));
      await DB.setLocal('admin', { user: f.get('user').trim(), ...h });
      await save([{ id: 'config', kind: 'config', caserne: f.get('caserne').trim(), logo, anneeDepart: +f.get('annee'), createdAt: iso() }, ...agents]);
      Session.start();
      navigator.storage?.persist?.();
      toast('Installation terminée. Bienvenue !', 'ok');
      go('');
    }, e.submitter);
  });
}
function parseAgentLines(txt) {
  return String(txt || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const parts = l.split(/\s+/);
    let nom, prenom;
    const upper = parts.filter(p => p === p.toUpperCase() && /\p{L}/u.test(p));
    if (upper.length && upper.length < parts.length) { nom = upper.join(' '); prenom = parts.filter(p => !upper.includes(p)).join(' '); }
    else { nom = parts[0]; prenom = parts.slice(1).join(' '); }
    return { id: uid(), kind: 'agent', nom: nom.toUpperCase(), prenom: cap(prenom), actif: true, createdAt: iso() };
  });
}

/* ---------- Connexion ---------- */
let failCount = 0, lockUntil = 0;
async function viewLogin() {
  if (Session.ok()) return go('');
  if (MODE === 'consultation') return viewCloudLogin();
  app.innerHTML = `
  <div class="narrow">
    <div class="card center-card">
      <div class="big-ic">${ic('lock', 40)}</div>
      <h1>Espace administrateur</h1>
      <form id="login" autocomplete="off">
        <label class="f">Identifiant<input name="user" required autocapitalize="none" autofocus></label>
        <label class="f">Mot de passe<input name="pwd" type="password" required></label>
        <button class="btn big" type="submit" style="width:100%">${ic('unlock')} Se connecter</button>
      </form>
    </div>
    <p class="muted small center">La session se verrouille automatiquement après 15 minutes d’inactivité, et à l’ouverture de l’émargement.</p>
  </div>`;
  $('#login').addEventListener('submit', e => {
    e.preventDefault();
    guard(async () => {
      if (Date.now() < lockUntil) throw new Error(`Trop d’essais. Réessayez dans ${Math.ceil((lockUntil - Date.now()) / 1000)} s.`);
      const f = new FormData(e.target);
      const a = await DB.getLocal('admin');
      if (!a) throw new Error('Aucun administrateur configuré : restaurez une sauvegarde ou réinstallez.');
      const h = await hashPwd(f.get('pwd'), a.salt);
      if (f.get('user').trim() !== a.user || h.hash !== a.hash) {
        failCount++; if (failCount >= 5) { lockUntil = Date.now() + 30000; failCount = 0; }
        throw new Error('Identifiant ou mot de passe incorrect.');
      }
      failCount = 0; Session.start();
      const next = sessionStorage.getItem('afterLogin') || ''; sessionStorage.removeItem('afterLogin');
      go(next);
    }, e.submitter);
  });
}
async function viewCloudLogin() {
  const s = await Sync.settings();
  const needCfg = !s.project || !s.key;
  app.innerHTML = `
  <div class="narrow">
    <div class="card center-card">
      <div class="big-ic">${ic('chart', 40)}</div>
      <h1>Consultation à distance</h1>
      <p class="muted">Accès réservé à l’administrateur.</p>
      <form id="clogin">
        <div ${needCfg ? '' : 'hidden'} id="cfgfields">
          <label class="f">ID du projet Firebase<input name="project" value="${esc(s.project)}" placeholder="ex. manoeuvres-epieds" autocapitalize="none" ${needCfg ? 'required' : ''}></label>
          <label class="f">Clé API Web<input name="key" value="${esc(s.key)}" placeholder="AIzaSy…" autocapitalize="none" ${needCfg ? 'required' : ''}></label>
        </div>
        <label class="f">E-mail administrateur<input name="email" type="email" value="${esc(s.email)}" required></label>
        <label class="f">Code d’accès<input name="pwd" type="password" required autofocus></label>
        <button class="btn big" type="submit" style="width:100%">${ic('unlock')} Accéder aux statistiques</button>
      </form>
      ${needCfg ? '' : '<p class="small"><button class="linkbtn" id="showcfg">Modifier les paramètres du projet Firebase</button></p>'}
    </div>
    <p class="center"><button class="linkbtn" id="chgmode">Changer le mode de cet appareil</button></p>
  </div>`;
  $('#showcfg')?.addEventListener('click', () => { $('#cfgfields').hidden = false; });
  $('#chgmode').addEventListener('click', () => { localStorage.removeItem('mode'); location.reload(); });
  $('#clogin').addEventListener('submit', e => {
    e.preventDefault();
    guard(async () => {
      const f = new FormData(e.target);
      await Sync.login(f.get('project') || s.project, f.get('key') || s.key, f.get('email'), f.get('pwd'));
      S.cloudOk = true;
      await refreshRemote();
      const next = sessionStorage.getItem('afterLogin') || ''; sessionStorage.removeItem('afterLogin');
      go(next);
    }, e.submitter);
  });
}
async function refreshRemote() {
  const recs = await Sync.pull();
  await DB.replaceAll(recs, { dirty: false });
  await DB.setLocal('lastPull', iso());
  toast(`Données à jour (${S.manoeuvres.size} manœuvre(s)).`, 'ok');
}

/* ---------- Accueil ---------- */
async function viewHome() {
  const opens = openMans();
  const admin = Session.ok();
  const lastPull = RO() ? await DB.getLocal('lastPull') : null;
  const banner = opens.map(m => {
    const k = manCounts(m);
    return `<div class="banner">
      <div class="b-txt"><span class="badge b-orange">${ic('clock', 16)} Émargement en cours</span>
        <strong>${esc(m.theme)}</strong><span>${esc(cap(dateLong(m.date)))} · ${k.p} / ${k.conv} signature(s)</span></div>
      ${RO() ? '' : `<a class="btn big green" href="#/emargement/${m.id}">${ic('pen')} Ouvrir l’émargement</a>`}
    </div>`;
  }).join('');
  const tile = (href, icon, t, sub, lock, disabled) => `<a class="tile ${disabled ? 'disabled' : ''}" href="${disabled ? 'javascript:void(0)' : href}">
      <span class="ic">${ic(icon, 34)}</span><div><strong>${t}</strong><span>${sub}</span></div>${lock && !admin ? `<span class="lockmark">${ic('lock', 18)}</span>` : ''}</a>`;
  app.innerHTML = `
  ${RO() ? `<div class="alert info">${ic('eye')} <div>Mode consultation (lecture seule). ${lastPull ? `Données récupérées le ${esc(dateTime(lastPull))}.` : 'Données pas encore récupérées.'} <button class="linkbtn" id="refresh">Actualiser</button></div></div>` : ''}
  ${hero(esc(cap(dateLong(new Date().toLocaleDateString('fr-CA')))))}
  ${banner}
  <div class="tiles">
    ${tile('#/manoeuvres', 'calendar', 'Manœuvres', 'Créer, suivre et clôturer les manœuvres', true)}
    ${tile('#/emargement', 'pen', 'Émargement', RO() ? 'Uniquement sur la tablette de la caserne' : 'Signature des agents sur la tablette', false, RO())}
    ${tile('#/statistiques', 'chart', 'Statistiques', 'Tableau de bord, par agent, mensuel, annuel', true)}
    ${tile('#/archives', 'archive', 'Archives', 'Années précédentes, PDF annuel', true)}
  </div>
  <div class="minis">
    <a class="mini" href="#/agents">${ic('users')} Gestion des agents</a>
    <a class="mini" href="#/export">${ic('download')} Export annuel</a>
    <a class="mini" href="#/parametres">${ic('settings')} Paramètres &amp; sauvegarde</a>
    <a class="mini" href="#/journal">${ic('list')} Journal des modifications</a>
  </div>`;
  $('#refresh')?.addEventListener('click', e => guard(async () => { await refreshRemote(); render(); }, e.target));
}

/* ---------- Émargement ---------- */
function viewEmargList() {
  const opens = openMans();
  if (opens.length === 1) return go('emargement/' + opens[0].id);
  if (Session.ok()) { Session.end(); toast('Session administrateur verrouillée pour l’émargement.'); renderTopbar('emargement'); }
  app.innerHTML = `<h1>Émargement</h1>` + (opens.length ? `<p class="lead">Choisissez la manœuvre :</p>` + opens.map(m => `
    <a class="list-item big" href="#/emargement/${m.id}"><span class="li-ic">${ic('calendar', 30)}</span>
      <span class="grow"><strong>${esc(m.theme)}</strong><span class="muted">${esc(cap(dateLong(m.date)))}</span></span>${ic('back', 28).replace('M15 18l-6-6 6-6', 'M9 6l6 6-6 6')}</a>`).join('')
    : `<div class="empty">${ic('calendar', 56)}<h2>Aucune manœuvre ouverte</h2><p>L’administrateur doit d’abord créer la manœuvre du jour.</p></div>`);
}
function viewEmarg(id) {
  const m = S.manoeuvres.get(id);
  if (!m) { app.innerHTML = `<div class="empty"><h2>Manœuvre introuvable</h2><a class="btn" href="#/">Accueil</a></div>`; return; }
  if (Session.ok()) { Session.end(); toast('Session administrateur verrouillée pour l’émargement.'); renderTopbar('emargement'); }
  const draw = () => {
    const cur = S.manoeuvres.get(id);
    const k = manCounts(cur);
    const closed = cur.statut === 'cloturee';
    app.innerHTML = `
    <div class="emarg-head">
      <div><div class="muted">${esc(cap(dateLong(cur.date)))}</div><h1 class="m0">${esc(cur.theme)}</h1></div>
      <div class="counter"><b>${k.p}</b> / ${k.conv}<span>signature${k.p > 1 ? 's' : ''}</span></div>
    </div>
    ${closed ? `<div class="alert danger">${ic('lock')} Cette manœuvre est clôturée : l’émargement n’est plus possible.</div>`
      : `<div class="howto">${ic('user')} <b>Touchez votre nom</b>, signez avec le doigt, puis validez.</div>`}
    <div class="legend"><span><i class="dot-s green"></i>Présent (signé)</span><span><i class="dot-s orange"></i>En attente</span><span><i class="dot-s red"></i>Absent (après clôture)</span></div>
    <div class="names">${agentsOf(cur).map(a => {
      const s = sigOf(cur.id, a.id);
      const st = s ? (s.statut === 'present' ? 'signed' : 'absent') : closed ? 'absent' : 'pending';
      const label = st === 'signed' ? `Signé à ${timeStr(s.signedAt) || '—'}` : st === 'absent' ? 'Absent' : 'En attente de signature';
      return `<button class="name ${st}" data-agent="${a.id}"><span class="dot">${ic(st === 'signed' ? 'check' : st === 'absent' ? 'x' : 'pen', 24)}</span>
        <span><span class="nm">${esc(agentName(a))}</span><span class="st">${label}</span></span></button>`;
    }).join('')}</div>`;
    $$('.name').forEach(b => b.addEventListener('click', () => {
      const a = S.agents.get(b.dataset.agent);
      const s = sigOf(id, a.id);
      if (s && s.statut === 'present') return toast(`${agentName(a)} a déjà signé à ${timeStr(s.signedAt)}.`);
      if (S.manoeuvres.get(id).statut !== 'ouverte') return toast('Manœuvre clôturée.', 'err');
      openSignature(S.manoeuvres.get(id), a, draw);
    }));
  };
  draw();
}
function openSignature(m, a, after) {
  const md = modal(`
    <div class="sig-head">
      <div><div class="muted">${esc(cap(dateLong(m.date)))} · ${esc(m.theme)}</div>
      <h2 class="m0">${esc(agentName(a))}</h2></div>
      <button class="btn ghost" data-close>${ic('x')} Annuler</button>
    </div>
    <p class="sig-help">Signez dans le cadre ci-dessous avec votre doigt.</p>
    <canvas class="sigpad" id="pad"></canvas>
    <div class="sig-actions">
      <button class="btn secondary big" id="clear">${ic('refresh')} Effacer</button>
      <button class="btn green big" id="validate" disabled>${ic('check')} Valider ma signature</button>
    </div>`, { full: true, closable: false });
  const pad = signaturePad($('#pad', md.el), ok => { $('#validate', md.el).disabled = !ok; });
  $('#clear', md.el).addEventListener('click', () => pad.clear());
  $('#validate', md.el).addEventListener('click', e => guard(async () => {
    const cur = S.manoeuvres.get(m.id);
    if (!cur || cur.statut !== 'ouverte') throw new Error('La manœuvre n’est plus ouverte à l’émargement.');
    if (!cur.agentIds.includes(a.id)) throw new Error('Vous ne figurez pas dans la liste de cette manœuvre.');
    const data = pad.toJpeg();
    let rec;
    try {
      rec = await DB.insertNew({ id: sigId(m.id, a.id), kind: 'sig', manId: m.id, agentId: a.id, statut: 'present', signature: data, signedAt: iso() });
    } catch (err) {
      if (err.message === 'DEJA') { md.close(); after(); throw new Error('Une signature est déjà enregistrée pour vous sur cette manœuvre.'); }
      throw err;
    }
    Sync.soon();
    md.close();
    const ok = modal(`<div class="success">${ic('check', 80)}<h2>Merci ${esc(a.prenom || agentName(a))} !</h2><p>Votre présence est enregistrée<br>le ${esc(dateTime(rec.signedAt))}.</p></div>`);
    setTimeout(() => ok.close(), 2600);
    after();
  }, e.currentTarget));
}
function signaturePad(canvas, onChange) {
  const ctx = canvas.getContext('2d');
  let drawing = false, last = null, ink = 0;
  const setup = () => {
    const r = canvas.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1f3a'; ctx.lineWidth = 4;
    clear();
  };
  function clear() {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore();
    ink = 0; onChange(false);
  }
  const pos = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); canvas.setPointerCapture(e.pointerId); drawing = true; last = pos(e);
    ctx.beginPath(); ctx.arc(last.x, last.y, 1.6, 0, Math.PI * 2); ctx.fillStyle = '#0b1f3a'; ctx.fill();
  });
  canvas.addEventListener('pointermove', e => {
    if (!drawing) return; e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) {
      const p = pos(ev);
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ink += Math.hypot(p.x - last.x, p.y - last.y); last = p;
    }
    onChange(ink > 60);
  });
  const end = () => { drawing = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('pointerleave', end);
  requestAnimationFrame(setup);
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (canvas.isConnected && ink === 0) setup(); }, 200); });
  return {
    clear,
    toJpeg() {
      const W = 800, H = Math.max(200, Math.round(W * canvas.height / canvas.width));
      const o = document.createElement('canvas'); o.width = W; o.height = H;
      const x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(canvas, 0, 0, W, H);
      return o.toDataURL('image/jpeg', 0.82);
    }
  };
}

/* ---------- Manœuvres : liste ---------- */
function yearSelect(sel, withAll = false) {
  return `<select id="ysel" class="ysel">${withAll ? `<option value="tout" ${sel === 'tout' ? 'selected' : ''}>Toutes les années</option>` : ''}${years().map(y => `<option ${String(y) === String(sel) ? 'selected' : ''}>${y}</option>`).join('')}</select>`;
}
function manItem(m) {
  const k = manCounts(m);
  const badge = m.statut === 'cloturee' ? `<span class="badge b-blue">${ic('lock', 14)} Clôturée</span>` : `<span class="badge b-orange">${ic('clock', 14)} Émargement en cours</span>`;
  return `<a class="list-item" href="#/manoeuvre/${m.id}">
    <span class="datebox"><b>${m.date.slice(8, 10)}</b><span>${Reports.MOIS[+m.date.slice(5, 7) - 1]}</span></span>
    <span class="grow"><strong>${esc(m.theme)}</strong><span class="muted small">${esc(cap(dateLong(m.date)))}</span></span>
    <span class="li-right">${badge}<span class="small">${m.statut === 'cloturee' ? `<b class="g">${k.p}</b> présents · <b class="r">${k.a}</b> absents · ${pct(k.taux)}` : `${k.p} / ${k.conv} signés`}</span></span></a>`;
}
function viewManList(q) {
  const y = q.annee || String(curYear());
  const list = sortedMans().filter(m => y === 'tout' || String(yearOf(m)) === y).reverse();
  app.innerHTML = `
  <div class="page-head"><h1>${ic('calendar', 30)} Manœuvres</h1><div class="spacer"></div>${yearSelect(y, true)}
    ${RO() ? '' : `<a class="btn green" href="#/manoeuvre/nouvelle">${ic('plus')} Nouvelle manœuvre</a>`}</div>
  ${list.length ? list.map(manItem).join('') : `<div class="empty">${ic('calendar', 56)}<h2>Aucune manœuvre</h2>${RO() ? '' : '<p>Créez la première manœuvre avec le bouton « Nouvelle manœuvre ».</p>'}</div>`}`;
  $('#ysel').addEventListener('change', e => go('manoeuvres?annee=' + e.target.value));
}

/* ---------- Manœuvre : création / modification ---------- */
function viewManForm(id) {
  if (typeof id !== 'string') id = null;
  const m = id ? S.manoeuvres.get(id) : null;
  if (id && !m) return go('manoeuvres');
  const closed = m && m.statut === 'cloturee';
  const selected = new Set(m ? m.agentIds : sortedAgents().map(a => a.id));
  const pool = sortedAgents().concat(m ? m.agentIds.map(i => S.agents.get(i)).filter(a => a && !a.actif) : []);
  app.innerHTML = `
  <div class="page-head"><a class="btn ghost sm" href="${m ? '#/manoeuvre/' + m.id : '#/manoeuvres'}">${ic('back')} Retour</a><h1>${m ? 'Modifier la manœuvre' : 'Nouvelle manœuvre'}</h1></div>
  ${closed ? `<div class="alert warn">${ic('alert')} <div>Cette manœuvre est clôturée : toute modification est une <b>correction exceptionnelle</b> et sera tracée dans le journal avec son motif. La liste des agents se corrige depuis la fiche de la manœuvre.</div></div>` : ''}
  <form id="mform" class="card">
    <div class="grid2">
      <label class="f">Date de la manœuvre<input type="date" name="date" required value="${m ? m.date : today()}"></label>
      <label class="f">Thème / intitulé<input name="theme" required maxlength="120" value="${esc(m?.theme || '')}" placeholder="ex. Feu de véhicule, secours routier…"></label>
    </div>
    <label class="f">Description détaillée de l’exercice et activités réalisées<textarea name="description" rows="6">${esc(m?.description || '')}</textarea></label>
    ${closed ? '' : `
    <div class="f"><div class="row"><b>Agents concernés</b> <span class="muted small" id="selcount"></span><div class="spacer"></div>
      <button type="button" class="btn ghost sm" id="all">Tout cocher</button><button type="button" class="btn ghost sm" id="none">Tout décocher</button></div>
      ${pool.length ? `<div class="check-list mt">${pool.map(a => {
        const signed = m && sigOf(m.id, a.id);
        return `<label class="${signed ? 'locked' : ''}"><input type="checkbox" name="ag" value="${a.id}" ${selected.has(a.id) ? 'checked' : ''} ${signed ? 'disabled' : ''}> ${esc(agentName(a))}${signed ? ' <span class="badge b-green">signé</span>' : ''}</label>`;
      }).join('')}</div>` : `<div class="alert warn mt">${ic('alert')} Aucun agent actif. <a href="#/agents">Ajouter des agents</a></div>`}
    </div>`}
    ${closed ? `<label class="f">Motif de la correction (obligatoire)<textarea name="motif" rows="2" required></textarea></label>` : ''}
    <div class="row end"><button class="btn big green" type="submit">${ic('check')} ${m ? 'Enregistrer' : 'Créer la manœuvre'}</button></div>
  </form>`;
  const upd = () => { const c = $('#selcount'); if (c) c.textContent = `(${$$('input[name=ag]:checked').length} sélectionné(s))`; };
  $('#all')?.addEventListener('click', () => { $$('input[name=ag]').forEach(c => { c.checked = true; }); upd(); });
  $('#none')?.addEventListener('click', () => { $$('input[name=ag]:not(:disabled)').forEach(c => { c.checked = false; }); upd(); });
  $$('input[name=ag]').forEach(c => c.addEventListener('change', upd)); upd();
  $('#mform').addEventListener('submit', e => {
    e.preventDefault();
    guard(async () => {
      const f = new FormData(e.target);
      const date = f.get('date'), theme = f.get('theme').trim(), description = f.get('description').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Date invalide.');
      if (!theme) throw new Error('Le thème est obligatoire.');
      if (!m) {
        const ids = $$('input[name=ag]:checked').map(c => c.value);
        if (!ids.length) throw new Error('Sélectionnez au moins un agent.');
        const sameMonth = sortedMans().filter(x => x.date.slice(0, 7) === date.slice(0, 7));
        if (sameMonth.length && !(await confirmBox({ title: 'Manœuvre déjà prévue ce mois-ci', body: `<p>Il existe déjà ${sameMonth.length} manœuvre(s) en ${esc(Reports.MOIS[+date.slice(5, 7) - 1])} ${date.slice(0, 4)}. Créer quand même une nouvelle manœuvre ?</p>`, ok: 'Créer' }))) return;
        const nm = { id: uid(), kind: 'man', date, theme, description, agentIds: ids, statut: 'ouverte', createdAt: iso() };
        await save([nm, logRec(nm, 'Création', `${ids.length} agent(s) convoqué(s)`)]);
        toast('Manœuvre créée. L’émargement est ouvert.', 'ok');
        go('manoeuvre/' + nm.id);
      } else if (!closed) {
        const signedIds = m.agentIds.filter(i => sigOf(m.id, i));
        const ids = [...new Set([...$$('input[name=ag]:checked').map(c => c.value), ...signedIds])];
        if (!ids.length) throw new Error('Sélectionnez au moins un agent.');
        const changes = diffMan(m, { date, theme, description });
        const added = ids.filter(i => !m.agentIds.includes(i)).length, removed = m.agentIds.filter(i => !ids.includes(i)).length;
        if (added) changes.push(`${added} agent(s) ajouté(s)`); if (removed) changes.push(`${removed} agent(s) retiré(s)`);
        await save([{ ...m, date, theme, description, agentIds: ids }, ...(changes.length ? [logRec({ ...m, date, theme }, 'Modification', changes.join(' ; '))] : [])]);
        toast('Manœuvre enregistrée.', 'ok'); go('manoeuvre/' + m.id);
      } else {
        const motif = (f.get('motif') || '').trim();
        if (!motif) throw new Error('Le motif de la correction est obligatoire.');
        const changes = diffMan(m, { date, theme, description });
        if (!changes.length) { toast('Aucune modification.'); return go('manoeuvre/' + m.id); }
        await save([{ ...m, date, theme, description }, logRec({ ...m, date, theme }, 'Correction', changes.join(' ; '), motif)]);
        toast('Correction enregistrée et tracée.', 'ok'); go('manoeuvre/' + m.id);
      }
    }, e.submitter);
  });
}
function diffMan(m, n) {
  const c = [];
  if (m.date !== n.date) c.push(`Date : ${dateShort(m.date)} → ${dateShort(n.date)}`);
  if (m.theme !== n.theme) c.push(`Thème : « ${m.theme} » → « ${n.theme} »`);
  if ((m.description || '') !== n.description) c.push('Description modifiée');
  return c;
}

/* ---------- Manœuvre : fiche ---------- */
function viewManDetail(id) {
  const m = S.manoeuvres.get(id);
  if (!m) { app.innerHTML = `<div class="empty"><h2>Manœuvre introuvable</h2><p>Elle a peut-être été supprimée avec son année.</p><a class="btn" href="#/manoeuvres">Retour</a></div>`; return; }
  const k = manCounts(m);
  const closed = m.statut === 'cloturee';
  const logs = [...S.journal.values()].filter(l => l.manId === m.id).sort((a, b) => b.at.localeCompare(a.at));
  app.innerHTML = `
  <div class="page-head"><a class="btn ghost sm" href="#/manoeuvres?annee=${yearOf(m)}">${ic('back')} Manœuvres</a><div class="spacer"></div>
    ${closed ? `<span class="badge b-blue big">${ic('lock', 16)} Clôturée le ${esc(dateTime(m.closedAt))}</span>` : `<span class="badge b-orange big">${ic('clock', 16)} Émargement en cours</span>`}</div>
  <div class="card">
    <div class="muted">${esc(cap(dateLong(m.date)))}</div>
    <h1 class="m0">${esc(m.theme)}</h1>
    ${m.description ? `<p class="desc">${esc(m.description)}</p>` : '<p class="muted">Aucune description.</p>'}
    <div class="kpis sm">
      <div class="kpi"><div class="v">${k.conv}</div><div class="l">Convoqués</div></div>
      <div class="kpi green"><div class="v">${k.p}</div><div class="l">Présents</div></div>
      <div class="kpi ${closed ? 'red' : 'orange'}"><div class="v">${closed ? k.a : k.w}</div><div class="l">${closed ? 'Absents' : 'En attente'}</div></div>
      <div class="kpi"><div class="v">${closed ? pct(k.taux) : '—'}</div><div class="l">Taux de présence</div></div>
    </div>
    <div class="row mt">
      ${!closed && !RO() ? `<a class="btn big green" href="#/emargement/${m.id}">${ic('pen')} Lancer l’émargement</a>
        <button class="btn big red" id="close">${ic('lock')} CLÔTURER LA MANŒUVRE</button>` : ''}
      ${RO() ? '' : `<a class="btn secondary" href="#/manoeuvre/${m.id}/modifier">${ic('pen')} ${closed ? 'Correction' : 'Modifier'}</a>`}
      <button class="btn secondary" id="pdf">${ic('file')} Feuille PDF</button>
      ${!closed && !RO() ? `<button class="btn ghost" id="del">${ic('trash')} Supprimer</button>` : ''}
    </div>
  </div>
  <h2>Feuille de présence</h2>
  <div class="card p0"><table class="t">
    <thead><tr><th>Agent</th><th>Statut</th><th class="hide-sm">Signé le</th><th>Signature</th>${closed && !RO() ? '<th></th>' : ''}</tr></thead>
    <tbody>${agentsOf(m).map(a => {
      const s = sigOf(m.id, a.id);
      const st = s ? s.statut : closed ? 'absent' : 'attente';
      const badge = st === 'present' ? `<span class="badge b-green">${ic('check', 14)} Présent${s.correction ? ' (corrigé)' : ''}</span>` : st === 'absent' ? `<span class="badge b-red">${ic('x', 14)} Absent${s && s.correction ? ' (corrigé)' : ''}</span>` : `<span class="badge b-orange">${ic('clock', 14)} En attente</span>`;
      return `<tr><td><a href="#/agent/${a.id}"><b>${esc(agentName(a))}</b></a></td><td>${badge}</td><td class="hide-sm">${s && s.signedAt ? esc(dateTime(s.signedAt)) : '—'}</td>
        <td>${s && s.signature && st === 'present' ? `<img class="sig-thumb" src="${s.signature}" alt="Signature">` : ''}</td>
        ${closed && !RO() ? `<td class="n"><button class="btn ghost sm" data-fix="${a.id}">Corriger</button></td>` : ''}</tr>`;
    }).join('')}</tbody></table>
    ${closed && !RO() ? `<div class="pad"><button class="btn ghost sm" id="addag">${ic('plus')} Ajouter un agent à la feuille</button></div>` : ''}
  </div>
  ${logs.length ? `<h2>Historique</h2><div class="card p0"><table class="t small"><thead><tr><th>Date</th><th>Action</th><th>Détail</th><th>Motif</th></tr></thead><tbody>
    ${logs.map(l => `<tr><td>${esc(dateTime(l.at))}</td><td><b>${esc(l.action)}</b></td><td>${esc(l.details)}</td><td>${esc(l.motif)}</td></tr>`).join('')}</tbody></table></div>` : ''}`;

  $('#pdf').addEventListener('click', e => guard(async () => download(Reports.maneuverPdf(m), `Emargement-${m.date}-${slug(m.theme)}.pdf`), e.currentTarget));
  $('#close')?.addEventListener('click', () => guard(async () => {
    const kk = manCounts(m);
    const ok = await confirmBox({
      title: 'Clôturer la manœuvre ?', danger: true, ok: 'Oui, clôturer',
      body: `<p><b>${kk.p}</b> agent(s) ayant signé seront déclarés <b class="g">présents</b>.</p>
        <p><b>${kk.w}</b> agent(s) n’ayant pas signé seront déclarés <b class="r">absents</b>${kk.w ? ' :<br><span class="small">' + esc(agentsOf(m).filter(a => !sigOf(m.id, a.id)).map(agentName).join(', ')) + '</span>' : '.'}</p>
        <p class="muted small">La feuille de présence sera finalisée et ne pourra plus être modifiée que par une correction exceptionnelle tracée.</p>`
    });
    if (!ok) return;
    const recs = []; const now = iso();
    m.agentIds.forEach(aid => { if (!sigOf(m.id, aid)) recs.push({ id: sigId(m.id, aid), kind: 'sig', manId: m.id, agentId: aid, statut: 'absent', signature: null, signedAt: null }); });
    recs.push({ ...m, statut: 'cloturee', closedAt: now });
    recs.push(logRec(m, 'Clôture', `${kk.p} présent(s), ${kk.w} absent(s)`));
    await save(recs);
    toast('Manœuvre clôturée. Statistiques mises à jour.', 'ok');
    render();
  }));
  $('#del')?.addEventListener('click', () => guard(async () => {
    if (m.agentIds.some(i => sigOf(m.id, i))) throw new Error('Des agents ont déjà signé : la manœuvre ne peut pas être supprimée. Clôturez-la.');
    if (!(await confirmBox({ title: 'Supprimer cette manœuvre ?', body: '<p>Aucune signature n’a été enregistrée. Cette action est définitive.</p>', danger: true, ok: 'Supprimer' }))) return;
    await DB.removeMany([m]); await save([logRec(null, 'Suppression manœuvre', `${dateShort(m.date)} — ${m.theme}`)]);
    toast('Manœuvre supprimée.'); go('manoeuvres');
  }));
  $$('[data-fix]').forEach(b => b.addEventListener('click', () => correctionModal(m, S.agents.get(b.dataset.fix) || { id: b.dataset.fix })));
  $('#addag')?.addEventListener('click', () => addAgentModal(m));
}
function correctionModal(m, a) {
  const s = sigOf(m.id, a.id);
  const cur = s ? s.statut : 'absent';
  const md = modal(`<h2 class="mh">${ic('pen')} Correction exceptionnelle</h2>
    <p><b>${esc(agentName(a))}</b> — statut actuel : <b>${cur === 'present' ? 'Présent' : 'Absent'}</b></p>
    <form id="fx">
      <div class="f"><b>Nouveau statut</b>
        <label class="radio"><input type="radio" name="st" value="present" ${cur === 'present' ? 'disabled' : 'checked'}> Présent</label>
        <label class="radio"><input type="radio" name="st" value="absent" ${cur === 'absent' ? 'disabled' : 'checked'}> Absent</label>
        ${cur === 'absent' ? '<label class="radio"><input type="radio" name="st" value="retirer"> Non concerné (retirer de la feuille)</label>' : ''}
      </div>
      <label class="f">Motif (obligatoire)<textarea name="motif" rows="3" required></textarea></label>
      <div class="row end"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn" type="submit">Enregistrer la correction</button></div>
    </form>`);
  $('#fx', md.el).addEventListener('submit', e => {
    e.preventDefault();
    guard(async () => {
      const f = new FormData(e.target); const st = f.get('st'); const motif = f.get('motif').trim();
      if (!motif) throw new Error('Le motif est obligatoire.');
      const lab = { present: 'Présent', absent: 'Absent', retirer: 'Non concerné' };
      const log = logRec(m, 'Correction', `${agentName(a)} : ${lab[cur]} → ${lab[st]}`, motif);
      if (st === 'retirer') {
        if (s) await DB.removeMany([s]);
        await save([{ ...m, agentIds: m.agentIds.filter(i => i !== a.id) }, log]);
      } else {
        const base = s || { id: sigId(m.id, a.id), kind: 'sig', manId: m.id, agentId: a.id, signature: null, signedAt: null };
        await save([{ ...base, statut: st, correction: true, correctedAt: iso() }, log]);
      }
      md.close(); toast('Correction enregistrée et tracée.', 'ok'); render();
    }, e.submitter);
  });
}
function addAgentModal(m) {
  const pool = sortedAgents(true).filter(a => !m.agentIds.includes(a.id));
  if (!pool.length) return toast('Tous les agents figurent déjà sur la feuille.');
  const md = modal(`<h2 class="mh">${ic('plus')} Ajouter un agent à la feuille</h2>
    <form id="ad">
      <label class="f">Agent<select name="ag">${pool.map(a => `<option value="${a.id}">${esc(agentName(a))}${a.actif ? '' : ' (désactivé)'}</option>`).join('')}</select></label>
      <div class="f"><b>Statut</b><label class="radio"><input type="radio" name="st" value="present" checked> Présent</label><label class="radio"><input type="radio" name="st" value="absent"> Absent</label></div>
      <label class="f">Motif (obligatoire)<textarea name="motif" rows="3" required></textarea></label>
      <div class="row end"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn" type="submit">Ajouter</button></div>
    </form>`);
  $('#ad', md.el).addEventListener('submit', e => {
    e.preventDefault();
    guard(async () => {
      const f = new FormData(e.target); const a = S.agents.get(f.get('ag')); const st = f.get('st'); const motif = f.get('motif').trim();
      if (!motif) throw new Error('Le motif est obligatoire.');
      await save([{ ...m, agentIds: [...m.agentIds, a.id] },
        { id: sigId(m.id, a.id), kind: 'sig', manId: m.id, agentId: a.id, statut: st, signature: null, signedAt: null, correction: true, correctedAt: iso() },
        logRec(m, 'Correction', `Ajout de ${agentName(a)} (${st === 'present' ? 'Présent' : 'Absent'})`, motif)]);
      md.close(); toast('Agent ajouté.', 'ok'); render();
    }, e.submitter);
  });
}

/* ---------- Agents ---------- */
function viewAgents() {
  const all = sortedAgents(true);
  const st = computeStats(null);
  const row = a => {
    const e = st.perAgent.get(a.id);
    return `<tr class="${a.actif ? '' : 'inactive'}"><td><a href="#/agent/${a.id}"><b>${esc(agentName(a))}</b></a></td>
      <td>${a.actif ? '<span class="badge b-green">Actif</span>' : '<span class="badge b-gray">Désactivé</span>'}</td>
      <td class="n hide-sm">${e ? pct(e.p / e.conv) : '—'}</td>
      <td class="n nowrap"><a class="btn ghost sm" href="#/agent/${a.id}">Historique</a>
      ${RO() ? '' : `<button class="btn ghost sm" data-edit="${a.id}">Modifier</button>
      <button class="btn ghost sm" data-toggle="${a.id}">${a.actif ? 'Désactiver' : 'Réactiver'}</button>`}</td></tr>`;
  };
  app.innerHTML = `
  <div class="page-head"><h1>${ic('users', 30)} Gestion des agents</h1><div class="spacer"></div><span class="muted">${all.filter(a => a.actif).length} actif(s) · ${all.length} au total</span></div>
  ${RO() ? '' : `<form id="addf" class="card row">
    <input name="nom" placeholder="NOM" required maxlength="50" class="grow" autocapitalize="characters">
    <input name="prenom" placeholder="Prénom" required maxlength="50" class="grow">
    <button class="btn green" type="submit">${ic('plus')} Ajouter l’agent</button></form>`}
  <div class="card p0"><table class="t"><thead><tr><th>Agent</th><th>Statut</th><th class="n hide-sm">Présence (total)</th><th></th></tr></thead>
  <tbody>${all.length ? all.map(row).join('') : '<tr><td colspan="4" class="muted center">Aucun agent pour le moment.</td></tr>'}</tbody></table></div>
  <p class="muted small">Un agent désactivé n’apparaît plus sur les nouvelles feuilles d’émargement, mais son historique reste consultable.</p>`;
  $('#addf')?.addEventListener('submit', e => {
    e.preventDefault();
    guard(async () => {
      const f = new FormData(e.target);
      const nom = f.get('nom').trim().toUpperCase(), prenom = cap(f.get('prenom').trim());
      if (!nom || !prenom) throw new Error('Nom et prénom obligatoires.');
      if (all.some(a => a.nom === nom && a.prenom.toLowerCase() === prenom.toLowerCase())) throw new Error('Cet agent existe déjà.');
      await save([{ id: uid(), kind: 'agent', nom, prenom, actif: true, createdAt: iso() }]);
      toast(`${nom} ${prenom} ajouté.`, 'ok'); render();
    }, e.submitter);
  });
  $$('[data-toggle]').forEach(b => b.addEventListener('click', () => guard(async () => {
    const a = S.agents.get(b.dataset.toggle);
    if (a.actif && !(await confirmBox({ title: 'Désactiver cet agent ?', body: `<p><b>${esc(agentName(a))}</b> n’apparaîtra plus sur les nouvelles feuilles d’émargement. Son historique est conservé et il pourra être réactivé à tout moment.</p>`, ok: 'Désactiver' }))) return;
    await save([{ ...a, actif: !a.actif }, logRec(null, a.actif ? 'Agent désactivé' : 'Agent réactivé', agentName(a))]);
    render();
  })));
  $$('[data-edit]').forEach(b => b.addEventListener('click', () => {
    const a = S.agents.get(b.dataset.edit);
    const md = modal(`<h2 class="mh">${ic('user')} Modifier l’agent</h2><form id="ef">
      <label class="f">Nom<input name="nom" required value="${esc(a.nom)}"></label>
      <label class="f">Prénom<input name="prenom" required value="${esc(a.prenom)}"></label>
      <div class="row end"><button type="button" class="btn ghost" data-close>Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    $('#ef', md.el).addEventListener('submit', e => {
      e.preventDefault();
      guard(async () => {
        const f = new FormData(e.target);
        const n = { ...a, nom: f.get('nom').trim().toUpperCase(), prenom: cap(f.get('prenom').trim()) };
        if (!n.nom || !n.prenom) throw new Error('Nom et prénom obligatoires.');
        await save([n, logRec(null, 'Agent modifié', `${agentName(a)} → ${agentName(n)}`)]);
        md.close(); render();
      }, e.submitter);
    });
  }));
}
function viewAgent(id) {
  const a = S.agents.get(id);
  if (!a) return go('agents');
  const hist = sortedMans().filter(m => m.agentIds.includes(id)).reverse();
  const ys = [...new Set(hist.map(yearOf))];
  app.innerHTML = `
  <div class="page-head"><a class="btn ghost sm" href="#/agents">${ic('back')} Agents</a></div>
  <div class="card"><h1 class="m0">${esc(agentName(a))}</h1>
    <p>${a.actif ? '<span class="badge b-green">Actif</span>' : '<span class="badge b-gray">Désactivé</span>'}</p>
    ${(() => { const e = computeStats(null).perAgent.get(id) || { conv: 0, p: 0, a: 0 }; return `<div class="kpis sm">
      <div class="kpi"><div class="v">${e.conv}</div><div class="l">Convocations (clôturées)</div></div>
      <div class="kpi green"><div class="v">${e.p}</div><div class="l">Présences</div></div>
      <div class="kpi red"><div class="v">${e.a}</div><div class="l">Absences</div></div>
      <div class="kpi"><div class="v">${pct(e.conv ? e.p / e.conv : null)}</div><div class="l">Taux de présence</div></div></div>`; })()}
  </div>
  ${ys.length ? `<h2>Par année</h2><div class="card p0"><table class="t"><thead><tr><th>Année</th><th class="n">Convocations</th><th class="n">Présences</th><th class="n">Absences</th><th class="n">Taux</th></tr></thead><tbody>
    ${ys.map(y => { const e = computeStats(y).perAgent.get(id); return e ? `<tr><td><b>${y}</b></td><td class="n">${e.conv}</td><td class="n">${e.p}</td><td class="n">${e.a}</td><td class="n">${pct(e.p / e.conv)}</td></tr>` : ''; }).join('')}</tbody></table></div>` : ''}
  <h2>Historique détaillé</h2>
  <div class="card p0"><table class="t"><thead><tr><th>Date</th><th>Thème</th><th>Statut</th><th class="hide-sm">Signé le</th></tr></thead><tbody>
  ${hist.length ? hist.map(m => {
    const s = sigOf(m.id, id); const st = s ? s.statut : m.statut === 'cloturee' ? 'absent' : 'attente';
    return `<tr><td>${dateShort(m.date)}</td><td><a href="#/manoeuvre/${m.id}">${esc(m.theme)}</a></td>
      <td>${st === 'present' ? '<span class="badge b-green">Présent</span>' : st === 'absent' ? '<span class="badge b-red">Absent</span>' : '<span class="badge b-orange">En attente</span>'}</td>
      <td class="hide-sm">${s && s.signedAt ? esc(dateTime(s.signedAt)) : '—'}</td></tr>`;
  }).join('') : '<tr><td colspan="4" class="muted center">Aucune manœuvre.</td></tr>'}</tbody></table></div>`;
}

/* ---------- Graphiques (SVG) ---------- */
function barChart(items, { h = 220 } = {}) {
  const W = Math.max(560, items.length * 64), pad = 36, T = 22, ch = h - 52;
  const slot = (W - pad) / items.length, bw = Math.min(36, slot * 0.6);
  let svg = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Graphique du taux de présence">`;
  [0, 0.5, 1].forEach(t => { const y = T + ch - t * ch; svg += `<line x1="${pad}" x2="${W}" y1="${y}" y2="${y}" class="grid"/><text x="${pad - 6}" y="${y + 4}" class="ax" text-anchor="end">${t * 100}%</text>`; });
  items.forEach((it, i) => {
    const cx = pad + slot * i + slot / 2;
    if (it.value != null) {
      const bh = Math.max(2, it.value * ch); const cls = it.value >= 0.75 ? 'g' : it.value >= 0.5 ? 'o' : 'r';
      svg += `<rect x="${cx - bw / 2}" y="${T + ch - bh}" width="${bw}" height="${bh}" rx="4" class="cbar ${cls}"><title>${esc(it.title || '')}</title></rect>`;
      svg += `<text x="${cx}" y="${T + ch - bh - 6}" class="val" text-anchor="middle">${Math.round(it.value * 100)}%</text>`;
    } else svg += `<text x="${cx}" y="${T + ch - 4}" class="ax" text-anchor="middle">—</text>`;
    svg += `<text x="${cx}" y="${h - 8}" class="ax" text-anchor="middle">${esc(it.label)}</text>`;
  });
  return `<div class="chart">${svg}</svg></div>`;
}
const pbar = x => `<div class="bar"><i style="width:${x == null ? 0 : Math.round(x * 100)}%;background:${x >= 0.75 ? 'var(--green)' : x >= 0.5 ? 'var(--orange)' : 'var(--red)'}"></i></div>`;

/* ---------- Statistiques ---------- */
function viewStats(q) {
  const ysel = q.annee || String(curYear());
  const year = ysel === 'tout' ? null : +ysel;
  const vue = q.vue || 'bord';
  const st = computeStats(year);
  const openN = sortedMans().filter(m => m.statut !== 'cloturee' && (!year || yearOf(m) === year)).length;
  const tabs = [['bord', 'Tableau de bord'], ['agents', 'Par agent'], ['mensuel', 'Mensuel'], ['annuel', 'Annuel']];
  const link = v => `#/statistiques?annee=${ysel}&vue=${v}`;
  const agentRows = [...st.perAgent.entries()].map(([id, e]) => ({ a: S.agents.get(id) || { id, nom: 'Agent supprimé', prenom: '' }, e })).sort((x, y) => cmpAgents(x.a, y.a));
  let body = '';
  const kpis = `<div class="kpis">
    <div class="kpi"><div class="v">${st.mans.length}</div><div class="l">Manœuvres réalisées</div></div>
    <div class="kpi green"><div class="v">${st.P}</div><div class="l">Présences</div></div>
    <div class="kpi red"><div class="v">${st.A}</div><div class="l">Absences</div></div>
    <div class="kpi"><div class="v">${pct(st.taux)}</div><div class="l">Taux de présence global</div></div></div>`;
  const evo = year
    ? barChart(monthly(year).map((x, i) => ({ label: Reports.MOIS[i], value: x.taux, title: `${x.P} présence(s), ${x.A} absence(s)` })))
    : barChart(years().slice().reverse().map(y => { const s = computeStats(y); return { label: String(y), value: s.taux, title: `${s.P} présences, ${s.A} absences` }; }));
  const agentTable = `<div class="card p0"><table class="t"><thead><tr><th>Agent</th><th class="n">Convoqué</th><th class="n">Présences</th><th class="n">Absences</th><th class="n">Taux</th><th class="hide-sm"></th></tr></thead><tbody>
    ${agentRows.length ? agentRows.map(({ a, e }) => `<tr><td><a href="#/agent/${a.id}"><b>${esc(agentName(a))}</b></a>${a.actif === false ? ' <span class="badge b-gray">désactivé</span>' : ''}</td><td class="n">${e.conv}</td><td class="n g">${e.p}</td><td class="n r">${e.a}</td><td class="n"><b>${pct(e.p / e.conv)}</b></td><td class="hide-sm" style="width:22%">${pbar(e.p / e.conv)}</td></tr>`).join('') : '<tr><td colspan="6" class="muted center">Aucune manœuvre clôturée.</td></tr>'}</tbody></table></div>`;
  const manTable = `<div class="card p0"><table class="t"><thead><tr><th>Mois</th><th>Date</th><th>Thème</th><th class="n">Présents</th><th class="n">Absents</th><th class="n">Taux</th></tr></thead><tbody>
    ${st.mans.length ? st.mans.map(m => { const k = manCounts(m); return `<tr><td>${cap(Reports.MOIS[+m.date.slice(5, 7) - 1])} ${m.date.slice(0, 4)}</td><td>${dateShort(m.date)}</td><td><a href="#/manoeuvre/${m.id}">${esc(m.theme)}</a></td><td class="n g">${k.p}</td><td class="n r">${k.a}</td><td class="n"><b>${pct(k.taux)}</b></td></tr>`; }).join('') : '<tr><td colspan="6" class="muted center">Aucune manœuvre clôturée.</td></tr>'}</tbody></table></div>`;
  if (vue === 'bord') {
    body = kpis + `
      ${st.last ? `<div class="card"><div class="muted small">Dernière manœuvre réalisée</div><div class="row"><b class="lg">${esc(st.last.theme)}</b><span class="muted">${esc(cap(dateLong(st.last.date)))}</span><div class="spacer"></div><span class="badge b-blue">${pct(manCounts(st.last).taux)} de présence</span></div></div>` : ''}
      <div class="card"><h2 class="first">Évolution des présences ${year ? 'sur l’année ' + year : 'par année'}</h2>${evo}</div>`;
  } else if (vue === 'agents') body = agentTable;
  else if (vue === 'mensuel') body = manTable;
  else {
    body = kpis + `<div class="card"><h2 class="first">${year ? 'Taux de présence mensuel ' + year : 'Taux de présence par année'}</h2>${evo}</div>
      ${agentRows.length ? `<div class="card"><h2 class="first">Taux de présence par agent</h2>${barChart(agentRows.map(({ a, e }) => ({ label: `${(a.nom || '').slice(0, 8)} ${(a.prenom || '').charAt(0)}.`, value: e.p / e.conv, title: agentName(a) })))}</div>` : ''}
      <h2>Statistiques individuelles</h2>${agentTable}`;
  }
  app.innerHTML = `
  <div class="page-head"><h1>${ic('chart', 30)} Statistiques</h1><div class="spacer"></div>${yearSelect(ysel, true)}
    <button class="btn secondary" id="csv">${ic('download')} Excel (CSV)</button>
    ${year ? `<button class="btn" id="pdf">${ic('file')} PDF annuel</button>` : ''}</div>
  <div class="tabs">${tabs.map(([k, l]) => `<a class="tab ${k === vue ? 'on' : ''}" href="${link(k)}">${l}</a>`).join('')}</div>
  ${openN ? `<div class="alert info">${ic('clock')} ${openN} manœuvre(s) en cours ne sont pas encore comptabilisées (statistiques calculées après clôture).</div>` : ''}
  ${body}
  <p class="muted small">Taux de présence = présences ÷ participations attendues (agents convoqués). Un agent non concerné par une manœuvre n’est pas compté absent.</p>`;
  $('#ysel').addEventListener('change', e => go(`statistiques?annee=${e.target.value}&vue=${vue}`));
  $('#csv').addEventListener('click', () => {
    const tag = year || 'toutes-annees';
    if (vue === 'mensuel') download(Reports.csvManoeuvres(year), `Manoeuvres-${tag}.csv`);
    else download(Reports.csvAgents(year), `Statistiques-agents-${tag}.csv`);
  });
  $('#pdf')?.addEventListener('click', e => guard(async () => exportAnnualPdf(year), e.currentTarget));
}
async function exportAnnualPdf(year) {
  toast('Génération du PDF en cours…');
  await new Promise(r => setTimeout(r, 50));
  const blob = Reports.annualPdf(year);
  download(blob, `Registre-manoeuvres-${slug(S.config.caserne)}-${year}.pdf`);
  if (MODE === 'tablette') await DB.setLocal('pdf-' + year, iso());
}

/* ---------- Export annuel ---------- */
function viewExport(q) {
  const y = +(q.annee || curYear());
  const st = computeStats(y);
  app.innerHTML = `
  <div class="page-head"><h1>${ic('download', 30)} Export annuel</h1><div class="spacer"></div>${yearSelect(y)}</div>
  <div class="card">
    <h2 class="first">Dossier PDF ${y}</h2>
    <p>${st.mans.length} manœuvre(s) clôturée(s) · ${st.P} présence(s) · ${st.A} absence(s) · taux ${pct(st.taux)}</p>
    <ul class="checks"><li>Page de présentation (caserne, logo, année)</li><li>Récapitulatif annuel des manœuvres</li><li>Statistiques globales et graphique mensuel</li>
      <li>Tableau des présences et absences par agent</li><li>Détail de chaque manœuvre, liste de présence et signatures manuscrites</li></ul>
    <button class="btn big" id="pdf" ${st.mans.length ? '' : 'disabled'}>${ic('file')} Générer le PDF annuel ${y}</button>
  </div>
  <div class="card">
    <h2 class="first">Tableaux Excel (CSV)</h2>
    <p class="muted small">Fichiers ouvrables directement dans Excel ou LibreOffice.</p>
    <div class="row">
      <button class="btn secondary" data-csv="agents">${ic('download')} Statistiques par agent</button>
      <button class="btn secondary" data-csv="mans">${ic('download')} Liste des manœuvres</button>
      <button class="btn secondary" data-csv="detail">${ic('download')} Détail des présences</button>
    </div>
  </div>`;
  $('#ysel').addEventListener('change', e => go('export?annee=' + e.target.value));
  $('#pdf').addEventListener('click', e => guard(() => exportAnnualPdf(y), e.currentTarget));
  $$('[data-csv]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.csv;
    if (k === 'agents') download(Reports.csvAgents(y), `Statistiques-agents-${y}.csv`);
    if (k === 'mans') download(Reports.csvManoeuvres(y), `Manoeuvres-${y}.csv`);
    if (k === 'detail') download(Reports.csvDetail(y), `Detail-presences-${y}.csv`);
  }));
}

/* ---------- Archives ---------- */
async function viewArchives() {
  const ys = years();
  const rows = await Promise.all(ys.map(async y => {
    const st = computeStats(y); const all = sortedMans().filter(m => yearOf(m) === y);
    const pdfAt = MODE === 'tablette' ? await DB.getLocal('pdf-' + y) : null;
    return `<div class="card year-card">
      <div class="yc-year">${y}${y === curYear() ? '<span class="badge b-orange">en cours</span>' : ''}</div>
      <div class="grow"><b>${all.length}</b> manœuvre(s) · <b>${st.P}</b> présences · <b>${st.A}</b> absences · taux <b>${pct(st.taux)}</b>
        ${pdfAt ? `<div class="muted small">PDF généré le ${esc(dateTime(pdfAt))}</div>` : ''}</div>
      <div class="row">
        <a class="btn ghost sm" href="#/statistiques?annee=${y}&vue=annuel">${ic('chart', 18)} Statistiques</a>
        <a class="btn ghost sm" href="#/archives/${y}">${ic('calendar', 18)} Manœuvres</a>
        <button class="btn ghost sm" data-pdf="${y}" ${st.mans.length ? '' : 'disabled'}>${ic('file', 18)} PDF annuel</button>
        ${RO() || !all.length ? '' : `<button class="btn ghost sm danger" data-del="${y}">${ic('trash', 18)} Supprimer cette année</button>`}
      </div></div>`;
  }));
  app.innerHTML = `<div class="page-head"><h1>${ic('archive', 30)} Archives</h1></div>${rows.join('')}
    <p class="muted small">Les agents sont conservés d’une année à l’autre. La suppression d’une année n’est jamais automatique.</p>`;
  $$('[data-pdf]').forEach(b => b.addEventListener('click', () => guard(() => exportAnnualPdf(+b.dataset.pdf), b)));
  $$('[data-del]').forEach(b => b.addEventListener('click', () => deleteYear(+b.dataset.del)));
}
function viewArchiveYear(y) {
  y = +y;
  const list = sortedMans().filter(m => yearOf(m) === y);
  app.innerHTML = `<div class="page-head"><a class="btn ghost sm" href="#/archives">${ic('back')} Archives</a><h1>Manœuvres ${y}</h1><div class="spacer"></div>
    <a class="btn secondary" href="#/statistiques?annee=${y}&vue=annuel">${ic('chart')} Statistiques ${y}</a></div>
    ${list.length ? list.map(manItem).join('') : '<div class="empty"><h2>Aucune manœuvre cette année</h2></div>'}`;
}
async function deleteYear(y) {
  const mans = sortedMans().filter(m => yearOf(m) === y);
  const pdfAt = await DB.getLocal('pdf-' + y);
  const md = modal(`<h2 class="mh r">${ic('alert')} Supprimer l’année ${y}</h2>
    <div class="alert danger">${ic('alert')} <div><b>Suppression définitive.</b> Les ${mans.length} manœuvre(s) de ${y}, leurs feuilles de présence, signatures et historiques seront effacés de la tablette et de la sauvegarde en ligne. Cette action est irréversible.</div></div>
    <div class="alert ${pdfAt ? 'info' : 'warn'}">${ic('file')} <div>${pdfAt ? `PDF annuel généré le ${esc(dateTime(pdfAt))}. Vérifiez qu’il est bien conservé (clé USB, ordinateur…).` : '<b>Recommandé :</b> générez et sauvegardez le PDF annuel AVANT de supprimer.'}
      <div class="mt"><button class="btn secondary sm" id="gpdf">${ic('file', 18)} Générer le PDF ${y} maintenant</button></div></div></div>
    <label class="radio"><input type="checkbox" id="ck"> J’ai sauvegardé le PDF annuel ${y}</label>
    <label class="f">Pour confirmer, tapez l’année <b>${y}</b><input id="cy" inputmode="numeric" autocomplete="off"></label>
    <div class="row end"><button class="btn ghost" data-close>Annuler</button><button class="btn red" id="go" disabled>${ic('trash')} Supprimer définitivement</button></div>`);
  const chk = () => { $('#go', md.el).disabled = !($('#ck', md.el).checked && $('#cy', md.el).value.trim() === String(y)); };
  $('#ck', md.el).addEventListener('change', chk); $('#cy', md.el).addEventListener('input', chk);
  $('#gpdf', md.el).addEventListener('click', e => guard(() => exportAnnualPdf(y), e.currentTarget));
  $('#go', md.el).addEventListener('click', e => guard(async () => {
    const ids = new Set(mans.map(m => m.id));
    const sigs = [...S.emargements.values()].filter(s => ids.has(s.manId));
    const logs = [...S.journal.values()].filter(l => l.year === y);
    await DB.removeMany([...mans, ...sigs, ...logs]);
    await save([logRec(null, 'Suppression d’année', `Année ${y} : ${mans.length} manœuvre(s) supprimée(s)`)]);
    md.close(); toast(`Année ${y} supprimée.`); render();
  }, e.currentTarget));
}

/* ---------- Journal ---------- */
function viewJournal() {
  const logs = [...S.journal.values()].sort((a, b) => b.at.localeCompare(a.at));
  app.innerHTML = `<div class="page-head"><h1>${ic('list', 30)} Journal des modifications</h1></div>
  <p class="muted">Trace de toutes les actions administratives : créations, clôtures, corrections, suppressions.</p>
  <div class="card p0"><table class="t small"><thead><tr><th>Date</th><th>Action</th><th>Manœuvre</th><th>Détail</th><th>Motif</th></tr></thead><tbody>
  ${logs.length ? logs.map(l => `<tr><td class="nowrap">${esc(dateTime(l.at))}</td><td><b>${esc(l.action)}</b></td><td>${l.manId && S.manoeuvres.has(l.manId) ? `<a href="#/manoeuvre/${l.manId}">${esc(l.manLabel)}</a>` : esc(l.manLabel)}</td><td>${esc(l.details)}</td><td>${esc(l.motif)}</td></tr>`).join('') : '<tr><td colspan="5" class="muted center">Aucune entrée.</td></tr>'}
  </tbody></table></div>`;
}

/* ---------- Sauvegarde / restauration ---------- */
async function exportBackup() {
  const records = (await DB.allRecords()).map(r => { const o = { ...r }; delete o._dirty; return o; });
  const admin = MODE === 'tablette' ? await DB.getLocal('admin') : null;
  const data = { app: 'manoeuvres-caserne', version: 1, exportedAt: iso(), caserne: S.config.caserne, records, admin };
  download(new Blob([JSON.stringify(data)], { type: 'application/json' }), `Sauvegarde-manoeuvres-${slug(S.config.caserne)}-${today()}.json`);
  if (MODE === 'tablette') await DB.setLocal('lastBackup', iso());
}
async function restoreBackup(file) {
  if (!file) return;
  let data;
  try { data = JSON.parse(await readFileText(file)); } catch (e) { throw new Error('Fichier de sauvegarde illisible.'); }
  if (data.app !== 'manoeuvres-caserne' || !Array.isArray(data.records)) throw new Error('Ce fichier n’est pas une sauvegarde de l’application.');
  const nM = data.records.filter(r => r.kind === 'man').length, nA = data.records.filter(r => r.kind === 'agent').length;
  const ok = await confirmBox({ title: 'Restaurer cette sauvegarde ?', danger: true, ok: 'Restaurer',
    body: `<p>Sauvegarde du ${esc(dateTime(data.exportedAt))} : <b>${nA}</b> agent(s), <b>${nM}</b> manœuvre(s).</p><p><b>Toutes les données actuelles de cet appareil seront remplacées.</b></p>` });
  if (!ok) return;
  await DB.replaceAll(data.records, { dirty: true });
  if (data.admin && data.admin.hash) await DB.setLocal('admin', data.admin);
  if (!(await DB.getLocal('admin'))) {
    toast('Sauvegarde restaurée. Définissez maintenant l’accès administrateur.', 'ok');
    return adminCredsModal(true);
  }
  Sync.soon();
  toast('Sauvegarde restaurée.', 'ok'); go('');
}
function adminCredsModal(mandatory) {
  const md = modal(`<h2 class="mh">${ic('lock')} Accès administrateur</h2><form id="ac">
    <label class="f">Identifiant<input name="user" required minlength="3" autocapitalize="none"></label>
    <label class="f">Mot de passe<input name="pwd" type="password" required minlength="6"></label>
    <label class="f">Confirmer<input name="pwd2" type="password" required minlength="6"></label>
    <div class="row end">${mandatory ? '' : '<button type="button" class="btn ghost" data-close>Annuler</button>'}<button class="btn" type="submit">Enregistrer</button></div></form>`, { closable: !mandatory });
  $('#ac', md.el).addEventListener('submit', e => {
    e.preventDefault();
    guard(async () => {
      const f = new FormData(e.target);
      if (f.get('pwd') !== f.get('pwd2')) throw new Error('Les mots de passe ne correspondent pas.');
      await DB.setLocal('admin', { user: f.get('user').trim(), ...(await hashPwd(f.get('pwd'))) });
      md.close(); Session.start(); Sync.soon(); go('');
    }, e.submitter);
  });
}

/* ---------- Paramètres ---------- */
async function viewSettings() {
  if (RO()) return viewSettingsRemote();
  const cfg = S.config; const admin = await DB.getLocal('admin');
  const cs = await Sync.settings(); const connected = !!cs.refresh;
  const lastBackup = await DB.getLocal('lastBackup');
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
  const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
  let logo = cfg.logo || null;
  app.innerHTML = `
  <div class="page-head"><h1>${ic('settings', 30)} Paramètres &amp; sauvegarde</h1></div>
  <form id="cf" class="card"><h2 class="first">Caserne</h2>
    <label class="f">Nom de la caserne<input name="caserne" required value="${esc(cfg.caserne)}"></label>
    <div class="f"><b>Logo</b><div class="row mt"><div id="logoprev" class="logo-prev">${logo ? `<img src="${logo}" alt="Logo">` : ic('shield', 40)}</div>
      <label class="btn secondary sm">${ic('upload', 18)} Changer<input type="file" accept="image/*" id="logofile" hidden></label>
      <button type="button" class="btn ghost sm" id="rmlogo">Retirer</button></div></div>
    <label class="f">Année de départ<input type="number" name="annee" min="2000" max="2100" value="${cfg.anneeDepart || curYear()}"></label>
    <button class="btn" type="submit">${ic('check')} Enregistrer</button></form>

  <form id="af" class="card"><h2 class="first">Accès administrateur</h2>
    <label class="f">Identifiant<input name="user" required value="${esc(admin?.user || '')}" autocapitalize="none"></label>
    <div class="grid2"><label class="f">Nouveau mot de passe<input name="pwd" type="password" minlength="6" placeholder="Laisser vide pour ne pas changer"></label>
    <label class="f">Confirmer<input name="pwd2" type="password" minlength="6"></label></div>
    <label class="f">Mot de passe actuel (obligatoire)<input name="old" type="password" required></label>
    <button class="btn" type="submit">${ic('lock')} Mettre à jour l’accès</button></form>

  <div class="card"><h2 class="first">${ic('cloud')} Synchronisation en ligne</h2>
    <p class="muted small">Quand la tablette a accès à Internet (partage de connexion), les données — signatures comprises — sont envoyées automatiquement vers votre espace en ligne. Vous pouvez ensuite consulter les statistiques depuis chez vous.</p>
    ${connected ? `<div class="alert info">${ic('cloud')} <div>Connectée au compte <b>${esc(cs.email)}</b>.<br>État : ${esc({ ok: 'à jour', offline: 'hors ligne', busy: 'en cours', error: 'erreur — ' + Sync.status.message, off: '—' }[Sync.status.state] || '')}
       · ${Sync.status.pending} modification(s) en attente${Sync.status.last ? ' · dernier envoi ' + esc(dateTime(Sync.status.last.toISOString())) : ''}</div></div>
      <div class="row"><button class="btn" id="syncnow">${ic('refresh')} Synchroniser maintenant</button><button class="btn ghost" id="unlink">Déconnecter</button></div>`
    : `<form id="sf">
      <div class="grid2"><label class="f">ID du projet Firebase<input name="project" value="${esc(cs.project)}" placeholder="ex. manoeuvres-epieds" autocapitalize="none" required></label>
      <label class="f">Clé API Web<input name="key" value="${esc(cs.key)}" placeholder="AIzaSy…" autocapitalize="none" required></label></div>
      <div class="grid2"><label class="f">E-mail du compte<input name="email" type="email" value="${esc(cs.email)}" required></label>
      <label class="f">Code / mot de passe du compte<input name="pwd" type="password" required></label></div>
      <button class="btn" type="submit">${ic('cloud')} Connecter (Internet nécessaire)</button></form>`}
  </div>

  <div class="card"><h2 class="first">Sauvegarde et restauration</h2>
    <p>Dernière sauvegarde fichier : <b>${lastBackup ? esc(dateTime(lastBackup)) : 'jamais'}</b></p>
    <p class="muted small">Le fichier contient toutes les données (agents, manœuvres, signatures, journal). Conservez-le sur un ordinateur ou une clé USB.</p>
    <div class="row"><button class="btn" id="bk">${ic('download')} Télécharger une sauvegarde complète</button>
      <label class="btn secondary">${ic('upload')} Restaurer une sauvegarde<input type="file" accept=".json,application/json" id="rs" hidden></label></div>
    <p class="small mt">Stockage protégé contre l’effacement automatique : <b>${persisted === null ? 'inconnu' : persisted ? 'oui' : 'non'}</b>${est ? ` · espace utilisé : ${(est.usage / 1048576).toFixed(1).replace('.', ',')} Mo` : ''}
      ${persisted === false ? ' <button class="linkbtn" id="persist">Activer</button>' : ''}</p>
  </div>`;

  $('#logofile').addEventListener('change', e => guard(async () => { const f = e.target.files[0]; if (!f) return; logo = await fileToJpeg(f); $('#logoprev').innerHTML = `<img src="${logo}" alt="Logo">`; }));
  $('#rmlogo').addEventListener('click', () => { logo = null; $('#logoprev').innerHTML = ic('shield', 40); });
  $('#cf').addEventListener('submit', e => { e.preventDefault(); guard(async () => {
    const f = new FormData(e.target);
    await save([{ ...cfg, caserne: f.get('caserne').trim(), logo, anneeDepart: +f.get('annee') }]);
    toast('Paramètres enregistrés.', 'ok'); render();
  }, e.submitter); });
  $('#af').addEventListener('submit', e => { e.preventDefault(); guard(async () => {
    const f = new FormData(e.target);
    const chk = await hashPwd(f.get('old'), admin.salt);
    if (chk.hash !== admin.hash) throw new Error('Mot de passe actuel incorrect.');
    if (f.get('pwd') && f.get('pwd') !== f.get('pwd2')) throw new Error('Les nouveaux mots de passe ne correspondent pas.');
    const h = f.get('pwd') ? await hashPwd(f.get('pwd')) : { salt: admin.salt, hash: admin.hash };
    await DB.setLocal('admin', { user: f.get('user').trim(), ...h });
    await save([logRec(null, 'Accès administrateur modifié', '')]);
    toast('Accès administrateur mis à jour.', 'ok'); render();
  }, e.submitter); });
  $('#sf')?.addEventListener('submit', e => { e.preventDefault(); guard(async () => {
    const f = new FormData(e.target);
    await Sync.login(f.get('project'), f.get('key'), f.get('email'), f.get('pwd'));
    toast('Connexion réussie. Envoi des données…', 'ok');
    await Sync.run({ manual: true });
    toast('Toutes les données sont synchronisées.', 'ok'); render();
  }, e.submitter); });
  $('#syncnow')?.addEventListener('click', e => guard(async () => { await Sync.run({ manual: true }); toast('Synchronisation terminée.', 'ok'); render(); }, e.currentTarget));
  $('#unlink')?.addEventListener('click', () => guard(async () => {
    if (!(await confirmBox({ title: 'Déconnecter la synchronisation ?', body: '<p>Les données restent sur la tablette mais ne seront plus envoyées en ligne.</p>', ok: 'Déconnecter' }))) return;
    await Sync.logout(); render();
  }));
  $('#bk').addEventListener('click', e => guard(exportBackup, e.currentTarget));
  $('#rs').addEventListener('change', e => guard(() => restoreBackup(e.target.files[0])));
  $('#persist')?.addEventListener('click', () => guard(async () => { const ok = await navigator.storage.persist(); toast(ok ? 'Stockage protégé.' : 'Le navigateur a refusé : installez l’application sur l’écran d’accueil.', ok ? 'ok' : 'err'); render(); }));
}
async function viewSettingsRemote() {
  const cs = await Sync.settings(); const lastPull = await DB.getLocal('lastPull');
  app.innerHTML = `<div class="page-head"><h1>${ic('settings', 30)} Paramètres</h1></div>
  <div class="card"><h2 class="first">Consultation à distance</h2>
    <p>Connecté avec <b>${esc(cs.email)}</b>. Données synchronisées le <b>${esc(dateTime(lastPull))}</b>.</p>
    <p class="muted small">Les données proviennent de la dernière synchronisation de la tablette de la caserne. Les modifications se font uniquement sur la tablette.</p>
    <div class="row"><button class="btn" id="rf">${ic('refresh')} Actualiser les données</button>
    <button class="btn secondary" id="bk">${ic('download')} Télécharger une sauvegarde</button>
    <button class="btn ghost" id="lo">${ic('lock')} Se déconnecter</button></div></div>
  <p class="center"><button class="linkbtn" id="chgmode">Changer le mode de cet appareil</button></p>`;
  $('#rf').addEventListener('click', e => guard(async () => { await refreshRemote(); render(); }, e.currentTarget));
  $('#bk').addEventListener('click', e => guard(exportBackup, e.currentTarget));
  $('#lo').addEventListener('click', () => guard(async () => { await Sync.logout(); await DB.replaceAll([]); S.cloudOk = false; go('connexion'); }));
  $('#chgmode').addEventListener('click', () => { localStorage.removeItem('mode'); location.reload(); });
}

/* =========================================================================
   Démarrage
   ========================================================================= */
async function boot() {
  try {
    if (!('indexedDB' in window)) throw new Error('Ce navigateur ne permet pas le stockage hors ligne.');
    if (MODE) await DB.open(MODE);
    if (MODE === 'consultation') S.cloudOk = !!(await Sync.settings()).refresh;
    if (MODE === 'tablette') { Sync.start(); navigator.storage?.persist?.().catch(() => {}); }
  } catch (e) {
    app.innerHTML = `<div class="alert danger">${ic('alert')} Impossible d’ouvrir les données : ${esc(e.message)}</div>`;
    return;
  }
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => Session.touch(), { passive: true }));
  setInterval(() => {
    if (MODE !== 'tablette') return;
    const { path } = parseHash();
    const adminPage = routes.some(([re, , o]) => o && o.admin && re.test(path));
    if (adminPage && !Session.ok()) { toast('Session verrouillée après inactivité.'); go(''); }
  }, 20000);
  render();
  if (MODE === 'consultation' && S.cloudOk && navigator.onLine) {
    refreshRemote().then(() => render()).catch(e => toast('Actualisation impossible : ' + e.message, 'err'));
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
}
boot();
