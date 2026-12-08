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
  async open({ ps, p, specs, qty, item, unit, price }) {
    const ok = await PC.confirm({ ps, p, specs, qty, item, unit, price });
    if (!ok) return null;
    return new Promise(res => {
      let done = false;
      const m = modal({ title: `🧮 Cost & price — ${p?.name || item?.product || 'job'}`, size: 'xwide pb-modal', body: '<div id="pcx"></div>' });
      const _c = m.close; m.close = () => { _c(); if (!done) res(null); }; $('.x', m.root).onclick = m.close;
      PC.render($('#pcx', m.el), { ps, p, specs, qty, item, unit, rates: ok.rates, price: ok.price, useLabel: 'Use this price', onUse: v => { done = true; _c(); res(v); } });
    });
  },

  /** step 1: show the prices this job will be worked out with — the user checks or changes them, then confirms */
  confirm({ ps, p, specs, qty, item, unit, price }) {
    const R = PC.rates(ps);
    const x = { ...PCOST.fromProduct(p, specs, qty, item), overhead_pct: R.overhead_pct, margin_pct: R.margin_pct };
    const used = PCOST.usedRates(x, R), u1 = (unit || p?.unit || 'pcs').replace(/s$/, '');
    const list = p ? PCAT.priceOf(p, specs || {}, qty) : 0, start = +price > 0 ? +price : list;
    return new Promise(res => {
      let done = false;
      const m = modal({ title: `Prices for this job — check & change`, size: 'wide', body: `
        <div class="sub">${esc(p?.name || item?.product || 'Job')} · ${qn(qty)} ${esc(unit || p?.unit || 'pcs')} — <span class="bn">এই দামগুলো দিয়ে হিসাব হবে। দরকার হলে বদলে নিন, তারপর Calculate চাপুন।</span></div>
        <div class="pc-ur mt">${used.map((u, i) => `<label><span>${esc(u.label)}${u.note ? `<small>${esc(u.note)}</small>` : ''}</span><input type="number" min="0" step="any" data-cr="${i}" value="${u.v}"><small>${esc(u.unit)}</small></label>`).join('') || '<div class="sub">This product has no rates to check.</div>'}
          <label class="pc-urs"><span>Profit on cost</span><input type="number" min="0" step="any" id="pccm" value="${R.margin_pct}"><small>%</small></label>
          <label class="pc-urs"><span>Selling price per ${esc(u1)} <small>${list > 0 ? `price list ${tk(list)} — ` : ''}leave empty to use cost + profit %</small></span><input type="number" min="0" step="any" id="pccp" value="${start > 0 ? start : ''}"><small>৳</small></label></div>
        ${can('settings', 'press.settings') ? `<label class="mt" style="display:flex;gap:8px;align-items:flex-start;flex-wrap:nowrap"><input type="checkbox" id="pccs" style="margin-top:4px;flex:0 0 auto"> <span>Also save the changed rates as my standard rates <small class="sub">(otherwise for this job only)</small></span></label>` : ''}
        <div class="row mt" style="justify-content:flex-end;gap:8px"><button class="btn ghost" id="pccx">Cancel</button><button class="btn green" id="pccok">${ICON.check} Calculate with these</button></div>` });
      const _c = m.close; m.close = () => { _c(); if (!done) res(null); }; $('.x', m.root).onclick = m.close;
      $('#pccx', m.el).onclick = m.close;
      $('#pccok', m.el).onclick = async () => {
        $$('[data-cr]', m.el).forEach(inp => PCOST.setRate(R, used[+inp.dataset.cr].path, inp.value));
        R.margin_pct = +$('#pccm', m.el).value || 0;
        if ($('#pccs', m.el)?.checked) { try { const rr = await PUT('/api/press/settings', { cost_rates: { ...R } }); ps.cost_rates = rr.cost_rates; PS = null; toast('Rates saved', 'Used for every cost calculation from now'); } catch (e) { toast('Could not save rates', e.message, 'err'); } }
        const pr = $('#pccp', m.el).value; done = true; _c(); res({ rates: R, price: pr === '' ? null : +pr });
      };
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
  render(el, { ps, p, specs, qty, item, unit, useLabel, onUse, rates, price }) {
    const R = rates || PC.rates(ps);
    let sell = +price > 0 ? +price : null;   // the agreed selling price (from the quotation / popup); null = cost + profit %
    const x = { ...PCOST.fromProduct(p, specs, qty, item), overhead_pct: R.overhead_pct, margin_pct: R.margin_pct };
    const u = unit || p?.unit || item?.unit || 'pcs', u1 = u.replace(/s$/, '');
    const list = p ? PCAT.priceOf(p, specs || {}, qty) : 0;
    const papers = Object.keys(R.paper_kg);
    x.parts.forEach(pt => { if (!papers.includes(pt.paper)) pt.paper = 'Other'; });
    const GSM = { 'Offset': [60, 70, 80, 100], 'Art paper': [100, 115, 130, 150, 170], 'Art card': [200, 250, 300, 350], 'Matt paper': [130, 150, 170], 'Bond': [70, 80, 100], 'Duplex board': [250, 300, 350, 400], 'Grey board': [800, 1200, 1500], 'Newsprint': [45, 48] };
    const PRESET = { Cover: { name: 'Cover', paper: 'Art card', gsm: 300, cf: 4, lam: 'Matt', lam_sides: 1 }, 'Back board': { name: 'Back board', paper: 'Grey board', gsm: 1200, cf: 0 }, 'Insert page': { name: 'Insert page', paper: 'Art paper', gsm: 130, cf: 4 }, 'Sticker / label': { name: 'Sticker / label', paper: 'Sticker paper', gsm: 80, cf: 4 } };
    const simple = /^M[789]$/.test(x.model || '');
    const DL = { carton: ['Length', 'Width', 'Height'], 'nonwoven-bag': ['Width', 'Height', 'Gusset'], 'gift-box': ['Length', 'Width', 'Height'] }[x.kind];
    el.innerHTML = `<div class="pc-wrap"><div class="pc-in">
      <div class="pc-top"><span class="pc-model">${esc(x.model || 'M1')} · ${esc(PCOST.MODELS[x.model || 'M1'])}</span><span class="sub small">${x.model === 'M2' ? 'shares a sheet with other jobs' : x.model === 'M7' ? 'material by area / weight' : x.model === 'M8' ? 'bought item + printing' : x.model === 'M9' ? 'service rate' : 'printed on sheets'}</span>
        <button type="button" class="btn sm ghost" id="pcrbtn">⚙️ Rates</button></div>
      ${x.notes.length ? `<div class="note">${x.notes.map(esc).join('<br>')}</div>` : ''}
      <div class="pc-sec"><h4>1. Quantity <small>পরিমাণ</small></h4><div class="form f4">${field(`How many ${esc(u)}`, `<input type="number" min="1" data-q value="${x.qty || ''}">`)}</div></div>
      ${simple ? `<div class="pc-sec"><h4>2. The job <small>কাজের বিবরণ</small></h4>
        ${DL ? `<div class="pc-sb"><label>Size (in) <small>${DL.join(' × ')}</small></label><div class="pc-wh">${['L', 'W', 'H'].map((k, i) => `<input class="inp" type="number" step="any" min="0" data-dim="${k}" value="${x.dims[k] || ''}" placeholder="${DL[i]}">`).join('<span>×</span>')}</div></div>` : ''}
        <div class="form f2 mt">${(p?.fields || []).filter(f => !(DL && f.k === 'size')).map(f => field(esc(f.label), `<select class="inp" data-spec="${esc(f.k)}">${f.opts.map(o => opt(o, o, x.specs[f.k])).join('')}</select>`)).join('')}</div>
        ${x.kind === 'die-cutting' ? '' : ''}</div>` : `
      <div class="pc-sec"><h4>2. Paper & printing — part by part <small>প্রতিটা অংশের কাগজ, সাইজ, কাটিং</small></h4><div id="pcparts"></div>
        <div class="pb-chips mt"><span class="sub">Add a part:</span>${Object.keys(PRESET).map(k => `<button type="button" class="chip ghost" data-addpart="${esc(k)}">+ ${esc(k)}</button>`).join('')}</div></div>
      <div class="pc-sec"><h4>3. Finishing & extras <small>কাটিং, বাঁধাই — চাপ দিয়ে চালু / বন্ধ</small></h4>
        <div class="pb-chips">${PC.FIN.map(([k, l]) => `<button type="button" class="chip ${x.fin.includes(k) ? 'on' : ''}" data-fin="${k}">${l}</button>`).join('')}</div>
        <div class="pb-chips mt">${Object.keys(R.per_unit).map(k => `<button type="button" class="chip ${x.units.includes(k) ? 'on' : ''}" data-unit="${esc(k)}">${esc(k)} <small>৳${R.per_unit[k]}</small></button>`).join('')}</div>
        <div class="form f4 mt">${field('Design charge (৳, once)', `<input type="number" min="0" data-x="design" value="">`)}${field('Transport / other (৳)', `<input type="number" min="0" data-x="other" value="">`)}${field('What is "other"?', `<input data-x="other_note" placeholder="e.g. delivery van">`, 'span2')}</div></div>`}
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
        ${+pt.cb > 0 && !pt.gang ? `<div class="pc-step"><span class="pc-n">↻</span><div class="pc-sb"><label>Printing both sides <small>দুই পাশ কীভাবে ছাপা</small></label>
          <select class="inp" data-pk="work">${opt('auto', 'Auto — the cheaper way', pt.work || 'auto')}${opt('sheetwise', 'Sheetwise — separate plates for the back', pt.work)}${opt('turn', 'Work-and-turn — front + back on one plate', pt.work)}</select></div></div>` : ''}
        <label class="pc-gang"><input type="checkbox" data-pk="gang" ${pt.gang ? 'checked' : ''}> <span><b>Gang printing</b> — shares the sheet & plates with other jobs, pays only for its places <small>(কার্ড, ট্যাগ, স্টিকারে সাধারণ)</small></span></label>
        <details class="pc-more" ${pt.spu > 1 || pt.mode === 'pages' || pt.forms > 1 ? 'open' : ''}><summary>Pages & designs — ${pt.spu} sheet${pt.spu > 1 ? 's' : ''} in one ${esc(u1)}, ${pt.mode === 'pages' ? 'every page different' : pt.forms > 1 ? `${pt.forms} designs` : 'same design'}</summary><div class="form f4">
          ${field(`Sheets in one ${esc(u1)}`, `<input class="inp" type="number" min="1" data-pk="spu" value="${pt.spu}">`, '', 'pages ÷ 2 if both sides printed')}
          ${field('Pages are…', `<select class="inp" data-pk="mode">${opt('same', 'Same design repeated', pt.mode)}${opt('pages', 'Every page different', pt.mode)}</select>`, '', 'calendar / dated diary / book = different')}
          ${pt.mode === 'pages' ? '' : field('Different designs', `<input class="inp" type="number" min="1" data-pk="forms" value="${pt.forms}">`, '', 'each needs its own plates')}</div></details>
      </div><div class="pc-dia" data-dia="${i}"></div></div></div>`;
    const drawParts = () => { const b = $('#pcparts', el); if (b) b.innerHTML = x.parts.map(partHTML).join(''); };
    const out = () => {
      const fa = document.activeElement, fkey = fa && el.contains(fa) ? (fa.id ? '#' + fa.id : fa.dataset.urp != null ? `[data-urp="${fa.dataset.urp}"]` : null) : null, fpos = fkey && fa.selectionStart;
      const r = PCOST.calc(x, R); last = r;
      const used = PCOST.usedRates(x, R);
      r.parts.forEach((rp, i) => {
        const d = $(`[data-dia="${i}"]`, el); if (!d) return;
        const S = rp.sheet;
        d.innerHTML = S ? `${PC.svg(S)}<div class="pc-cnt"><div class="pc-ups"><b>${S.ups}</b> pieces from one ${esc(S.name)} sheet <small>(${S.w} × ${S.h} in)</small></div>
          ${S.gang ? `<div class="pc-tag">Gang: your job takes ${S.gang.slots} of the ${S.gang.of} places · ${qn(S.run)}-sheet shared run</div>` : `${qn(S.sheets)} sheets${S.from ? ` = ${qn(Math.ceil(S.sheets / S.cut))} ${esc(S.from)} cut ÷ ${S.cut}` : ''} · ${r2(S.sheets / 500)} ream<br>${S.forms > 1 ? `${S.forms} designs · ` : ''}${S.plates} plate${S.plates === 1 ? '' : 's'}`}
          ${S.work === 'turn' ? `<div class="pc-tag ok">Work-and-turn: front + back on one plate — half the plates${S.alt && S.alt.saving > 0 ? `, ${tk(S.alt.saving)} cheaper than sheetwise` : ''}</div>` : S.alt && S.alt.saving < 0 ? `<div class="pc-tag">Work-and-turn would save ${tk(-S.alt.saving)} — choose it above</div>` : ''}
          <div class="pc-pp2 ${/not in your/.test(S.paper_how) ? 'warn' : ''}">Paper ৳${S.paper_each} a sheet — ${esc(S.paper_how)}${/not in your/.test(S.paper_how) ? ` <button type="button" class="chip" data-addpaper="${i}">+ Add to price list</button>` : ''}</div>${rp.options.length > 1 ? `<div class="pc-alt">${rp.options.sort((a, b) => a.cost - b.cost).slice(0, 4).map(o => `<button type="button" class="chip ${o.name === rp.sheet.name ? 'on' : ''}" data-psheet="${i}" data-v="${esc(o.name)}">${esc(o.name)} <small>${o.ups} up · ${tk(o.cost)}</small></button>`).join('')}</div>` : ''}</div>`
          : `<div class="pc-cnt sub">Enter the size to see how it is cut from the sheet</div>`;
      });
      const groups = [...new Set(r.lines.map(l => l.g))], loss = list > 0 && list < r.cost_unit;
      const q0 = +x.qty || 0, qs = [...new Set([...(p?.qtys || []), q0].filter(q => q > 0))].sort((a, b) => a - b), at = qs.indexOf(q0);
      const ladder = q0 ? PCOST.ladder(x, R, (qs.length >= 3 ? qs.slice(Math.max(0, Math.min(at - 1, qs.length - 4)), Math.max(0, Math.min(at - 1, qs.length - 4)) + 4) : [q0, q0 * 2, q0 * 5])) : [];
      const alone = x.parts?.some(pt => pt.gang) ? PCOST.calc({ ...x, parts: x.parts.map(pt => ({ ...pt, gang: false })) }, R) : null;
      const eff = sell != null ? sell : r.price_unit, effProfit = r2((eff - r.cost_unit) * (+x.qty || 0)), effPct = r.cost_unit > 0 ? Math.round((eff / r.cost_unit - 1) * 100) : 0;
      $('#pcmini', el).innerHTML = `<div><small>Cost per ${esc(u1)}</small><b>${tk(r.cost_unit)}</b></div><div class="sell"><small>Sell at</small><b>${tk(eff)}</b></div><button type="button" class="btn sm" id="pcsee">See ↓</button>`;
      $('#pcsee', el).onclick = () => $('#pcout', el).scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#pcout', el).innerHTML = `<div class="pc-card">
        ${r.warn.length ? `<div class="note">${r.warn.map(esc).join('<br>')}</div>` : ''}
        <div class="pc-big"><div><small>Cost per ${esc(u1)}</small><b>${tk(r.cost_unit)}</b><span>total cost ${tk(r.cost)}</span></div>
          <div class="sell ${eff < r.cost_unit ? 'bad' : ''}"><small>Selling price per ${esc(u1)} <span class="sub">— change it here</span></small>
            <div class="pc-sellin"><span>৳</span><input type="number" min="0" step="any" id="pcsell" value="${eff ? r2(eff) : ''}"></div>
            <span>${tk(r2(eff * (+x.qty || 0)))} · profit ${tk(effProfit)} (${effPct}%)</span></div></div>
        ${sell != null ? `<div class="pc-list">Your price ${tk(sell)} is used. Cost + ${x.margin_pct}% would be ${tk(r.price_unit)} — <button type="button" class="chip" id="pcauto">use ${tk(r.price_unit)}</button></div>` : ''}
        <div class="pc-margin"><span>Profit</span>${[10, 15, 20, 25, 30, 40].map(v => `<button type="button" class="chip ${sell == null && +x.margin_pct === v ? 'on' : ''}" data-mg="${v}">${v}%</button>`).join('')}<input type="number" min="0" step="any" id="pcmg" value="${x.margin_pct}" title="profit %">%</div>
        <details class="pc-used" ${PC._usedOpen === false ? '' : 'open'}><summary>Rates used in this job <small>এই কাজে যে দামগুলো ধরা হয়েছে — এখানেই বদলান</small></summary>
          <div class="pc-ur">${used.map((u, i) => `<label><span>${esc(u.label)}${u.note ? `<small>${esc(u.note)}</small>` : ''}</span><input type="number" min="0" step="any" data-urp="${i}" value="${u.v}"><small>${esc(u.unit)}</small></label>`).join('')}</div>
          ${can('settings', 'press.settings') ? `<div class="row mt" style="gap:8px;align-items:center"><button type="button" class="btn sm ghost" id="pcusave">${ICON.check} Save these as my standard rates</button><span class="sub small">otherwise the change is for this job only</span></div>` : ''}</details>
        <div class="pc-lines">
          <div class="pc-sh once">① One-time — the same for 100 or 10,000 <small>একবারের খরচ</small><b>${tk(r.once)}</b></div>
          ${r.lines.filter(l => l.once).map(l => `<div class="pc-l"><span>${esc(l.label)}</span><span>${tk(l.v)}</span></div>`).join('') || '<div class="pc-l sub"><span>none</span><span></span></div>'}
          <div class="pc-sh">② Grows with the quantity <small>পরিমাণ অনুযায়ী</small><b>${tk(r.variable)}</b></div>
          ${groups.map(g => { const ls = r.lines.filter(l => l.g === g && !l.once); return ls.length ? `<div class="pc-g"><b>${esc(g)}</b><b>${tk(ls.reduce((s, l) => s + l.v, 0))}</b></div>${ls.map(l => `<div class="pc-l"><span>${esc(l.label)}</span><span>${tk(l.v)}</span></div>`).join('')}` : ''; }).join('')}
          <div class="pc-g"><span>Overhead <input type="number" min="0" step="any" id="pcoh" value="${x.overhead_pct}" style="width:56px">% <small>(rent, salary, power)</small></span><b>${tk(r.overhead)}</b></div>
          <div class="pc-g t"><span>Total cost</span><b>${tk(r.cost)}</b></div></div>
        ${ladder.length > 1 ? `<div class="pc-lad"><div class="pc-sh">More pieces, lower price each <small>বেশি নিলে প্রতি পিস কম — একবারের খরচ ভাগ হয়ে যায়</small></div>
          <table><tr><th>Quantity</th><th class="n">Cost / ${esc(u1)}</th><th class="n">Sell / ${esc(u1)}</th><th class="n">Total</th></tr>${ladder.map(l => `<tr class="${l.qty === +x.qty ? 'on' : ''}" data-lq="${l.qty}"><td>${qn(l.qty)}</td><td class="n">${tk(l.cost_unit)}</td><td class="n"><b>${tk(l.price_unit)}</b></td><td class="n">${tk(l.total)}</td></tr>`).join('')}</table></div>` : ''}
        ${alone ? `<div class="pc-list">Printed alone (own plates, not ganged): cost ${tk(alone.cost_unit)} / ${esc(u1)}, sell ${tk(alone.price_unit)}</div>` : ''}
        ${list > 0 ? `<div class="pc-list ${loss ? 'bad' : ''}">Price list says <b>${tk(list)}</b> per ${esc(u1)} — ${loss ? `<b>below cost by ${tk(r.cost_unit - list)}</b>. Check the price or the job.` : `profit ${tk(list - r.cost_unit)} per ${esc(u1)} (${Math.round((list / r.cost_unit - 1) * 100)}%)`}</div>` : ''}
        <div class="pc-acts">${onUse ? `<button class="btn green big" id="pcuse" ${eff > 0 ? '' : 'disabled'}>${ICON.check} ${esc(useLabel)} ${tk(eff)}</button>` : ''}
          ${!onUse && p ? `<button class="btn big" id="pcquote" ${eff > 0 ? '' : 'disabled'}>${ICON.doc} Make quotation at ${tk(eff)}</button>` : ''}
          <button class="btn ghost" id="pcprint">${ICON.print} Print cost sheet</button></div></div>`;
      $('#pcmg', el).oninput = e => { x.margin_pct = +e.target.value || 0; sell = null; out(); };
      $('#pcsell', el).oninput = e => { sell = e.target.value === '' ? null : +e.target.value; out(); };
      if ($('#pcauto', el)) $('#pcauto', el).onclick = () => { sell = null; out(); };
      $('.pc-used', el).ontoggle = e => { PC._usedOpen = e.target.open; };
      $$('[data-urp]', el).forEach(inp => inp.oninput = () => {
        // keep the sheet that was chosen, so changing its price does not jump to another sheet under the cursor
        let locked = false; x.parts.forEach((pt, i) => { const S = last.parts[i]?.sheet; if (S && !pt.sheet && !+pt.sheet_w) { pt.sheet = S.name; locked = true; } });
        PCOST.setRate(R, used[+inp.dataset.urp].path, inp.value); if (locked) drawParts(); out();
      });
      if ($('#pcusave', el)) $('#pcusave', el).onclick = () => busy($('#pcusave', el), async () => { const rr = await PUT('/api/press/settings', { cost_rates: { ...R } }); ps.cost_rates = rr.cost_rates; PS = null; toast('Rates saved', 'Used for every cost calculation from now'); });
      if (fkey) { const f = $(fkey, el); if (f) { f.focus(); try { f.setSelectionRange(fpos, fpos); } catch { /* number inputs */ } } }
      $('#pcoh', el).onchange = e => { x.overhead_pct = +e.target.value || 0; out(); };
      if ($('#pcuse', el)) $('#pcuse', el).onclick = () => onUse({ price: r2(eff), est_cost: PC.est(r), cost: r.cost });
      if ($('#pcquote', el)) $('#pcquote', el).onclick = () => {
        const it = { ...PB.itemFrom(p, specs || PCAT.defaults(p), x.qty), unit_price: r2(eff), est_cost: PC.est(r) };
        App.pages['press-quotes'].prefill = { customer: null, items: [it] }; App.go('press-quotes/new');
      };
      $('#pcprint', el).onclick = () => printHTML(PC.sheet(p, item, x, r, u1), { size: 'A4' });
      $$('[data-mg]', el).forEach(b => b.onclick = () => { x.margin_pct = +b.dataset.mg; sell = null; out(); });
      $$('[data-lq]', el).forEach(b => b.onclick = () => { x.qty = +b.dataset.lq; $('[data-q]', el).value = x.qty; out(); });
    };
    const NUM = ['w', 'h', 'gsm', 'spu', 'forms', 'cf', 'cb', 'lam_sides', 'sheet_w', 'sheet_h'];
    el.addEventListener('input', e => {
      const t = e.target, pi = t.closest('[data-pi]');
      if (t.matches('[data-q]')) { x.qty = +t.value || 0; out(); return; }
      if (t.dataset.dim) { x.dims[t.dataset.dim] = +t.value || ''; out(); return; }
      if (t.dataset.x) { x[t.dataset.x] = t.dataset.x === 'other_note' ? t.value : +t.value || 0; out(); return; }
      if (pi && t.dataset.bx) { const pt = x.parts[+pi.dataset.pi]; pt.box[t.dataset.bx] = +t.value || ''; const d = PCOST.dieSize(pt.box.L, pt.box.W, pt.box.H, pt.box.style); if (d) { pt.w = d.w; pt.h = d.h; $('[data-pk="w"]', pi).value = d.w; $('[data-pk="h"]', pi).value = d.h; } out(); return; }
      if (pi && t.dataset.pk === 'gang') { x.parts[+pi.dataset.pi].gang = t.checked; out(); return; }
      if (pi && t.dataset.pk && t.tagName === 'INPUT') { const pt = x.parts[+pi.dataset.pi]; pt[t.dataset.pk] = NUM.includes(t.dataset.pk) ? +t.value || 0 : t.value; if (t.dataset.pk === 'gsm') $$('[data-gsm]', pi).forEach(b => b.classList.toggle('on', +b.dataset.gsm === pt.gsm)); out(); }
    });
    el.addEventListener('change', e => {
      const t = e.target, pi = t.closest('[data-pi]');
      if (t.dataset.spec) { x.specs[t.dataset.spec] = t.value; out(); return; }
      if (pi && t.dataset.pk && t.tagName === 'SELECT') {
        const pt = x.parts[+pi.dataset.pi], k = t.dataset.pk;
        if (k === 'sheet') { if (t.value === '__c') { pt.sheet = '__c'; pt.sheet_w = pt.sheet_w || 20; pt.sheet_h = pt.sheet_h || 30; } else { pt.sheet = t.value; pt.sheet_w = ''; pt.sheet_h = ''; } drawParts(); out(); return; }
        pt[k] = NUM.includes(k) ? +t.value || 0 : t.value;
        if (k === 'paper') { const g = GSM[pt.paper]; if (g && !g.includes(+pt.gsm)) pt.gsm = g[Math.floor(g.length / 2)]; drawParts(); }
        if (k === 'mode' || k === 'cb' || k === 'work') drawParts();
        out();
      }
    });
    el.addEventListener('click', e => {
      const f = e.target.closest('[data-fin],[data-unit]'), g = e.target.closest('[data-gsm]'), ps2 = e.target.closest('[data-psheet]'), ap = e.target.closest('[data-addpart]'), rm = e.target.closest('[data-rmpart]');
      const bs = e.target.closest('[data-bstyle]'), apx = e.target.closest('[data-addpaper]');
      if (bs) { const pt = x.parts[+bs.closest('[data-pi]').dataset.pi]; pt.box.style = bs.dataset.bstyle; const d = PCOST.dieSize(pt.box.L, pt.box.W, pt.box.H, pt.box.style); if (d) { pt.w = d.w; pt.h = d.h; } drawParts(); out(); return; }
      if (apx) { const rp = last.parts[+apx.dataset.addpaper], pt = x.parts[+apx.dataset.addpaper]; PC.drawer(ps, R, out); PC.addPaperRow(pt.paper, pt.gsm, rp.sheet); return; }
      if (e.target.closest('#pcrbtn')) { PC.drawer(ps, R, out); return; }
      if (f) { f.classList.toggle('on'); x.fin = $$('[data-fin].on', el).map(b => b.dataset.fin); x.units = $$('[data-unit].on', el).map(b => b.dataset.unit); out(); }
      if (g) { const pt = x.parts[+g.closest('[data-pi]').dataset.pi]; pt.gsm = +g.dataset.gsm; drawParts(); out(); }
      if (ps2) { const pt = x.parts[+ps2.dataset.psheet]; pt.sheet = ps2.dataset.v; pt.sheet_w = ''; pt.sheet_h = ''; drawParts(); out(); }
      if (ap) { const b0 = x.parts[0] || {}; x.parts.push(PCOST.mkPart({ w: b0.w, h: b0.h, ...PRESET[ap.dataset.addpart] })); drawParts(); out(); }
      if (rm) { x.parts.splice(+rm.dataset.rmpart, 1); drawParts(); out(); }
    });
    if (!simple) drawParts();
    out();
  },

  /** rates in a side panel, open over any screen */
  drawer(ps, R, changed) {
    let d = $('#pcdrawer');
    if (!d) {
      d = document.createElement('div'); d.id = 'pcdrawer'; d.className = 'pc-drawer';
      d.innerHTML = `<div class="pc-dback"></div><aside><div class="pc-dh"><b>⚙️ My rates <small>রেট — একবার বসান, সব হিসাবে লাগে</small></b><button type="button" class="btn sm ghost" data-dclose>✕</button></div><div class="pc-db" id="pcrates"></div></aside>`;
      document.body.appendChild(d);
      const close = () => d.classList.remove('open');
      d.addEventListener('click', e => { if (e.target.closest('[data-dclose]') || e.target.classList.contains('pc-dback')) close(); });
    }
    PC.ratesEditor($('#pcrates', d), ps, R, changed);
    requestAnimationFrame(() => d.classList.add('open'));
  },

  /** the business's own rates, saved for everyone */
  ratesEditor(el, ps, R, changed) {
    PC._re = { el, ps, R, changed };
    const edit = can('settings', 'press.settings'), dis = edit ? '' : 'disabled';
    const grid = (title, key, unit, note = '') => `<div class="pc-rg"><b>${title}</b>${note ? `<div class="sub">${note}</div>` : ''}${Object.entries(R[key]).map(([k, v]) => `<label><span>${esc((key === 'per_1000_sheets' ? (PC.FIN.find(f => f[0] === k) || [])[1] : key === 'per_job' ? { die_making: 'Die making', foil_block: 'Foil / emboss block' }[k] : '') || k)}</span><input type="number" min="0" step="any" data-rk="${key}" data-rn="${esc(k)}" value="${v}" ${dis}><small>${unit}</small></label>`).join('')}</div>`;
    const sname = (w, h) => (R.sheets.find(s => (s.w === +w && s.h === +h) || (s.w === +h && s.h === +w)) || {}).name || `${w} × ${h}`;
    const papers = Object.keys(R.paper_kg);
    const rows = (R.paper_sheets || []).map((r, i) => ({ r, i })).sort((a, b) => a.r.paper.localeCompare(b.r.paper) || a.r.gsm - b.r.gsm);
    const pv = [100, 1000, 1200, 2300, 5100].map(n => `${qn(n)} → ${qn(PCOST.charged(n, R))}`).join(' · ');
    el.innerHTML = `<div class="pb-chips pc-jump">${[['pcj-paper', '📄 Paper'], ['pcj-print', '🖨️ Printing'], ['pcj-sheet', '📐 Sheets'], ['pcj-plate', '🔩 Plates & finishing'], ['pcj-area', '📦 Carton, bags, boxes'], ['pcj-item', '☕ Items & services']].map(([id, l]) => `<button type="button" class="chip ghost" data-jump="${id}">${l}</button>`).join('')}</div>
      <div class="pc-rsec" id="pcj-paper"><h5>📄 Paper price list <small>কাগজের দাম — কোন কাগজ, কত GSM, কোন সাইজের ১টা শিট কত টাকা</small></h5>
        <div class="sub">Price of <b>one sheet</b> (a ream = 500 sheets — type either). A Demy sheet is cut from Double demy (÷ 2) and ½ Demy ÷ 4, so a Double demy price is enough for those. Paper that is not here is worked out by weight (৳ / kg below) and marked.</div>
        <div class="pc-ptab"><div class="pc-ptr h"><span>Paper</span><span>GSM</span><span>Sheet size</span><span>৳ / sheet</span><span>৳ / ream</span><span></span></div>
        ${rows.map(({ r, i }) => `<div class="pc-ptr" data-pr="${i}"><select data-pc="paper" ${dis}>${papers.map(k => opt(k, k, r.paper)).join('')}</select><input type="number" min="1" data-pc="gsm" value="${r.gsm}" ${dis}>
          <select data-pc="sheet" ${dis}>${R.sheets.map(s => opt(`${s.w}x${s.h}`, /\d\s*×/.test(s.name) ? s.name : `${s.name} ${s.w}×${s.h}`, `${r.w}x${r.h}`)).join('')}${R.sheets.some(s => (s.w === r.w && s.h === r.h)) ? '' : `<option value="${r.w}x${r.h}" selected>${r.w}×${r.h}</option>`}</select>
          <input type="number" min="0" step="any" data-pc="price" value="${r.price}" ${dis}><input type="number" min="0" step="any" data-pc="ream" value="${r2(r.price * 500)}" ${dis}>${edit ? `<button type="button" class="btn xs ghost" data-prx="${i}" title="Remove">✕</button>` : '<span></span>'}</div>`).join('')}</div>
        ${edit ? `<button type="button" class="btn xs ghost mt" id="pcpadd">+ Add a paper</button>` : ''}</div>
      <div class="pc-rsec" id="pcj-print"><h5>🖨️ Printing <small>ছাপার রেট ও রাউন্ড ফিগার</small></h5>
        <div class="note small"><div>Plates, die, foil block and design are counted <b>once</b> a job — 100 or 10,000 pieces. Printing is charged per plate: never less than the minimum, then in round blocks.<br>Now: <b id="pcpv">${pv}</b></div></div><div class="pc-rg wide">
        <label><span>Smallest run charged, a plate <small>১০০ ছাপলেও এতগুলোর টাকা</small></span><input type="number" min="0" step="1" data-rs="print_min" value="${R.print_min}" ${dis}><small>imp.</small></label>
        <label><span>Printing per 1,000 impressions, per plate (colour)</span><input type="number" min="0" step="any" data-rs="print_per_1000" value="${R.print_per_1000}" ${dis}><small>৳</small></label>
        <label><span>After that, round up to every <small>১,২০০ → ২,০০০ (১,০০০ হলে)</small></span><select data-rs="print_round" ${dis}>${[[0, 'No rounding'], [100, '100'], [250, '250'], [500, '500'], [1000, '1,000'], [2000, '2,000']].map(([v, l]) => opt(v, l, +R.print_round)).join('')}</select><small>sheets</small></label>
        <label><span>Smallest charge for one plate run (optional)</span><input type="number" min="0" step="any" data-rs="min_per_plate" value="${R.min_per_plate}" ${dis}><small>৳</small></label>
        <label><span>Gang printing: sheets in one shared run</span><input type="number" min="1" step="1" data-rs="gang_run" value="${R.gang_run}" ${dis}><small>sheets</small></label>
        <label><span>Make-ready sheets a plate</span><input type="number" min="0" step="any" data-rs="make_ready" value="${R.make_ready}" ${dis}><small>sheets</small></label>
        <label><span>Extra sheets for spoilage</span><input type="number" min="0" step="any" data-rs="wastage_pct" value="${R.wastage_pct}" ${dis}><small>%</small></label>
        <label><span>Bleed added to the size</span><input type="number" min="0" step="any" data-rs="bleed" value="${R.bleed}" ${dis}><small>in</small></label>
        <label><span>Gripper (unprinted edge)</span><input type="number" min="0" step="any" data-rs="gripper" value="${R.gripper}" ${dis}><small>in</small></label>
        <label><span>Overhead (rent, salary, power)</span><input type="number" min="0" step="any" data-rs="overhead_pct" value="${R.overhead_pct}" ${dis}><small>%</small></label>
        <label><span>Usual profit</span><input type="number" min="0" step="any" data-rs="margin_pct" value="${R.margin_pct}" ${dis}><small>%</small></label></div></div>
      <div class="pc-rsec" id="pcj-sheet"><h5>📐 Printing sheet sizes <small>শিটের সাইজ, প্লেট, কোন বড় শিট কেটে</small></h5>
        <div class="pc-ptab"><div class="pc-ptr s h"><span>Name</span><span>W in</span><span>H in</span><span>Plate</span><span>Cut from</span><span>÷</span><span></span></div>
        ${R.sheets.map((s, i) => `<div class="pc-ptr s" data-sr="${i}"><input data-sc="name" value="${esc(s.name)}" ${dis}><input type="number" min="1" step="any" data-sc="w" value="${s.w}" ${dis}><input type="number" min="1" step="any" data-sc="h" value="${s.h}" ${dis}>
          <select data-sc="plate" ${dis}>${Object.keys(R.plate).map(k => opt(k, k, s.plate)).join('')}</select><select data-sc="from" ${dis}><option value="">— bought as is</option>${R.sheets.filter(o => o.name !== s.name).map(o => opt(o.name, o.name, s.from || '')).join('')}</select>
          <input type="number" min="0" step="1" data-sc="cut" value="${s.cut || ''}" ${dis}>${edit ? `<button type="button" class="btn xs ghost" data-srx="${i}">✕</button>` : '<span></span>'}</div>`).join('')}</div>
        ${edit ? `<button type="button" class="btn xs ghost mt" id="pcsadd">+ Add a sheet size</button>` : ''}</div>
      <div class="pc-rates-g" id="pcj-plate">${grid('CTP plates (once a job)', 'plate', '৳ each')}${grid('Lamination', 'lam_sqft', '৳ / sq ft')}
        ${grid('Finishing', 'per_1000_sheets', '৳ / 1,000')}${grid('Binding & extras', 'per_unit', '৳ each')}${grid('One-time (once a job)', 'per_job', '৳ a job')}
        ${grid('Paper by weight (fallback)', 'paper_kg', '৳ / kg', 'only for paper not in the price list')}</div>
      <div class="pc-rsec" id="pcj-area"><h5>📦 Carton, non-woven bag, rigid box <small>বর্গফুট / কেজি ধরে</small></h5><div class="pc-rates-g">${grid('Corrugated board', 'board_sqm', '৳ / m²')}${grid('Bags, boxes, screen & flexo', 'area_rates', '৳')}</div></div>
      <div class="pc-rsec" id="pcj-item"><h5>☕ Items & counter services <small>মগ, আইডি কার্ড, স্ট্যাম্প, ল্যামিনেশন, বাঁধাই</small></h5><div class="pc-rates-g">${grid('Blank items (buying price)', 'items_blank', '৳ each')}${grid('Item printing & extras', 'item_rates', '৳')}${grid('Lamination (counter)', 'lam_sheet', '৳ a sheet')}${grid('Binding & services', 'svc_rates', '৳')}</div></div>
      <div class="sub mt">CTP plate prices start from your CTP plate rates.</div>
      ${edit ? `<div class="row mt" style="gap:8px"><button class="btn sm" id="pcrsave">${ICON.check} Save my rates</button><button class="btn sm ghost" id="pcrreset">Back to standard rates</button></div>` : ''}`;
    const redraw = () => { PC.ratesEditor(el, ps, R, changed); changed(); };
    el.oninput = e => {
      const t = e.target;
      if (t.dataset.rs === 'print_min') setTimeout(() => { const b = $('#pcpv', el); if (b) b.textContent = [100, 1000, 1200, 2300, 5100].map(n => `${qn(n)} → ${qn(PCOST.charged(n, R))}`).join(' · '); });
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
      if (t.dataset.rs && t.tagName === 'SELECT') { R[t.dataset.rs] = +t.value || 0; const b = $('#pcpv', el); if (b) b.textContent = [100, 1000, 1200, 2300, 5100].map(n => `${qn(n)} → ${qn(PCOST.charged(n, R))}`).join(' · '); }
      const pr = t.closest('[data-pr]');
      if (pr && t.tagName === 'SELECT') { const r = R.paper_sheets[+pr.dataset.pr]; if (t.dataset.pc === 'paper') r.paper = t.value; if (t.dataset.pc === 'sheet') { const [w, h] = t.value.split('x').map(Number); r.w = w; r.h = h; } }
      const sr = t.closest('[data-sr]');
      if (sr && t.tagName === 'SELECT') { const s = R.sheets[+sr.dataset.sr]; s[t.dataset.sc] = t.value; if (t.dataset.sc === 'from' && !t.value) delete s.cut; }
      if (t.tagName === 'SELECT') changed();
    };
    el.onclick = e => {
      const px = e.target.closest('[data-prx]'), sx = e.target.closest('[data-srx]'), jp = e.target.closest('[data-jump]');
      if (jp) { $('#' + jp.dataset.jump, el)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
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
      const ok = await PC.confirm({ ps, p: pp, specs: it.specs, qty: it.qty, item: it, unit: it.unit, price: it.unit_price });
      if (!ok) { App.refresh(); return; }
      PC.render($('#pcmain', v), { ps, p: pp, specs: it.specs, qty: it.qty, item: it, unit: it.unit, rates: ok.rates, price: ok.price });
    });
  },
};

/* ---------- Press tools → Cost rates: the same rates, on their own page ---------- */
App.pages['press-rates'] = {
  title: 'Cost Rates',
  async render(v) {
    const ps = await pressSet(), R = PC.rates(ps);
    v.innerHTML = `${helpTip('press-rates', '<b>কস্ট রেট:</b> কাগজের দাম (শিট ধরে), প্লেট, ছাপার রেট ও রাউন্ড ফিগার, ফিনিশিং, বাঁধাই, কার্টন / ব্যাগ / মগ / আইডি কার্ডের রেট — এখানে একবার বসালে সব খরচ আর কোটেশনে লাগে। প্লেট, ডাই, ফয়েল ব্লক, ডিজাইন একটা কাজে একবারই ধরা হয়।')}
      <div class="panel"><div id="pcrates"></div></div>`;
    PC.ratesEditor($('#pcrates', v), ps, R, () => {});
  },
};
