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
    /* sheets the press prints on (inches), the CTP plate each needs, and — for a cut size — the bigger sheet it is cut from */
    sheets: [{ name: 'Demy', w: 18, h: 23, plate: 'Demy Plate', from: 'Double demy', cut: 2 }, { name: 'Double demy', w: 23, h: 36, plate: 'Double Demy Plate' }, { name: '20 × 30', w: 20, h: 30, plate: 'Double Demy Plate' },
      { name: '22 × 28', w: 22, h: 28, plate: 'Short Demy Plate' }, { name: '1/2 Demy', w: 11.5, h: 18, plate: 'Mini Plate', from: 'Double demy', cut: 4 }, { name: '25 × 36 (Royal)', w: 25, h: 36, plate: 'Double Demy Plate' }],
    /* paper price list: ৳ for ONE sheet of this paper, GSM and size (a ream = 500 sheets). Filled below from rough market prices — change to your shop's prices. */
    paper_sheets: [],
    plate: { 'Mini Plate': 260, 'Short Demy Plate': 380, 'Demy Plate': 450, 'Double Demy Plate': 850 },
    print_per_1000: 300,      // ৳ per 1,000 impressions, per colour
    print_round: 1000,        // printing is charged in blocks: 100 → 1,000 · 1,200 → 2,000 · 2,300 → 3,000
    min_per_plate: 0,         // smallest printing charge for one plate run (optional)
    gang_run: 1000,           // gang printing: sheets in one shared run (each place on the sheet = this many pieces)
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
  /* starting paper price list, worked out from ৳/kg (rounded) — the shop replaces these with its own buying prices */
  const SEED_PAPER = [['Offset', [60, 70, 80, 100], 'Double demy'], ['Art paper', [100, 115, 130, 150, 170], 'Double demy'], ['Matt paper', [130, 150], 'Double demy'], ['Bond', [80], 'Double demy'],
    ['Newsprint', [48], 'Double demy'], ['Art card', [250, 300, 350], 'Double demy'], ['Art card', [300], '20 × 30'], ['Duplex board', [250, 300, 350, 400], '25 × 36 (Royal)'],
    ['Food grade board', [300], '25 × 36 (Royal)'], ['Grey board', [1200], '25 × 36 (Royal)'], ['Kraft', [120], 'Double demy']];
  for (const [paper, gsms, sheet] of SEED_PAPER) {
    const sh = RATES.sheets.find(x => x.name === sheet);
    for (const gsm of gsms) RATES.paper_sheets.push({ paper, gsm, w: sh.w, h: sh.h, price: Math.round((sh.w * 0.0254) * (sh.h * 0.0254) * gsm / 1000 * RATES.paper_kg[paper] * 2) / 2 });
  }
  /** flat (opened) die size of a box / bag from L × W × H and the style */
  const BOX_STYLES = ['Reverse tuck end', 'Straight tuck end', 'Crash-lock bottom', 'Tray (open top)', 'Sleeve', 'Paper bag'];
  function dieSize(L, W, H, style) {
    L = +L || 0; W = +W || 0; H = +H || 0; style = style || 'Reverse tuck end';
    if (!(L > 0 && W > 0 && H > 0)) return null;
    const glue = 0.5, tuck = 0.5;
    let w, h;
    if (/crash/i.test(style)) { w = 2 * (L + W) + glue; h = H + W + tuck + 0.75 * W; }
    else if (/tray/i.test(style)) { w = L + 2 * H + 1; h = W + 2 * H; }
    else if (/sleeve/i.test(style)) { w = 2 * (W + H) + glue; h = L; }
    else if (/bag/i.test(style)) { w = 2 * (L + W) + 1; h = H + 0.75 * W + 1.5; }
    else { w = 2 * (L + W) + glue; h = H + 2 * (W + tuck); }   // tuck end: top + bottom closures
    return { w: r2(w), h: r2(h) };
  }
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
  const mkPart = (o) => ({ name: 'Pages', w: '', h: '', paper: 'Art paper', gsm: 130, sheet: '', sheet_w: '', sheet_h: '', spu: 1, forms: 1, mode: 'same', cf: 4, cb: 0, lam: '', lam_sides: 0, gang: false, ...o });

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
    let box = null;
    if (/box|bag|carton/.test(k)) {   // L × W × H → the flat printed (die-line) size
      const style = /bag/.test(k) ? 'Paper bag' : BOX_STYLES.find(st => String(specs.style || '').startsWith(st)) || 'Reverse tuck end';
      box = { L: dims ? +dims[1] : '', W: dims ? +dims[2] : '', H: dims ? +dims[3] : '', style };
      const d = dims ? dieSize(box.L, box.W, box.H, style) : null;
      sz = d;
      if (!d) notes.push('Type the box size L × W × H — the die (flat) size is worked out from it');
    }
    if (!sz) notes.push('Type the finished size (W × H) of each part — it decides how many fit on one sheet');
    const pp = parsePaper(item?.paper ? `${item.paper} ${item.gsm || ''} GSM` : specs.paper, item?.gsm);
    const front = colours(item?.colour || specs.colour || specs.inner || '4 colour');
    const twoSide = /two side/i.test(item?.sides || specs.sides || '');
    const pages = p?.pageField ? +specs[p.pageField] || 1 : 1;
    const lamOf = s => { const m = /(matt|glossy|velvet|thermal)\s*lamination|uv coating|spot uv|laminated/i.exec(s || ''); if (!m) return ''; if (/spot uv/i.test(m[0])) return 'Spot UV'; if (/uv coating/i.test(m[0])) return 'UV coating'; if (/laminated/i.test(m[0])) return 'Matt'; return m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(); };
    const lam = lamOf([specs.lamination, specs.finish, specs.foil].join(' '));
    const base = { w: sz?.w || '', h: sz?.h || '', paper: pp.type, gsm: pp.gsm };
    const gang = /visiting-card|hang-tag|greeting|^sticker$|^label$/.test(k) && (+qty || 0) <= 10000;   // small pieces are usually printed together with other jobs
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
      parts.push(mkPart({ ...base, name: p?.name || item?.product || 'Job', spu: 1, forms: 1, cf: front, cb: twoSide ? front : 0, lam, lam_sides: lam ? (twoSide ? 2 : 1) : 0, gang, ...(box ? { box } : {}) }));
      if (gang) notes.push('Gang printing: your job shares the sheet and plates with other jobs, so it pays only for its places on the sheet (normal for cards). Turn it off for a job printed alone.');
    }
    const fin = ['cutting'];
    if (/fold/i.test(all)) fin.push('folding');
    if (/die-cut|die cut/i.test(all)) fin.push('die_cut');
    if (/numbering/i.test(all)) fin.push('numbering');
    if (/perforat/i.test(all) && !/no stub/i.test(all)) fin.push('perforation');
    if (/pasting/i.test(all)) fin.push('pasting');
    if (/box|bag|folder/.test(k)) fin.push('creasing');
    if (box && !fin.includes('die_cut')) fin.push('die_cut');
    if (box && /pasting/i.test(all) && !fin.includes('pasting')) fin.push('pasting');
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

  const SHEET_PLATE = (w, h) => (w * h > 650 ? 'Double Demy Plate' : w * h > 450 ? 'Short Demy Plate' : w * h > 300 ? 'Demy Plate' : 'Mini Plate');
  const same = (a, b) => Math.abs(a - b) < 0.05;
  /** ৳ for one printing sheet: from the paper price list (that size, or the bigger sheet it is cut from), else by weight */
  function sheetPrice(paper, gsm, s, R) {
    const list = R.paper_sheets || [], fits = (row, w, h) => row.paper === paper && +row.gsm === +gsm && ((same(row.w, w) && same(row.h, h)) || (same(row.w, h) && same(row.h, w)));
    const own = list.find(row => fits(row, s.w, s.h));
    if (own) return { v: +own.price, how: `price list: ৳${+own.price} a sheet` };
    const parent = s.from && (R.sheets || []).find(x => x.name === s.from);
    if (parent && +s.cut > 0) { const pr = list.find(row => fits(row, parent.w, parent.h)); if (pr) return { v: +pr.price / +s.cut, how: `${parent.name} ৳${+pr.price} ÷ ${s.cut}` }; }
    const kg = +(R.paper_kg[paper] ?? R.paper_kg.Other ?? 150);
    return { v: (s.w * 0.0254) * (s.h * 0.0254) * gsm / 1000 * kg, how: `by weight at ৳${kg}/kg — not in your paper price list`, est: true };
  }
  /** impressions charged in blocks (100 → 1,000 · 1,200 → 2,000) */
  const roundRun = (n, R) => { const b = +R.print_round || 0; return b > 0 ? Math.ceil(n / b) * b : n; };

  /** one part: choose the sheet (cheapest, the one asked for, or a custom size) and work out paper, plates, printing, lamination */
  function partCost(pt, qty, R) {
    const w = +pt.w || 0, h = +pt.h || 0, spu = Math.max(1, +pt.spu || 1), forms = Math.max(1, +pt.forms || 1);
    const cf = Math.max(0, +pt.cf || 0), cb = Math.max(0, +pt.cb || 0), gsm = +pt.gsm || 80, col = cf + cb;
    let sheets = (R.sheets || []).slice();
    if (+pt.sheet_w > 0 && +pt.sheet_h > 0) sheets = [{ name: `Custom ${+pt.sheet_w} × ${+pt.sheet_h}`, w: +pt.sheet_w, h: +pt.sheet_h, plate: pt.plate || SHEET_PLATE(+pt.sheet_w, +pt.sheet_h), custom: true }];
    const tries = sheets.map(s => {
      const L = w && h ? layout(w, h, Math.max(s.w, s.h), Math.min(s.w, s.h), +R.bleed || 0, +R.gripper || 0) : { n: 0 };
      if (!L.n) return null;
      const fm = pt.mode === 'pages' ? Math.ceil(spu / L.n) : forms;   // every page different → one plate set per sheet of pages
      const plates = fm * col, sp = sheetPrice(pt.paper, gsm, s, R), plateRate = +(R.plate[s.plate] ?? 0);
      let run, share = 1, slots = 0;
      if (pt.gang && pt.mode !== 'pages') {          // shares the sheet with other jobs: pays only for its places
        run = Math.max(1, +R.gang_run || 1000); slots = Math.ceil(qty * spu / run);
        if (slots < L.n) share = slots / L.n; else run = Math.ceil(qty * spu / L.n);
      } else run = pt.mode === 'pages' ? qty : Math.ceil(qty * spu / L.n / fm);   // sheets through the press for each design
      const net = run * fm, total = Math.ceil(net * (1 + (+R.wastage_pct || 0) / 100) + plates * (+R.make_ready || 0));
      const imps = fm * col * roundRun(run, R);
      const printCost = Math.max(imps / 1000 * (+R.print_per_1000 || 0), plates * (+R.min_per_plate || 0));
      return { s, L, fm, plates, run, net, total, share, slots, sp, imps, printCost, paper: total * sp.v * share, plateCost: plates * plateRate * share, plateRate };
    }).filter(Boolean);
    const score = t => t.paper + t.plateCost + t.printCost * t.share;
    const pick = tries.find(t => t.s.name === pt.sheet) || tries.slice().sort((a, b) => (a.sp.est ? 1 : 0) - (b.sp.est ? 1 : 0) || score(a) - score(b))[0];   // a sheet with your own paper price first
    const lines = [];
    if (!pick) return { pick: null, lines, options: [] };
    const g = pick.share < 1, sh = g ? ` × your share ${pick.slots}/${pick.L.n}` : '';
    const parent = pick.s.from && !pick.sp.est && pick.sp.how.includes('÷') ? ` (cut from ${Math.ceil(pick.total / pick.s.cut).toLocaleString('en-IN')} ${pick.s.from})` : '';
    lines.push({ g: 'Paper', label: `${pt.name}: ${pt.paper} ${gsm} GSM — ${pick.total.toLocaleString('en-IN')} ${pick.s.name} sheets${parent} @ ৳${r2(pick.sp.v)} (${pick.sp.how})${sh}`, v: pick.paper, est: pick.sp.est });
    if (pick.plates) {
      lines.push({ g: 'Plates', label: `${pt.name}: ${pick.plates} ${pick.s.plate}${pick.plates > 1 ? 's' : ''} (${pick.fm} design${pick.fm > 1 ? 's' : ''} × ${cb ? `${cf}+${cb}` : col} colour) @ ৳${pick.plateRate}${sh}`, v: pick.plateCost });
      lines.push({ g: 'Printing', label: `${pt.name}: ${pick.run.toLocaleString('en-IN')} sheets → charged as ${roundRun(pick.run, R).toLocaleString('en-IN')} × ${pick.fm * col} plate${pick.fm * col > 1 ? 's' : ''} @ ৳${R.print_per_1000}/1,000${sh}`, v: pick.printCost * pick.share });
    }
    if (pt.lam && +pt.lam_sides) {
      const rate = +(R.lam_sqft[pt.lam] ?? 0), sqft = pick.net * (pick.s.w * pick.s.h / 144) * +pt.lam_sides * pick.share;
      lines.push({ g: 'Lamination', label: `${pt.name}: ${pt.lam}, ${pt.lam_sides} side — ${Math.round(sqft).toLocaleString('en-IN')} sq ft @ ৳${rate}${pt.lam === 'Spot UV' ? ` + screen ৳${R.spot_uv_setup}` : ''}`, v: sqft * rate + (pt.lam === 'Spot UV' ? +R.spot_uv_setup || 0 : 0) });
    }
    return { pick, lines, options: tries.map(t => ({ name: t.s.name, ups: t.L.n, cost: r2(score(t)), w: t.s.w, h: t.s.h })), sheets_printed: pick.net * pick.share };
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
        const base = f === 'numbering' || f === 'perforation' ? qty * (+x.parts?.[0]?.spu || 1) : f === 'drilling' || f === 'pasting' ? qty : f === 'die_cut' || f === 'creasing' ? Math.max(printed, qty / Math.max(1, parts[0]?.pick?.L.n || 1)) : printed;
        let v = Math.max(base / 1000 * rate, rate / 2);
        if (f === 'die_cut') v += +R.per_job.die_making || 0;
        lines.push({ g: 'Finishing', label: `${FIN_LABEL[f] || f}${f === 'die_cut' ? ` (+ die making ৳${R.per_job.die_making})` : ''}`, v });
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
    return { ok, warn, lines: lines.map(l => ({ ...l, v: r2(l.v) })), paper_estimated: lines.some(l => l.est),
      parts: parts.map(p => ({ name: p.pt.name, sheet: p.pick ? { name: p.pick.s.name, w: p.pick.s.w, h: p.pick.s.h, ups: p.pick.L.n, sheets: p.pick.total, run: p.pick.run, print: p.pick.net, plates: p.pick.plates, forms: p.pick.fm,
        used: p.pick.L.used, layout: p.pick.L, gang: p.pick.share < 1 ? { slots: p.pick.slots, of: p.pick.L.n } : null, paper_each: r2(p.pick.sp.v), paper_how: p.pick.sp.how, from: p.pick.s.from || '', cut: p.pick.s.cut || 0 } : null, options: p.options || [] })),
      direct, overhead_pct: +ohp || 0, overhead, cost, cost_unit: qty ? r2(cost / qty) : 0, margin_pct: +mgp || 0, price_unit: price, total: r2(price * qty), profit: r2(price * qty - cost) };
  }
  return { RATES, BOX_STYLES, dieSize, sheetPrice, parseSize, parsePaper, fromProduct, calc, layout, mkPart };
});
