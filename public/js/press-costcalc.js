/* Cost calculator screen — "what will this job cost us, and what should we charge?"
   Opens from Press → Cost Calculator, or from the 🧮 button next to the price while making a quotation / order. */
'use strict';
const PC = {
  /** the business's rates: its own saved ones over the standard ones; plate prices come from CTP plate rates */
  rates(ps) {
    const R = JSON.parse(JSON.stringify(PCOST.RATES)), own = ps.cost_rates || {};
    for (const p of App.meta.products || []) if (+p.current_rate > 0 && R.plate[p.name] !== undefined) R.plate[p.name] = +p.current_rate;
    for (const [k, v] of Object.entries(own)) R[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...R[k], ...v } : JSON.parse(JSON.stringify(v));
    return R;
  },
  /** the same estimate the calculator starts with — for the product picker's footer */
  quick(ps, p, specs, qty) {
    if (!(qty > 0)) return null;
    try { const R = PC.rates(ps); return PCOST.calc({ ...PCOST.fromProduct(p, specs, qty, PCAT.toItem(p, specs)), overhead_pct: R.overhead_pct, margin_pct: R.margin_pct }, R); } catch { return null; }
  },
  /** the cost lines as the order's estimated-cost boxes (so job costing / profit works later) */
  est(r) {
    const m = { Paper: 'paper', Plates: 'plate', Printing: 'printing', Lamination: 'lamination', Finishing: 'finishing', 'Binding & extras': 'finishing', Design: 'design', Other: 'other' }, o = {};
    for (const l of r.lines) { const k = m[l.g] || 'other'; o[k] = Math.round(((o[k] || 0) + l.v) * 100) / 100; }
    if (r.overhead) o.other = Math.round(((o.other || 0) + r.overhead) * 100) / 100;
    return o;
  },
  FIN: [['cutting', 'Cutting'], ['folding', 'Folding'], ['creasing', 'Creasing'], ['die_cut', 'Die cutting'], ['numbering', 'Numbering'], ['perforation', 'Perforation'], ['pasting', 'Pasting'], ['drilling', 'Hole drilling']],

  /** modal version — resolves to the chosen selling price per unit (or null) */
  open({ ps, p, specs, qty, item, unit }) {
    return new Promise(res => {
      let done = false;
      const m = modal({ title: `🧮 Cost & price — ${p?.name || item?.product || 'job'}`, size: 'xwide pb-modal', body: '<div id="pcx"></div>' });
      const _c = m.close; m.close = () => { _c(); if (!done) res(null); }; $('.x', m.root).onclick = m.close;
      PC.render($('#pcx', m.el), { ps, p, specs, qty, item, unit, useLabel: 'Use this price', onUse: v => { done = true; _c(); res(v); } });
    });
  },

  /** cutting diagram: the sheet, the gripper strip, every piece (turned pieces in another colour) and the waste */
  svg(sh, small) {
    if (!sh || !sh.layout) return '';
    const L = sh.layout, W = small ? 170 : 250, k = W / L.sw, H = L.sh * k;
    const rects = L.rects.map((r, i) => `<rect x="${(r.x * k).toFixed(1)}" y="${(r.y * k).toFixed(1)}" width="${(r.w * k - 1).toFixed(1)}" height="${(r.h * k - 1).toFixed(1)}" rx="1.5" class="${r.rot ? 'rt' : 'nr'}"/>${!small && L.rects.length <= 60 ? `<text x="${((r.x + r.w / 2) * k).toFixed(1)}" y="${((r.y + r.h / 2) * k + 3).toFixed(1)}">${i + 1}</text>` : ''}`).join('');
    return `<svg class="pc-svg" viewBox="-2 -14 ${W + 4} ${H + 30}" width="${W + 4}" height="${H + 30}" role="img" aria-label="Cutting layout">
      <defs><pattern id="pcw" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="wl"/></pattern></defs>
      <text x="${W / 2}" y="-4" class="dim">${L.sw} in</text>
      <rect x="0" y="0" width="${W}" height="${H.toFixed(1)}" class="sheet"/><rect x="0" y="0" width="${W}" height="${H.toFixed(1)}" fill="url(#pcw)" opacity=".5"/>
      ${L.grip ? `<rect x="0" y="0" width="${W}" height="${(L.grip * k).toFixed(1)}" class="grip"/>` : ''}${rects}
      <text x="${W / 2}" y="${(H + 12).toFixed(1)}" class="dim">${L.sh} in · ${sh.ups} pieces · ${L.used}% used</text></svg>`;
  },

  /** the calculator itself, drawn into el */
  render(el, { ps, p, specs, qty, item, unit, useLabel, onUse }) {
    const R = PC.rates(ps);
    const x = { ...PCOST.fromProduct(p, specs, qty, item), overhead_pct: R.overhead_pct, margin_pct: R.margin_pct };
    const u = unit || p?.unit || item?.unit || 'pcs', u1 = u.replace(/s$/, '');
    const list = p ? PCAT.priceOf(p, specs || {}, qty) : 0;
    const papers = Object.keys(R.paper_kg);
    x.parts.forEach(pt => { if (!papers.includes(pt.paper)) pt.paper = 'Other'; });
    const GSM = { 'Offset': [60, 70, 80, 100], 'Art paper': [100, 115, 130, 150, 170], 'Art card': [200, 250, 300, 350], 'Matt paper': [130, 150, 170], 'Bond': [70, 80, 100], 'Duplex board': [250, 300, 350, 400], 'Grey board': [800, 1200, 1500], 'Newsprint': [45, 48] };
    const PRESET = { Cover: { name: 'Cover', paper: 'Art card', gsm: 300, cf: 4, lam: 'Matt', lam_sides: 1 }, 'Back board': { name: 'Back board', paper: 'Grey board', gsm: 1200, cf: 0 }, 'Insert page': { name: 'Insert page', paper: 'Art paper', gsm: 130, cf: 4 }, 'Sticker / label': { name: 'Sticker / label', paper: 'Sticker paper', gsm: 80, cf: 4 } };
    el.innerHTML = `<div class="pc-wrap"><div class="pc-in">
      ${x.notes.length ? `<div class="note">${x.notes.map(esc).join('<br>')}</div>` : ''}
      <div class="pc-sec"><h4>1. Quantity <small>পরিমাণ</small></h4><div class="form f4">${field(`How many ${esc(u)}`, `<input type="number" min="1" data-q value="${x.qty || ''}">`)}</div></div>
      <div class="pc-sec"><h4>2. Paper & printing — part by part <small>প্রতিটা অংশের কাগজ, সাইজ, কাটিং</small></h4><div id="pcparts"></div>
        <div class="pb-chips mt"><span class="sub">Add a part:</span>${Object.keys(PRESET).map(k => `<button type="button" class="chip ghost" data-addpart="${esc(k)}">+ ${esc(k)}</button>`).join('')}</div></div>
      <div class="pc-sec"><h4>3. Finishing & extras <small>কাটিং, বাঁধাই — চাপ দিয়ে চালু / বন্ধ</small></h4>
        <div class="pb-chips">${PC.FIN.map(([k, l]) => `<button type="button" class="chip ${x.fin.includes(k) ? 'on' : ''}" data-fin="${k}">${l}</button>`).join('')}</div>
        <div class="pb-chips mt">${Object.keys(R.per_unit).map(k => `<button type="button" class="chip ${x.units.includes(k) ? 'on' : ''}" data-unit="${esc(k)}">${esc(k)} <small>৳${R.per_unit[k]}</small></button>`).join('')}</div>
        <div class="form f4 mt">${field('Design charge (৳)', `<input type="number" min="0" data-x="design" value="">`)}${field('Transport / other (৳)', `<input type="number" min="0" data-x="other" value="">`)}${field('What is "other"?', `<input data-x="other_note" placeholder="e.g. delivery van">`, 'span2')}</div></div>
      <details class="pc-sec pc-rates"><summary>⚙️ My rates — paper price list, sheet sizes, printing round figure, plates… <small>(কাগজের দাম, শিট, ছাপার রাউন্ড ফিগার — নিজের দাম বসান)</small></summary><div id="pcrates"></div></details>
    </div>
    <div class="pc-mini" id="pcmini"></div>
    <div class="pc-out" id="pcout"></div></div>`;
    let last = null;
    const sizeHint = 'A4 8.27 × 11.69 · A5 5.83 × 8.27 · card 3.5 × 2 · mm ÷ 25.4';
    const partHTML = (pt, i) => `<div class="pc-part" data-pi="${i}">
      <div class="pc-ph"><input class="inp" data-pk="name" value="${esc(pt.name)}" title="Part name">${x.parts.length > 1 ? `<button type="button" class="btn xs ghost" data-rmpart="${i}" style="color:var(--danger)">✕ Remove</button>` : ''}</div>
      <div class="pc-pg"><div class="pc-steps">
        ${pt.box ? `<div class="pc-step"><span class="pc-n">a</span><div class="pc-sb"><label>Box size L × W × H (in) <small>বক্সের মাপ</small></label>
          <div class="pc-wh"><input class="inp" type="number" step="any" min="0" data-bx="L" value="${pt.box.L}" placeholder="L"><span>×</span><input class="inp" type="number" step="any" min="0" data-bx="W" value="${pt.box.W}" placeholder="W"><span>×</span><input class="inp" type="number" step="any" min="0" data-bx="H" value="${pt.box.H}" placeholder="H"></div>
          <div class="pb-chips mt">${PCOST.BOX_STYLES.filter(s => s !== 'Paper bag' || pt.box.style === 'Paper bag').map(s => `<button type="button" class="chip ${pt.box.style === s ? 'on' : ''}" data-bstyle="${esc(s)}">${esc(s)}</button>`).join('')}</div></div></div>` : ''}
        <div class="pc-step"><span class="pc-n">${pt.box ? 'b' : '1'}</span><div class="pc-sb"><label>${pt.box ? 'Die size — opened flat (in) <small>ডাই সাইজ, নিজে বসে; চাইলে বদলান</small>' : 'Finished size W × H (in) <small>সাইজ</small>'}</label>
          <div class="pc-wh"><input class="inp" type="number" step="any" min="0" data-pk="w" value="${pt.w}" placeholder="W"><span>×</span><input class="inp" type="number" step="any" min="0" data-pk="h" value="${pt.h}" placeholder="H"></div><small class="sub">${pt.box ? 'tuck end = 2(L+W) + glue flap × H + 2(W + tuck)' : sizeHint}</small></div></div>
        <div class="pc-step"><span class="pc-n">${pt.box ? 'c' : '2'}</span><div class="pc-sb"><label>Paper / board <small>কাগজ</small></label>
          <select class="inp" data-pk="paper">${papers.map(k => opt(k, k, pt.paper)).join('')}</select></div></div>
        <div class="pc-step"><span class="pc-n">${pt.box ? 'd' : '3'}</span><div class="pc-sb"><label>GSM <small>কাগজের পুরুত্ব</small></label>
          <div class="pb-chips">${(GSM[pt.paper] || []).map(g => `<button type="button" class="chip ${+pt.gsm === g ? 'on' : ''}" data-gsm="${g}">${g}</button>`).join('')}<input class="inp" type="number" min="30" data-pk="gsm" value="${pt.gsm}" class="pc-gsm"></div></div></div>
        <div class="pc-step"><span class="pc-n">${pt.box ? 'e' : '4'}</span><div class="pc-sb"><label>Printing sheet size <small>কোন শিটে ছাপা হবে</small></label>
          <select class="inp" data-pk="sheet"><option value="">Auto — the cheapest</option>${R.sheets.map(s => opt(s.name, `${s.name} (${s.w} × ${s.h} in)${s.from ? ` — ${s.from} ÷ ${s.cut}` : ''}`, pt.sheet)).join('')}<option value="__c" ${+pt.sheet_w ? 'selected' : ''}>Custom size…</option></select>
          ${+pt.sheet_w || pt.sheet === '__c' ? `<div class="pc-wh mt"><input class="inp" type="number" step="any" min="1" data-pk="sheet_w" value="${pt.sheet_w}" placeholder="W"><span>×</span><input class="inp" type="number" step="any" min="1" data-pk="sheet_h" value="${pt.sheet_h}" placeholder="H"><span class="sub">in</span></div>` : ''}</div></div>
        <div class="pc-step"><span class="pc-n">${pt.box ? 'f' : '5'}</span><div class="pc-sb"><label>Colours front / back · Lamination <small>কালার · ল্যামিনেশন</small></label>
          <div class="pc-wh"><select class="inp" data-pk="cf">${[0, 1, 2, 4].map(c => opt(c, c ? `Front ${c} col` : 'Front none', pt.cf)).join('')}</select><select class="inp" data-pk="cb">${[0, 1, 2, 4].map(c => opt(c, c ? `Back ${c} col` : 'Back none', pt.cb)).join('')}</select></div>
          <div class="pc-wh mt"><select class="inp" data-pk="lam"><option value="">No lamination</option>${Object.keys(R.lam_sqft).map(k => opt(k, k, pt.lam)).join('')}</select><select class="inp" data-pk="lam_sides">${[0, 1, 2].map(c => opt(c, c ? `${c} side` : '—', pt.lam_sides)).join('')}</select></div></div></div>
        <label class="pc-gang"><input type="checkbox" data-pk="gang" ${pt.gang ? 'checked' : ''}> <span><b>Gang printing</b> — shares the sheet & plates with other jobs, pays only for its places <small>(কার্ড, ট্যাগ, স্টিকারে সাধারণ)</small></span></label>
        <details class="pc-more" ${pt.spu > 1 || pt.mode === 'pages' || pt.forms > 1 ? 'open' : ''}><summary>Pages & designs — ${pt.spu} sheet${pt.spu > 1 ? 's' : ''} in one ${esc(u1)}, ${pt.mode === 'pages' ? 'every page different' : pt.forms > 1 ? `${pt.forms} designs` : 'same design'}</summary><div class="form f4">
          ${field(`Sheets in one ${esc(u1)}`, `<input class="inp" type="number" min="1" data-pk="spu" value="${pt.spu}">`, '', 'pages ÷ 2 if both sides printed')}
          ${field('Pages are…', `<select class="inp" data-pk="mode">${opt('same', 'Same design repeated', pt.mode)}${opt('pages', 'Every page different', pt.mode)}</select>`, '', 'calendar / dated diary / book = different')}
          ${pt.mode === 'pages' ? '' : field('Different designs', `<input class="inp" type="number" min="1" data-pk="forms" value="${pt.forms}">`, '', 'each needs its own plates')}</div></details>
      </div><div class="pc-dia" data-dia="${i}"></div></div></div>`;
    const drawParts = () => { $('#pcparts', el).innerHTML = x.parts.map(partHTML).join(''); };
    const out = () => {
      const r = PCOST.calc(x, R); last = r;
      r.parts.forEach((rp, i) => {
        const d = $(`[data-dia="${i}"]`, el); if (!d) return;
        const S = rp.sheet;
        d.innerHTML = S ? `${PC.svg(S)}<div class="pc-cnt"><div class="pc-ups"><b>${S.ups}</b> pieces from one ${esc(S.name)} sheet <small>(${S.w} × ${S.h} in)</small></div>
          ${S.gang ? `<div class="pc-tag">Gang: your job takes ${S.gang.slots} of the ${S.gang.of} places · ${qn(S.run)}-sheet shared run</div>` : `${qn(S.sheets)} sheets${S.from ? ` = ${qn(Math.ceil(S.sheets / S.cut))} ${esc(S.from)} cut ÷ ${S.cut}` : ''} · ${r2(S.sheets / 500)} ream<br>${S.forms > 1 ? `${S.forms} designs · ` : ''}${S.plates} plate${S.plates === 1 ? '' : 's'}`}
          <div class="pc-pp2 ${/not in your/.test(S.paper_how) ? 'warn' : ''}">Paper ৳${S.paper_each} a sheet — ${esc(S.paper_how)}${/not in your/.test(S.paper_how) ? ` <button type="button" class="chip" data-addpaper="${i}">+ Add to price list</button>` : ''}</div>${rp.options.length > 1 ? `<div class="pc-alt">${rp.options.sort((a, b) => a.cost - b.cost).slice(0, 4).map(o => `<button type="button" class="chip ${o.name === rp.sheet.name ? 'on' : ''}" data-psheet="${i}" data-v="${esc(o.name)}">${esc(o.name)} <small>${o.ups} up · ${tk(o.cost)}</small></button>`).join('')}</div>` : ''}</div>`
          : `<div class="pc-cnt sub">Enter the size to see how it is cut from the sheet</div>`;
      });
      const groups = [...new Set(r.lines.map(l => l.g))], loss = list > 0 && list < r.cost_unit;
      $('#pcmini', el).innerHTML = `<div><small>Cost per ${esc(u1)}</small><b>${tk(r.cost_unit)}</b></div><div class="sell"><small>Sell at</small><b>${tk(r.price_unit)}</b></div><button type="button" class="btn sm" id="pcsee">See ↓</button>`;
      $('#pcsee', el).onclick = () => $('#pcout', el).scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#pcout', el).innerHTML = `<div class="pc-card">
        ${r.warn.length ? `<div class="note">${r.warn.map(esc).join('<br>')}</div>` : ''}
        <div class="pc-big"><div><small>Cost per ${esc(u1)}</small><b>${tk(r.cost_unit)}</b><span>total cost ${tk(r.cost)}</span></div>
          <div class="sell"><small>Sell at (per ${esc(u1)})</small><b>${tk(r.price_unit)}</b><span>${tk(r.total)} · profit ${tk(r.profit)}</span></div></div>
        <div class="pc-margin"><span>Profit</span>${[10, 15, 20, 25, 30, 40].map(v => `<button type="button" class="chip ${+x.margin_pct === v ? 'on' : ''}" data-mg="${v}">${v}%</button>`).join('')}<input type="number" min="0" step="any" id="pcmg" value="${x.margin_pct}" title="profit %">%</div>
        <div class="pc-lines">${groups.map(g => `<div class="pc-g"><b>${esc(g)}</b><b>${tk(r.lines.filter(l => l.g === g).reduce((s, l) => s + l.v, 0))}</b></div>${r.lines.filter(l => l.g === g).map(l => `<div class="pc-l"><span>${esc(l.label)}</span><span>${tk(l.v)}</span></div>`).join('')}`).join('')}
          <div class="pc-g"><span>Overhead <input type="number" min="0" step="any" id="pcoh" value="${x.overhead_pct}" style="width:56px">% <small>(rent, salary, power)</small></span><b>${tk(r.overhead)}</b></div>
          <div class="pc-g t"><span>Total cost</span><b>${tk(r.cost)}</b></div></div>
        ${list > 0 ? `<div class="pc-list ${loss ? 'bad' : ''}">Price list says <b>${tk(list)}</b> per ${esc(u1)} — ${loss ? `<b>below cost by ${tk(r.cost_unit - list)}</b>. Check the price or the job.` : `profit ${tk(list - r.cost_unit)} per ${esc(u1)} (${Math.round((list / r.cost_unit - 1) * 100)}%)`}</div>` : ''}
        <div class="pc-acts">${onUse ? `<button class="btn green big" id="pcuse" ${r.price_unit > 0 ? '' : 'disabled'}>${ICON.check} ${esc(useLabel)} ${tk(r.price_unit)}</button>` : ''}
          ${!onUse && p ? `<button class="btn big" id="pcquote" ${r.price_unit > 0 ? '' : 'disabled'}>${ICON.doc} Make quotation at ${tk(r.price_unit)}</button>` : ''}
          <button class="btn ghost" id="pcprint">${ICON.print} Print cost sheet</button></div></div>`;
      $('#pcmg', el).oninput = e => { x.margin_pct = +e.target.value || 0; out(); };
      $('#pcoh', el).onchange = e => { x.overhead_pct = +e.target.value || 0; out(); };
      if ($('#pcuse', el)) $('#pcuse', el).onclick = () => onUse({ price: r.price_unit, est_cost: PC.est(r), cost: r.cost });
      if ($('#pcquote', el)) $('#pcquote', el).onclick = () => {
        const it = { ...PB.itemFrom(p, specs || PCAT.defaults(p), x.qty), unit_price: r.price_unit, est_cost: PC.est(r) };
        App.pages['press-quotes'].prefill = { customer: null, items: [it] }; App.go('press-quotes/new');
      };
      $('#pcprint', el).onclick = () => printHTML(PC.sheet(p, item, x, r, u1), { size: 'A4' });
      $$('[data-mg]', el).forEach(b => b.onclick = () => { x.margin_pct = +b.dataset.mg; out(); });
    };
    const NUM = ['w', 'h', 'gsm', 'spu', 'forms', 'cf', 'cb', 'lam_sides', 'sheet_w', 'sheet_h'];
    el.addEventListener('input', e => {
      const t = e.target, pi = t.closest('[data-pi]');
      if (t.matches('[data-q]')) { x.qty = +t.value || 0; out(); return; }
      if (t.dataset.x) { x[t.dataset.x] = t.dataset.x === 'other_note' ? t.value : +t.value || 0; out(); return; }
      if (pi && t.dataset.bx) { const pt = x.parts[+pi.dataset.pi]; pt.box[t.dataset.bx] = +t.value || ''; const d = PCOST.dieSize(pt.box.L, pt.box.W, pt.box.H, pt.box.style); if (d) { pt.w = d.w; pt.h = d.h; $('[data-pk="w"]', pi).value = d.w; $('[data-pk="h"]', pi).value = d.h; } out(); return; }
      if (pi && t.dataset.pk === 'gang') { x.parts[+pi.dataset.pi].gang = t.checked; out(); return; }
      if (pi && t.dataset.pk && t.tagName === 'INPUT') { const pt = x.parts[+pi.dataset.pi]; pt[t.dataset.pk] = NUM.includes(t.dataset.pk) ? +t.value || 0 : t.value; if (t.dataset.pk === 'gsm') $$('[data-gsm]', pi).forEach(b => b.classList.toggle('on', +b.dataset.gsm === pt.gsm)); out(); }
    });
    el.addEventListener('change', e => {
      const t = e.target, pi = t.closest('[data-pi]');
      if (pi && t.dataset.pk && t.tagName === 'SELECT') {
        const pt = x.parts[+pi.dataset.pi], k = t.dataset.pk;
        if (k === 'sheet') { if (t.value === '__c') { pt.sheet = '__c'; pt.sheet_w = pt.sheet_w || 20; pt.sheet_h = pt.sheet_h || 30; } else { pt.sheet = t.value; pt.sheet_w = ''; pt.sheet_h = ''; } drawParts(); out(); return; }
        pt[k] = NUM.includes(k) ? +t.value || 0 : t.value;
        if (k === 'paper') { const g = GSM[pt.paper]; if (g && !g.includes(+pt.gsm)) pt.gsm = g[Math.floor(g.length / 2)]; drawParts(); }
        if (k === 'mode') drawParts();
        out();
      }
    });
    el.addEventListener('click', e => {
      const f = e.target.closest('[data-fin],[data-unit]'), g = e.target.closest('[data-gsm]'), ps2 = e.target.closest('[data-psheet]'), ap = e.target.closest('[data-addpart]'), rm = e.target.closest('[data-rmpart]');
      const bs = e.target.closest('[data-bstyle]'), apx = e.target.closest('[data-addpaper]');
      if (bs) { const pt = x.parts[+bs.closest('[data-pi]').dataset.pi]; pt.box.style = bs.dataset.bstyle; const d = PCOST.dieSize(pt.box.L, pt.box.W, pt.box.H, pt.box.style); if (d) { pt.w = d.w; pt.h = d.h; } drawParts(); out(); return; }
      if (apx) { const rp = last.parts[+apx.dataset.addpaper], pt = x.parts[+apx.dataset.addpaper]; $('.pc-rates', el).open = true; PC.addPaperRow(pt.paper, pt.gsm, rp.sheet); $('.pc-rates', el).scrollIntoView({ behavior: 'smooth' }); return; }
      if (f) { f.classList.toggle('on'); x.fin = $$('[data-fin].on', el).map(b => b.dataset.fin); x.units = $$('[data-unit].on', el).map(b => b.dataset.unit); out(); }
      if (g) { const pt = x.parts[+g.closest('[data-pi]').dataset.pi]; pt.gsm = +g.dataset.gsm; drawParts(); out(); }
      if (ps2) { const pt = x.parts[+ps2.dataset.psheet]; pt.sheet = ps2.dataset.v; pt.sheet_w = ''; pt.sheet_h = ''; drawParts(); out(); }
      if (ap) { const b0 = x.parts[0] || {}; x.parts.push(PCOST.mkPart({ w: b0.w, h: b0.h, ...PRESET[ap.dataset.addpart] })); drawParts(); out(); }
      if (rm) { x.parts.splice(+rm.dataset.rmpart, 1); drawParts(); out(); }
    });
    PC.ratesEditor($('#pcrates', el), ps, R, () => { out(); });
    drawParts(); out();
  },

  /** the business's own rates, saved for everyone */
  ratesEditor(el, ps, R, changed) {
    PC._re = { el, ps, R, changed };
    const edit = can('settings', 'press.settings'), dis = edit ? '' : 'disabled';
    const grid = (title, key, unit, note = '') => `<div class="pc-rg"><b>${title}</b>${note ? `<div class="sub">${note}</div>` : ''}${Object.entries(R[key]).map(([k, v]) => `<label><span>${esc((key === 'per_1000_sheets' ? (PC.FIN.find(f => f[0] === k) || [])[1] : key === 'per_job' ? { die_making: 'Die making', foil_block: 'Foil / emboss block' }[k] : '') || k)}</span><input type="number" min="0" step="any" data-rk="${key}" data-rn="${esc(k)}" value="${v}" ${dis}><small>${unit}</small></label>`).join('')}</div>`;
    const sname = (w, h) => (R.sheets.find(s => (s.w === +w && s.h === +h) || (s.w === +h && s.h === +w)) || {}).name || `${w} × ${h}`;
    const papers = Object.keys(R.paper_kg);
    const rows = (R.paper_sheets || []).map((r, i) => ({ r, i })).sort((a, b) => a.r.paper.localeCompare(b.r.paper) || a.r.gsm - b.r.gsm);
    el.innerHTML = `
      <div class="pc-rsec"><h5>📄 Paper price list <small>কাগজের দাম — কোন কাগজ, কত GSM, কোন সাইজের ১টা শিট কত টাকা</small></h5>
        <div class="sub">Price of <b>one sheet</b> (a ream = 500 sheets — type either). A Demy sheet is cut from Double demy (÷ 2) and ½ Demy ÷ 4, so a Double demy price is enough for those. Paper that is not here is worked out by weight (৳ / kg below) and marked.</div>
        <div class="pc-ptab"><div class="pc-ptr h"><span>Paper</span><span>GSM</span><span>Sheet size</span><span>৳ / sheet</span><span>৳ / ream</span><span></span></div>
        ${rows.map(({ r, i }) => `<div class="pc-ptr" data-pr="${i}"><select data-pc="paper" ${dis}>${papers.map(k => opt(k, k, r.paper)).join('')}</select><input type="number" min="1" data-pc="gsm" value="${r.gsm}" ${dis}>
          <select data-pc="sheet" ${dis}>${R.sheets.map(s => opt(`${s.w}x${s.h}`, /\d\s*×/.test(s.name) ? s.name : `${s.name} ${s.w}×${s.h}`, `${r.w}x${r.h}`)).join('')}${R.sheets.some(s => (s.w === r.w && s.h === r.h)) ? '' : `<option value="${r.w}x${r.h}" selected>${r.w}×${r.h}</option>`}</select>
          <input type="number" min="0" step="any" data-pc="price" value="${r.price}" ${dis}><input type="number" min="0" step="any" data-pc="ream" value="${r2(r.price * 500)}" ${dis}>${edit ? `<button type="button" class="btn xs ghost" data-prx="${i}" title="Remove">✕</button>` : '<span></span>'}</div>`).join('')}</div>
        ${edit ? `<button type="button" class="btn xs ghost mt" id="pcpadd">+ Add a paper</button>` : ''}</div>
      <div class="pc-rsec"><h5>🖨️ Printing <small>ছাপার রেট ও রাউন্ড ফিগার</small></h5><div class="pc-rg wide">
        <label><span>Printing per 1,000 impressions, per plate (colour)</span><input type="number" min="0" step="any" data-rs="print_per_1000" value="${R.print_per_1000}" ${dis}><small>৳</small></label>
        <label><span>Charge printing in round figures of <small>100 → 1,000 · 1,200 → 2,000 · 2,300 → 3,000</small></span><select data-rs="print_round" ${dis}>${[[0, 'No rounding'], [100, '100'], [250, '250'], [500, '500'], [1000, '1,000'], [2000, '2,000']].map(([v, l]) => opt(v, l, +R.print_round)).join('')}</select><small>sheets</small></label>
        <label><span>Smallest charge for one plate run (optional)</span><input type="number" min="0" step="any" data-rs="min_per_plate" value="${R.min_per_plate}" ${dis}><small>৳</small></label>
        <label><span>Gang printing: sheets in one shared run</span><input type="number" min="1" step="1" data-rs="gang_run" value="${R.gang_run}" ${dis}><small>sheets</small></label>
        <label><span>Make-ready sheets a plate</span><input type="number" min="0" step="any" data-rs="make_ready" value="${R.make_ready}" ${dis}><small>sheets</small></label>
        <label><span>Extra sheets for spoilage</span><input type="number" min="0" step="any" data-rs="wastage_pct" value="${R.wastage_pct}" ${dis}><small>%</small></label>
        <label><span>Bleed added to the size</span><input type="number" min="0" step="any" data-rs="bleed" value="${R.bleed}" ${dis}><small>in</small></label>
        <label><span>Gripper (unprinted edge)</span><input type="number" min="0" step="any" data-rs="gripper" value="${R.gripper}" ${dis}><small>in</small></label>
        <label><span>Overhead (rent, salary, power)</span><input type="number" min="0" step="any" data-rs="overhead_pct" value="${R.overhead_pct}" ${dis}><small>%</small></label>
        <label><span>Usual profit</span><input type="number" min="0" step="any" data-rs="margin_pct" value="${R.margin_pct}" ${dis}><small>%</small></label></div></div>
      <div class="pc-rsec"><h5>📐 Printing sheet sizes <small>শিটের সাইজ, প্লেট, কোন বড় শিট কেটে</small></h5>
        <div class="pc-ptab"><div class="pc-ptr s h"><span>Name</span><span>W in</span><span>H in</span><span>Plate</span><span>Cut from</span><span>÷</span><span></span></div>
        ${R.sheets.map((s, i) => `<div class="pc-ptr s" data-sr="${i}"><input data-sc="name" value="${esc(s.name)}" ${dis}><input type="number" min="1" step="any" data-sc="w" value="${s.w}" ${dis}><input type="number" min="1" step="any" data-sc="h" value="${s.h}" ${dis}>
          <select data-sc="plate" ${dis}>${Object.keys(R.plate).map(k => opt(k, k, s.plate)).join('')}</select><select data-sc="from" ${dis}><option value="">— bought as is</option>${R.sheets.filter(o => o.name !== s.name).map(o => opt(o.name, o.name, s.from || '')).join('')}</select>
          <input type="number" min="0" step="1" data-sc="cut" value="${s.cut || ''}" ${dis}>${edit ? `<button type="button" class="btn xs ghost" data-srx="${i}">✕</button>` : '<span></span>'}</div>`).join('')}</div>
        ${edit ? `<button type="button" class="btn xs ghost mt" id="pcsadd">+ Add a sheet size</button>` : ''}</div>
      <div class="pc-rates-g">${grid('CTP plates', 'plate', '৳ each')}${grid('Lamination', 'lam_sqft', '৳ / sq ft')}
        ${grid('Finishing', 'per_1000_sheets', '৳ / 1,000')}${grid('Binding & extras', 'per_unit', '৳ each')}${grid('One-time', 'per_job', '৳ a job')}
        ${grid('Paper by weight (fallback)', 'paper_kg', '৳ / kg', 'only for paper not in the price list')}</div>
      <div class="sub mt">CTP plate prices start from your CTP plate rates.</div>
      ${edit ? `<div class="row mt" style="gap:8px"><button class="btn sm" id="pcrsave">${ICON.check} Save my rates</button><button class="btn sm ghost" id="pcrreset">Back to standard rates</button></div>` : ''}`;
    const redraw = () => { PC.ratesEditor(el, ps, R, changed); changed(); };
    el.oninput = e => {
      const t = e.target;
      if (t.dataset.rk) R[t.dataset.rk][t.dataset.rn] = +t.value || 0;
      if (t.dataset.rs && t.tagName === 'INPUT') R[t.dataset.rs] = +t.value || 0;
      const pr = t.closest('[data-pr]');
      if (pr && t.tagName === 'INPUT') { const r = R.paper_sheets[+pr.dataset.pr];
        if (t.dataset.pc === 'gsm') r.gsm = +t.value || 0;
        if (t.dataset.pc === 'price') { r.price = +t.value || 0; $('[data-pc="ream"]', pr).value = r2(r.price * 500); }
        if (t.dataset.pc === 'ream') { r.price = r2((+t.value || 0) / 500); $('[data-pc="price"]', pr).value = r.price; } }
      const sr = t.closest('[data-sr]');
      if (sr && t.tagName === 'INPUT') { const s = R.sheets[+sr.dataset.sr]; s[t.dataset.sc] = t.dataset.sc === 'name' ? t.value : +t.value || 0; }
      changed();
    };
    el.onchange = e => {
      const t = e.target;
      if (t.dataset.rs && t.tagName === 'SELECT') R[t.dataset.rs] = +t.value || 0;
      const pr = t.closest('[data-pr]');
      if (pr && t.tagName === 'SELECT') { const r = R.paper_sheets[+pr.dataset.pr]; if (t.dataset.pc === 'paper') r.paper = t.value; if (t.dataset.pc === 'sheet') { const [w, h] = t.value.split('x').map(Number); r.w = w; r.h = h; } }
      const sr = t.closest('[data-sr]');
      if (sr && t.tagName === 'SELECT') { const s = R.sheets[+sr.dataset.sr]; s[t.dataset.sc] = t.value; if (t.dataset.sc === 'from' && !t.value) delete s.cut; }
      if (t.tagName === 'SELECT') changed();
    };
    el.onclick = e => {
      const px = e.target.closest('[data-prx]'), sx = e.target.closest('[data-srx]');
      if (px) { R.paper_sheets.splice(+px.dataset.prx, 1); redraw(); }
      if (sx) { R.sheets.splice(+sx.dataset.srx, 1); redraw(); }
      if (e.target.closest('#pcpadd')) PC.addPaperRow('Art paper', 130, R.sheets.find(s => s.name === 'Double demy') || R.sheets[0]);
      if (e.target.closest('#pcsadd')) { R.sheets.push({ name: 'New size', w: 20, h: 30, plate: 'Double Demy Plate' }); redraw(); }
    };
    if (!edit) return;
    $('#pcrsave', el).onclick = () => busy($('#pcrsave', el), async () => { const r = await PUT('/api/press/settings', { cost_rates: { ...R } }); ps.cost_rates = r.cost_rates; PS = null; toast('Rates saved', 'Used for every cost calculation'); });
    $('#pcrreset', el).onclick = async () => { if (await confirmBox('Go back to the standard rates?', 'Your saved rates, paper prices and sheet sizes are removed.', { ok: 'Reset' })) { const r = await PUT('/api/press/settings', { cost_rates: 'reset' }); ps.cost_rates = r.cost_rates; PS = null; const n = PC.rates(ps); for (const k of Object.keys(R)) delete R[k]; Object.assign(R, n); redraw(); } };
  },
  /** adds a paper / GSM / sheet row to the price list (from "+ Add to price list" under a part) and puts the cursor on its price */
  addPaperRow(paper, gsm, sheet) {
    const c = PC._re; if (!c) return;
    const s = sheet?.from ? c.R.sheets.find(x => x.name === sheet.from) || sheet : sheet || c.R.sheets[0];
    const est = PCOST.sheetPrice(paper, +gsm, s, c.R);
    c.R.paper_sheets.push({ paper, gsm: +gsm, w: s.w, h: s.h, price: Math.round(est.v * 2) / 2 });
    PC.ratesEditor(c.el, c.ps, c.R, c.changed); c.changed();
    const i = c.R.paper_sheets.length - 1, inp = $(`[data-pr="${i}"] [data-pc="price"]`, c.el);
    if (inp) { inp.focus(); inp.select(); inp.closest('.pc-ptr').classList.add('flash'); }
  },

  /** printable cost sheet (internal) */
  sheet(p, item, x, r, u1) {
    return `<div class="doc">${companyHeader('<div class="doc-title">JOB COST SHEET</div>')}
      <div class="meta"><div><b>Product:</b> ${esc(p?.name || item?.product || '')}</div><div><b>Date:</b> ${fdate(App.today)}</div><div><b>Quantity:</b> ${qn(x.qty)}</div><div><b>Made of:</b> ${r.parts.length} part${r.parts.length > 1 ? 's' : ''}</div></div>
      <div class="pc-print-parts">${r.parts.map((rp, i) => { const pt = x.parts[i]; return `<div class="pc-pp"><b>${esc(pt.name)}</b><div class="small">${pt.w} × ${pt.h} in · ${esc(pt.paper)} ${pt.gsm} GSM · ${pt.cf}+${pt.cb} colour${pt.lam ? ' · ' + esc(pt.lam) : ''}</div>
        ${rp.sheet ? `${PC.svg(rp.sheet, true)}<div class="small">${rp.sheet.ups} per ${esc(rp.sheet.name)} sheet (${rp.sheet.w} × ${rp.sheet.h}) · ${qn(rp.sheet.sheets)} sheets · ${rp.sheet.plates} plates</div>` : ''}</div>`; }).join('')}</div>
      <table><thead><tr><th>Cost</th><th>Details</th><th class="n">৳</th></tr></thead><tbody>${r.lines.map(l => `<tr><td>${esc(l.g)}</td><td>${esc(l.label)}</td><td class="n">${nf2.format(l.v)}</td></tr>`).join('')}
        <tr><td>Overhead</td><td>${r.overhead_pct}%</td><td class="n">${nf2.format(r.overhead)}</td></tr></tbody></table>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><div class="sum"><div><span>Total cost</span><span>${nf2.format(r.cost)}</span></div><div><span>Cost per ${esc(u1)}</span><span>${nf2.format(r.cost_unit)}</span></div>
        <div><span>Profit ${r.margin_pct}%</span><span>${nf2.format(r.profit)}</span></div><div class="k"><span>SELL PER ${esc(u1.toUpperCase())}</span><span>${nf2.format(r.price_unit)}</span></div></div></div>
      <div class="fine">Internal — not for the customer.</div></div>`;
  },
};

/* ---------- Press → Cost Calculator page: tap a product, check the job, see cost and price ---------- */
App.pages['press-costing'] = {
  title: 'Cost Calculator',
  async render(v) {
    const ps = await pressSet();
    v.innerHTML = `${helpTip('press-costing', '<b>কস্ট ক্যালকুলেটর:</b> কোটেশনের আগে জেনে নিন কাজটায় কত খরচ — কাগজ, প্লেট, ছাপা, ল্যামিনেশন, বাঁধাই। প্রোডাক্ট বাছুন → পছন্দ ও পরিমাণ → খরচ আর বিক্রির দাম সাথে সাথে। <b>Make quotation</b> চাপলে সেই দামে কোটেশন শুরু হয়।')}
      <div class="panel" id="pcpick"><div class="pb-ask">Which job? <small>কোন কাজের খরচ দেখবেন?</small></div><div id="pcgrid"></div></div><div id="pcmain"></div>`;
    PB.grid($('#pcgrid', v), ps, async p => {
      const it = await PB.open({ ps, product: p, addLabel: 'Work out the cost', costMode: true });
      if (!it) return;
      const pp = it.catalog_key ? PB.find(ps, it.catalog_key) : null;
      $('#pcpick', v).innerHTML = `<div class="row" style="justify-content:space-between;gap:10px;flex-wrap:wrap"><div class="row" style="gap:10px"><span style="font-size:30px">${esc(pp?.icon || '📦')}</span><div><b>${esc(it.product)}</b><div class="sub">${esc(PB.summary(it))}</div></div></div><button class="btn ghost" onclick="App.refresh()">← Another job</button></div>`;
      PC.render($('#pcmain', v), { ps, p: pp, specs: it.specs, qty: it.qty, item: it, unit: it.unit });
    });
  },
};
