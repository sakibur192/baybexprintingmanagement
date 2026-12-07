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
  FIN: [['cutting', 'Cutting'], ['folding', 'Folding'], ['creasing', 'Creasing'], ['die_cut', 'Die cutting'], ['numbering', 'Numbering'], ['perforation', 'Perforation'], ['pasting', 'Pasting']],

  /** modal version — resolves to the chosen selling price per unit (or null) */
  open({ ps, p, specs, qty, item, unit }) {
    return new Promise(res => {
      let done = false;
      const m = modal({ title: `🧮 Cost & price — ${p?.name || item?.product || 'job'}`, size: 'xwide pb-modal', body: '<div id="pcx"></div>' });
      const _c = m.close; m.close = () => { _c(); if (!done) res(null); }; $('.x', m.root).onclick = m.close;
      PC.render($('#pcx', m.el), { ps, p, specs, qty, item, unit, useLabel: 'Use this price', onUse: v => { done = true; _c(); res(v); } });
    });
  },

  /** the calculator itself, drawn into el */
  render(el, { ps, p, specs, qty, item, unit, useLabel, onUse }) {
    const R = PC.rates(ps);
    const x = { ...PCOST.fromProduct(p, specs, qty, item), overhead_pct: R.overhead_pct, margin_pct: R.margin_pct };
    const u = unit || p?.unit || item?.unit || 'pcs', u1 = u.replace(/s$/, '');
    const list = p ? PCAT.priceOf(p, specs || {}, qty) : 0;
    const papers = Object.keys(R.paper_kg);
    if (!papers.includes(x.paper)) x.paper = 'Other';
    const spuHelp = p?.pageField ? (/memo|prescription/.test(p.key) ? 'leaves per book × copies' : /calendar/.test(p.key) ? 'one sheet per page' : 'pages ÷ 2 (both sides printed)') : 'usually 1';
    el.innerHTML = `<div class="pc-wrap"><div class="pc-in">
      ${x.notes.length ? `<div class="note">${x.notes.map(esc).join('<br>')}</div>` : ''}
      <div class="pc-sec"><h4>1. The job <small>কাজ</small></h4><div class="form f4">
        ${field(`Quantity (${esc(u)})`, `<input type="number" min="1" data-x="qty" value="${x.qty || ''}">`)}
        ${field('Finished size W × H (inch)', `<div class="pc-wh"><input type="number" step="any" min="0" data-x="w" value="${x.w}" placeholder="W"><span>×</span><input type="number" step="any" min="0" data-x="h" value="${x.h}" placeholder="H"><span>in</span></div>`, 'span2', 'A4 = 8.27 × 11.69 · A5 = 5.83 × 8.27 · 1/8 demy = 5.5 × 8.75 · mm ÷ 25.4')}
        ${field('Printed sheets per ' + esc(u1), `<input type="number" min="1" data-x="sheets_per_unit" value="${x.sheets_per_unit}">`, '', spuHelp)}
        ${field('Paper', `<select data-x="paper">${papers.map(k => opt(k, `${k} — ৳${R.paper_kg[k]}/kg`, x.paper)).join('')}</select>`, 'span2')}
        ${field('GSM', `<input type="number" min="30" data-x="gsm" value="${x.gsm}">`, '', 'paper thickness')}
        ${field('Different designs', `<input type="number" min="1" data-x="forms" value="${x.forms}">`, '', 'each needs its own plates')}
        ${field('Colours — front', `<select data-x="col_front">${[0, 1, 2, 4].map(c => opt(c, c ? `${c} colour` : 'none', x.col_front)).join('')}</select>`)}
        ${field('Colours — back', `<select data-x="col_back">${[0, 1, 2, 4].map(c => opt(c, c ? `${c} colour` : 'not printed', x.col_back)).join('')}</select>`)}
        ${field('Lamination / coating', `<select data-x="lam"><option value="">None</option>${Object.keys(R.lam_sqft).map(k => opt(k, k, x.lam)).join('')}</select>`)}
        ${field('Laminated sides', `<select data-x="lam_sides">${[0, 1, 2].map(c => opt(c, c ? `${c} side` : '—', x.lam_sides)).join('')}</select>`)}
      </div></div>
      <div class="pc-sec"><h4>2. Finishing & extras <small>কাটিং, বাঁধাই — চাপ দিয়ে চালু / বন্ধ</small></h4>
        <div class="pb-chips">${PC.FIN.map(([k, l]) => `<button type="button" class="chip ${x.fin.includes(k) ? 'on' : ''}" data-fin="${k}">${l}</button>`).join('')}</div>
        <div class="pb-chips mt">${Object.keys(R.per_unit).map(k => `<button type="button" class="chip ${x.units.includes(k) ? 'on' : ''}" data-unit="${esc(k)}">${esc(k)} <small>৳${R.per_unit[k]}</small></button>`).join('')}</div>
        <div class="form f4 mt">${field('Design charge (৳)', `<input type="number" min="0" data-x="design" value="">`)}${field('Transport / other (৳)', `<input type="number" min="0" data-x="other" value="">`)}${field('What is "other"?', `<input data-x="other_note" placeholder="e.g. delivery van">`, 'span2')}</div></div>
      <div class="pc-sec"><h4>3. Sheet <small>কোন সাইজের কাগজে ছাপা — কম খরচেরটা নিজে বাছা হয়</small></h4><div class="pb-chips" id="pcsheets"></div></div>
      <details class="pc-sec pc-rates"><summary>Rates used — change to your own (কাগজ ৳/কেজি, প্লেট, ছাপা, ল্যামিনেশন…)</summary><div id="pcrates"></div></details>
    </div>
    <div class="pc-mini" id="pcmini"></div>
    <div class="pc-out" id="pcout"></div></div>`;
    const sheetSel = { v: '' };
    const read = () => {
      $$('[data-x]', el).forEach(i => { const k = i.dataset.x; x[k] = ['paper', 'lam', 'other_note'].includes(k) ? i.value : +i.value || 0; });
      x.fin = $$('[data-fin].on', el).map(b => b.dataset.fin); x.units = $$('[data-unit].on', el).map(b => b.dataset.unit); x.sheet = sheetSel.v;
    };
    const out = () => {
      read();
      const r = PCOST.calc(x, R);
      $('#pcsheets', el).innerHTML = r.options.length ? r.options.sort((a, b) => a.cost - b.cost).map((o, i) => `<button type="button" class="chip ${r.sheet?.name === o.name ? 'on' : ''}" data-sheet="${esc(o.name)}">${esc(o.name)} <small>${o.ups} per sheet${i === 0 ? ' · cheapest' : ''}</small></button>`).join('')
        + (sheetSel.v ? `<button type="button" class="chip ghost" data-sheet="">↺ cheapest</button>` : '') : '<span class="sub">Enter the size first</span>';
      const groups = [...new Set(r.lines.map(l => l.g))];
      const loss = list > 0 && list < r.cost_unit;
      $('#pcout', el).innerHTML = `<div class="pc-card">
        ${r.warn.length ? `<div class="note">${r.warn.map(esc).join(' · ')}</div>` : ''}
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
      $('#pcmini', el).innerHTML = `<div><small>Cost per ${esc(u1)}</small><b>${tk(r.cost_unit)}</b></div><div class="sell"><small>Sell at</small><b>${tk(r.price_unit)}</b></div><button type="button" class="btn sm" id="pcsee">See ↓</button>`;
      $('#pcsee', el).onclick = () => $('#pcout', el).scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    el.addEventListener('input', e => { if (e.target.dataset.x) out(); });
    el.addEventListener('change', e => { if (e.target.dataset.x) out(); });
    el.addEventListener('click', e => {
      const f = e.target.closest('[data-fin],[data-unit]'), sh = e.target.closest('[data-sheet]');
      if (f) { f.classList.toggle('on'); out(); }
      if (sh) { sheetSel.v = sh.dataset.sheet; out(); }
    });
    PC.ratesEditor($('#pcrates', el), ps, R, () => { Object.assign(R, PC.rates(ps)); out(); });
    out();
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
      <div class="meta"><div><b>Product:</b> ${esc(p?.name || item?.product || '')}</div><div><b>Date:</b> ${fdate(App.today)}</div><div><b>Quantity:</b> ${qn(x.qty)}</div><div><b>Size:</b> ${x.w} × ${x.h} in</div>
        <div><b>Paper:</b> ${esc(x.paper)} ${x.gsm} GSM</div><div><b>Colour:</b> ${x.col_front} + ${x.col_back}</div><div style="grid-column:1/-1"><b>Sheet:</b> ${esc(r.sheet?.name || '')} · ${r.sheet?.ups || ''} per sheet · ${qn(r.sheet?.sheets || 0)} sheets · ${r.sheet?.plates || 0} plates</div></div>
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
