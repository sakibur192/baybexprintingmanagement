/* VAT (মূসক): settings page, how VAT shows on invoices, and live totals in invoice forms.
   The arithmetic itself is in vatcalc.js — shared with the server, so a preview always equals the saved invoice. */
'use strict';
const vatSet = () => VAT.normalize(App.meta?.settings?.vat);
const vatOn = () => !!App.meta?.settings?.vat?.enabled;
const vatCfg = sec => VAT.forSection(App.meta?.settings?.vat, sec);
const pctTxt = n => (Math.round((+n || 0) * 1000) / 1000) + '%';

/* ---------- on a printed / on-screen invoice ---------- */
/** how this invoice shows VAT (follows Settings → VAT → Invoice display) */
function vatView(inv) {
  const v = vatSet(), d = v.display;
  const has = !!inv.vat_method && inv.vat_method !== 'turnover';
  if (!has) return { on: false, d, meta: vatBinHTML(d), note: d.note && v.enabled ? d.note : '', title: v.enabled ? d.title : '' };
  const show = d.show_on_invoice || inv.vat_adds;   // VAT added on top is always printed, or the total would not add up
  return { on: show, adds: !!inv.vat_adds, net: show && !inv.vat_adds && d.line_price === 'net', lineVat: show && d.show_line_vat, d, info: inv.vat_info || {},
    meta: vatBinHTML(d), note: d.note || '', title: d.title || '' };
}
const vatBinHTML = d => (vatOn() && d.show_bin && d.bin ? `<div><b>${esc(d.bin_label || 'BIN')}:</b> ${esc(d.bin)}</div>` : '');
/** amount / rate shown on a line: without VAT when the business wants net prices on the memo */
const vatLineAmt = (vv, i, amt) => (vv.net && i.net_pre != null ? +i.net_pre : +amt);
const vatLineRate = (vv, i, rate, amt) => (vv.net && i.net_pre != null && +amt ? +rate * +i.net_pre / +amt : +rate);
const vatLineHead = vv => (vv.lineVat ? `<th class="n">${esc(vv.d.label)}</th>` : '');
const vatLineCell = (vv, its) => {
  if (!vv.lineVat) return '';
  const a = its.reduce((s, i) => s + (+i.vat_amount || 0) + (+i.sd_amount || 0), 0), rates = [...new Set(its.filter(i => i.vat_rate != null).map(i => pctTxt(i.vat_rate)))];
  return `<td class="n">${its.length ? nf2.format(a) + (vv.d.show_rate && rates.length ? `<div class="muted" style="font-size:10px">${rates.join(' / ')}</div>` : '') : ''}</td>`;
};
/** VAT / SD rows of the totals box */
function vatTaxRows(inv, vv) {
  const d = vv.d, rows = [], by = (vv.info.by_rate || []).filter(b => +b.vat || +b.sd || true);
  if (+inv.sd_amount) rows.push([`${esc(d.sd_label)}${d.show_rate && vv.info.sd_rate ? ' ' + pctTxt(vv.info.sd_rate) : ''}`, +inv.sd_amount]);
  if (d.show_breakdown && by.length > 1) by.forEach(b => rows.push([`${esc(d.label)}${d.show_rate ? ' ' + pctTxt(b.rate) : ''} <span class="muted">on ${nf2.format(b.net)}</span>`, +b.vat]));
  else rows.push([`${esc(d.label)}${d.show_rate && by.length === 1 ? ' ' + pctTxt(by[0].rate) : ''}`, +inv.vat_amount]);
  return rows;
}
/**
 * totals box rows before TOTAL.  base = the invoice's usual rows [[label, value, sign]] (subtotal, discount, adjustment)
 * → { pre: html, post: html shown after TOTAL }
 */
