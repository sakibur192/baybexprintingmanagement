/* Cost calculator screen — "what will this job cost us, and what should we charge?"
   Opens from Press → Cost Calculator, or from the 🧮 button next to the price while making a quotation / order. */
'use strict';
const PC = {
  /** the business's rates: its own saved ones over the standard ones; plate prices come from CTP plate rates */
  rates(ps) {
    const R = JSON.parse(JSON.stringify(PCOST.RATES)), own = ps.cost_rates || {};
    for (const p of App.meta.products || []) if (+p.current_rate > 0 && R.plate[p.name] !== undefined) R.plate[p.name] = +p.current_rate;
    for (const [k, v] of Object.entries(own)) R[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...R[k], ...v } : v;
    return R;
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
      <details class="pc-sec pc-rates"><summary>Rates used — change to your own (কাগজ ৳/কেজি, শিটের সাইজ, প্লেট, ছাপা, ল্যামিনেশন…)</summary><div id="pcrates"></div></details>
    </div>
    <div class="pc-mini" id="pcmini"></div>
    <div class="pc-out" id="pcout"></div></div>`;
    let last = null;
    const partHTML = (pt, i) => `<div class="pc-part" data-pi="${i}">
      <div class="pc-ph"><input class="inp" data-pk="name" value="${esc(pt.name)}" title="Part name">${x.parts.length > 1 ? `<button type="button" class="btn xs ghost" data-rmpart="${i}" style="color:var(--danger)">✕ Remove</button>` : ''}</div>
      <div class="pc-pg"><div class="form f4">
        ${field('Finished size W × H (in)', `<div class="pc-wh"><input type="number" step="any" min="0" data-pk="w" value="${pt.w}" placeholder="W"><span>×</span><input type="number" step="any" min="0" data-pk="h" value="${pt.h}" placeholder="H"></div>`, 'span2', 'A4 8.27 × 11.69 · A5 5.83 × 8.27 · 1/8 demy 5.5 × 8.75 · mm ÷ 25.4')}
        ${field('Paper / material', `<select data-pk="paper">${papers.map(k => opt(k, `${k} — ৳${R.paper_kg[k]}/kg`, pt.paper)).join('')}</select>`, 'span2')}
        ${field('GSM', `<div class="pb-chips">${(GSM[pt.paper] || []).map(g => `<button type="button" class="chip ${+pt.gsm === g ? 'on' : ''}" data-gsm="${g}">${g}</button>`).join('')}<input type="number" min="30" data-pk="gsm" value="${pt.gsm}" style="width:80px"></div>`, 'span2', 'paper thickness — 70 thin offset · 130 art paper · 300 card')}
        ${field('Sheet the press uses', `<select data-pk="sheet"><option value="">Auto — cheapest</option>${R.sheets.map(s => opt(s.name, `${s.name} (${s.w} × ${s.h} in)`, pt.sheet)).join('')}<option value="__c" ${+pt.sheet_w ? 'selected' : ''}>Custom size…</option></select>`, 'span2')}
        ${+pt.sheet_w || pt.sheet === '__c' ? field('Custom sheet W × H (in)', `<div class="pc-wh"><input type="number" step="any" min="1" data-pk="sheet_w" value="${pt.sheet_w}" placeholder="W"><span>×</span><input type="number" step="any" min="1" data-pk="sheet_h" value="${pt.sheet_h}" placeholder="H"></div>`, 'span2', 'the paper size you buy / print on') : ''}
        ${field(`Sheets in one ${esc(u1)}`, `<input type="number" min="1" data-pk="spu" value="${pt.spu}">`, '', 'pages ÷ 2 if both sides printed')}
        ${field('Pages are…', `<select data-pk="mode">${opt('same', 'Same design repeated', pt.mode)}${opt('pages', 'Every page different', pt.mode)}</select>`, '', pt.mode === 'pages' ? 'calendar / dated diary / book' : 'pad, card, leaflet')}
        ${pt.mode === 'pages' ? '' : field('Different designs', `<input type="number" min="1" data-pk="forms" value="${pt.forms}">`, '', 'each needs its own plates')}
        ${field('Colours front / back', `<div class="pc-wh"><select data-pk="cf">${[0, 1, 2, 4].map(c => opt(c, c ? `${c} col` : 'none', pt.cf)).join('')}</select><span>/</span><select data-pk="cb">${[0, 1, 2, 4].map(c => opt(c, c ? `${c} col` : 'none', pt.cb)).join('')}</select></div>`)}
        ${field('Lamination', `<div class="pc-wh"><select data-pk="lam"><option value="">None</option>${Object.keys(R.lam_sqft).map(k => opt(k, k, pt.lam)).join('')}</select><select data-pk="lam_sides">${[0, 1, 2].map(c => opt(c, c ? `${c} side` : '—', pt.lam_sides)).join('')}</select></div>`)}
      </div><div class="pc-dia" data-dia="${i}"></div></div></div>`;
    const drawParts = () => { $('#pcparts', el).innerHTML = x.parts.map(partHTML).join(''); };
    const out = () => {
      const r = PCOST.calc(x, R); last = r;
      r.parts.forEach((rp, i) => {
        const d = $(`[data-dia="${i}"]`, el); if (!d) return;
        d.innerHTML = rp.sheet ? `${PC.svg(rp.sheet)}<div class="pc-cnt"><b>${rp.sheet.ups} per ${esc(rp.sheet.name)} sheet</b> · ${qn(rp.sheet.sheets)} sheets (${r2(rp.sheet.sheets / 500)} ream)<br>${rp.sheet.forms > 1 ? `${rp.sheet.forms} designs · ` : ''}${rp.sheet.plates} plate${rp.sheet.plates === 1 ? '' : 's'}${rp.options.length > 1 ? `<div class="pc-alt">${rp.options.sort((a, b) => a.cost - b.cost).slice(0, 4).map(o => `<button type="button" class="chip ${o.name === rp.sheet.name ? 'on' : ''}" data-psheet="${i}" data-v="${esc(o.name)}">${esc(o.name)} <small>${o.ups} up · ${tk(o.cost)}</small></button>`).join('')}</div>` : ''}</div>`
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
    const edit = can('settings', 'press.settings'), dis = edit ? '' : 'disabled';
    const grid = (title, key, unit) => `<div class="pc-rg"><b>${title}</b>${Object.entries(R[key]).map(([k, v]) => `<label><span>${esc(k)}</span><input type="number" min="0" step="any" data-rk="${key}" data-rn="${esc(k)}" value="${v}" ${dis}><small>${unit}</small></label>`).join('')}</div>`;
    el.innerHTML = `<div class="pc-rates-g">
      ${grid('Paper', 'paper_kg', '৳ / kg')}${grid('CTP plates', 'plate', '৳ each')}${grid('Lamination', 'lam_sqft', '৳ / sq ft')}
      ${grid('Finishing', 'per_1000_sheets', '৳ / 1,000')}${grid('Binding & extras', 'per_unit', '৳ each')}${grid('One-time', 'per_job', '৳ a job')}
      <div class="pc-rg"><b>Printing & waste</b>${[['print_per_1000', 'Printing per 1,000 impressions, a colour', '৳'], ['min_per_plate', 'Smallest charge for one plate run', '৳'], ['make_ready', 'Make-ready sheets a plate', 'sheets'], ['wastage_pct', 'Extra sheets for spoilage', '%'], ['spot_uv_setup', 'Spot UV screen', '৳'], ['overhead_pct', 'Overhead', '%'], ['margin_pct', 'Usual profit', '%']].map(([k, l, s]) => `<label><span>${l}</span><input type="number" min="0" step="any" data-rs="${k}" value="${R[k]}" ${dis}><small>${s}</small></label>`).join('')}</div></div>
      <div class="sub mt">CTP plate prices start from your CTP plate rates. Paper cost = sheet area × GSM × ৳ per kg.</div>
      ${edit ? `<div class="row mt" style="gap:8px"><button class="btn sm" id="pcrsave">${ICON.check} Save my rates</button><button class="btn sm ghost" id="pcrreset">Back to standard rates</button></div>` : ''}`;
    el.oninput = e => { const t = e.target; if (t.dataset.rk) R[t.dataset.rk][t.dataset.rn] = +t.value || 0; if (t.dataset.rs) R[t.dataset.rs] = +t.value || 0; if (t.dataset.rk || t.dataset.rs) changed(); };
    if (!edit) return;
    $('#pcrsave', el).onclick = () => busy($('#pcrsave', el), async () => { const keep = { ...R }; delete keep.sheets; const r = await PUT('/api/press/settings', { cost_rates: keep }); ps.cost_rates = r.cost_rates; PS = null; toast('Rates saved', 'Used for every cost calculation'); });
    $('#pcrreset', el).onclick = async () => { if (await confirmBox('Go back to the standard rates?', 'Your saved rates are removed.', { ok: 'Reset' })) { const r = await PUT('/api/press/settings', { cost_rates: 'reset' }); ps.cost_rates = r.cost_rates; PS = null; Object.assign(R, PC.rates(ps)); PC.ratesEditor(el, ps, R, changed); changed(); } };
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
