/* Printing press cost calculator — what a job really costs before you quote it.
   A job is made of PARTS (e.g. a wall calendar = top page / cover + month pages + back board; a diary = cover + inner pages).
   Each part has its own paper, GSM, sheet size, colours and lamination. For each part the best cutting layout on the sheet
   is worked out ("best-fit imposition", with a gripper margin), giving pieces per sheet, sheets, reams, plates and impressions.
   Then binding / finishing for the whole job, overhead and profit → selling price per unit.
   Shared by the browser (calculator + cutting diagram) and the server tests. Rates are rough Bangladesh market figures (2026). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PCOST = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const r2 = n => Math.round((+n || 0) * 100) / 100;

  const RATES = {
    paper_kg: { 'Offset': 125, 'Art paper': 140, 'Art card': 150, 'Matt paper': 145, 'Matt card': 155, 'Bond': 170, 'Executive bond': 220, 'Cream paper': 130, 'Duplex board': 95,
      'Kraft': 115, 'Newsprint': 75, 'Carbonless (NCR)': 330, 'Texture card': 400, 'Sticker paper': 320, 'Chromo paper': 160, 'Grey board': 70, 'Food grade board': 120, 'Other': 150 },
    /* parent sheets the press buys / prints on (inches) and the CTP plate each one needs */
    sheets: [{ name: 'Demy', w: 18, h: 23, plate: 'Demy Plate' }, { name: 'Double demy', w: 23, h: 36, plate: 'Double Demy Plate' }, { name: '20 × 30', w: 20, h: 30, plate: 'Double Demy Plate' },
      { name: '22 × 28', w: 22, h: 28, plate: 'Short Demy Plate' }, { name: '1/2 Demy', w: 11.5, h: 18, plate: 'Mini Plate' }, { name: '25 × 36 (Royal)', w: 25, h: 36, plate: 'Double Demy Plate' }],
    plate: { 'Mini Plate': 260, 'Short Demy Plate': 380, 'Demy Plate': 450, 'Double Demy Plate': 850 },
    print_per_1000: 300,      // ৳ per 1,000 impressions, per colour
    min_per_plate: 400,       // smallest printing charge for one plate run
    make_ready: 30,           // spoiled sheets per plate while setting the machine
    wastage_pct: 3,           // extra sheets for cutting / binding spoilage
    bleed: 0.25,              // inches added to the finished size (⅛ in each side)
    gripper: 0.4,             // inches on one long edge the press holds — nothing prints there
    lam_sqft: { 'Matt': 1.4, 'Glossy': 1.2, 'Velvet': 3, 'Thermal': 3.5, 'UV coating': 0.6, 'Spot UV': 1.5 },
    spot_uv_setup: 800,
    per_1000_sheets: { cutting: 120, folding: 200, creasing: 250, die_cut: 700, numbering: 250, perforation: 200, pasting: 400, drilling: 150 },
    per_job: { die_making: 1800, foil_block: 1200 },
    per_unit: { 'Spiral (plastic coil)': 7, 'Wire-O (metal)': 10, 'Comb': 6, 'Perfect binding': 12, 'Sewing binding': 15, 'Saddle stitch': 1.5, 'Pad (gum)': 3, 'Tin binding': 5, 'Stick / paste': 1.5,
      'Hard cover': 60, 'Rexine cover': 90, 'PU leather cover': 150, 'Foil': 1, 'Emboss': 1, 'Hook / hanger': 2, 'Window (PVC)': 1, 'Eyelet + string': 0.5, 'Rope handle': 3,
      'Ribbon': 2, 'Elastic band': 8, 'Envelope': 2.5, 'Stand': 15 },
    overhead_pct: 10, margin_pct: 25,
  };
  const FIN_LABEL = { cutting: 'Cutting', folding: 'Folding', creasing: 'Creasing', die_cut: 'Die cutting', numbering: 'Numbering', perforation: 'Perforation', pasting: 'Pasting', drilling: 'Hole drilling' };
  const DEFAULT_GSM = { 'Art card': 300, 'Matt card': 300, 'Duplex board': 300, 'Grey board': 1200, 'Texture card': 300, 'Food grade board': 300 };

  /** "A4 (8.27 × 11.69 in)" · "6 × 9 in" · "150 × 210 mm" → { w, h } inches, or null */
  function parseSize(s) {
    s = String(s || '');
    const m = /(\d+(?:\.\d+)?)\s*[×xX*]\s*(\d+(?:\.\d+)?)(?:\s*[×xX*]\s*(\d+(?:\.\d+)?))?\s*(mm|cm|in|inch|")?/.exec(s);
    if (!m) return null;
    let w = +m[1], h = +m[2]; const u = (m[4] || (/mm/.test(s) ? 'mm' : 'in')).toLowerCase();
    if (u === 'mm') { w /= 25.4; h /= 25.4; } else if (u === 'cm') { w /= 2.54; h /= 2.54; }
    return w > 0 && h > 0 ? { w: r2(w), h: r2(h) } : null;
  }
  /** "Art paper 130 GSM" → { type: 'Art paper', gsm: 130 } */
  function parsePaper(s, gsm) {
    s = String(s || ''); const g = +gsm || +((/(\d+)\s*GSM/i.exec(s) || [])[1]) || 0;
    const types = Object.keys(RATES.paper_kg).sort((a, b) => b.length - a.length);
    let type = types.find(t => s.toLowerCase().includes(t.toLowerCase().replace(/ \(ncr\)/, ''))) || null;
    if (!type) type = /carbon/i.test(s) ? 'Carbonless (NCR)' : /grey board/i.test(s) ? 'Grey board' : /duplex|board/i.test(s) ? 'Duplex board' : /sticker|vinyl/i.test(s) ? 'Sticker paper' : /card/i.test(s) ? 'Art card' : /art/i.test(s) ? 'Art paper' : /kraft/i.test(s) ? 'Kraft' : /bond/i.test(s) ? 'Bond' : s ? 'Other' : 'Offset';
    return { type, gsm: g || DEFAULT_GSM[type] || 80 };
  }
  const colours = s => (/4\s*colou?r|multi|full/i.test(s) ? 4 : /2\s*colou?r/i.test(s) ? 2 : /1\s*colou?r|black/i.test(s) ? 1 : /no print/i.test(s) ? 0 : 4);

  /**
   * Best-fit cutting layout: pieces (w × h + bleed) on a sheet (sw × sh) with a gripper strip on one long edge.
   * Tries both directions, and fills the leftover strip with turned pieces (mixed / "dutch" layout).
   * → { n, rects:[{x,y,w,h,rot}], sw, sh, grip, used% }
   */
  function layout(w, h, sw, sh, bleed = 0.25, grip = 0.4) {
    const res = [];
    const usableH = sh - grip;   // gripper along the long edge (top)
    const grid = (a, b, W, H, x0, y0, rot) => { const out = [], c = Math.floor(W / a), r = Math.floor(H / b); for (let i = 0; i < c; i++) for (let j = 0; j < r; j++) out.push({ x: x0 + i * a, y: y0 + j * b, w: a, h: b, rot }); return out; };
    const a = w + bleed, b = h + bleed;
    for (const [pa, pb, rot] of [[a, b, false], [b, a, true]]) {
      const c = Math.floor(sw / pa), r = Math.floor(usableH / pb);
      const main = grid(pa, pb, sw, usableH, 0, grip, rot);
      // leftover to the right, filled with turned pieces
      const right = grid(pb, pa, sw - c * pa, usableH, c * pa, grip, !rot);
      // leftover at the bottom, filled with turned pieces
      const bottom = grid(pb, pa, sw, usableH - r * pb, 0, grip + r * pb, !rot);
      res.push(main, [...main, ...right], [...main, ...bottom]);
    }
    let best = res.sort((x, y) => y.length - x.length)[0] || [];
    // a piece the size of the sheet itself (demy calendar on a demy sheet) prints edge to edge — no bleed or gripper allowance
    if (!best.length && ((w <= sw && h <= sh) || (h <= sw && w <= sh))) best = [{ x: 0, y: 0, w: w <= sw && h <= sh ? w : h, h: w <= sw && h <= sh ? h : w, rot: !(w <= sw && h <= sh), full: true }];
    const area = best.reduce((s, p) => s + p.w * p.h, 0);
    return { n: best.length, rects: best, sw, sh, grip: best[0]?.full ? 0 : grip, used: r2(area / (sw * sh) * 100) };
  }

  /* mode 'same' = the same design repeated (cards, pads, leaflets); 'pages' = every page different (calendar months, dated diary, book) → designs = pages ÷ pieces per sheet */
  const mkPart = (o) => ({ name: 'Pages', w: '', h: '', paper: 'Art paper', gsm: 130, sheet: '', sheet_w: '', sheet_h: '', spu: 1, forms: 1, mode: 'same', cf: 4, cb: 0, lam: '', lam_sides: 0, ...o });

  /**
   * Builds the calculator inputs from a catalog product + its choices, so the user only checks them.
   * → { qty, parts:[part], fin:[keys], units:[per-unit extras], design, other, notes[] }
   */
  function fromProduct(p, specs, qty, item) {
    specs = specs || {}; const notes = [];
    const pos = v => v && !/^(no |none$|loose sheets|single card|card only|plain$|same paper)/i.test(String(v).trim());
    const all = [...Object.values(specs), ...String(item?.finishing || '').split(','), item?.description || '', item?.size || '', item?.paper || '', item?.colour || '', item?.sides || ''].map(v => String(v || '').trim()).filter(pos).join(' | ');
    const k = p?.key || '';
    let sz = parseSize(item?.size || specs.size) || parseSize(Object.values(specs).join(' '));
    const dims = /(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)/.exec(item?.size || specs.size || '');
    if (dims && /box|bag/.test(k)) {   // L × W × H → the flat printed (die-line) size
      const [L, W, H] = [+dims[1], +dims[2], +dims[3]];
      sz = /bag/.test(k) ? { w: r2(2 * (L + W) + 1), h: r2(H + W + 1.5) } : { w: r2(2 * (L + W) + 0.75), h: r2(H + 2 * W + 0.5) };
      notes.push(`Flat (opened) size worked out from ${L} × ${W} × ${H}`);
    }
    if (!sz) notes.push('Type the finished size (W × H) of each part — it decides how many fit on one sheet');
    const pp = parsePaper(item?.paper ? `${item.paper} ${item.gsm || ''} GSM` : specs.paper, item?.gsm);
    const front = colours(item?.colour || specs.colour || specs.inner || '4 colour');
    const twoSide = /two side/i.test(item?.sides || specs.sides || '');
    const pages = p?.pageField ? +specs[p.pageField] || 1 : 1;
    const lamOf = s => { const m = /(matt|glossy|velvet|thermal)\s*lamination|uv coating|spot uv|laminated/i.exec(s || ''); if (!m) return ''; if (/spot uv/i.test(m[0])) return 'Spot UV'; if (/uv coating/i.test(m[0])) return 'UV coating'; if (/laminated/i.test(m[0])) return 'Matt'; return m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(); };
    const lam = lamOf([specs.lamination, specs.finish, specs.foil].join(' '));
    const base = { w: sz?.w || '', h: sz?.h || '', paper: pp.type, gsm: pp.gsm };
    const parts = [];
    const cover = String(specs.cover || '');
    if (/calendar/.test(k)) {
      // wall / desk calendar: top page (cover) on card if chosen, month pages on thinner paper, optional back board
      const sep = /art card/i.test(cover), pc = sep ? parsePaper(cover) : null;
      const inner = Math.max(1, sep ? pages - 1 : pages);
      parts.push(mkPart({ ...base, name: `Month pages (${inner})`, spu: inner, forms: inner, mode: 'pages', cf: front, cb: 0, lam, lam_sides: lam ? 1 : 0 }));
      if (sep) parts.push(mkPart({ ...base, name: 'Top page / cover', paper: pc.type, gsm: pc.gsm, spu: 1, forms: 1, cf: 4, cb: 0, lam: /laminated/i.test(cover) ? 'Matt' : lam, lam_sides: /laminated/i.test(cover) || lam ? 1 : 0 }));
      if (/grey board/i.test(specs.back || '')) parts.push(mkPart({ ...base, name: 'Back board', paper: 'Grey board', gsm: 1200, spu: 1, forms: 1, cf: 0, cb: 0 }));
      if (/art card back/i.test(specs.back || '')) parts.push(mkPart({ ...base, name: 'Back card (printed)', paper: 'Art card', gsm: 300, spu: 1, forms: 1, cf: 4, cb: 0 }));
      if (sep) notes.push('Top page is printed on its own card — see “Top page / cover”');
    } else if (/diary|notebook|book|company-profile/.test(k)) {
      const undated = /undated|ruled only/i.test(specs.inner || '');
      const innerCol = /diary/.test(k) ? (undated ? 1 : colours(specs.inner || '1 colour')) : /notebook/.test(k) ? 1 : front;
      const dated = (!undated && /dated|4 colour|2 colour/i.test(specs.inner || '')) || /book|profile/.test(k);
      parts.push(mkPart({ ...base, name: `Inner pages (${pages})`, spu: Math.ceil(pages / 2), forms: 1, mode: dated ? 'pages' : 'same', cf: innerCol, cb: innerCol, lam: '', lam_sides: 0 }));
      const printedCover = !/rexine|pu leather|self cover/i.test(cover);
      if (printedCover && sz) {
        const hard = /hard cover/i.test(cover), spine = r2(Math.max(0.15, pages * 0.004));
        const cp = /art card/i.test(cover) ? parsePaper(cover) : hard ? { type: 'Art paper', gsm: 130 } : { type: 'Art card', gsm: 250 };
        parts.push(mkPart({ name: hard ? 'Cover (printed wrap for hard board)' : 'Cover', w: r2(2 * sz.w + spine + (hard ? 1.5 : 0)), h: r2(sz.h + (hard ? 1.5 : 0)), paper: cp.type, gsm: cp.gsm, spu: 1, forms: 1, cf: 4, cb: 0, lam: lamOf(cover) || 'Matt', lam_sides: 1 }));
        notes.push(`Cover = open size (front + spine ${spine} in + back)${hard ? ', with 0.75 in turn-in for the board' : ''}`);
      }
    } else if (/memo-book|prescription/.test(k)) {
      const copies = /triplicate/i.test(all) ? 3 : /duplicate/i.test(all) ? 2 : 1;
      parts.push(mkPart({ ...base, name: copies > 1 ? `Leaves (${pages} sets × ${copies} copies)` : `Leaves (${pages})`, spu: pages * copies, forms: copies, cf: front, cb: 0 }));
    } else {
      parts.push(mkPart({ ...base, name: p?.name || item?.product || 'Job', spu: 1, forms: 1, cf: front, cb: twoSide ? front : 0, lam, lam_sides: lam ? (twoSide ? 2 : 1) : 0 }));
    }
    const fin = ['cutting'];
    if (/fold/i.test(all)) fin.push('folding');
    if (/die-cut|die cut/i.test(all)) fin.push('die_cut');
    if (/numbering/i.test(all)) fin.push('numbering');
    if (/perforat/i.test(all) && !/no stub/i.test(all)) fin.push('perforation');
    if (/pasting/i.test(all)) fin.push('pasting');
    if (/box|bag|folder/.test(k)) fin.push('creasing');
    if (/hook|hole only|hole \+|wire-o|spiral|comb/i.test(all)) fin.push('drilling');
    const units = [];
    const add = (re, key) => { if (re.test(all) && !units.includes(key)) units.push(key); };
    add(/wire-o/i, 'Wire-O (metal)'); add(/spiral/i, 'Spiral (plastic coil)'); add(/comb binding/i, 'Comb'); add(/perfect binding/i, 'Perfect binding'); add(/sewing/i, 'Sewing binding');
    add(/saddle stitch|centre stitch|staple|stitched/i, 'Saddle stitch'); add(/pad \(gum\)|pad of/i, 'Pad (gum)');
    if (/memo-book|prescription/.test(k) && !units.includes('Pad (gum)') && !units.includes('Saddle stitch')) units.push('Pad (gum)');
    add(/tin binding/i, 'Tin binding'); add(/stick \/ pasted/i, 'Stick / paste'); add(/hard cover/i, 'Hard cover'); add(/rexine/i, 'Rexine cover'); add(/pu leather/i, 'PU leather cover');
    add(/gold foil|silver foil|foil logo|foil \+|^foil$|\| foil\b/i, 'Foil'); add(/emboss/i, 'Emboss'); add(/hook \/ hanger/i, 'Hook / hanger'); add(/with window/i, 'Window (PVC)');
    add(/eyelet|hole \+ thread/i, 'Eyelet + string'); add(/rope handle|rope \/ drawstring/i, 'Rope handle'); add(/ribbon/i, 'Ribbon'); add(/elastic/i, 'Elastic band');
    add(/with envelope/i, 'Envelope'); add(/board stand|triangle stand|acrylic stand/i, 'Stand');
    // a "Spiral / Wire-O" choice saved before they were split counts as spiral only
    if (units.includes('Wire-O (metal)') && units.includes('Spiral (plastic coil)') && /spiral \/ wire-o/i.test(all)) units.splice(units.indexOf('Wire-O (metal)'), 1);
    return { qty: +qty || 0, parts, fin, units, design: 0, other: 0, notes };
  }

  /** one part: choose the sheet (cheapest, the one asked for, or a custom size) and work out paper, plates, printing, lamination */
  function partCost(pt, qty, R) {
    const w = +pt.w || 0, h = +pt.h || 0, spu = Math.max(1, +pt.spu || 1), forms = Math.max(1, +pt.forms || 1);
    const cf = Math.max(0, +pt.cf || 0), cb = Math.max(0, +pt.cb || 0), gsm = +pt.gsm || 80, kg = +(R.paper_kg[pt.paper] ?? R.paper_kg.Other ?? 150);
    let sheets = (R.sheets || []).slice();
    if (+pt.sheet_w > 0 && +pt.sheet_h > 0) sheets = [{ name: `Custom ${+pt.sheet_w} × ${+pt.sheet_h}`, w: +pt.sheet_w, h: +pt.sheet_h, plate: pt.plate || (pt.sheet_w * pt.sheet_h > 450 ? 'Double Demy Plate' : pt.sheet_w * pt.sheet_h > 300 ? 'Demy Plate' : 'Mini Plate'), custom: true }];
    const tries = sheets.map(s => {
      const L = w && h ? layout(w, h, s.w, s.h, +R.bleed || 0, +R.gripper || 0) : { n: 0 };
      if (!L.n) return null;
      const fm = pt.mode === 'pages' ? Math.ceil(spu / L.n) : forms;   // every page different → one plate set per sheet of pages
      const plates = fm * (cf + cb), print = pt.mode === 'pages' ? qty * fm : Math.ceil(qty * spu / L.n);
      const total = Math.ceil(print * (1 + (+R.wastage_pct || 0) / 100) + plates * (+R.make_ready || 0));
      const perSheet = (s.w * 0.0254) * (s.h * 0.0254) * gsm / 1000 * kg, plateRate = +(R.plate[s.plate] ?? 0);
      return { s, L, fm, plates, print, total, perSheet, paper: total * perSheet, plateCost: plates * plateRate, plateRate };
    }).filter(Boolean);
    const pick = tries.find(t => t.s.name === pt.sheet) || tries.slice().sort((a, b) => a.paper + a.plateCost - (b.paper + b.plateCost))[0];
    const lines = [];
    if (!pick) return { pick: null, lines, options: [], cost: 0 };
    lines.push({ g: 'Paper', label: `${pt.name}: ${pt.paper} ${gsm} GSM — ${pick.total.toLocaleString('en-IN')} sheets of ${pick.s.name} (${pick.L.n} per sheet, ${r2(pick.total / 500)} ream) @ ৳${r2(pick.perSheet)}`, v: pick.paper });
    if (pick.plates) {
      lines.push({ g: 'Plates', label: `${pt.name}: ${pick.plates} ${pick.s.plate}${pick.plates > 1 ? 's' : ''} (${pick.fm} design${pick.fm > 1 ? 's' : ''} × ${cf + cb} colour) @ ৳${pick.plateRate}`, v: pick.plateCost });
      const imps = pick.print * (cf + cb);
      lines.push({ g: 'Printing', label: `${pt.name}: ${imps.toLocaleString('en-IN')} impressions @ ৳${R.print_per_1000}/1,000 (min ৳${R.min_per_plate} a plate)`, v: Math.max(imps / 1000 * (+R.print_per_1000 || 0), pick.plates * (+R.min_per_plate || 0)) });
    }
    if (pt.lam && +pt.lam_sides) {
      const rate = +(R.lam_sqft[pt.lam] ?? 0), sqft = pick.print * (pick.s.w * pick.s.h / 144) * +pt.lam_sides;
      lines.push({ g: 'Lamination', label: `${pt.name}: ${pt.lam}, ${pt.lam_sides} side — ${Math.round(sqft).toLocaleString('en-IN')} sq ft @ ৳${rate}${pt.lam === 'Spot UV' ? ` + screen ৳${R.spot_uv_setup}` : ''}`, v: sqft * rate + (pt.lam === 'Spot UV' ? +R.spot_uv_setup || 0 : 0) });
    }
    return { pick, lines, options: tries.map(t => ({ name: t.s.name, ups: t.L.n, cost: r2(t.paper + t.plateCost), w: t.s.w, h: t.s.h })), sheets_printed: pick.print };
  }

  /** the cost of a job. x = inputs (see fromProduct), R = rates (missing ones fall back to RATES) */
  function calc(x, R) {
    R = { ...RATES, ...(R || {}) };
    const qty = +x.qty || 0, lines = [], warn = [];
    if (!(qty > 0)) warn.push('Enter the quantity');
    const parts = (x.parts || []).map(pt => {
      if (!(+pt.w > 0 && +pt.h > 0)) { warn.push(`${pt.name}: enter the size`); return { pt, pick: null, options: [] }; }
      const c = qty > 0 ? partCost(pt, qty, R) : { pick: null, lines: [], options: [] };
      if (qty > 0 && !c.pick) warn.push(`${pt.name}: bigger than every sheet — check the size or give a custom sheet`);
      lines.push(...c.lines);
      return { pt, ...c };
    });
    const printed = parts.reduce((s, p) => s + (p.sheets_printed || 0), 0);
    if (qty > 0 && parts.some(p => p.pick)) {
      for (const f of x.fin || []) {
        const rate = +(R.per_1000_sheets[f] ?? 0); if (!rate) continue;
        const base = f === 'numbering' || f === 'perforation' ? qty * (+x.parts?.[0]?.spu || 1) : f === 'drilling' ? qty : printed;
        let v = Math.max(base / 1000 * rate, rate / 2);
        if (f === 'die_cut') v += +R.per_job.die_making || 0;
        lines.push({ g: 'Finishing', label: `${FIN_LABEL[f] || f}${f === 'die_cut' ? ` (+ die ৳${R.per_job.die_making})` : ''}`, v });
      }
      for (const k of x.units || []) {
        const rate = +(R.per_unit[k] ?? 0); if (!rate) continue;
        let v = rate * qty; if (k === 'Foil' || k === 'Emboss') v += +R.per_job.foil_block || 0;
        lines.push({ g: 'Binding & extras', label: `${k} — ৳${rate} × ${qty.toLocaleString('en-IN')}${k === 'Foil' || k === 'Emboss' ? ` + block ৳${R.per_job.foil_block}` : ''}`, v });
      }
    }
    if (+x.design) lines.push({ g: 'Design', label: 'Design', v: +x.design });
    if (+x.other) lines.push({ g: 'Other', label: x.other_note || 'Transport / other', v: +x.other });
    const direct = r2(lines.reduce((s, l) => s + l.v, 0));
    const ohp = x.overhead_pct ?? R.overhead_pct, mgp = x.margin_pct ?? R.margin_pct;
    const overhead = r2(direct * (+ohp || 0) / 100), cost = r2(direct + overhead);
    const price = qty > 0 ? Math.ceil(cost * (1 + (+mgp || 0) / 100) / qty * 100) / 100 : 0;
    const ok = qty > 0 && parts.length > 0 && parts.every(p => p.pick);
    return { ok, warn, lines: lines.map(l => ({ ...l, v: r2(l.v) })),
      parts: parts.map(p => ({ name: p.pt.name, sheet: p.pick ? { name: p.pick.s.name, w: p.pick.s.w, h: p.pick.s.h, ups: p.pick.L.n, sheets: p.pick.total, print: p.pick.print, plates: p.pick.plates, forms: p.pick.fm, used: p.pick.L.used, layout: p.pick.L } : null, options: p.options || [] })),
      direct, overhead_pct: +ohp || 0, overhead, cost, cost_unit: qty ? r2(cost / qty) : 0, margin_pct: +mgp || 0, price_unit: price, total: r2(price * qty), profit: r2(price * qty - cost) };
  }
  return { RATES, parseSize, parsePaper, fromProduct, calc, layout, mkPart };
});
