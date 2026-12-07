/* VAT engine — one calculation used by the server (saved figures) and the browser (live preview), so both always agree.
   Settings live in settings.vat. Everything is optional: when VAT is off nothing on any invoice changes.

   Methods (how VAT is worked out for a line):
     inclusive  – price already includes VAT. VAT = price ÷ (100 + rate) × rate   (৳100 at 15% → VAT 13.04, price without VAT 86.96)
     exclusive  – VAT is added on top.        VAT = price × rate ÷ 100              (৳100 at 15% → VAT 15, customer pays 115)
     per_unit   – fixed taka per unit.        VAT = qty × amount
     custom     – the business's own formula, e.g.  price / 115 * 15   (words: price, rate, qty, sd)
     turnover   – turnover tax: nothing on the invoice, the VAT report works it out on total sales
   Supplementary duty (SD) is optional: VAT is charged on price + SD, as the law requires. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VAT = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const r2 = n => Math.round((+n || 0) * 100 + Number.EPSILON * 100) / 100;
  const SECS = ['ctp', 'pvc', 'press'];
  const METHODS = {
    inclusive: { label: 'Price includes VAT (ভ্যাটসহ দাম)', adds: false },
    exclusive: { label: 'VAT added on top (দামের উপর ভ্যাট)', adds: true },
    per_unit: { label: 'Fixed taka per unit (প্রতি ইউনিট নির্দিষ্ট টাকা)', adds: true },
    custom: { label: 'My own formula (নিজের ফর্মুলা)', adds: false },
    turnover: { label: 'Turnover tax — report only (টার্নওভার কর)', adds: false },
  };
  const DEFAULTS = {
    enabled: false,
    method: 'inclusive', rate: 15, basis: 'line', sd_rate: 0,
    formula: 'price / (100 + rate) * rate', formula_adds: false, unit_amount: 0,
    rounding: 'paisa', round_at: 'line',
    rates: [{ name: 'Standard', rate: 15 }, { name: 'Reduced', rate: 10 }, { name: 'Reduced', rate: 7.5 }, { name: 'Reduced', rate: 5 }, { name: 'Exempt', rate: 0 }],
    sections: { ctp: { on: true }, pvc: { on: true }, press: { on: true } },
    product_rates: {},            // press product name → rate
    turnover_rate: 4,
    display: { show_on_invoice: true, line_price: 'net', show_line_vat: false, show_rate: true, show_breakdown: true, label: 'VAT', sd_label: 'SD',
      show_bin: false, bin: '', bin_label: 'BIN', title: '', note: '' },
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  /** full settings with every default filled in */
  function normalize(v) {
    v = v && typeof v === 'object' ? v : {};
    const o = { ...clone(DEFAULTS), ...v };
    o.display = { ...DEFAULTS.display, ...(v.display || {}) };
    o.sections = {}; for (const s of SECS) o.sections[s] = { on: true, ...((v.sections || {})[s] || {}) };
    o.rates = Array.isArray(v.rates) && v.rates.length ? v.rates : clone(DEFAULTS.rates);
    o.product_rates = v.product_rates && typeof v.product_rates === 'object' ? v.product_rates : {};
    return o;
  }
  /** effective rules for one section, or null when VAT does not apply to it */
  function forSection(v, sec) {
    v = normalize(v);
    if (!v.enabled || !v.sections[sec] || !v.sections[sec].on) return null;
    const s = v.sections[sec], pick = (k) => (s[k] !== undefined && s[k] !== '' && s[k] !== null ? s[k] : v[k]);
    const c = { sec, method: pick('method'), rate: +pick('rate'), sd_rate: +pick('sd_rate') || 0, basis: pick('basis'), formula: pick('formula'), formula_adds: !!pick('formula_adds'),
      unit_amount: +pick('unit_amount') || 0, rounding: v.rounding, round_at: v.round_at, display: v.display, turnover_rate: +v.turnover_rate || 0 };
    if (!METHODS[c.method]) c.method = 'inclusive';
    c.adds = c.method === 'custom' || c.method === 'per_unit' ? c.formula_adds : METHODS[c.method].adds;   // own formula / per unit: the business decides
    return c;
  }

  /* ---- tiny safe formula reader: numbers, + − × ÷, brackets, words price / rate / qty / sd, min() max() round() ---- */
  function compile(src) {
    const s = String(src || '').replace(/×/g, '*').replace(/÷/g, '/').replace(/%/g, '/100'), toks = [];
    const re = /\s*(\d+(?:\.\d+)?|[a-z_]+|[-+*/(),])/gy; let m, pos = 0;
    while (pos < s.length) {
      re.lastIndex = pos; m = re.exec(s);
      if (!m) { if (/^\s*$/.test(s.slice(pos))) break; throw new Error('Formula: cannot read "' + s.slice(pos, pos + 8) + '"'); }
      toks.push(m[1]); pos = re.lastIndex;
    }
    let i = 0;
    const VARS = ['price', 'rate', 'qty', 'sd'], FN = { min: Math.min, max: Math.max, round: x => Math.round(x) };
    const peek = () => toks[i], take = t => { if (t && toks[i] !== t) throw new Error('Formula: expected ' + t); return toks[i++]; };
    function prim() {
      const t = take();
      if (t === undefined) throw new Error('Formula is incomplete');
      if (t === '(') { const e = expr(); take(')'); return e; }
      if (t === '-') { const e = prim(); return x => -e(x); }
      if (t === '+') return prim();
      if (/^\d/.test(t)) { const n = +t; return () => n; }
      if (VARS.includes(t)) return x => +x[t] || 0;
      if (FN[t]) { take('('); const a = [expr()]; while (peek() === ',') { take(','); a.push(expr()); } take(')'); return x => FN[t](...a.map(f => f(x))); }
      throw new Error(/^[a-z_]/.test(t) ? 'Formula: unknown word "' + t + '" — use price, rate, qty, sd' : 'Formula: "' + t + '" is not allowed here');
    }
    function term() { let l = prim(); while (peek() === '*' || peek() === '/') { const op = take(), r = prim(), a = l; l = op === '*' ? x => a(x) * r(x) : x => { const d = r(x); return d ? a(x) / d : 0; }; } return l; }
    function expr() { let l = term(); while (peek() === '+' || peek() === '-') { const op = take(), r = term(), a = l; l = op === '+' ? x => a(x) + r(x) : x => a(x) - r(x); } return l; }
    const f = expr(); if (i < toks.length) throw new Error('Formula: unexpected "' + toks[i] + '"');
    return x => { const v = f(x); return isFinite(v) ? v : 0; };
  }
  const cache = {};
  const formula = src => (cache[src] = cache[src] || compile(src));
  function roundBy(n, mode) {
    if (mode === 'taka') return Math.round(r2(n));   // under 50 paisa → down, 50 paisa or more → up (13.04, 13.20 → 13 · 13.50 → 14)
    if (mode === 'up') return Math.ceil(r2(n));
    if (mode === 'down') return Math.floor(r2(n));
    return r2(n);
  }

  /** VAT on one gross amount */
  function one(c, gross, rate, qty) {
    const sdr = c.sd_rate || 0;
    if (c.method === 'inclusive') { const net = gross / ((1 + sdr / 100) * (1 + rate / 100)), sd = net * sdr / 100; return { sd, vat: gross - net - sd }; }
    if (c.method === 'exclusive') { const sd = gross * sdr / 100; return { sd, vat: (gross + sd) * rate / 100 }; }
    if (c.method === 'per_unit') return { sd: 0, vat: (+qty || 0) * c.unit_amount * (rate > 0 ? 1 : 0) };
    if (c.method === 'custom') return { sd: 0, vat: formula(c.formula)({ price: gross, rate, qty: +qty || 0, sd: sdr }) };
    return { sd: 0, vat: 0 };
  }

  /**
   * lines: [{ amount, qty, rate }]  (rate = this product's VAT %, or null for the section rate)
   * adj:   money taken off (−discount) or put on (+adjustment) — shared over the lines by value
   * → { on, method, adds, lines:[{rate, gross, net_pre, net, sd, vat, total}], net_pre, net, sd, vat, grand, by_rate }
   */
  function calc(c, lines, adj) {
    lines = (lines || []).map(l => ({ amount: +l.amount || 0, qty: +l.qty || 0, rate: l.rate == null || l.rate === '' ? null : +l.rate }));
    const sub = r2(lines.reduce((s, l) => s + l.amount, 0)), base = r2(sub + (+adj || 0));
    const off = { on: false, method: c ? c.method : null, adds: false, rate: c ? c.rate : 0, lines: lines.map(l => ({ rate: 0, gross: l.amount, net_pre: l.amount, net: l.amount, sd: 0, vat: 0, total: l.amount })),
      net_pre: sub, net: base, sd: 0, vat: 0, grand: base, by_rate: [] };
    if (!c || c.method === 'turnover') return off;
    const total = c.basis === 'total';
    const rnd = n => roundBy(n, c.rounding);
    const out = lines.map(l => {
      const rate = total || l.rate == null ? c.rate : l.rate;
      const gross = sub ? l.amount + (+adj || 0) * l.amount / sub : 0;
      const pre = one(c, l.amount, rate, l.qty), cur = one(c, gross, rate, l.qty);
      let sd = cur.sd, vat = cur.vat;
      if (c.round_at === 'line' && !total) { sd = rnd(sd); vat = rnd(vat); }
      const net = c.adds ? gross : gross - sd - vat, net_pre = c.adds ? l.amount : l.amount - pre.sd - pre.vat;
      return { rate, gross, net_pre, net, sd, vat, total: c.adds ? gross + sd + vat : gross };
    });
    let sd = out.reduce((s, l) => s + l.sd, 0), vat = out.reduce((s, l) => s + l.vat, 0);
    if (total) {   // one figure on the invoice total, then shared over the lines only for showing
      const t = one(c, base, c.rate, lines.reduce((s, l) => s + l.qty, 0)); sd = rnd(t.sd); vat = rnd(t.vat);
      out.forEach(l => { const w = base ? l.gross / base : 0; l.sd = sd * w; l.vat = vat * w; l.net = c.adds ? l.gross : l.gross - l.sd - l.vat; l.total = c.adds ? l.gross + l.sd + l.vat : l.gross; });
    } else if (c.round_at !== 'line') { sd = rnd(sd); vat = rnd(vat); }
    sd = r2(sd); vat = r2(vat);
    const grand = r2(c.adds ? base + sd + vat : base), net = r2(grand - sd - vat);
    const by = {};
    out.forEach(l => { const k = String(l.rate); by[k] = by[k] || { rate: l.rate, net: 0, sd: 0, vat: 0 }; by[k].net += l.net; by[k].sd += l.sd; by[k].vat += l.vat; });
    const by_rate = Object.values(by).map(b => ({ rate: b.rate, net: r2(b.net), sd: r2(b.sd), vat: r2(b.vat) })).sort((a, b) => b.rate - a.rate);
    return { on: true, method: c.method, adds: c.adds, rate: c.rate, sd_rate: c.sd_rate, basis: c.basis,
      lines: out.map(l => ({ rate: l.rate, gross: r2(l.gross), net_pre: r2(l.net_pre), net: r2(l.net), sd: r2(l.sd), vat: r2(l.vat), total: r2(l.total) })),
      net_pre: r2(out.reduce((s, l) => s + l.net_pre, 0)), net, sd, vat, grand, by_rate };
  }
  /** checks a formula; returns an error message or '' */
  function checkFormula(src) { try { const f = compile(src); const v = f({ price: 100, rate: 15, qty: 1, sd: 0 }); return isFinite(v) ? '' : 'Formula gives no number'; } catch (e) { return e.message; } }

  return { DEFAULTS, METHODS, SECS, normalize, forSection, calc, checkFormula, compile, r2 };
});
