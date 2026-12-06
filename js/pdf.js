'use strict';
/* =========================================================================
   Générateur PDF autonome (aucune dépendance, fonctionne hors ligne).
   Polices standard Helvetica (accents français via WinAnsi), images JPEG.
   Coordonnées : origine en haut à gauche, en points (A4 = 595 x 842).
   ========================================================================= */
const PDF = (() => {
  const D = n => Array(n).fill(556);
  const HV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278, ...D(10),
    278,278,584,584,584,556,1015,
    667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
    278,278,278,469,556,333,
    556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,
    334,260,334,584];
  const HB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278, ...D(10),
    333,333,584,584,584,611,975,
    722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
    333,278,333,584,556,333,
    556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,
    389,280,389,584];
  const SPECIAL = { 'œ': 944, 'Œ': 1000, '«': 556, '»': 556, '°': 400, '’': 222, '‘': 222, '–': 556, '—': 1000,
    '€': 556, '…': 1000, '•': 350, 'æ': 889, 'Æ': 1000, 'ß': 611, ' ': 278, ' ': 278 };
  const CP1252 = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94,
    '•': 0x95, '–': 0x96, '—': 0x97, 'Œ': 0x8C, 'œ': 0x9C, 'Ÿ': 0x9F, 'Š': 0x8A, 'š': 0x9A, 'Ž': 0x8E, 'ž': 0x9E,
    '™': 0x99, ' ': 0x20, ' ': 0x20 };

  function charW(ch, bold) {
    const T = bold ? HB : HV;
    let c = ch.charCodeAt(0);
    if (c >= 32 && c <= 126) return T[c - 32];
    if (SPECIAL[ch]) return SPECIAL[ch];
    const base = ch.normalize('NFD')[0];
    c = base.charCodeAt(0);
    if (base !== ch && c >= 32 && c <= 126) return T[c - 32];
    return 556;
  }
  function width(str, size, bold) {
    let w = 0;
    for (const ch of String(str)) w += charW(ch, bold);
    return w * size / 1000;
  }
  function pdfString(str) {
    let out = '';
    for (const ch of String(str)) {
      let c = ch.codePointAt(0);
      if (c > 255 || (c >= 0x80 && c < 0xA0)) c = CP1252[ch] ?? 63;
      if (c === 40 || c === 41 || c === 92) out += '\\' + String.fromCharCode(c);
      else if (c < 32 || c > 126) out += '\\' + c.toString(8).padStart(3, '0');
      else out += String.fromCharCode(c);
    }
    return '(' + out + ')';
  }
  const f = n => (Math.round(n * 100) / 100).toString();
  function rgb(hex) {
    const h = hex.replace('#', '');
    return [0, 2, 4].map(i => f(parseInt(h.substr(i, 2), 16) / 255)).join(' ');
  }
  function dataUrlBytes(url) {
    const b64 = url.split(',')[1];
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function jpegInfo(b) {
    if (b[0] !== 0xFF || b[1] !== 0xD8) throw new Error('Image JPEG invalide');
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xFF) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xFF) { i++; continue; }
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      const L = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], comps: b[i + 9] };
      }
      i += 2 + L;
    }
    throw new Error('Image JPEG invalide');
  }
  const ascii = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };

  class Doc {
    constructor(title = 'Document') {
      this.W = 595.28; this.H = 841.89;
      this.pages = []; this.page = null;
      this.images = []; this.imgIndex = new Map();
      this.title = title;
    }
    addPage() { this.page = { ops: [] }; this.pages.push(this.page); return this; }
    goToPage(i) { this.page = this.pages[i]; }
    op(s) { this.page.ops.push(s); }
    textWidth(str, size = 10, bold = false) { return width(str, size, bold); }
    text(str, x, y, { size = 10, bold = false, color = '#1b2733', align = 'left' } = {}) {
      str = String(str ?? '').replace(/[\r\n]+/g, ' ').replace(/→/g, '»').replace(/[✓✔]/g, 'v');
      const w = width(str, size, bold);
      if (align === 'center') x -= w / 2; else if (align === 'right') x -= w;
      this.op(`BT /${bold ? 'F2' : 'F1'} ${f(size)} Tf ${rgb(color)} rg ${f(x)} ${f(this.H - y)} Td ${pdfString(str)} Tj ET`);
    }
    rect(x, y, w, h, { fill = null, stroke = null, lw = 0.6 } = {}) {
      let s = '';
      if (fill) s += rgb(fill) + ' rg ';
      if (stroke) s += rgb(stroke) + ' RG ' + f(lw) + ' w ';
      s += `${f(x)} ${f(this.H - y - h)} ${f(w)} ${f(h)} re ${fill && stroke ? 'B' : fill ? 'f' : 'S'}`;
      this.op(s);
    }
    line(x1, y1, x2, y2, { color = '#1b2733', lw = 0.6 } = {}) {
      this.op(`${rgb(color)} RG ${f(lw)} w ${f(x1)} ${f(this.H - y1)} m ${f(x2)} ${f(this.H - y2)} l S`);
    }
    wrap(str, maxW, size = 10, bold = false) {
      const out = [];
      for (const para of String(str ?? '').split(/\r?\n/)) {
        const words = para.split(/\s+/).filter(Boolean);
        if (!words.length) { out.push(''); continue; }
        let line = '';
        for (let w of words) {
          while (width(w, size, bold) > maxW && w.length > 1) {
            let i = w.length;
            while (i > 1 && width(w.slice(0, i), size, bold) > maxW) i--;
            if (line) { out.push(line); line = ''; }
            out.push(w.slice(0, i)); w = w.slice(i);
          }
          const t = line ? line + ' ' + w : w;
          if (width(t, size, bold) <= maxW) line = t;
          else { out.push(line); line = w; }
        }
        if (line) out.push(line);
      }
      return out;
    }
    fit(str, maxW, size = 10, bold = false) {
      str = String(str ?? '');
      if (width(str, size, bold) <= maxW) return str;
      while (str.length > 1 && width(str + '…', size, bold) > maxW) str = str.slice(0, -1);
      return str + '…';
    }
    /** Image JPEG (data URL) ajustée dans un cadre en conservant les proportions. */
    imageFit(dataUrl, x, y, bw, bh) {
      if (!dataUrl || !/^data:image\/jpe?g/.test(dataUrl)) return;
      let idx = this.imgIndex.get(dataUrl);
      if (idx === undefined) {
        const data = dataUrlBytes(dataUrl);
        const info = jpegInfo(data);
        idx = this.images.length;
        this.images.push({ data, ...info });
        this.imgIndex.set(dataUrl, idx);
      }
      const im = this.images[idx];
      const r = Math.min(bw / im.w, bh / im.h);
      const w = im.w * r, h = im.h * r;
      const ix = x + (bw - w) / 2, iy = y + (bh - h) / 2;
      this.op(`q ${f(w)} 0 0 ${f(h)} ${f(ix)} ${f(this.H - iy - h)} cm /Im${idx} Do Q`);
    }
    output() {
      const chunks = []; let len = 0; const offsets = [];
      const add = x => { const b = typeof x === 'string' ? ascii(x) : x; chunks.push(b); len += b.length; };
      let n = 0; const alloc = () => ++n;
      const catalog = alloc(), pagesId = alloc(), f1 = alloc(), f2 = alloc(), info = alloc();
      const imgIds = this.images.map(() => alloc());
      const pageIds = this.pages.map(() => ({ page: alloc(), content: alloc() }));
      const obj = (id, parts) => { offsets[id] = len; add(`${id} 0 obj\n`); parts.forEach(add); add('\nendobj\n'); };

      add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
      obj(catalog, [`<< /Type /Catalog /Pages ${pagesId} 0 R >>`]);
      obj(pagesId, [`<< /Type /Pages /Kids [${pageIds.map(p => p.page + ' 0 R').join(' ')}] /Count ${this.pages.length} >>`]);
      obj(f1, ['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']);
      obj(f2, ['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']);
      obj(info, [`<< /Title ${pdfString(this.title)} /Producer (Gestion des manoeuvres) >>`]);
      this.images.forEach((im, i) => {
        const cs = im.comps === 1 ? 'DeviceGray' : im.comps === 4 ? 'DeviceCMYK' : 'DeviceRGB';
        obj(imgIds[i], [`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /${cs} /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n`, im.data, '\nendstream']);
      });
      const xobj = this.images.length ? `/XObject << ${imgIds.map((id, i) => `/Im${i} ${id} 0 R`).join(' ')} >>` : '';
      this.pages.forEach((p, i) => {
        const content = p.ops.join('\n');
        obj(pageIds[i].content, [`<< /Length ${content.length} >>\nstream\n`, content, '\nendstream']);
        obj(pageIds[i].page, [`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${f(this.W)} ${f(this.H)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> ${xobj} >> /Contents ${pageIds[i].content} 0 R >>`]);
      });
      const xref = len;
      add(`xref\n0 ${n + 1}\n0000000000 65535 f \n`);
      for (let i = 1; i <= n; i++) add(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
      add(`trailer\n<< /Size ${n + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
      const out = new Uint8Array(len); let o = 0;
      chunks.forEach(c => { out.set(c, o); o += c.length; });
      return out;
    }
    blob() { return new Blob([this.output()], { type: 'application/pdf' }); }
  }
  return { Doc, width };
})();