function vatSumRows(inv, vv, base) {
  const row = (l, val, sign = '') => `<div><span>${l}</span><span>${sign}${nf2.format(Math.abs(val))}</span></div>`;
  const plain = base.map(([l, val, s]) => row(l, val, s)).join('');
  if (!vv.on) {
    if (inv.vat_method && inv.vat_method !== 'turnover' && !vv.d.show_on_invoice) return { pre: plain, post: '' };
    return { pre: plain, post: '' };
  }
  const tax = vatTaxRows(inv, vv).map(([l, val]) => row(l, val, vv.adds ? '+ ' : '')).join('');
  if (vv.adds) return { pre: plain + (base.length > 1 ? row('Taxable value', +inv.net_total) : '') + tax, post: '' };
  if (vv.net) {
    const pre = +(vv.info.net_pre ?? inv.net_total), less = r2(pre - +inv.net_total);
    return { pre: row('Subtotal <span class="muted">(without ' + esc(vv.d.label) + ')</span>', pre) + (Math.abs(less) > 0.004 ? row(less > 0 ? 'Less discount' : 'Adjustment', less, less > 0 ? '− ' : '+ ') : '')
      + (Math.abs(less) > 0.004 ? row('Taxable value', +inv.net_total) : '') + tax, post: '' };
  }
  return { pre: plain, post: `<div class="muted" style="font-size:11px"><span>Includes ${vatTaxRows(inv, vv).map(([l, val]) => `${l} ${nf2.format(val)}`).join(', ')}</span><span></span></div>` };
}

/* ---------- live totals in an invoice form ---------- */
/** lines: [{amount, qty, rate}] → result + html rows for the totals box (empty when VAT is off for the section) */
function vatPreview(sec, lines, adj) {
  const c = vatCfg(sec), r = VAT.calc(c, lines, adj);
  if (!r.on) return { r, html: '' };
  const v = vatSet(), d = v.display, by = r.by_rate.length > 1 ? r.by_rate.map(b => pctTxt(b.rate)).join(' + ') : pctTxt(r.by_rate[0]?.rate ?? c.rate);
  const html = `${r.sd ? `<div class="r"><span>${esc(d.sd_label)} ${pctTxt(c.sd_rate)}</span><b>${r.adds ? '+ ' : ''}${tk(r.sd)}</b></div>` : ''}
    <div class="r"><span>${esc(d.label)} ${by} <span class="sub">${r.adds ? 'added on top' : 'included in price'}</span></span><b>${r.adds ? '+ ' : ''}${tk(r.vat)}</b></div>
    ${r.adds ? '' : `<div class="r sub"><span>Price without ${esc(d.label)}</span><span>${tk(r.net)}</span></div>`}`;
  return { r, html };
}
const vatRateOf = (sec, l) => {
  if (sec === 'ctp') { const p = App.meta.products.find(x => x.id === +l.product_id); return p?.vat_rate == null ? null : +p.vat_rate; }
  if (sec === 'pvc') { if (l.kind === 'piece') return null; const m = App.meta.media.find(x => x.id === +l.media_id); return m?.vat_rate == null ? null : +m.vat_rate; }
  const pr = vatSet().product_rates, x = pr[l.product] ?? pr[l.template]; return x === undefined ? null : +x;
};

