/* Printing press cost calculator — what a job really costs before you quote it.
   Paper (by weight) + CTP plates + printing (impressions) + lamination + binding / finishing + design & others,
   then overhead and profit → selling price per unit. Shared by the browser (calculator) and the server (tests).
   Rates are rough Bangladesh market figures (2026); every business sets its own in the calculator's "Rates". */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PCOST = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const r2 = n => Math.round((+n || 0) * 100) / 100;

  const RATES = {
    paper_kg: { 'Offset': 125, 'Art paper': 140, 'Art card': 150, 'Matt paper': 145, 'Matt card': 155, 'Bond': 170, 'Executive bond': 220, 'Cream paper': 130, 'Duplex board': 95,
      'Kraft': 115, 'Newsprint': 75, 'Carbonless (NCR)': 330, 'Texture card': 400, 'Sticker paper': 320, 'Chromo paper': 160, 'Grey board': 70, 'Food grade board': 120, 'Other': 150 },
    sheets: [{ name: 'Demy', w: 18, h: 23, plate: 'Demy Plate' }, { name: 'Double demy', w: 23, h: 36, plate: 'Double Demy Plate' }, { name: '20 × 30', w: 20, h: 30, plate: 'Double Demy Plate' },
      { name: '1/2 Demy', w: 11.5, h: 18, plate: 'Mini Plate' }, { name: '22 × 28', w: 22, h: 28, plate: 'Short Demy Plate' }],
    plate: { 'Mini Plate': 260, 'Short Demy Plate': 380, 'Demy Plate': 450, 'Double Demy Plate': 850 },
    print_per_1000: 300,      // ৳ per 1,000 impressions, per colour
    min_per_plate: 400,       // smallest printing charge for one plate run
    make_ready: 30,           // spoiled sheets per plate while setting the machine
    wastage_pct: 3,           // extra sheets for cutting / binding spoilage
    bleed: 0.25,              // inches added to the finished size (⅛ in each side)
    lam_sqft: { 'Matt': 1.4, 'Glossy': 1.2, 'Velvet': 3, 'Thermal': 3.5, 'UV coating': 0.6, 'Spot UV': 1.5 },
    spot_uv_setup: 800,
    per_1000_sheets: { cutting: 120, folding: 200, creasing: 250, die_cut: 700, numbering: 250, perforation: 200, pasting: 400 },
    per_job: { die_making: 1800, foil_block: 1200 },
    per_unit: { 'Spiral / Wire-O': 8, 'Comb': 6, 'Perfect binding': 12, 'Sewing binding': 15, 'Saddle stitch': 1.5, 'Pad (gum)': 3, 'Tin binding': 5, 'Stick / paste': 1.5,
      'Hard cover': 60, 'Rexine cover': 90, 'PU leather cover': 150, 'Foil': 1, 'Emboss': 1, 'Hook / hanger': 2, 'Window (PVC)': 1, 'Eyelet + string': 0.5, 'Rope handle': 3,
      'Ribbon': 2, 'Elastic band': 8, 'Envelope': 2.5, 'Stand': 15 },
    overhead_pct: 10, margin_pct: 25,
  };
  const FIN_LABEL = { cutting: 'Cutting', folding: 'Folding', creasing: 'Creasing', die_cut: 'Die cutting', numbering: 'Numbering', perforation: 'Perforation', pasting: 'Pasting' };

  /** "A4 (8.27 × 11.69 in)" · "6 × 9 in" · "150 × 210 mm" · "3.2 × 2 in" → { w, h } inches, or null */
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
    if (!type) type = /carbon/i.test(s) ? 'Carbonless (NCR)' : /duplex|board/i.test(s) ? 'Duplex board' : /sticker|vinyl/i.test(s) ? 'Sticker paper' : /card/i.test(s) ? 'Art card' : /art/i.test(s) ? 'Art paper' : /kraft/i.test(s) ? 'Kraft' : /bond/i.test(s) ? 'Bond' : s ? 'Other' : 'Offset';
    return { type, gsm: g || (/card|board/i.test(type) ? 300 : 80) };
  }
  const colours = s => (/4\s*colou?r|multi|full/i.test(s) ? 4 : /2\s*colou?r/i.test(s) ? 2 : /1\s*colou?r|black/i.test(s) ? 1 : /no print/i.test(s) ? 0 : 4);
  /** how many finished pieces (with bleed) fit on one parent sheet */
  function ups(w, h, sw, sh, bleed) {
    const a = w + bleed, b = h + bleed;
    const fit = (x, y) => Math.floor(sw / x) * Math.floor(sh / y);
    const n = Math.max(fit(a, b), fit(b, a));
    // a piece the size of the sheet itself (demy calendar on a demy sheet) is printed edge to edge — no bleed
    return n || ((w <= sw && h <= sh) || (h <= sw && w <= sh) ? 1 : 0);
  }

  /**
   * Builds calculator inputs from a catalog product + its choices (so the user only checks them).
   * → { qty, w, h, paper, gsm, sheets_per_unit, forms, col_front, col_back, lam, lam_sides, fin:[keys], units:[per-unit items], design, other, notes[] }
   */
  function fromProduct(p, specs, qty, item) {
    specs = specs || {}; const notes = [];
    const pos = v => v && !/^(no |none$|loose sheets|single card|card only|plain$)/i.test(String(v).trim());   // "No foil", "No lamination"… mean nothing to add
    const all = [...Object.values(specs), ...String(item?.finishing || '').split(','), item?.description || '', item?.size || '', item?.paper || '', item?.colour || '', item?.sides || ''].map(v => String(v || '').trim()).filter(pos).join(' | ');
    let sz = parseSize(item?.size || specs.size) || parseSize(all);
    const dims = /(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)/.exec(item?.size || specs.size || '');
    if (dims && /box|bag/.test(p?.key || '')) {   // L × W × H of a box / bag → the flat printed sheet (die-line) size
      const [L, W, H] = [+dims[1], +dims[2], +dims[3]];
      sz = /bag/.test(p.key) ? { w: r2(2 * (L + W) + 1), h: r2(H + W + 1.5) } : { w: r2(2 * (L + W) + 0.75), h: r2(H + 2 * W + 0.5) };
      notes.push(`Flat (opened) size worked out from ${L} × ${W} × ${H}`);
    }
    if (!sz) notes.push('Type the finished size (W × H) — it decides how many fit on one sheet');
    const pp = parsePaper(item?.paper ? `${item.paper} ${item.gsm || ''} GSM` : specs.paper, item?.gsm);
    const front = colours(item?.colour || specs.colour || specs.inner || '4 colour');
    const twoSide = /two side/i.test(item?.sides || specs.sides || '');
    const pages = p?.pageField ? +specs[p.pageField] || 1 : 1, k = p?.key || '';
    let spu = 1, forms = 1;   // printed sheets per finished unit, and how many different designs
    if (/calendar/.test(k)) { spu = pages; forms = pages; }
    else if (/memo-book|prescription/.test(k)) { const copies = /triplicate/i.test(all) ? 3 : /duplicate/i.test(all) ? 2 : 1; spu = pages * copies; forms = copies; }
    else if (/diary|notebook|book|company-profile|school-forms/.test(k)) { spu = Math.ceil(pages / 2); forms = /dated|4 colour|2 colour/i.test(all) || /book|profile/.test(k) ? Math.max(1, Math.ceil(pages / 16)) : 1; }
    const lamM = /(matt|glossy|velvet|thermal)\s*lamination|uv coating|spot uv/i.exec(all);
    const lam = lamM ? (/spot uv/i.test(lamM[0]) ? 'Spot UV' : /uv coating/i.test(lamM[0]) ? 'UV coating' : lamM[1][0].toUpperCase() + lamM[1].slice(1).toLowerCase()) : '';
    const fin = ['cutting'];
    if (/fold/i.test(all) && !/no fold/i.test(all)) fin.push('folding');
    if (/die-cut|die cut/i.test(all)) fin.push('die_cut');
    if (/numbering/i.test(all) && !/no numbering/i.test(all)) fin.push('numbering');
    if (/perforat/i.test(all) && !/no stub/i.test(all)) fin.push('perforation');
    if (/pasting/i.test(all)) fin.push('pasting');
    if (/box|bag|folder/.test(k)) fin.push('creasing');
    const units = [];
    const add = (re, key) => { if (re.test(all) && !units.includes(key)) units.push(key); };
    add(/spiral|wire-o/i, 'Spiral / Wire-O'); add(/comb binding/i, 'Comb'); add(/perfect binding/i, 'Perfect binding'); add(/sewing/i, 'Sewing binding');
    add(/saddle stitch|centre stitch|staple|stitched/i, 'Saddle stitch'); add(/pad \(gum\)|pad of/i, 'Pad (gum)'); if (/memo-book|prescription/.test(k) && !units.includes('Pad (gum)') && !units.includes('Saddle stitch')) units.push('Pad (gum)');
    add(/tin binding/i, 'Tin binding'); add(/stick \/ pasted/i, 'Stick / paste'); add(/hard cover/i, 'Hard cover'); add(/rexine/i, 'Rexine cover'); add(/pu leather/i, 'PU leather cover');
    add(/gold foil|silver foil|foil logo|foil \+|^foil$|\| foil\b/i, 'Foil'); add(/emboss/i, 'Emboss'); add(/hook \/ hanger/i, 'Hook / hanger'); add(/with window/i, 'Window (PVC)');
    add(/eyelet|hole \+ thread/i, 'Eyelet + string'); add(/rope handle|rope \/ drawstring/i, 'Rope handle'); add(/ribbon/i, 'Ribbon'); add(/elastic/i, 'Elastic band');
    add(/with envelope/i, 'Envelope'); add(/board stand|triangle stand|acrylic stand/i, 'Stand');
    return { qty: +qty || 0, w: sz?.w || '', h: sz?.h || '', paper: pp.type, gsm: pp.gsm, sheets_per_unit: spu, forms, col_front: front, col_back: twoSide ? front : 0,
      lam, lam_sides: lam ? (twoSide && !/one side/i.test(all) ? 2 : 1) : 0, fin, units, design: 0, other: 0, sheet: '', notes };
  }

  /** the cost of a job. x = inputs (see fromProduct), R = rates (missing ones fall back to RATES) */
  function calc(x, R) {
    R = { ...RATES, ...(R || {}) };
    const qty = +x.qty || 0, w = +x.w || 0, h = +x.h || 0, lines = [], warn = [];
    if (!(qty > 0)) warn.push('Enter the quantity');
    if (!(w > 0 && h > 0)) warn.push('Enter the finished size');
    const spu = Math.max(1, +x.sheets_per_unit || 1), forms = Math.max(1, +x.forms || 1);
    const cf = Math.max(0, +x.col_front || 0), cb = Math.max(0, +x.col_back || 0);
    const kg = R.paper_kg[x.paper] ?? R.paper_kg.Other ?? 150, gsm = +x.gsm || 80;
    // try every parent sheet; pick the one with the lowest paper + plate cost (or the one the user chose)
    const tries = (R.sheets || []).map(s => {
      const u = w && h ? ups(w, h, s.w, s.h, +R.bleed || 0) : 0;
      if (!u) return null;
      const plates = forms * (cf + cb), print = Math.ceil(qty * spu / u);
      const sheets = Math.ceil(print * (1 + (+R.wastage_pct || 0) / 100) + plates * (+R.make_ready || 0));
      const perSheet = (s.w * 0.0254) * (s.h * 0.0254) * gsm / 1000 * kg;
      const plateRate = +(R.plate[s.plate] ?? 0);
      return { s, u, plates, print, sheets, perSheet, paper: sheets * perSheet, plateCost: plates * plateRate, plateRate };
    }).filter(Boolean);
    const pick = tries.find(t => t.s.name === x.sheet) || tries.sort((a, b) => a.paper + a.plateCost - (b.paper + b.plateCost))[0];
    if (!pick && w && h) warn.push('This size is bigger than every sheet — check the size');
    let paper = 0, plates = 0, printing = 0, lam = 0, fin = 0, units = 0;
    if (pick && qty > 0) {
      paper = pick.paper;
      lines.push({ g: 'Paper', label: `${x.paper} ${gsm} GSM — ${pick.sheets.toLocaleString('en-IN')} sheets of ${pick.s.name} (${pick.u} per sheet, ${r2(pick.sheets / 500)} ream) @ ৳${r2(pick.perSheet)}`, v: paper });
      if (pick.plates) { plates = pick.plateCost; lines.push({ g: 'Plates', label: `${pick.plates} ${pick.s.plate}${pick.plates > 1 ? 's' : ''} (${forms} design × ${cf + cb} colour) @ ৳${pick.plateRate}`, v: plates }); }
      if (pick.plates) {
        const imps = pick.print * (cf + cb) * (forms > 1 ? 1 : 1);
        printing = Math.max(imps / 1000 * (+R.print_per_1000 || 0), pick.plates * (+R.min_per_plate || 0));
        lines.push({ g: 'Printing', label: `${imps.toLocaleString('en-IN')} impressions @ ৳${R.print_per_1000} / 1,000 (min ৳${R.min_per_plate} a plate)`, v: printing });
      }
      if (x.lam && +x.lam_sides) {
        const rate = +(R.lam_sqft[x.lam] ?? 0), sqft = pick.print * (pick.s.w * pick.s.h / 144) * +x.lam_sides;
        lam = sqft * rate + (x.lam === 'Spot UV' ? +R.spot_uv_setup || 0 : 0);
        lines.push({ g: 'Lamination', label: `${x.lam}, ${x.lam_sides} side — ${Math.round(sqft).toLocaleString('en-IN')} sq ft @ ৳${rate}${x.lam === 'Spot UV' ? ` + screen ৳${R.spot_uv_setup}` : ''}`, v: lam });
      }
      for (const f of x.fin || []) {
        const rate = +(R.per_1000_sheets[f] ?? 0); if (!rate) continue;
        const base = f === 'numbering' || f === 'perforation' ? qty * spu : pick.print;
        let v = Math.max(base / 1000 * rate, rate / 2);
        if (f === 'die_cut') v += +R.per_job.die_making || 0;
        fin += v; lines.push({ g: 'Finishing', label: `${FIN_LABEL[f] || f}${f === 'die_cut' ? ` (+ die ৳${R.per_job.die_making})` : ''}`, v });
      }
      for (const k of x.units || []) {
        const rate = +(R.per_unit[k] ?? 0); if (!rate) continue;
        let v = rate * qty; if (k === 'Foil' || k === 'Emboss') v += +R.per_job.foil_block || 0;
        units += v; lines.push({ g: 'Binding & extras', label: `${k} — ৳${rate} × ${qty.toLocaleString('en-IN')}${k === 'Foil' || k === 'Emboss' ? ` + block ৳${R.per_job.foil_block}` : ''}`, v });
      }
    }
    if (+x.design) lines.push({ g: 'Design', label: 'Design', v: +x.design });
    if (+x.other) lines.push({ g: 'Other', label: x.other_note || 'Transport / other', v: +x.other });
    const direct = r2(lines.reduce((s, l) => s + l.v, 0));
    const ohp = x.overhead_pct ?? R.overhead_pct, mgp = x.margin_pct ?? R.margin_pct;
    const overhead = r2(direct * (+ohp || 0) / 100), cost = r2(direct + overhead);
    const price = qty > 0 ? Math.ceil(cost * (1 + (+mgp || 0) / 100) / qty * 100) / 100 : 0;
    return { ok: !!pick && qty > 0, warn, lines: lines.map(l => ({ ...l, v: r2(l.v) })), sheet: pick ? { name: pick.s.name, ups: pick.u, sheets: pick.sheets, plates: pick.plates } : null,
      options: tries.map(t => ({ name: t.s.name, ups: t.u, cost: r2(t.paper + t.plateCost) })),
      direct, overhead_pct: +ohp || 0, overhead, cost, cost_unit: qty ? r2(cost / qty) : 0, margin_pct: +mgp || 0, price_unit: price, total: r2(price * qty), profit: r2(price * qty - cost) };
  }
  return { RATES, parseSize, parsePaper, fromProduct, calc, ups };
});
