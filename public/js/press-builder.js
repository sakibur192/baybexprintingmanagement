/* Quick product builder for the printing press — tap a product, tap its choices, tap a quantity, price fills itself.
   Used by Quotation, New order and Counter job. Choices and prices come from Press tools → Products & prices. */
'use strict';
const PB = {
  list: ps => (ps.catalog || PCAT.CATALOG).filter(p => p.on !== false),
  find: (ps, key) => (ps.catalog || PCAT.CATALOG).find(p => p.key === key),
  byName: (ps, name) => (ps.catalog || PCAT.CATALOG).find(p => p.name.toLowerCase() === String(name || '').toLowerCase()),
  mobile: () => window.innerWidth < 700,

  /** product tiles; onPick(product | null for "other") */
  grid(el, ps, onPick, { groups = null, compact = false, hints = null, onRepeat = null, customer = null } = {}) {
    const all = PB.list(ps), gs = [...new Set(all.map(p => p.group))];
    const pop = (hints?.popular || []).map(k => all.find(p => p.key === k)).filter(Boolean).slice(0, 6);
    const jobs = onRepeat ? (hints?.jobs || []) : [];
    let g = groups ? groups[0] : '', q = '';
    el.innerHTML = `${jobs.length ? `<div class="pb-rep"><div class="pb-rep-h">↻ Repeat a previous job${customer ? ` of <b>${esc(customer.name)}</b>` : ''} <small>আগের কাজ আবার — এক চাপে</small></div>
        <div class="pb-rep-l">${jobs.map((j, i) => `<button type="button" class="pb-job" data-j="${i}"><span>${esc(PB.find(ps, j.catalog_key)?.icon || '📦')}</span><span><b>${esc(j.product)}</b><small>${esc(PB.summary(j))}</small><em>${qn(+j.qty)} ${esc(j.unit || '')} × ${tk(+j.unit_price)} · ${esc(j.ref)}</em></span></button>`).join('')}</div></div>` : ''}
      ${pop.length ? `<div class="pb-pop"><span class="sub">Most used</span>${pop.map(p => `<button type="button" class="chip pb-popc" data-k2="${esc(p.key)}">${esc(p.icon)} ${esc(p.name)}</button>`).join('')}</div>` : ''}
      <div class="pb-top"><input class="inp pb-search" placeholder="Search — calendar, diary, ক্যালেন্ডার…" autocomplete="off">
      <div class="pb-groups">${['', ...gs].map(x => `<button type="button" class="chip ${x === g ? 'on' : ''}" data-g="${esc(x)}">${esc(x || 'All')}</button>`).join('')}</div></div><div class="pb-grid ${compact ? 'compact' : ''}"></div>`;
    const draw = () => {
      const t = q.toLowerCase(), ps2 = all.filter(p => (!g || p.group === g) && (!t || `${p.name} ${p.bn} ${p.group}`.toLowerCase().includes(t)));
      const order = groups ? [...ps2.filter(p => groups.includes(p.group)), ...ps2.filter(p => !groups.includes(p.group))] : ps2;
      $('.pb-grid', el).innerHTML = order.map(p => `<button type="button" class="pb-tile" data-k="${esc(p.key)}" style="--gc:${PCAT.GROUP_COLOR?.[p.group] || '#64748b'}"><span class="pb-ic">${esc(p.icon || '📦')}</span><b>${esc(p.name)}</b><small>${esc(p.bn || '')}</small></button>`).join('')
        + `<button type="button" class="pb-tile other" data-k=""><span class="pb-ic">✏️</span><b>Other product</b><small>অন্য কিছু — নাম লিখুন</small></button>`;
    };
    $('.pb-search', el).oninput = e => { q = e.target.value; draw(); };
    const gr = $('.pb-groups', el); gr.addEventListener('wheel', e => { if (gr.scrollWidth > gr.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { gr.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });   // mouse wheel scrolls the chips sideways when they don't fit
    $$('[data-g]', el).forEach(b => b.onclick = () => { g = b.dataset.g; $$('[data-g]', el).forEach(x => x.classList.toggle('on', x === b)); draw(); });
    $('.pb-grid', el).onclick = e => { const b = e.target.closest('.pb-tile'); if (b) onPick(b.dataset.k ? PB.find(ps, b.dataset.k) : null); };
    $$('[data-k2]', el).forEach(b => b.onclick = () => onPick(PB.find(ps, b.dataset.k2)));
    $$('[data-j]', el).forEach(b => b.onclick = () => { const j = jobs[+b.dataset.j]; onRepeat({ ...j, qty: +j.qty, unit_price: +j.unit_price, specs: j.specs || {}, est_cost: {} }); });
    draw();
  },

  /** popular products + this customer's recent jobs (cached for a minute) */
  _h: {},
  async hints(customer) {
    const k = customer?.id || 0, c = PB._h[k];
    if (c && Date.now() - c.t < 60000) return c.v;
    try { const v = await GET('/api/press/builder-hints', { customer_id: k || '' }); PB._h[k] = { t: Date.now(), v }; return v; } catch { return { popular: [], jobs: [] }; }
  },
  /** opens the builder. item = existing line to edit (or null). resolves to the finished line, or null when closed */
  open({ ps, item = null, product, customer = null, title, groups = null, addLabel = 'Add', asNew = false, quote = false, costMode = false } = {}) {
    return new Promise(resolve => {
      let done = false;
      const m = modal({ title: title || (item && !asNew ? 'Edit product' : 'Add product'), size: 'wide pb-modal', body: '<div id="pbx"></div>' });
      const box = $('#pbx', m.el), finish = v => { done = true; m.close(); resolve(v); };
      const _close = m.close; m.close = () => { _close(); if (!done) resolve(null); }; $('.x', m.root).onclick = m.close;
      m.root.addEventListener('mousedown', e => { if (e.target === m.root && !done) resolve(null); });
      if (PB.mobile()) setTimeout(() => document.activeElement?.blur(), 90);
      const showGrid = async () => { $('.modal-h h3', m.root).textContent = 'What are you printing? · কী ছাপাবেন?'; PB.grid(box, ps, p => spec(p, null), { groups, hints: await PB.hints(customer), customer, onRepeat: j => spec(PB.find(ps, j.catalog_key) || PB.byName(ps, j.product), j, true) }); };
      const spec = (p, it, fresh = asNew) => PB.spec(box, { ps, p, it, fresh, customer, addLabel, quote, costMode, back: item && !asNew ? null : showGrid, done: finish, title: t => ($('.modal-h h3', m.root).textContent = t) });
      if (item) spec(item.catalog_key ? PB.find(ps, item.catalog_key) || PB.byName(ps, item.product) : PB.byName(ps, item.product), item);
      else if (product !== undefined) spec(product, null);
      else showGrid();
    });
  },

  /** what to type after "Other…" — examples so nobody has to guess */
  otherHint(f) {
    const k = f.k, l = f.label.toLowerCase();
    if (k === 'size' || /size|width/.test(l)) return 'Width × height, e.g. 6 × 9 in · 150 × 210 mm · a box: 4 × 2 × 6 in (L × W × H)';
    if (k === 'paper' || /paper|card|board|material|fabric/.test(l)) return 'Paper name + GSM, e.g. Art paper 120 GSM · Offset 70 GSM · Duplex board 300 GSM · Art card 350 GSM';
    if (k === 'colour' || /colou?r|print|ink/.test(l)) return 'e.g. 4 colour · 1 colour (black) · 2 colour (black + red) · Pantone 485';
    if (/binding|cover|making/.test(l)) return 'e.g. Spiral binding · Perfect binding · Centre stitch · Hard cover';
    if (/lamination|finish|foil|coating/.test(l)) return 'e.g. Matt lamination · Spot UV · Gold foil · No finish';
    if (f.type === 'num') return 'Type the number';
    return 'Type what the customer wants, in a few words';
  },
  /** a finished line from a product + its choices (used by the builder and by the cost calculator) */
  itemFrom(p, specs, qty) {
    const mm = PCAT.toItem(p, specs);
    return { catalog_key: p.key, product: p.name, template: p.template, unit: p.unit, qty: +qty, unit_price: 0, specs: { ...specs }, size: mm.size, paper: mm.paper, gsm: mm.gsm, colour: mm.colour, sides: mm.sides,
      finishing: mm.finishing, description: mm.description, design_required: p.design !== 'none', design_source: p.design === 'customer' ? 'customer' : 'inhouse', est_cost: {} };
  },
  /** the choices screen for one product (p = null → free "other product") */
  spec(el, { ps, p, it, fresh, customer, back, done, title, addLabel, quote, costMode }) {
    el.classList.toggle('pb-cost', !!costMode);
    const isNew = !it || fresh;
    let alts = (it?.alts || []).map(a => ({ ...a }));
    let estCost = null;   // filled by the cost calculator → the order's estimated cost (profit / loss later)
    const specs = { ...(p ? PCAT.defaults(p) : {}), ...((it && it.specs) || {}) };
    let qty = it ? +it.qty : (p?.qtys?.[0] || 1), price = it ? +it.unit_price : '', priceTouched = !!it;
    let design = it ? (it.design_required === false ? 'none' : it.design_source === 'customer' ? 'customer' : 'inhouse') : (p?.design || 'inhouse');
    const free = { product: it?.product || '', template: it?.template || (ps.templates.find(t => t.name === 'Other') || ps.templates[0]).name, unit: it?.unit || 'pcs',
      size: it?.size || '', paper: it?.paper || '', gsm: it?.gsm || '', colour: it?.colour || '', sides: it?.sides || '', finishing: it?.finishing || '', description: it?.description || '' };
    const unit = p ? p.unit : free.unit;
    title(p ? `${p.icon || ''} ${p.name}` : (it ? 'Edit product' : 'Other product'));
    const choice = f => {
      const v = specs[f.k] ?? '', isOther = v !== '' && !f.opts.map(String).includes(String(v));
      if (f.type === 'num') return `<div class="pb-chips">${f.opts.map(o => `<button type="button" class="chip ${String(o) === String(v) ? 'on' : ''}" data-f="${f.k}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}
        <input type="number" min="1" class="inp pb-num" data-fo="${f.k}" value="${isOther ? esc(v) : ''}" placeholder="other no."></div>`;
      if (f.opts.length > 9) return `<select class="inp" data-fs="${f.k}">${f.opts.map(o => opt(o, o, v)).join('')}<option value="__o" ${isOther ? 'selected' : ''}>Other… (type)</option></select>
        <div class="pb-othw ${isOther ? '' : 'hide'}" data-fw="${f.k}"><input class="inp pb-oth" data-fo="${f.k}" value="${isOther ? esc(v) : ''}" placeholder="Type ${esc(f.label.toLowerCase())}"><small>${esc(PB.otherHint(f))}</small></div>`;
      return `<div class="pb-chips">${f.opts.map(o => `<button type="button" class="chip ${String(o) === String(v) ? 'on' : ''}" data-f="${f.k}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}
        <button type="button" class="chip ghost ${isOther ? 'on' : ''}" data-f="${f.k}" data-v="__o">Other…</button></div>
        <div class="pb-othw ${isOther ? '' : 'hide'}" data-fw="${f.k}"><input class="inp pb-oth" data-fo="${f.k}" value="${isOther ? esc(v) : ''}" placeholder="Type ${esc(f.label.toLowerCase())}"><small>${esc(f.hint ? f.hint + ' — ' : '')}${esc(PB.otherHint(f))}</small></div>`;
    };
    el.innerHTML = `<div class="pb-spec">
      ${back ? `<button type="button" class="btn xs ghost pb-back">← All products</button>` : ''}
      ${p ? p.fields.map(f => `<div class="pb-f"><label>${esc(f.label)} <small>${esc(f.bn || '')}</small></label>${choice(f)}</div>`).join('') : `
        <div class="form f2">${field('Product name <span class="req">*</span>', `<input data-x="product" value="${esc(free.product)}" placeholder="e.g. Danglers, Tissue box, Shopping bag">`, 'span2')}
          ${field('Production steps from', `<select data-x="template">${ps.templates.map(t => opt(t.name, t.name, free.template)).join('')}</select>`)}${field('Unit', `<input data-x="unit" value="${esc(free.unit)}" list="pbunits">`)}
          ${field('Size', `<input data-x="size" value="${esc(free.size)}" placeholder="A4 / 8.5 × 11 in">`)}${field('Paper / board', `<input data-x="paper" value="${esc(free.paper)}" placeholder="Art card, Offset…">`)}
          ${field('GSM', `<input data-x="gsm" value="${esc(free.gsm)}">`)}${field('Colour', `<input data-x="colour" value="${esc(free.colour)}" list="pbcol">`)}
          ${field('Finishing', `<input data-x="finishing" value="${esc(free.finishing)}" placeholder="Lamination, die cut, binding…">`, 'span2')}</div>
          <datalist id="pbunits">${['pcs', 'books', 'pads', 'sheets', 'sets', 'boxes', 'reams', 'copies'].map(u => `<option value="${u}">`).join('')}</datalist><datalist id="pbcol">${['4 colour (multicolour)', '1 colour', '2 colour', 'Black & white'].map(u => `<option value="${u}">`).join('')}</datalist>`}
      <div class="pb-f"><label>Quantity <small>পরিমাণ · ${esc(unit)}</small></label><div class="pb-chips">${(p?.qtys || [1, 10, 100, 500, 1000]).map(q => `<button type="button" class="chip ${+q === +qty ? 'on' : ''}" data-q="${q}">${qn(q)}</button>`).join('')}
        <input type="number" min="0" step="any" class="inp pb-num" id="pbq" value="${esc(qty)}" placeholder="qty"></div></div>
      <div class="pb-f pr"><label>Price per ${esc(unit.replace(/s$/, ''))} <small>১টা ${esc(unit.replace(/s$/, ''))}-এর দাম — নিজে বসে, চাইলে বদলান</small></label>
        <div class="pb-price"><span>৳</span><input type="number" min="0" step="any" id="pbp" value="${esc(price)}" placeholder="0.00"><span class="pb-auto" id="pbpu"></span>
          <button type="button" class="btn sm ghost pb-calc" id="pbcalc" title="Work out paper, plate, printing and finishing cost">🧮 Cost & price</button></div><div class="pb-brk" id="pbbrk"></div><div class="pb-hints" id="pbh"></div></div>
      ${quote ? `<div class="pb-f pr"><label>Prices for other quantities <small>অন্য পরিমাণের দাম — কোটেশনে অপশন হিসেবে ছাপা হবে (ঐচ্ছিক)</small></label><div id="pbalts"></div>
        <div class="pb-chips" id="pbaltq">${(p?.qtys || [500, 1000, 2000, 5000]).map(q => `<button type="button" class="chip ghost" data-aq="${q}">+ ${qn(q)}</button>`).join('')}<button type="button" class="chip ghost" data-aq="">+ other qty</button></div></div>` : ''}
      <div class="pb-f pr"><label>Design <small>ডিজাইন</small></label><div class="pb-chips">${[['inhouse', 'Our designer'], ['customer', 'Customer gives design'], ['none', 'No design needed']].map(([k, l]) => `<button type="button" class="chip ${design === k ? 'on' : ''}" data-d="${k}">${l}</button>`).join('')}</div></div>
      ${p ? `<div class="pb-f"><label>Note <small>নোট (ঐচ্ছিক)</small></label><input class="inp" id="pbn" value="${esc(specs._note || '')}" placeholder="e.g. Company logo in gold, name on each page"></div>` : `<div class="pb-f"><label>Description <small>বিস্তারিত (ঐচ্ছিক)</small></label><input class="inp" id="pbn" value="${esc(free.description)}"></div>`}
      <div class="pb-foot"><div style="min-width:0"><div class="pb-specline" id="pbspec"></div><div class="sub" id="pbsum"></div><b id="pbtot">৳ 0</b></div><button type="button" class="btn green big" id="pbok">${ICON.check} ${esc(isNew ? addLabel : 'Update')}</button></div></div>`;
    const specLine = () => (p ? PB.summary(PCAT.toItem(p, specs)) : PB.summary(free));
    const tot = () => {
      const sl = $('#pbspec', el); if (sl) sl.textContent = specLine();
      if (costMode) {   // the cost page: show the same estimate the calculator will show, not the price-list total
        const r = p && typeof PC !== 'undefined' ? PC.quick(ps, p, specs, +qty || 0) : null, u1 = unit.replace(/s$/, '');
        $('#pbtot', el).textContent = r && r.cost > 0 ? `Cost ≈ ${tk(r.cost_unit)} / ${u1}` : '';
        const sp = +price > 0 ? +price : r?.price_unit || 0;
        $('#pbsum', el).textContent = r && r.cost > 0 ? `${qn(+qty || 0)} ${unit} · total cost ≈ ${tk(r.cost)} · selling price ${tk(sp)} / ${u1}${r.cost_unit > 0 ? ` (profit ${Math.round((sp / r.cost_unit - 1) * 100)}%)` : ''}` : 'Choose size, paper and quantity';
        return;
      }
      const t = (+qty || 0) * (+price || 0); $('#pbtot', el).textContent = tk(t);
      const rc = p && typeof PC !== 'undefined' && can('press.costing') ? PC.quick(ps, p, specs, +qty || 0) : null;
      $('#pbsum', el).textContent = `${qn(+qty || 0)} ${unit} × ${tk(+price || 0)}${rc && rc.cost_unit > 0 ? ` · cost ≈ ${tk(rc.cost_unit)} / ${unit.replace(/s$/, '')} (profit ${Math.round(((+price || 0) / rc.cost_unit - 1) * 100)}%)` : ''}`;
    };
    const drawAlts = () => { const b = $('#pbalts', el); if (!b) return;
      b.innerHTML = alts.map((a, i) => `<div class="pb-alt" data-ai="${i}"><input type="number" min="1" class="inp" data-ak="qty" value="${esc(a.qty)}" placeholder="qty"><span>${esc(unit)} × ৳</span><input type="number" min="0" step="any" class="inp" data-ak="unit_price" value="${esc(a.unit_price)}" placeholder="price"><b>${tk((+a.qty || 0) * (+a.unit_price || 0))}</b><button type="button" class="btn xs ghost" data-ax="${i}">✕</button></div>`).join(''); };
    const listPrice = () => (p ? PCAT.priceOf(p, specs, qty) : 0);
    let hints = { customer: [], any: [] };
    const drawHints = () => {
      const lp = listPrice(), chips = [];
      if (lp > 0) chips.push([lp, 'Auto price', p.price_src === 'market' ? 'market estimate' : 'your price list']);
      const has = v => chips.some(c => +c[0] === +v);
      hints.customer.forEach(h => { if (chips.length < 4 && !has(h.unit_price)) chips.push([+h.unit_price, `${customer?.name?.split(' ')[0] || 'This customer'} paid`, `${qn(h.qty)} · ${fdate(h.date)}`]); });
      hints.any.forEach(h => { if (chips.length < 4 && !has(h.unit_price)) chips.push([+h.unit_price, 'Last time', `${esc(h.customer)} · ${qn(h.qty)}`]); });
      $('#pbh', el).innerHTML = chips.length ? chips.map(([v, l, s]) => `<button type="button" class="pb-hint ${+v === +price ? 'on' : ''}" data-p="${v}"><b>${tk(v)}</b><span>${esc(l)}</span>${s ? `<small>${s}</small>` : ''}</button>`).join('')
        : `<span class="sub">No price list for this product yet — type the price. <a href="#/press-catalog" target="_blank">Set prices</a> once and it fills itself next time.</span>`;
      if (!priceTouched && chips.length) { price = chips[0][0]; $('#pbp', el).value = price; }
      const pp = p ? PCAT.priceParts(p, specs, qty) : null;
      $('#pbpu', el).innerHTML = lp > 0 ? (+price === lp ? '✓ auto' : `<button type="button" class="chip" data-p="${lp}">↺ auto ${tk(lp)}</button>`) : '';
      $('#pbbrk', el).innerHTML = pp && pp.unit > 0 ? `<details><summary>How the auto price is made</summary>${pp.parts.map(x => `<div><span>${esc(x.label)}</span><b>${x.v < 0 ? '−' : '+'} ৳${nf2.format(Math.abs(x.v))}</b></div>`).join('')}<div class="t"><span>Price per ${esc(unit.replace(/s$/, ''))}</span><b>৳${nf2.format(pp.unit)}</b></div><small>Change these in Press tools → Products & Prices</small></details>` : '';
      tot();
    };
    const name = () => (p ? p.name : free.product);
    const loadHints = async () => { if (!name()) return; try { hints = await GET('/api/press/price-hints', { product: name(), customer_id: customer?.id || '' }); } catch { /* hints are optional */ } drawHints(); };
    el.onclick = e => {
      const c = e.target.closest('[data-f]'), qb = e.target.closest('[data-q]'), d = e.target.closest('[data-d]'), h = e.target.closest('[data-p]');
      if (c) {
        const k = c.dataset.f, o = $(`[data-fo="${k}"]`, el);
        $$(`[data-f="${k}"]`, el).forEach(x => x.classList.toggle('on', x === c));
        const w = $(`[data-fw="${k}"]`, el);
        if (c.dataset.v === '__o') { w?.classList.remove('hide'); o.focus(); specs[k] = o.value; } else { specs[k] = c.dataset.v; w?.classList.add('hide'); if (o && o.type === 'number') o.value = ''; }
        drawHints();
      }
      if (qb) { qty = +qb.dataset.q; $('#pbq', el).value = qty; $$('[data-q]', el).forEach(x => x.classList.toggle('on', x === qb)); drawHints(); }
      if (d) { design = d.dataset.d; $$('[data-d]', el).forEach(x => x.classList.toggle('on', x === d)); }
      if (h) { price = +h.dataset.p; priceTouched = true; $('#pbp', el).value = price; drawHints(); }
      if (e.target.closest('.pb-back')) back();
      if (e.target.closest('#pbcalc')) {
        const fi = p ? null : { ...free, qty: +qty };
        PC.open({ ps, p, specs: p ? specs : {}, qty: +qty, item: p ? PCAT.toItem(p, specs) : fi, unit, price: +price || null }).then(v => { if (v) { price = v.price; estCost = v.est_cost; priceTouched = true; $('#pbp', el).value = v.price; drawHints(); } });
      }
      const aq = e.target.closest('[data-aq]'), ax = e.target.closest('[data-ax]');
      if (aq) { const q2 = +aq.dataset.aq || ''; alts.push({ qty: q2, unit_price: p && q2 ? PCAT.priceOf(p, specs, q2) || '' : '' }); drawAlts(); const ins = $$('#pbalts [data-ak="' + (q2 ? 'unit_price' : 'qty') + '"]', el); ins[ins.length - 1]?.focus(); }
      if (ax) { alts.splice(+ax.dataset.ax, 1); drawAlts(); }
    };
    el.oninput = e => {
      const t = e.target;
      if (t.id === 'pbq') { qty = t.value; $$('[data-q]', el).forEach(x => x.classList.toggle('on', +x.dataset.q === +qty)); drawHints(); }
      else if (t.id === 'pbp') { price = t.value; priceTouched = true; const lp = listPrice(); $('#pbpu', el).innerHTML = lp > 0 && +price !== lp ? `<button type="button" class="chip" data-p="${lp}">↺ auto ${tk(lp)}</button>` : lp > 0 ? '✓ auto' : ''; $$('.pb-hint', el).forEach(h => h.classList.toggle('on', +h.dataset.p === +price)); tot(); }
      else if (t.dataset.fo) { specs[t.dataset.fo] = t.value; if (t.type === 'number') $$(`[data-f="${t.dataset.fo}"]`, el).forEach(x => x.classList.remove('on')); drawHints(); }
      else if (t.dataset.x) { free[t.dataset.x] = t.value; tot(); }
      else if (t.dataset.ak) { const r = t.closest('[data-ai]'), a = alts[+r.dataset.ai]; a[t.dataset.ak] = t.value; $('b', r).textContent = tk((+a.qty || 0) * (+a.unit_price || 0)); }
    };
    el.onchange = e => {
      const t = e.target;
      if (t.dataset.fs) { const o = $(`[data-fo="${t.dataset.fs}"]`, el), w = $(`[data-fw="${t.dataset.fs}"]`, el); if (t.value === '__o') { w.classList.remove('hide'); o.focus(); specs[t.dataset.fs] = o.value; } else { specs[t.dataset.fs] = t.value; w.classList.add('hide'); } drawHints(); }
      if (t.dataset.x === 'product') loadHints();
    };
    $('#pbok', el).onclick = () => {
      if (!String(name()).trim()) return toast('Type the product name', '', 'warn');
      if (!(+qty > 0)) return toast('Choose the quantity', '', 'warn');
      const note = $('#pbn', el).value.trim(), base = it && !fresh ? { ...it } : { est_cost: {} };
      if (it && fresh) for (const k of ['template', 'unit']) if (it[k]) base[k] = it[k];
      base.alts = alts.filter(a => +a.qty > 0 && +a.qty !== +qty).map(a => ({ qty: +a.qty, unit_price: +a.unit_price || 0 }));
      if (estCost) base.est_cost = estCost;
      if (p) {
        const mm = PCAT.toItem(p, specs), sp = { ...specs }; if (note) sp._note = note; else delete sp._note;
        done({ ...base, catalog_key: p.key, product: p.name, template: p.template, unit: p.unit, qty: +qty, unit_price: +price || 0, specs: sp, size: mm.size, paper: mm.paper, gsm: mm.gsm, colour: mm.colour, sides: mm.sides,
          finishing: mm.finishing, description: [mm.description, note].filter(Boolean).join(' · '), design_required: design !== 'none', design_source: design === 'customer' ? 'customer' : 'inhouse' });
      } else done({ ...base, ...free, catalog_key: null, specs: {}, description: note, qty: +qty, unit_price: +price || 0, design_required: design !== 'none', design_source: design === 'customer' ? 'customer' : 'inhouse' });
    };
    tot(); drawAlts(); loadHints(); drawHints();
  },

  /** one line in the order / quotation as a tidy card */
  summary: it => [it.size, it.paper && `${it.paper}${it.gsm ? ' ' + it.gsm + ' GSM' : ''}`, it.colour, it.sides, it.finishing, it.description].filter(Boolean).join(' · '),
  /** lets the price on each item card be changed right there; keeps the card total and the page total up to date */
  bindPrices(box, items, onChange) {
    box.addEventListener('input', e => {
      const t = e.target; if (t.dataset.up == null) return;
      const it = items[+t.dataset.up]; if (!it) return;
      it.unit_price = t.value === '' ? 0 : +t.value;
      const tot = t.closest('.pbc')?.querySelector('.pbc-r > b'); if (tot) tot.textContent = tk((+it.qty || 0) * (+it.unit_price || 0));
      onChange && onChange();
    });
  },
  card(it, i, { ps, extra = '', canRemove = true } = {}) {
    const p = it.catalog_key ? PB.find(ps, it.catalog_key) : PB.byName(ps, it.product);
    return `<div class="pbc" data-i="${i}"><div class="pbc-row"><span class="pbc-ic">${esc(p?.icon || '📦')}</span>
      <div class="pbc-main"><b>${esc(it.product || 'Product')}</b><div class="sub">${esc(PB.summary(it)) || '—'}</div>
        <div class="pbc-q">${qn(+it.qty || 0)} ${esc(it.unit || 'pcs')} × <span class="pbc-up"><span>৳</span><input type="number" min="0" step="any" data-up="${i}" value="${+it.unit_price || ''}" title="Price per ${esc((it.unit || 'pcs').replace(/s$/, ''))} — change it here"></span>${(it.alts || []).length ? ` <span class="pbc-alts">also ${it.alts.map(a => `${qn(a.qty)} × ${tk(a.unit_price)}`).join(' · ')}</span>` : ''}${it.design_required === false ? ' · <span class="tag gray">no design</span>' : it.design_source === 'customer' ? ' · <span class="tag gray">customer design</span>' : ''}</div></div>
      <div class="pbc-r"><b>${tk((+it.qty || 0) * (+it.unit_price || 0))}</b><div class="row" style="gap:4px;justify-content:flex-end"><button type="button" class="btn xs ghost" data-ed="${i}">Edit</button>${canRemove ? `<button type="button" class="btn xs ghost" data-rm="${i}" style="color:var(--danger)" title="Remove">✕</button>` : ''}</div></div></div>${extra}</div>`;
  },
};

/* ---------- Press tools → Products & prices: switch products on/off, change choices, set prices ---------- */
App.pages['press-catalog'] = {
  title: 'Products & prices',
  async render(v) {
    const ps = await pressSet(true); let cat = JSON.parse(JSON.stringify(ps.catalog || PCAT.CATALOG)), cur = cat[0]?.key;
    const edit = can('settings', 'press.settings');
    const draw = () => {
      const p = cat.find(x => x.key === cur) || cat[0]; cur = p?.key;
      v.innerHTML = `${helpTip('press-catalog', '<b>প্রোডাক্ট ও দাম:</b> এখানে যে প্রোডাক্ট চালু থাকবে, অর্ডার / কোটেশনে শুধু সেগুলো টাইল হয়ে আসবে। প্রতিটার পছন্দ (সাইজ, কাগজ, বাঁধাই…) আর দাম একবার দিলে পরে আর টাইপ করতে হবে না — দাম নিজে বসে যাবে।')}
        <div class="pcat"><div class="panel pcat-list"><div class="head"><h2>Products</h2>${edit ? `<button class="btn xs ghost" id="pcadd">${ICON.plus} New</button>` : ''}</div>
          ${PCAT.GROUPS.concat([...new Set(cat.map(x => x.group))].filter(g => !PCAT.GROUPS.includes(g))).map(g => { const ps2 = cat.filter(x => x.group === g); return ps2.length ? `<div class="pcat-g">${esc(g)}</div>${ps2.map(x => `<button class="pcat-i ${x.key === cur ? 'on' : ''} ${x.on === false ? 'off' : ''}" data-k="${esc(x.key)}"><span>${esc(x.icon)}</span><span>${esc(x.name)}<small>${esc(x.bn || '')}</small></span>${x.price_src === 'own' ? '<i title="your own prices">৳</i>' : x.price?.tiers?.some(t => +t.p > 0) ? '<i class="est" title="market estimate — change to yours">est.</i>' : ''}</button>`).join('')}` : ''; }).join('')}
          ${edit ? `<button class="btn xs ghost mt" id="pcreset">Reset to the standard list</button>` : ''}</div>
        <div class="panel" id="pced">${p ? PB.editor(p, ps, edit) : ''}</div></div>
        ${edit ? `<div class="actions stickybar"><span class="sub">Changes apply to new orders and quotations</span><button class="btn" id="pcsave">${ICON.check} Save products & prices</button></div>` : ''}`;
      $$('[data-k]', v).forEach(b => b.onclick = () => { read(); cur = b.dataset.k; draw(); if (PB.mobile()) $('#pced', v).scrollIntoView({ behavior: 'smooth' }); });
      if (!edit) return;
      $('#pcadd', v).onclick = () => { read(); const k = 'custom-' + Date.now().toString(36); cat.push({ key: k, name: 'New product', bn: '', icon: '📦', group: 'Other', template: 'Other', unit: 'pcs', qtys: [100, 500, 1000], on: true, design: 'inhouse',
        fields: [{ k: 'size', label: 'Size', bn: 'সাইজ', opts: ['A4', 'A5'], to: 'size' }, { k: 'paper', label: 'Paper', bn: 'কাগজ', opts: ['Art paper 130 GSM', 'Offset 80 GSM'], to: 'paper' }], price: { tiers: [{ q: 100, p: 0 }], add: {}, page: 0, setup: 0 } }); cur = k; draw(); };
      $('#pcreset', v).onclick = async () => { if (await confirmBox('Reset the product list?', 'All products, choices and prices go back to the standard list. Your orders are not touched.', { ok: 'Reset', danger: true })) { await PUT('/api/press/settings', { catalog: 'reset' }); PS = null; toast('Standard list restored'); App.refresh(); } };
      $('#pcsave', v).onclick = () => busy($('#pcsave', v), async () => { read(); const r = await PUT('/api/press/settings', { catalog: cat }); PS = null; cat = r.catalog; toast('Products & prices saved'); draw(); });
      const ed = $('#pced', v);
      ed.onclick = e => {
        const a = e.target.closest('[data-act]'); if (!a) return; read(); const p2 = cat.find(x => x.key === cur);
        const [act, i] = [a.dataset.act, +a.dataset.n];
        if (act === 'tier+') p2.price.tiers.push({ q: '', p: '' });
        if (act === 'tier-') p2.price.tiers.splice(i, 1);
        if (act === 'field+') p2.fields.push({ k: 'opt' + (p2.fields.length + 1), label: 'Option', bn: '', opts: ['Yes', 'No'], to: 'finishing' });
        if (act === 'field-') p2.fields.splice(i, 1);
        if (act === 'up' && i > 0) [p2.fields[i - 1], p2.fields[i]] = [p2.fields[i], p2.fields[i - 1]];
        if (act === 'std') { const st = PCAT.CATALOG.find(x => x.key === cur); if (st) { p2.price = JSON.parse(JSON.stringify(st.price)); p2.price_src = 'market'; draw(); return; } }
        if (act === 'del' && confirm('Remove ' + p2.name + ' from the list?')) { cat = cat.filter(x => x.key !== cur); cur = cat[0]?.key; }
        draw();
      };
    };
    const read = () => {
      const ed = $('#pced', v); if (!ed || !$('[data-p="name"]', ed)) return; const p = cat.find(x => x.key === cur); if (!p) return;
      const g = k => $(`[data-p="${k}"]`, ed);
      for (const k of ['name', 'bn', 'icon', 'group', 'template', 'unit', 'design']) if (g(k)) p[k] = g(k).value;
      p.on = g('on').checked; p.qtys = g('qtys').value.split(/[ ,]+/).map(Number).filter(x => x > 0);
      const before = JSON.stringify(p.price || {});
      p.price = { tiers: $$('[data-tier]', ed).map(r => ({ q: +$('[data-tq]', r).value || 0, p: +$('[data-tp]', r).value || 0 })).filter(t => t.q > 0), add: {}, pct: {}, page: +(g('page')?.value || 0), setup: +g('setup').value || 0 };
      p.fields = $$('[data-fld]', ed).map(r => { const f = { k: $('[data-fk]', r).value.trim() || 'f', label: $('[data-fl]', r).value, bn: $('[data-fb]', r).value, to: $('[data-ft]', r).value, opts: $('[data-fopts]', r).value.split('\n').map(s => s.trim()).filter(Boolean) };
        const old = (p._fields || []).find(x => x.k === f.k) || {}; if (old.type === 'num' || $('[data-fnum]', r).checked) { f.type = 'num'; f.suffix = old.suffix || ''; }
        $$('[data-add]', r).forEach(a => { if (+a.value) p.price.add[`${f.k}=${a.dataset.add}`] = +a.value; });
        $$('[data-pct]', r).forEach(a => { if (+a.value) p.price.pct[`${f.k}=${a.dataset.pct}`] = +a.value; });
        return f; });
      if (g('pagefield')) p.pageField = g('pagefield').value || undefined;
      const srt = o => Object.entries(o || {}).filter(([, v]) => +v).map(([k, v]) => [k, +v]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
      const norm = x => JSON.stringify({ tiers: (x.tiers || []).filter(t => +t.q > 0).map(t => [+t.q, +t.p]), add: srt(x.add), pct: srt(x.pct), page: +x.page || 0, setup: +x.setup || 0 });
      if (norm(JSON.parse(before)) !== norm(p.price)) p.price_src = 'own';
    };
    draw();
  },
};
PB.editor = function (p, ps, edit) {
  p._fields = p.fields;
  const dis = edit ? '' : 'disabled', add = p.price?.add || {}, pct = p.price?.pct || {}, std = PCAT.CATALOG.find(x => x.key === p.key);
  const numFields = p.fields.filter(f => f.type === 'num');
  return `<div class="head"><div class="row" style="gap:10px"><span style="font-size:30px">${esc(p.icon)}</span><div><h2>${esc(p.name)}</h2><div class="sub">${esc(p.bn || '')}</div></div></div>
      <label class="row" style="gap:8px"><span class="switch"><input type="checkbox" data-p="on" ${p.on !== false ? 'checked' : ''} ${dis}><span></span></span><b>${p.on !== false ? 'Shown' : 'Hidden'}</b></label></div>
    <div class="form f4">${field('Name', `<input data-p="name" value="${esc(p.name)}" ${dis}>`)}${field('Bangla name', `<input data-p="bn" value="${esc(p.bn || '')}" ${dis}>`)}${field('Icon', `<input data-p="icon" value="${esc(p.icon)}" maxlength="4" ${dis}>`)}
      ${field('Group', `<input data-p="group" value="${esc(p.group)}" list="pcgroups" ${dis}>`)}${field('Production steps', `<select data-p="template" ${dis}>${ps.templates.map(t => opt(t.name, t.name, p.template)).join('')}</select>`)}
      ${field('Unit', `<input data-p="unit" value="${esc(p.unit)}" ${dis}>`)}${field('Quick quantities', `<input data-p="qtys" value="${esc((p.qtys || []).join(', '))}" ${dis}>`, '', 'shown as buttons')}
      ${field('Design default', `<select data-p="design" ${dis}>${opt('inhouse', 'Our designer', p.design)}${opt('customer', 'Customer gives design', p.design)}${opt('none', 'No design', p.design)}</select>`)}</div>
    <datalist id="pcgroups">${PCAT.GROUPS.map(g => `<option value="${esc(g)}">`).join('')}</datalist>
    <h3 class="mt">Price <small class="sub">দাম — অর্ডার / কোটেশনে নিজে বসে যায়, সেখানে বদলানোও যায়</small></h3>
    <div class="pc-src ${p.price_src === 'market' ? 'mk' : 'own'}">${p.price_src === 'market' ? '<b>Starting price (Bangladesh market estimate)</b> — change it to your own rates; then it becomes your price list.' : '<b>Your own price list</b>'}
      ${edit && std ? `<button class="btn xs ghost" data-act="std">↺ Use market estimate</button>` : ''}</div>
    <div class="pc-how">Unit price = (price for the quantity + per page × pages) × (1 ± % of the choices) ± ৳ of the choices + job charge ÷ quantity</div>
    <div class="pc-price"><div><div class="sub">Price per ${esc(p.unit)} by quantity (from this qty up)</div>
      ${(p.price?.tiers || []).map((t, i) => `<div class="row" data-tier style="gap:6px;margin-top:6px"><input type="number" min="0" data-tq value="${t.q}" placeholder="qty" style="width:90px" ${dis}><span>+ ${esc(p.unit)} →</span><span>৳</span><input type="number" min="0" step="any" data-tp value="${t.p || ''}" placeholder="price" style="width:100px" ${dis}>${edit ? `<button class="btn xs ghost" data-act="tier-" data-n="${i}">✕</button>` : ''}</div>`).join('')}
      ${edit ? `<button class="btn xs ghost mt" data-act="tier+">${ICON.plus} Quantity price</button>` : ''}</div>
      <div class="form f2">${field('Fixed job charge (৳)', `<input type="number" min="0" step="any" data-p="setup" value="${p.price?.setup || 0}" ${dis}>`, '', 'plate / design — shared over the quantity')}
      ${numFields.length ? field(`Price per page (৳)`, `<input type="number" min="0" step="any" data-p="page" value="${p.price?.page || 0}" ${dis}>`, '', `× ${esc(numFields[0].label.toLowerCase())}`) + `<input type="hidden" data-p="pagefield" value="${esc(p.pageField || numFields[0].k)}">` : ''}</div></div>
    <h3 class="mt">Choices <small class="sub">পছন্দ — এক লাইনে একটা · পাশে বাড়তি দাম (প্রতি ${esc(p.unit)})</small></h3>
    ${p.fields.map((f, i) => `<div class="pc-fld" data-fld><div class="form f4">${field('Name', `<input data-fl value="${esc(f.label)}" ${dis}>`)}${field('Bangla', `<input data-fb value="${esc(f.bn || '')}" ${dis}>`)}
        ${field('Goes to', `<select data-ft ${dis}>${[['size', 'Size'], ['paper', 'Paper / board'], ['colour', 'Colour'], ['sides', 'Side'], ['finishing', 'Finishing'], ['desc', 'Description']].map(([k, l]) => opt(k, l, f.to)).join('')}</select>`)}
        <div class="field">&nbsp;<div class="row" style="gap:4px"><label class="check"><input type="checkbox" data-fnum ${f.type === 'num' ? 'checked' : ''} ${dis}> number</label>${edit ? `<button class="btn xs ghost" data-act="up" data-n="${i}" title="Move up">↑</button><button class="btn xs ghost" data-act="field-" data-n="${i}" style="color:var(--danger)">✕</button>` : ''}</div></div></div>
      <input type="hidden" data-fk value="${esc(f.k)}">
      <div class="pc-opts"><textarea data-fopts rows="${Math.min(8, f.opts.length + 1)}" ${dis}>${esc(f.opts.join('\n'))}</textarea>
        <div>${f.type === 'num' ? '<div class="sub">price per page is set above</div>' : `<div class="row pc-add pc-addh"><span></span><span>± %</span><span>± ৳ per ${esc(p.unit.replace(/s$/, ''))}</span></div>` + f.opts.map(o => `<div class="row pc-add"><span>${esc(o)}</span><input type="number" step="any" data-pct="${esc(o)}" value="${pct[`${f.k}=${o}`] || ''}" placeholder="0" ${dis}><input type="number" step="any" data-add="${esc(o)}" value="${add[`${f.k}=${o}`] || ''}" placeholder="0" ${dis}></div>`).join('')}</div></div></div>`).join('')}
    ${edit ? `<div class="row mt" style="gap:8px"><button class="btn xs ghost" data-act="field+">${ICON.plus} Choice</button><span style="flex:1"></span><button class="btn xs ghost" data-act="del" style="color:var(--danger)">Remove product</button></div>` : ''}`;
};