/* ---------- Settings → VAT ---------- */
App.pages.admin.vat = async function (el) {
  let v = vatSet();
  const ps = await GET('/api/press/settings').catch(() => ({ templates: [] }));
  const pressNames = [...new Set([...(ps.templates || []).map(t => t.name), ...(await GET('/api/vat/press-products').catch(() => [])), ...Object.keys(v.product_rates)])].filter(Boolean);
  const prodRates = { ctp: Object.fromEntries(App.meta.products.filter(p => !p.deleted).map(p => [p.id, p.vat_rate == null ? '' : +p.vat_rate])), pvc: Object.fromEntries(App.meta.media.filter(m => !m.deleted).map(m => [m.id, m.vat_rate == null ? '' : +m.vat_rate])) };
  const SECN = { ctp: 'CTP', pvc: 'PVC / Media', press: 'Printing Press' };
  const MDESC = {
    inclusive: 'দাম ভ্যাটসহ। ভ্যাট = দাম ÷ (100 + হার) × হার. ৳100 → ভ্যাট ৳13.04, দাম ৳86.96, মোট ৳100',
    exclusive: 'দামের উপর ভ্যাট যোগ হয়। ভ্যাট = দাম × হার ÷ 100. ৳100 → ভ্যাট ৳15, কাস্টমার দেবে ৳115',
    per_unit: 'প্রতি ইউনিট (পিস / প্লেট / sq ft) নির্দিষ্ট টাকা। ভ্যাট = পরিমাণ × টাকা',
    custom: 'নিজের ফর্মুলা লিখুন। যেমন: price / 115 * 15',
    turnover: 'ছোট ব্যবসার টার্নওভার কর — ইনভয়েসে কিছু যোগ হয় না, VAT রিপোর্টে মোট বিক্রির উপর হিসাব হয়',
  };
  const rateList = (val, blank) => `<select data-rsel>${blank ? `<option value="">${blank}</option>` : ''}${v.rates.map(r => opt(r.rate, `${r.name} ${pctTxt(r.rate)}`, val)).join('')}${val !== '' && val != null && !v.rates.some(r => +r.rate === +val) ? opt(val, pctTxt(val), val) : ''}</select>`;
  const sw = (name, on, label, sub = '') => `<label class="vsw"><span class="switch"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span></span></span><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  const draw = () => {
    const d = v.display, m = v.method;
    el.innerHTML = `${helpTip('vat', '<b>ভ্যাট:</b> চালু করলে যে সেকশন বেছে নেবেন শুধু সেখানকার ইনভয়েসে ভ্যাট হিসাব হবে। প্রতিটা প্রোডাক্টের আলাদা হার দেওয়া যায়। ইনভয়েসে কী দেখাবে নিচ থেকে ঠিক করুন — ডান পাশে সাথে সাথে দেখা যাবে।')}
      <div class="vat-grid"><div>
      <div class="panel"><div class="head"><div><h2>VAT (মূসক)</h2><div class="sub">Off by default · when off, invoices work exactly as before</div></div>${sw('enabled', v.enabled, v.enabled ? 'VAT is ON' : 'VAT is OFF')}</div>
        ${v.enabled ? '' : '<div class="note">Switch VAT on to choose how it is worked out. Old invoices never change — new settings apply to new invoices (and drafts when confirmed).</div>'}</div>
      ${v.enabled ? `
      <div class="panel"><div class="head"><div><h2>1. How VAT is worked out</h2><div class="sub">ভ্যাট কীভাবে হিসাব হবে</div></div></div>
        <div class="vmeth">${Object.entries(VAT.METHODS).map(([k, x]) => `<label class="vm ${m === k ? 'on' : ''}"><input type="radio" name="method" value="${k}" ${m === k ? 'checked' : ''}><div><b>${esc(x.label)}</b><small>${MDESC[k]}</small></div></label>`).join('')}</div>
        <div class="form f4 mt">
          ${m === 'turnover' ? field('Turnover tax %', `<input type="number" step="any" min="0" name="turnover_rate" value="${v.turnover_rate}">`) : field('VAT rate % <span class="hint">default</span>', `<input type="number" step="any" min="0" max="100" name="rate" value="${v.rate}">`)}
          ${m === 'per_unit' ? field('VAT taka per unit', `<input type="number" step="any" min="0" name="unit_amount" value="${v.unit_amount}">`) : ''}
          ${['inclusive', 'exclusive'].includes(m) ? field('Supplementary duty (SD) %', `<input type="number" step="any" min="0" name="sd_rate" value="${v.sd_rate}">`, '', 'VAT is charged on price + SD') : ''}
          ${m !== 'turnover' ? field('Work out VAT on', `<select name="basis">${opt('line', 'Each product separately (product-wise)', v.basis)}${opt('total', 'The invoice total (one rate)', v.basis)}</select>`) : ''}
          ${m !== 'turnover' ? field('Rounding', `<select name="rounding">${opt('paisa', '2 decimals (paisa)', v.rounding)}${opt('taka', 'Whole taka: below 50 paisa down, 50+ up (13.20→13, 13.50→14)', v.rounding)}${opt('up', 'Always up (taka)', v.rounding)}${opt('down', 'Always down (taka)', v.rounding)}</select>`) : ''}
          ${m !== 'turnover' && v.basis === 'line' ? field('Round', `<select name="round_at">${opt('line', 'each product', v.round_at)}${opt('total', 'the total only', v.round_at)}</select>`) : ''}
        </div>
        ${m === 'custom' ? `<div class="form f4">${field('Formula <span class="hint">words: price · rate · qty · sd — signs + − × ÷ ( ) min() max() round()</span>', `<input name="formula" value="${esc(v.formula)}" style="font-family:monospace">`, 'span3')}
          <div class="field"><span>Quick fill</span><div class="row" style="gap:6px;flex-wrap:wrap">${[['price / 115 * 15', 'price ÷ 115 × 15'], ['price / (100 + rate) * rate', 'included (any rate)'], ['price * rate / 100', 'on top'], ['qty * 2', '৳2 per unit']].map(([f, l]) => `<button type="button" class="btn xs ghost" data-f="${esc(f)}">${esc(l)}</button>`).join('')}</div></div>
          <div class="note span4" id="fchk"></div></div>` : ''}
        ${['custom', 'per_unit'].includes(m) ? `<div class="mt">${sw('formula_adds', v.formula_adds, 'Add this VAT on top of the price', 'off = VAT is already inside the price (price without VAT = price − VAT)')}</div>` : ''}
        <div class="vex" id="vex"></div></div>

      <div class="panel"><div class="head"><div><h2>2. Sections</h2><div class="sub">কোন সেকশনে ভ্যাট লাগবে · নিজস্ব নিয়ম দিতে চাইলে দিন, ফাঁকা = উপরের নিয়ম</div></div></div>
        <div class="tbl-wrap"><table><thead><tr><th>Section</th><th>VAT</th><th>Method</th><th>Rate %</th><th>Own formula</th></tr></thead><tbody>
        ${VAT.SECS.filter(k => secOn(k)).map(k => { const s = v.sections[k]; return `<tr data-sec="${k}"><td><b>${SECN[k]}</b></td><td><label class="switch"><input type="checkbox" data-s="on" ${s.on ? 'checked' : ''}><span></span></label></td>
          <td><select data-s="method"><option value="">Same as above</option>${Object.entries(VAT.METHODS).map(([mk, x]) => opt(mk, x.label.replace(/ \(.*/, ''), s.method || '')).join('')}</select></td>
          <td><input type="number" step="any" min="0" max="100" data-s="rate" value="${s.rate ?? ''}" placeholder="${v.rate}" style="width:80px"></td>
          <td><input data-s="formula" value="${esc(s.formula || '')}" placeholder="same" style="font-family:monospace;min-width:170px"></td></tr>`; }).join('')}</tbody></table></div></div>

      <div class="panel"><div class="head"><div><h2>3. Product-wise rates</h2><div class="sub">প্রতিটা প্রোডাক্টের আলাদা হার · ফাঁকা = সেকশনের হার · 0% = ভ্যাটমুক্ত</div></div></div>
        <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">${v.rates.map((r, i) => `<span class="vrate"><input value="${esc(r.name)}" data-rn="${i}" style="width:90px"><input type="number" step="any" min="0" value="${r.rate}" data-rr="${i}" style="width:64px">%<button class="x" data-rx="${i}" title="Remove">×</button></span>`).join('')}<button class="btn xs ghost" id="radd">${ICON.plus} Rate</button></div>
        <div class="vprod mt">
          ${secOn('ctp') && v.sections.ctp.on ? `<div><h3>CTP plates</h3>${App.meta.products.filter(p => !p.deleted).map(p => `<div class="vpr"><span>${esc(p.name)} <span class="sub">${esc(p.size_mm || '')}</span></span><span data-pk="ctp" data-pid="${p.id}">${rateList(prodRates.ctp[p.id], 'Section rate')}</span></div>`).join('')}</div>` : ''}
          ${secOn('pvc') && v.sections.pvc.on ? `<div><h3>PVC media</h3>${App.meta.media.filter(m => !m.deleted).map(md => `<div class="vpr"><span>${esc(md.category)} <span class="sub">${+md.width_ft} ft</span></span><span data-pk="pvc" data-pid="${md.id}">${rateList(prodRates.pvc[md.id], 'Section rate')}</span></div>`).join('')}<div class="sub">Piece items (ID card etc.) use the section rate.</div></div>` : ''}
          ${secOn('press') && v.sections.press.on ? `<div><h3>Press products</h3>${pressNames.map(n => `<div class="vpr"><span>${esc(n)}</span><span data-pk="press" data-pn="${esc(n)}">${rateList(v.product_rates[n] ?? '', 'Section rate')}</span></div>`).join('') || '<div class="sub">No products yet.</div>'}</div>` : ''}
        </div></div>

      <div class="panel"><div class="head"><div><h2>4. On the invoice</h2><div class="sub">ইনভয়েসে কী দেখাবে</div></div></div>
        <div class="vsws">${sw('show_on_invoice', d.show_on_invoice, 'Show VAT on the invoice', 'VAT added on top is always shown')}
          ${sw('line_net', d.line_price === 'net', 'Product prices without VAT', 'e.g. ৳87 + VAT ৳13 = ৳100 (when price includes VAT)')}
          ${sw('show_line_vat', d.show_line_vat, 'VAT column on each product line')}${sw('show_rate', d.show_rate, 'Show the VAT %')}
          ${sw('show_breakdown', d.show_breakdown, 'Separate VAT line for each rate')}${sw('show_bin', d.show_bin, 'Show BIN (VAT registration no.)')}</div>
        <div class="form f4 mt">${field('VAT label', `<input name="label" value="${esc(d.label)}" placeholder="VAT / মূসক">`)}${field('SD label', `<input name="sd_label" value="${esc(d.sd_label)}">`)}
          ${field('BIN label', `<input name="bin_label" value="${esc(d.bin_label)}">`)}${field('BIN number', `<input name="bin" value="${esc(d.bin)}" placeholder="000000000-0000">`)}
          ${field('Invoice title (optional)', `<input name="title" value="${esc(d.title)}" placeholder="e.g. TAX INVOICE (Mushak-6.3)">`, 'span2')}${field('Note under the invoice', `<input name="note" value="${esc(d.note)}" placeholder="e.g. সকল মূল্য ভ্যাটসহ">`, 'span2')}</div></div>` : ''}
      <div class="actions"><button class="btn" id="vsave">${ICON.check} Save VAT settings</button></div></div>
      ${v.enabled ? '<div class="vprev-wrap"><div class="panel" style="position:sticky;top:12px"><div class="head"><div><h2>Live preview</h2><div class="sub">sample invoice with these settings</div></div><select id="psec">' + VAT.SECS.filter(k => secOn(k) && v.sections[k].on).map(k => opt(k, SECN[k])).join('') + '</select></div><div id="vprev"></div></div></div>' : ''}</div>`;
    wire(); preview();
  };
  const read = () => {
    const g = n => el.querySelector(`[name="${n}"]`);
    const val = (n, def) => (g(n) ? (g(n).type === 'checkbox' ? g(n).checked : g(n).value) : def);
    v.enabled = val('enabled', v.enabled); v.method = el.querySelector('[name=method]:checked')?.value || v.method;
    for (const k of ['rate', 'sd_rate', 'unit_amount', 'turnover_rate']) if (g(k)) v[k] = +g(k).value || 0;
    for (const k of ['basis', 'rounding', 'round_at', 'formula']) if (g(k)) v[k] = g(k).value;
    if (g('formula_adds')) v.formula_adds = g('formula_adds').checked;
    $$('tr[data-sec]', el).forEach(tr => { const s = {}; $$('[data-s]', tr).forEach(i => { const k = i.dataset.s; const x = i.type === 'checkbox' ? i.checked : i.value; if (x !== '' || k === 'on') s[k] = k === 'rate' ? +x : x; }); v.sections[tr.dataset.sec] = s; });
    if ($('#radd', el)) v.rates = $$('[data-rn]', el).map((i, k) => ({ name: i.value, rate: +$(`[data-rr="${k}"]`, el).value || 0 }));
    $$('[data-pk]', el).forEach(x => { const r = $('select', x).value, k = x.dataset.pk; if (k === 'press') { if (r === '') delete v.product_rates[x.dataset.pn]; else v.product_rates[x.dataset.pn] = +r; } else prodRates[k][x.dataset.pid] = r; });
    if (g('show_on_invoice')) { const d = v.display; for (const k of ['show_on_invoice', 'show_line_vat', 'show_rate', 'show_breakdown', 'show_bin']) d[k] = g(k).checked; d.line_price = g('line_net').checked ? 'net' : 'gross'; for (const k of ['label', 'sd_label', 'bin_label', 'bin', 'title', 'note']) d[k] = g(k).value; }
  };
  const wire = () => {
    el.oninput = e => { if (e.target.name === 'formula') { const er = VAT.checkFormula(e.target.value); const f = $('#fchk', el); if (f) { f.className = 'note span4 ' + (er ? 'danger' : ''); f.textContent = er || '✓ Formula OK'; } } read(); preview(); };
    el.onchange = e => { if (['enabled', 'method', 'basis', 'show_on_invoice'].includes(e.target.name) || e.target.dataset.s === 'on') { read(); draw(); } else { read(); preview(); } };
    $$('[data-f]', el).forEach(b => b.onclick = () => { el.querySelector('[name=formula]').value = b.dataset.f; read(); preview(); el.oninput({ target: el.querySelector('[name=formula]') }); });
    if ($('#radd', el)) $('#radd', el).onclick = () => { read(); v.rates.push({ name: 'Rate', rate: 0 }); draw(); };
    $$('[data-rx]', el).forEach(b => b.onclick = () => { read(); v.rates.splice(+b.dataset.rx, 1); draw(); });
    if ($('#psec', el)) $('#psec', el).onchange = preview;
    if ($('#fchk', el)) el.oninput({ target: el.querySelector('[name=formula]') });
    $('#vsave', el).onclick = () => busy($('#vsave', el), async () => {
      read();
      if (v.method === 'custom') { const er = VAT.checkFormula(v.formula); if (er) return toast('Fix the formula', er, 'warn'); }
      await PUT('/api/settings', { settings: { vat: v }, product_vat: prodRates });
      await App.loadMeta(); App.renderShell(); App.route(); toast('VAT settings saved', v.enabled ? 'New invoices use these rules' : 'VAT is off');
    });
  };
  const preview = () => {
    const box = $('#vprev', el), ex = $('#vex', el);
    const saved = App.meta.settings.vat; App.meta.settings.vat = v;   // preview with what is on screen, not yet saved
    try {
      if (ex) { const c = VAT.forSection(v, 'ctp') || VAT.forSection({ ...v, sections: { ctp: { on: true } } }, 'ctp'), r = VAT.calc(c, [{ amount: 100, qty: 1 }], 0);
        ex.innerHTML = v.method === 'turnover' ? `Example: sales ৳1,00,000 → turnover tax ৳${nf2.format(1000 * v.turnover_rate)} (in the VAT report only)` : `Example: product ৳100 → price without VAT <b>৳${nf2.format(r.net)}</b>${r.sd ? ` + SD ৳${nf2.format(r.sd)}` : ''} + VAT <b>৳${nf2.format(r.vat)}</b> = customer pays <b>৳${nf2.format(r.grand)}</b>`; }
      if (!box) return;
      const sec = $('#psec', el)?.value || 'ctp', c = VAT.forSection(v, sec);
      const lines = [{ product: 'Product A', qty: 1, rate: 100 }, { product: 'Product B', qty: 2, rate: 250 }, { product: 'Product C', qty: 5, rate: 40 }];
      const rs = sec === 'ctp' ? App.meta.products.filter(p => !p.deleted).slice(0, 3).map(p => (prodRates.ctp[p.id] === '' || prodRates.ctp[p.id] == null ? null : +prodRates.ctp[p.id])) : [null, null, null];
      if (sec === 'ctp') App.meta.products.filter(p => !p.deleted).slice(0, 3).forEach((p, k) => (lines[k].product = p.name));
      const r = VAT.calc(c, lines.map((l, k) => ({ amount: l.qty * l.rate, qty: l.qty, rate: rs[k] ?? null })), -20);
      const inv = { vat_method: r.on ? c.method : null, vat_adds: r.on && r.adds, vat_amount: r.vat, sd_amount: r.sd, net_total: r.net, grand_total: r.grand, subtotal: 450, discount: 20,
        vat_info: { by_rate: r.by_rate, net_pre: r.net_pre, sd_rate: c?.sd_rate }, items: lines.map((l, k) => ({ ...l, line_total: l.qty * l.rate, ...(r.on ? { vat_rate: r.lines[k].rate, net_pre: r.lines[k].net_pre, vat_amount: r.lines[k].vat, sd_amount: r.lines[k].sd } : {}) })) };
      const vv = vatView(inv), s = vatSumRows(inv, vv, [['Subtotal', 450], ['Discount', 20, '− ']]);
      box.innerHTML = `<div class="doc vdoc">${vv.title ? `<div class="doc-title" style="text-align:right">${esc(vv.title)}</div>` : ''}${vv.meta ? `<div class="meta">${vv.meta}</div>` : ''}
        <table><thead><tr><th>Product</th><th class="n">Qty</th><th class="n">Rate</th>${vatLineHead(vv)}<th class="n">Amount</th></tr></thead><tbody>
        ${inv.items.map(i => `<tr><td>${esc(i.product)}</td><td class="n">${i.qty}</td><td class="n">${nf2.format(vatLineRate(vv, i, i.rate, i.line_total))}</td>${vatLineCell(vv, [i])}<td class="n">${nf2.format(vatLineAmt(vv, i, i.line_total))}</td></tr>`).join('')}</tbody></table>
        <div class="row" style="justify-content:flex-end;margin-top:8px"><div class="sum">${s.pre}<div class="k"><span>TOTAL</span><span>${nf2.format(inv.grand_total)}</span></div>${s.post}</div></div>
        ${vv.note ? `<div class="fine">${esc(vv.note)}</div>` : ''}${!r.on ? `<div class="note mt">${c?.method === 'turnover' ? 'Turnover tax: nothing changes on the invoice — see the VAT report.' : 'VAT is off for this section.'}</div>` : ''}</div>`;
    } finally { App.meta.settings.vat = saved; }
  };
  draw();
};
