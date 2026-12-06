'use strict';
/* =========================================================================
   Exports : dossier PDF annuel, feuille d'émargement PDF, fichiers CSV (Excel)
   ========================================================================= */
const Reports = (() => {
  const M = 42;              // marge
  const NAVY = '#0b2545', MUTED = '#5d6b7a', LINE = '#d7dee7', GREEN = '#1e8e4e', RED = '#c0392b', ORANGE = '#d97a00';
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  function ctx(title, header) { const d = new PDF.Doc(title); return { d, y: M, header }; }
  function newPage(c) {
    c.d.addPage(); c.y = M;
    if (c.header) {
      c.d.text(c.header, M, 30, { size: 8, color: MUTED });
      c.d.line(M, 36, c.d.W - M, 36, { color: LINE });
      c.y = 54;
    }
  }
  function ensure(c, h) { if (c.y + h > c.d.H - 52) newPage(c); }
  function title(c, txt) {
    ensure(c, 60);
    c.d.rect(M, c.y, c.d.W - 2 * M, 26, { fill: NAVY });
    c.d.rect(M, c.y, 5, 26, { fill: RED });
    c.d.text(txt, M + 14, c.y + 17.5, { size: 12.5, bold: true, color: '#ffffff' });
    c.y += 38;
  }
  function sub(c, txt) { ensure(c, 30); c.d.text(txt, M, c.y + 11, { size: 11, bold: true, color: NAVY }); c.y += 20; }
  function para(c, txt, { size = 10, bold = false, color = '#1b2733', indent = 0 } = {}) {
    const lines = c.d.wrap(txt, c.d.W - 2 * M - indent, size, bold);
    for (const l of lines) { ensure(c, size * 1.45); c.d.text(l, M + indent, c.y + size, { size, bold, color }); c.y += size * 1.45; }
  }
  function kv(c, label, value) {
    ensure(c, 18);
    c.d.text(label, M, c.y + 10, { size: 9.5, bold: true, color: MUTED });
    const lines = c.d.wrap(value, c.d.W - 2 * M - 120, 10);
    lines.forEach((l, i) => { if (i) ensure(c, 14); c.d.text(l, M + 120, c.y + 10, { size: 10 }); c.y += 14; });
    c.y += 3;
  }
  function cell(c, v, x, y, w, h, o) {
    const isObj = v && typeof v === 'object';
    let txt = String((isObj ? v.t : v) ?? '');
    const bold = (isObj && v.bold) || o.bold;
    const size = o.size;
    txt = c.d.fit(txt, w - 10, size, bold);
    const tx = o.align === 'right' ? x + w - 5 : o.align === 'center' ? x + w / 2 : x + 5;
    c.d.text(txt, tx, y + h / 2 + size * 0.35, { size, bold, color: (isObj && v.color) || o.color || '#1b2733', align: o.align || 'left' });
  }
  function table(c, cols, rows, { rowH = 20, size = 9 } = {}) {
    const W = c.d.W - 2 * M; const tot = cols.reduce((s, k) => s + k.w, 0); const ws = cols.map(k => k.w / tot * W);
    const head = () => {
      ensure(c, 22 + rowH);
      c.d.rect(M, c.y, W, 22, { fill: '#e2ebf6' });
      let x = M;
      cols.forEach((k, i) => { cell(c, k.label, x, c.y, ws[i], 22, { bold: true, size: 8.2, align: k.align, color: NAVY }); x += ws[i]; });
      c.y += 22;
    };
    head();
    rows.forEach((r, ri) => {
      // Colonnes « wrap » : le texte passe à la ligne au lieu d'être tronqué
      const wrapped = cols.map((k, i) => k.wrap ? c.d.wrap(String(r.cells[i] ?? ''), ws[i] - 10, size) : null);
      const maxLines = Math.max(1, ...wrapped.map(w => w ? w.length : 1));
      const h = Math.max(r.h || rowH, maxLines * size * 1.3 + 8);
      if (c.y + h > c.d.H - 52) { newPage(c); head(); }
      if (ri % 2) c.d.rect(M, c.y, W, h, { fill: '#f5f7fa' });
      let x = M;
      cols.forEach((k, i) => {
        const v = r.cells[i];
        if (wrapped[i]) wrapped[i].forEach((l, li) => c.d.text(l, x + 5, c.y + 4 + size + li * size * 1.3, { size }));
        else if (v && v.img) { c.d.rect(x + 4, c.y + 3, ws[i] - 8, h - 6, { fill: '#ffffff', stroke: LINE, lw: 0.4 }); c.d.imageFit(v.img, x + 5, c.y + 4, ws[i] - 10, h - 8); }
        else if (v && v.bar !== undefined) {
          const bw = ws[i] - 12;
          c.d.rect(x + 6, c.y + h / 2 - 4, bw, 8, { fill: '#e6ebf1' });
          if (v.bar != null) c.d.rect(x + 6, c.y + h / 2 - 4, Math.max(0.5, bw * v.bar), 8, { fill: v.bar >= 0.75 ? GREEN : v.bar >= 0.5 ? ORANGE : RED });
        } else cell(c, v, x, c.y, ws[i], h, { size, align: k.align });
        x += ws[i];
      });
      c.d.line(M, c.y + h, M + W, c.y + h, { color: LINE, lw: 0.4 });
      c.y += h;
    });
    c.y += 12;
  }
  function kpis(c, items) {
    ensure(c, 70);
    const W = c.d.W - 2 * M, gap = 10, w = (W - gap * (items.length - 1)) / items.length;
    items.forEach((k, i) => {
      const x = M + i * (w + gap);
      c.d.rect(x, c.y, w, 58, { fill: '#f5f7fa', stroke: LINE });
      c.d.rect(x, c.y, 4, 58, { fill: k.color || NAVY });
      c.d.text(k.v, x + 14, c.y + 28, { size: 18, bold: true, color: k.color || NAVY });
      c.d.text(k.l, x + 14, c.y + 46, { size: 8.5, color: MUTED });
    });
    c.y += 72;
  }
  /** Diagramme en barres : items [{label, value (0..1|null), note}] */
  function barChart(c, items, caption) {
    const h = 170; ensure(c, h + 50);
    const x0 = M + 30, W = c.d.W - 2 * M - 30, y0 = c.y + 10;
    if (caption) c.d.text(caption, M, c.y, { size: 9, bold: true, color: NAVY });
    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      const y = y0 + h - t * h;
      c.d.line(x0, y, x0 + W, y, { color: t ? '#e6ebf1' : '#9aa7b4', lw: 0.5 });
      c.d.text(Math.round(t * 100) + ' %', x0 - 4, y + 3, { size: 7, color: MUTED, align: 'right' });
    });
    const slot = W / items.length, bw = Math.min(28, slot * 0.6);
    items.forEach((it, i) => {
      const cx = x0 + slot * i + slot / 2;
      if (it.value != null) {
        const bh = Math.max(1, it.value * h);
        c.d.rect(cx - bw / 2, y0 + h - bh, bw, bh, { fill: it.value >= 0.75 ? GREEN : it.value >= 0.5 ? ORANGE : RED });
        c.d.text(Math.round(it.value * 100) + '%', cx, y0 + h - bh - 4, { size: 7, bold: true, color: NAVY, align: 'center' });
      } else c.d.text('—', cx, y0 + h - 4, { size: 8, color: MUTED, align: 'center' });
      c.d.text(it.label, cx, y0 + h + 12, { size: 7.5, color: MUTED, align: 'center' });
    });
    c.y = y0 + h + 30;
  }
  function footers(c, left) {
    const n = c.d.pages.length;
    c.d.pages.forEach((p, i) => {
      if (i === 0 && c.cover) return;
      c.d.goToPage(i);
      c.d.line(M, c.d.H - 36, c.d.W - M, c.d.H - 36, { color: LINE });
      c.d.text(left, M, c.d.H - 24, { size: 8, color: MUTED });
      c.d.text(`Page ${i + 1} / ${n}`, c.d.W - M, c.d.H - 24, { size: 8, color: MUTED, align: 'right' });
    });
  }

  /* ---------------------------- Contenus ---------------------------- */
  function cover(c, year, stats) {
    const d = c.d; c.cover = true;
    d.addPage();
    d.rect(0, 0, d.W, 230, { fill: NAVY });
    d.rect(0, 230, d.W, 6, { fill: RED });
    const cfg = DB.state.config;
    if (cfg.logo) { d.rect(d.W / 2 - 85, 140, 170, 170, { fill: '#ffffff', stroke: LINE }); d.imageFit(cfg.logo, d.W / 2 - 78, 147, 156, 156); }
    d.text(cfg.caserne || 'Caserne', d.W / 2, 80, { size: 22, bold: true, color: '#ffffff', align: 'center' });
    d.text('Registre annuel des manœuvres', d.W / 2, 108, { size: 13, color: '#c9d6e6', align: 'center' });
    d.text(String(year), d.W / 2, 400, { size: 64, bold: true, color: NAVY, align: 'center' });
    d.text('Émargements, présences et statistiques', d.W / 2, 430, { size: 13, color: MUTED, align: 'center' });
    const box = 470;
    d.rect(M + 40, box, d.W - 2 * M - 80, 110, { fill: '#f5f7fa', stroke: LINE });
    const cols = [
      [String(stats.mans.length), 'manœuvres réalisées'],
      [String(stats.P), 'présences'],
      [String(stats.A), 'absences'],
      [pct(stats.taux), 'taux de présence']
    ];
    const cw = (d.W - 2 * M - 80) / 4;
    cols.forEach(([v, l], i) => {
      const cx = M + 40 + cw * i + cw / 2;
      d.text(v, cx, box + 55, { size: 24, bold: true, color: NAVY, align: 'center' });
      d.text(l, cx, box + 78, { size: 9, color: MUTED, align: 'center' });
    });
    d.text(`Document généré le ${dateLong(today())} à ${timeStr(new Date().toISOString())}`, d.W / 2, d.H - 70, { size: 9, color: MUTED, align: 'center' });
    d.text('Document d’archive — à conserver', d.W / 2, d.H - 55, { size: 9, color: MUTED, align: 'center' });
  }

  function maneuverSection(c, m, num) {
    const cnt = manCounts(m);
    title(c, `${num ? 'Manœuvre n° ' + num + ' — ' : 'Manœuvre du '}${dateLong(m.date)}`);
    kv(c, 'Date', dateLong(m.date));
    kv(c, 'Thème', m.theme || '—');
    kv(c, 'Statut', m.statut === 'cloturee' ? `Clôturée le ${dateLong(m.closedAt.slice(0, 10))} à ${timeStr(m.closedAt)}` : 'Émargement en cours (non clôturée)');
    kv(c, 'Effectif', `${cnt.conv} convoqué(s) — ${cnt.p} présent(s) — ${cnt.a} absent(s)${cnt.w ? ' — ' + cnt.w + ' en attente' : ''} — taux ${pct(cnt.taux)}`);
    if (m.description) { sub(c, 'Description de l’exercice'); para(c, m.description, { size: 10 }); c.y += 6; }
    sub(c, 'Liste de présence et signatures');
    const rows = agentsOf(m).map(a => {
      const s = sigOf(m.id, a.id);
      const st = s ? s.statut : (m.statut === 'cloturee' ? 'absent' : 'attente');
      const lab = st === 'present' ? { t: 'Présent' + (s.correction ? ' *' : ''), color: GREEN, bold: true }
        : st === 'absent' ? { t: 'Absent', color: RED, bold: true } : { t: 'En attente', color: ORANGE, bold: true };
      const when = s && s.signedAt ? `${dateShort(s.signedAt.slice(0, 10))} ${timeStr(s.signedAt)}` : '—';
      return { h: 40, cells: [agentName(a), lab, when, st === 'present' && s.signature ? { img: s.signature } : (st === 'present' ? 'Présence validée par l’administrateur' : '')] };
    });
    table(c, [{ label: 'Agent', w: 30 }, { label: 'Statut', w: 13 }, { label: 'Signé le', w: 17 }, { label: 'Signature', w: 40 }], rows, { size: 9.5 });
    if (rows.some(r => String(r.cells[1].t).includes('*'))) para(c, '* Statut modifié par une correction administrative (voir le journal ci-dessous).', { size: 8, color: MUTED });
    const logs = [...DB.state.journal.values()].filter(l => l.manId === m.id).sort((a, b) => a.at.localeCompare(b.at));
    const corr = logs.filter(l => l.action !== 'Création');
    if (corr.length) {
      sub(c, 'Historique des modifications');
      table(c, [{ label: 'Date', w: 18 }, { label: 'Action', w: 16 }, { label: 'Détail', w: 38, wrap: true }, { label: 'Motif', w: 28, wrap: true }],
        corr.map(l => ({ cells: [`${dateShort(l.at.slice(0, 10))} ${timeStr(l.at)}`, l.action, l.details || '', l.motif || ''] })), { size: 8 });
    }
  }

  function annualPdf(year) {
    const cfg = DB.state.config;
    const stats = computeStats(year);
    const c = ctx(`Registre des manœuvres ${year}`, `${cfg.caserne || ''} — Registre des manœuvres ${year}`);
    cover(c, year, stats);

    newPage(c);
    title(c, '1. Récapitulatif annuel des manœuvres');
    if (!stats.mans.length) para(c, 'Aucune manœuvre clôturée pour cette année.');
    else table(c, [{ label: 'N°', w: 6, align: 'center' }, { label: 'Date', w: 18 }, { label: 'Thème', w: 40 }, { label: 'Conv.', w: 9, align: 'right' },
      { label: 'Prés.', w: 9, align: 'right' }, { label: 'Abs.', w: 9, align: 'right' }, { label: 'Taux', w: 10, align: 'right' }],
      stats.mans.map((m, i) => { const k = manCounts(m); return { cells: [String(i + 1), dateShort(m.date), m.theme, String(k.conv), String(k.p), String(k.a), pct(k.taux)] }; }));
    const open = sortedMans().filter(m => yearOf(m) === year && m.statut !== 'cloturee');
    if (open.length) para(c, `${open.length} manœuvre(s) non clôturée(s) ne sont pas comptabilisées dans ce registre.`, { size: 8.5, color: MUTED });

    title(c, '2. Statistiques globales');
    kpis(c, [
      { v: String(stats.mans.length), l: 'Manœuvres réalisées' },
      { v: String(stats.P), l: 'Présences', color: GREEN },
      { v: String(stats.A), l: 'Absences', color: RED },
      { v: pct(stats.taux), l: 'Taux de présence global' }
    ]);
    para(c, 'Le taux de présence est calculé sur les participations attendues (agents convoqués à chaque manœuvre) : un agent non concerné par une manœuvre n’est pas compté absent.', { size: 8.5, color: MUTED });
    c.y += 8;
    barChart(c, monthly(year).map((x, i) => ({ label: MOIS[i], value: x.taux })), 'Évolution mensuelle du taux de présence');

    title(c, '3. Présences et absences par agent');
    const rows = [...stats.perAgent.entries()].map(([id, e]) => ({ a: DB.state.agents.get(id), e }))
      .sort((x, y) => cmpAgents(x.a, y.a));
    if (!rows.length) para(c, 'Aucune donnée.');
    else table(c, [{ label: 'Agent', w: 34 }, { label: 'Convocations', w: 13, align: 'right' }, { label: 'Présences', w: 12, align: 'right' },
      { label: 'Absences', w: 12, align: 'right' }, { label: 'Taux', w: 11, align: 'right' }, { label: '', w: 18 }],
      rows.map(({ a, e }) => ({ cells: [agentName(a), String(e.conv), String(e.p), String(e.a), pct(e.p / e.conv), { bar: e.p / e.conv }] })));

    stats.mans.forEach((m, i) => { newPage(c); if (i === 0) { title(c, '4. Détail des manœuvres, listes de présence et signatures'); } maneuverSection(c, m, i + 1); });

    footers(c, `${cfg.caserne || ''} — Registre des manœuvres ${year}`);
    return c.d.blob();
  }

  function maneuverPdf(m) {
    const cfg = DB.state.config;
    const c = ctx(`Feuille d’émargement ${m.date}`, `${cfg.caserne || ''} — Feuille d’émargement`);
    newPage(c);
    if (cfg.logo) c.d.imageFit(cfg.logo, M, c.y, 60, 60);
    c.d.text(cfg.caserne || '', M + 72, c.y + 24, { size: 15, bold: true, color: NAVY });
    c.d.text('Feuille d’émargement — manœuvre', M + 72, c.y + 44, { size: 11, color: MUTED });
    c.y += 76;
    maneuverSection(c, m, null);
    footers(c, `${cfg.caserne || ''} — Manœuvre du ${dateShort(m.date)}`);
    return c.d.blob();
  }

  /* ---------------------------- CSV ---------------------------- */
  function csv(rows) {
    const q = v => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return new Blob(['﻿' + rows.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  }
  const pctNum = x => x == null ? '' : (Math.round(x * 1000) / 10).toString().replace('.', ',');

  function csvAgents(year) {
    const st = computeStats(year);
    const rows = [['Agent', 'Statut', 'Convocations', 'Présences', 'Absences', 'Taux de présence (%)']];
    sortedAgents(true).forEach(a => {
      const e = st.perAgent.get(a.id); if (!e) return;
      rows.push([agentName(a), a.actif ? 'Actif' : 'Désactivé', e.conv, e.p, e.a, pctNum(e.p / e.conv)]);
    });
    rows.push([]); rows.push(['TOTAL', '', st.P + st.A, st.P, st.A, pctNum(st.taux)]);
    return csv(rows);
  }
  function csvManoeuvres(year) {
    const rows = [['Date', 'Thème', 'Description', 'Statut', 'Convoqués', 'Présents', 'Absents', 'Taux de présence (%)']];
    sortedMans().filter(m => !year || yearOf(m) === year).forEach(m => {
      const k = manCounts(m);
      rows.push([dateShort(m.date), m.theme, m.description || '', m.statut === 'cloturee' ? 'Clôturée' : 'En cours', k.conv, k.p, k.a, pctNum(k.taux)]);
    });
    return csv(rows);
  }
  function csvDetail(year) {
    const rows = [['Date', 'Thème', 'Agent', 'Statut', 'Date et heure de signature', 'Correction administrative']];
    sortedMans().filter(m => !year || yearOf(m) === year).forEach(m => {
      agentsOf(m).forEach(a => {
        const s = sigOf(m.id, a.id);
        const st = s ? (s.statut === 'present' ? 'Présent' : 'Absent') : (m.statut === 'cloturee' ? 'Absent' : 'En attente');
        rows.push([dateShort(m.date), m.theme, agentName(a), st, s && s.signedAt ? `${dateShort(s.signedAt.slice(0, 10))} ${timeStr(s.signedAt)}` : '', s && s.correction ? 'Oui' : '']);
      });
    });
    return csv(rows);
  }

  return { annualPdf, maneuverPdf, csvAgents, csvManoeuvres, csvDetail, MOIS };
})();
