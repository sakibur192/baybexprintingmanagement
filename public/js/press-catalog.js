/* Printing press product catalog — what a Bangladeshi offset press makes, with the choices each product needs.
   Staff tap choices instead of typing. Each business can switch products off, change choices and set its own prices
   (Press tools → Products & prices). Shared by server (defaults, validation) and browser (quick builder). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PCAT = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* a choice field: k = key, to = which order column it fills (size, paper, gsm, colour, sides, finishing, desc) */
  const F = (k, label, bn, opts, to = 'desc', extra = {}) => ({ k, label, bn, opts, to, ...extra });
  const N = (k, label, bn, chips, to = 'desc', extra = {}) => ({ k, label, bn, type: 'num', opts: chips, to, ...extra });
  /* common choice lists */
  const COLOUR = ['4 colour (multicolour)', '1 colour', '2 colour', 'Black & white'];
  const SIDES = ['One side', 'Two side'];
  const LAM = ['No lamination', 'Matt lamination', 'Glossy lamination', 'Velvet lamination', 'Spot UV', 'UV coating'];
  const SIZES = ['A4 (8.27 × 11.69 in)', 'A5 (5.83 × 8.27 in)', 'Letter (8.5 × 11 in)', 'Legal (8.5 × 14 in)', 'FS / Foolscap (8.5 × 13.5 in)', '1/4 Demy (8.75 × 11.25 in)', '1/8 Demy (5.5 × 8.75 in)', 'A3 (11.69 × 16.54 in)'];
  const FOIL = ['No foil', 'Gold foil', 'Silver foil', 'Spot UV', 'Emboss'];
  const NUMBERING = ['No numbering', 'With serial numbering'];
  const P = (key, name, bn, icon, group, template, unit, qtys, fields, more = {}) => ({ key, name, bn, icon, group, template, unit, qtys, fields, on: true, design: 'inhouse',
    price: { tiers: qtys.slice(0, 4).map(q => ({ q, p: 0 })), add: {}, page: 0, setup: 0 }, ...more });

  const CATALOG = [
    /* ---------- cards & office stationery ---------- */
    P('visiting-card', 'Visiting Card', 'ভিজিটিং কার্ড', '🪪', 'Cards & stationery', 'Business / Invitation Card', 'pcs', [100, 200, 500, 1000, 2000], [
      F('size', 'Size', 'সাইজ', ['3.2 × 2 in (standard)', '3.5 × 2 in', '3.5 × 2.25 in (large)', 'Square 2.5 × 2.5 in'], 'size'),
      F('paper', 'Card', 'কার্ড', ['Art card 300 GSM', 'Art card 350 GSM', 'Art card 260 GSM', 'Matt card 300 GSM', 'Texture card', 'Kraft card', 'PVC (non-tearable)'], 'paper'),
      F('sides', 'Print side', 'প্রিন্ট সাইড', SIDES, 'sides'), F('colour', 'Colour', 'কালার', COLOUR, 'colour'),
      F('lamination', 'Lamination', 'ল্যামিনেশন', LAM, 'finishing'), F('foil', 'Foil / special', 'ফয়েল', FOIL, 'finishing'), F('corner', 'Corner', 'কোণা', ['Square corner', 'Round corner'], 'finishing')]),
    P('letterhead', 'Letterhead / Pad', 'প্যাড / লেটারহেড', '📄', 'Cards & stationery', 'Memo / Receipt Book', 'pcs', [500, 1000, 2000, 5000], [
      F('size', 'Size', 'সাইজ', ['A4 (8.27 × 11.69 in)', 'Letter (8.5 × 11 in)', 'Legal (8.5 × 14 in)', 'FS / Foolscap (8.5 × 13.5 in)'], 'size'),
      F('paper', 'Paper', 'কাগজ', ['Offset 80 GSM', 'Offset 100 GSM', 'Bond 80 GSM', 'Bond 100 GSM', 'Executive bond 100 GSM', 'Art paper 100 GSM'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('pad', 'Make pads', 'প্যাড বাঁধাই', ['Loose sheets', 'Pad of 50 sheets', 'Pad of 100 sheets'])]),
    P('envelope', 'Envelope', 'খাম', '✉️', 'Cards & stationery', 'Memo / Receipt Book', 'pcs', [500, 1000, 2000, 5000], [
      F('size', 'Size', 'সাইজ', ['Office 4.25 × 9.5 in', 'A4 9 × 12 in', '10 × 12 in', '12 × 15 in', 'A5 6.5 × 9 in', 'Card 4.5 × 6.5 in'], 'size'),
      F('paper', 'Paper', 'কাগজ', ['Offset 100 GSM', 'Offset 120 GSM', 'Kraft (brown) 100 GSM', 'Kraft (brown) 120 GSM', 'Art paper 120 GSM'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('window', 'Window', 'জানালা', ['No window', 'With window'], 'finishing')]),
    P('memo-book', 'Cash Memo / Bill / Challan Book', 'ক্যাশ মেমো / বিল / চালান বই', '🧾', 'Cards & stationery', 'Memo / Receipt Book', 'books', [10, 20, 50, 100], [
      F('book', 'Book', 'বই', ['Cash memo', 'Bill book', 'Challan book', 'Money receipt', 'Voucher book', 'Requisition book', 'Gate pass', 'Delivery note']),
      F('size', 'Size', 'সাইজ', ['1/8 Demy (5.5 × 8.75 in)', '1/4 Demy (8.75 × 11.25 in)', 'A5 (5.83 × 8.27 in)', 'A4 (8.27 × 11.69 in)', 'FS / Foolscap (8.5 × 13.5 in)'], 'size'),
      F('copies', 'Copies', 'কপি', ['Single (original only)', 'Duplicate (2 copy)', 'Triplicate (3 copy)']),
      F('paper', 'Paper', 'কাগজ', ['Offset 70 GSM', 'Carbonless (NCR)', 'Offset + carbon paper'], 'paper'),
      N('leaves', 'Sets per book', 'প্রতি বইয়ে সেট', [50, 100]), F('colour', 'Colour', 'কালার', ['1 colour', '2 colour', '4 colour (multicolour)'], 'colour'),
      F('numbering', 'Serial number', 'নম্বর', ['With serial numbering', 'No numbering'], 'finishing'), F('binding', 'Binding', 'বাঁধাই', ['Pad (gum)', 'Stitched book', 'Perforated + stitched'], 'finishing')], { pageField: 'leaves' }),
    P('prescription', 'Prescription Pad', 'প্রেসক্রিপশন প্যাড', '🩺', 'Cards & stationery', 'Memo / Receipt Book', 'pads', [10, 20, 50, 100], [
      F('size', 'Size', 'সাইজ', ['A5 (5.83 × 8.27 in)', '1/8 Demy (5.5 × 8.75 in)', 'A4 (8.27 × 11.69 in)'], 'size'),
      F('paper', 'Paper', 'কাগজ', ['Offset 70 GSM', 'Offset 80 GSM', 'Bond 80 GSM'], 'paper'), N('leaves', 'Sheets per pad', 'প্রতি প্যাডে পাতা', [50, 100]),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour')], { pageField: 'leaves' }),
    P('invitation', 'Wedding / Invitation Card', 'বিয়ে / দাওয়াত কার্ড', '💌', 'Cards & stationery', 'Business / Invitation Card', 'pcs', [100, 200, 300, 500, 1000], [
      F('size', 'Size', 'সাইজ', ['5 × 7 in', '6 × 8 in', '7 × 9 in', '4 × 9 in (long)', '5.5 × 5.5 in (square)'], 'size'),
      F('paper', 'Card', 'কার্ড', ['Art card 300 GSM', 'Art card 350 GSM', 'Texture card', 'Metallic / pearl card', 'Handmade paper'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('foil', 'Foil / emboss', 'ফয়েল', ['No foil', 'Gold foil', 'Silver foil', 'Emboss', 'Foil + emboss'], 'finishing'),
      F('pages', 'Inside', 'ভেতর', ['Single card', 'Folded card', 'Card + insert page']), F('envelope', 'Envelope', 'খাম', ['With envelope', 'No envelope'])]),
    P('certificate', 'Certificate', 'সার্টিফিকেট', '🎓', 'Cards & stationery', 'Business / Invitation Card', 'pcs', [50, 100, 200, 500], [
      F('size', 'Size', 'সাইজ', ['A4 (8.27 × 11.69 in)', 'Letter (8.5 × 11 in)', 'A3 (11.69 × 16.54 in)'], 'size'),
      F('paper', 'Paper', 'কাগজ', ['Art card 250 GSM', 'Art card 300 GSM', 'Texture card', 'Bond 120 GSM'], 'paper'), F('colour', 'Colour', 'কালার', COLOUR, 'colour'),
      F('foil', 'Foil', 'ফয়েল', ['No foil', 'Gold foil', 'Silver foil'], 'finishing')]),
    P('sticker', 'Sticker / Label', 'স্টিকার / লেবেল', '🏷️', 'Cards & stationery', 'Poster / Leaflet / Brochure', 'pcs', [500, 1000, 2000, 5000, 10000], [
      F('size', 'Size', 'সাইজ', ['2 × 2 in', '3 × 3 in', '2 × 4 in', '4 × 6 in', 'A4 sheet', '1 in round', '2 in round'], 'size'),
      F('paper', 'Material', 'ম্যাটেরিয়াল', ['Paper sticker (art)', 'Paper sticker (matt)', 'Vinyl sticker', 'Transparent sticker', 'Silver / gold sticker'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('cut', 'Cutting', 'কাটিং', ['Square cut', 'Die-cut (shape)', 'Kiss cut on sheet'], 'finishing'),
      F('lamination', 'Lamination', 'ল্যামিনেশন', ['No lamination', 'Matt lamination', 'Glossy lamination'], 'finishing')]),
    P('hang-tag', 'Hang Tag / Price Tag', 'হ্যাং ট্যাগ', '🔖', 'Cards & stationery', 'Business / Invitation Card', 'pcs', [500, 1000, 2000, 5000], [
      F('size', 'Size', 'সাইজ', ['2 × 3.5 in', '2 × 4 in', '1.5 × 3 in', '3 × 3 in'], 'size'),
      F('paper', 'Card', 'কার্ড', ['Art card 300 GSM', 'Art card 350 GSM', 'Kraft card', 'Texture card'], 'paper'), F('sides', 'Print side', 'প্রিন্ট সাইড', SIDES, 'sides'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('lamination', 'Lamination', 'ল্যামিনেশন', LAM, 'finishing'), F('string', 'Hole & thread', 'ছিদ্র ও সুতা', ['With hole + thread', 'Hole only', 'No hole'], 'finishing')]),

    /* ---------- marketing ---------- */
    P('leaflet', 'Leaflet / Handbill', 'লিফলেট / হ্যান্ডবিল', '📃', 'Marketing', 'Poster / Leaflet / Brochure', 'pcs', [1000, 2000, 5000, 10000, 20000], [
      F('size', 'Size', 'সাইজ', ['A4 (8.27 × 11.69 in)', 'A5 (5.83 × 8.27 in)', '1/4 Demy (8.75 × 11.25 in)', '1/8 Demy (5.5 × 8.75 in)', 'Letter (8.5 × 11 in)', 'DL (4 × 8.5 in)'], 'size'),
      F('paper', 'Paper', 'কাগজ', ['Offset 60 GSM', 'Offset 70 GSM', 'Offset 80 GSM', 'Art paper 100 GSM', 'Art paper 120 GSM', 'Art paper 150 GSM', 'Newsprint'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('sides', 'Print side', 'প্রিন্ট সাইড', SIDES, 'sides'),
      F('fold', 'Folding', 'ভাঁজ', ['No fold', 'Half fold', 'Tri fold'], 'finishing')]),
    P('poster', 'Poster', 'পোস্টার', '🖼️', 'Marketing', 'Poster / Leaflet / Brochure', 'pcs', [500, 1000, 2000, 5000], [
      F('size', 'Size', 'সাইজ', ['Demy (18 × 23 in)', 'Double demy (23 × 36 in)', '1/2 Demy (11.5 × 18 in)', 'A3 (11.69 × 16.54 in)', 'A2 (16.5 × 23.4 in)', '20 × 30 in'], 'size'),
      F('paper', 'Paper', 'কাগজ', ['Art paper 100 GSM', 'Art paper 120 GSM', 'Art paper 150 GSM', 'Art paper 170 GSM', 'Offset 70 GSM', 'Newsprint'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('lamination', 'Lamination', 'ল্যামিনেশন', ['No lamination', 'Matt lamination', 'Glossy lamination', 'UV coating'], 'finishing')]),
    P('brochure', 'Brochure / Folder', 'ব্রোশিওর', '📰', 'Marketing', 'Poster / Leaflet / Brochure', 'pcs', [500, 1000, 2000, 5000], [
      F('size', 'Open size', 'খোলা সাইজ', ['A4 (8.27 × 11.69 in)', 'A3 (11.69 × 16.54 in)', 'Letter (8.5 × 11 in)', 'Legal (8.5 × 14 in)'], 'size'),
      F('fold', 'Folding', 'ভাঁজ', ['Bi-fold (2 part)', 'Tri-fold (3 part)', 'Z-fold', 'Gate fold'], 'finishing'),
      F('paper', 'Paper', 'কাগজ', ['Art paper 130 GSM', 'Art paper 150 GSM', 'Art paper 170 GSM', 'Art card 200 GSM', 'Matt paper 150 GSM'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('sides', 'Print side', 'প্রিন্ট সাইড', SIDES, 'sides', { def: 'Two side' }), F('lamination', 'Lamination', 'ল্যামিনেশন', LAM, 'finishing')]),
    P('file-folder', 'File Folder', 'ফাইল ফোল্ডার', '📁', 'Marketing', 'Box / Packaging / Carton', 'pcs', [200, 500, 1000, 2000], [
      F('size', 'Size', 'সাইজ', ['A4 with pocket (9 × 12 in)', 'A4 without pocket', 'Legal with pocket'], 'size'),
      F('paper', 'Board', 'বোর্ড', ['Art card 300 GSM', 'Art card 350 GSM', 'Duplex board 350 GSM'], 'paper'), F('colour', 'Colour', 'কালার', COLOUR, 'colour'),
      F('lamination', 'Lamination', 'ল্যামিনেশন', LAM, 'finishing'), F('die', 'Die cut', 'ডাই কাট', ['Die-cut + pasting', 'Die-cut only'], 'finishing')]),
    P('menu-card', 'Menu Card', 'মেনু কার্ড', '🍽️', 'Marketing', 'Poster / Leaflet / Brochure', 'pcs', [20, 50, 100, 200], [
      F('size', 'Size', 'সাইজ', ['A4 (8.27 × 11.69 in)', 'A3 folded to A4', 'Legal (8.5 × 14 in)', 'A5 (5.83 × 8.27 in)'], 'size'),
      F('paper', 'Paper', 'কাগজ', ['Art card 300 GSM', 'Art card 350 GSM', 'PVC sheet', 'Art paper 170 GSM'], 'paper'), F('colour', 'Colour', 'কালার', COLOUR, 'colour'),
      F('sides', 'Print side', 'প্রিন্ট সাইড', SIDES, 'sides', { def: 'Two side' }), F('lamination', 'Lamination', 'ল্যামিনেশন', ['Glossy lamination', 'Matt lamination', 'Thermal lamination (thick)', 'No lamination'], 'finishing')]),

    /* ---------- calendars, diaries, books ---------- */
    P('wall-calendar', 'Wall Calendar', 'দেয়াল ক্যালেন্ডার', '📅', 'Calendars, diaries & books', 'Calendar', 'pcs', [100, 200, 500, 1000, 2000], [
      F('size', 'Size', 'সাইজ', ['Demy (18 × 23 in)', 'Double demy (23 × 36 in)', '1/2 Demy (11.5 × 18 in)', '15 × 20 in', 'A3 (11.69 × 16.54 in)'], 'size'),
      N('pages', 'Pages (sheets)', 'কয় পাতা', [1, 4, 6, 7, 12, 13], 'desc', { suffix: 'page' }),
      F('dates', 'Dates', 'তারিখ', ['English + Bangla + Arabic', 'English + Bangla', 'English only', 'Bangla only']),
      F('paper', 'Page paper', 'পাতার কাগজ', ['Art paper 130 GSM', 'Art paper 100 GSM', 'Art paper 115 GSM', 'Art paper 150 GSM', 'Art paper 170 GSM', 'Offset 80 GSM', 'Art card 200 GSM'], 'paper'),
      F('cover', 'Top page / cover', 'উপরের পাতা / কভার', ['Same paper as pages', 'Art card 250 GSM cover', 'Art card 300 GSM cover', 'Art card 300 GSM cover, laminated', 'No separate cover'], 'finishing'),
      F('back', 'Back board', 'পেছনের বোর্ড', ['No back board', 'Grey board back', 'Art card back (printed)'], 'finishing'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'),
      F('binding', 'Binding', 'বাঁধাই', ['Tin binding (top strip)', 'Wire-O binding (metal double loop)', 'Spiral binding (plastic coil)', 'Stick / pasted top', 'No binding (single sheet)'], 'finishing'),
      F('hanger', 'Hanger', 'ঝুলানোর ব্যবস্থা', ['With hook / hanger', 'Hole only', 'No hanger'], 'finishing'),
      F('lamination', 'Finish', 'ফিনিশ', ['No lamination', 'UV coating', 'Matt lamination', 'Glossy lamination'], 'finishing')], { pageField: 'pages' }),
    P('desk-calendar', 'Desk Calendar', 'টেবিল ক্যালেন্ডার', '🗓️', 'Calendars, diaries & books', 'Calendar', 'pcs', [100, 200, 500, 1000], [
      F('size', 'Size', 'সাইজ', ['8 × 6 in', '7 × 5 in', '9 × 6 in', '10 × 7 in'], 'size'), N('pages', 'Pages (sheets)', 'কয় পাতা', [7, 13, 14, 26], 'desc', { suffix: 'page' }),
      F('paper', 'Paper', 'কাগজ', ['Art paper 170 GSM', 'Art card 250 GSM', 'Art card 300 GSM'], 'paper'), F('colour', 'Colour', 'কালার', COLOUR, 'colour'),
      F('cover', 'Top page / cover', 'উপরের পাতা / কভার', ['Same paper as pages', 'Art card 300 GSM cover', 'No separate cover'], 'finishing'),
      F('stand', 'Stand', 'স্ট্যান্ড', ['Hard board stand', 'Paper triangle stand', 'Acrylic stand'], 'finishing'),
      F('binding', 'Binding', 'বাঁধাই', ['Wire-O binding (metal double loop)', 'Spiral binding (plastic coil)', 'Comb binding'], 'finishing')], { pageField: 'pages' }),
    P('pocket-calendar', 'Pocket / Card Calendar', 'পকেট ক্যালেন্ডার', '📆', 'Calendars, diaries & books', 'Business / Invitation Card', 'pcs', [500, 1000, 2000, 5000], [
      F('size', 'Size', 'সাইজ', ['3.5 × 2 in', '4 × 6 in'], 'size'), F('paper', 'Card', 'কার্ড', ['Art card 300 GSM', 'Art card 350 GSM'], 'paper'),
      F('sides', 'Print side', 'প্রিন্ট সাইড', SIDES, 'sides', { def: 'Two side' }), F('lamination', 'Lamination', 'ল্যামিনেশন', LAM, 'finishing')]),
    P('diary', 'Diary', 'ডায়েরি', '📔', 'Calendars, diaries & books', 'Diary / Notebook', 'pcs', [50, 100, 200, 500, 1000], [
      F('size', 'Size', 'সাইজ', ['A5 (5.83 × 8.27 in)', 'B5 (6.9 × 9.8 in)', '1/8 Demy (5.5 × 8.75 in)', 'Crown 1/8 (5 × 7.5 in)', 'Pocket (3.5 × 5.5 in)'], 'size'),
      N('pages', 'Inner pages', 'ভেতরের পাতা', [120, 200, 250, 300, 365], 'desc', { suffix: 'pages' }),
      F('inner', 'Inner print', 'ভেতরের প্রিন্ট', ['1 colour (dated)', '2 colour (dated)', '4 colour', 'Ruled only (undated)']),
      F('paper', 'Inner paper', 'ভেতরের কাগজ', ['Offset 70 GSM', 'Offset 80 GSM', 'Bond 70 GSM', 'Cream paper 70 GSM'], 'paper'),
      F('cover', 'Cover', 'কভার', ['Hard cover (printed + laminated)', 'Rexine hard cover', 'PU leather cover', 'Soft cover (art card)'], 'finishing'),
      F('binding', 'Binding', 'বাঁধাই', ['Sewing binding', 'Perfect binding (glue)', 'Wire-O binding (metal double loop)', 'Spiral binding (plastic coil)'], 'finishing'),
      F('extra', 'Extras', 'অতিরিক্ত', ['None', 'Ribbon marker', 'Elastic band', 'Gold foil logo', 'Ribbon + foil logo'], 'finishing')], { pageField: 'pages' }),
    P('notebook', 'Notebook / Khata', 'নোটবুক / খাতা', '📒', 'Calendars, diaries & books', 'Diary / Notebook', 'pcs', [100, 200, 500, 1000, 2000], [
      F('size', 'Size', 'সাইজ', ['A5 (5.83 × 8.27 in)', '1/8 Demy (5.5 × 8.75 in)', 'A4 (8.27 × 11.69 in)', 'Crown 1/8 (5 × 7.5 in)'], 'size'),
      N('pages', 'Pages', 'পাতা', [80, 120, 160, 200, 300], 'desc', { suffix: 'pages' }), F('ruling', 'Ruling', 'লাইন', ['Ruled', 'Plain', 'Graph / math']),
      F('paper', 'Inner paper', 'ভেতরের কাগজ', ['Offset 55 GSM', 'Offset 60 GSM', 'Offset 70 GSM'], 'paper'),
      F('cover', 'Cover', 'কভার', ['Soft cover (art card, laminated)', 'Hard cover'], 'finishing'),
      F('binding', 'Binding', 'বাঁধাই', ['Centre stitch (staple)', 'Sewing binding', 'Wire-O binding (metal double loop)', 'Spiral binding (plastic coil)', 'Perfect binding (glue)'], 'finishing')], { pageField: 'pages' }),
    P('book', 'Book / Magazine', 'বই / ম্যাগাজিন', '📚', 'Calendars, diaries & books', 'Book', 'pcs', [100, 200, 500, 1000, 2000], [
      F('size', 'Size', 'সাইজ', ['Demy 1/8 (5.5 × 8.75 in)', 'Crown 1/8 (5 × 7.5 in)', 'A4 (8.27 × 11.69 in)', 'A5 (5.83 × 8.27 in)', '1/4 Demy (8.75 × 11.25 in)'], 'size'),
      N('pages', 'Pages', 'পৃষ্ঠা', [16, 32, 64, 96, 128, 160, 240], 'desc', { suffix: 'pages' }),
      F('inner', 'Inner print', 'ভেতরের প্রিন্ট', ['1 colour', '2 colour', '4 colour'], 'colour'),
      F('paper', 'Inner paper', 'ভেতরের কাগজ', ['Offset 60 GSM', 'Offset 70 GSM', 'Offset 80 GSM', 'Art paper 100 GSM', 'Art paper 120 GSM', 'Newsprint'], 'paper'),
      F('cover', 'Cover', 'কভার', ['Art card 250 GSM, laminated', 'Art card 300 GSM, laminated', 'Hard cover', 'Self cover (same paper)'], 'finishing'),
      F('binding', 'Binding', 'বাঁধাই', ['Perfect binding (glue)', 'Saddle stitch (staple)', 'Sewing binding', 'Wire-O binding (metal double loop)', 'Spiral binding (plastic coil)'], 'finishing')], { pageField: 'pages' }),

    /* ---------- packaging ---------- */
    P('box', 'Box / Medicine Box', 'বক্স / মেডিসিন বক্স', '📦', 'Packaging', 'Box / Packaging / Carton', 'pcs', [1000, 2000, 5000, 10000, 20000], [
      F('type', 'Box type', 'বক্সের ধরন', ['Medicine box', 'Product box', 'Food / sweet box', 'Cake box', 'Gift box', 'Cosmetics box']),
      F('size', 'Box size L × W × H', 'বক্সের মাপ (দৈর্ঘ্য × প্রস্থ × উচ্চতা)', ['2.5 × 1 × 4.5 in (strip medicine)', '3 × 1.5 × 5 in (medicine)', '4 × 2 × 6 in (product)', '6 × 3 × 8 in (large)'], 'size', { hint: 'type L × W × H, e.g. 3 × 1.25 × 5 in' }),
      F('style', 'Die style', 'ডাই / বক্সের গঠন', ['Reverse tuck end', 'Straight tuck end', 'Crash-lock bottom', 'Tray (open top)', 'Sleeve'], 'finishing'),
      F('paper', 'Board', 'বোর্ড', ['Duplex board 250 GSM', 'Duplex board 300 GSM', 'Duplex board 350 GSM', 'Duplex board 400 GSM', 'Art card 300 GSM', 'Kraft board', 'Corrugated (3 ply)'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('lamination', 'Finish', 'ফিনিশ', LAM, 'finishing'),
      F('window', 'Window', 'জানালা', ['No window', 'With window (PVC)'], 'finishing'), F('pasting', 'Making', 'তৈরি', ['Die-cut + pasting', 'Die-cut only (flat)'], 'finishing')]),
    P('carton', 'Carton (corrugated)', 'কার্টন', '🗃️', 'Packaging', 'Box / Packaging / Carton', 'pcs', [100, 200, 500, 1000, 2000], [
      F('size', 'Size', 'সাইজ', ['Small 10 × 8 × 6 in', 'Medium 16 × 12 × 10 in', 'Large 22 × 16 × 14 in'], 'size', { hint: 'type L × W × H, e.g. 18 × 12 × 10 in' }),
      F('paper', 'Ply', 'প্লাই', ['3 ply', '5 ply', '7 ply'], 'paper'), F('colour', 'Print', 'প্রিন্ট', ['1 colour', '2 colour', 'No print'], 'colour')]),
    P('paper-bag', 'Paper Bag / Shopping Bag', 'পেপার ব্যাগ', '🛍️', 'Packaging', 'Box / Packaging / Carton', 'pcs', [200, 500, 1000, 2000, 5000], [
      F('size', 'Size', 'সাইজ', ['Small (8 × 10 × 3 in)', 'Medium (10 × 14 × 4 in)', 'Large (14 × 18 × 5 in)', 'Bottle bag (4 × 14 × 4 in)'], 'size'),
      F('paper', 'Paper', 'কাগজ', ['Kraft (brown) 120 GSM', 'Kraft (brown) 150 GSM', 'White kraft 120 GSM', 'Art card 210 GSM', 'Art card 250 GSM'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('lamination', 'Lamination', 'ল্যামিনেশন', ['No lamination', 'Matt lamination', 'Glossy lamination'], 'finishing'),
      F('handle', 'Handle', 'হাতল', ['Rope handle', 'Twisted paper handle', 'Ribbon handle', 'Die-cut handle', 'No handle'], 'finishing')]),

    P('food-box', 'Food Box / Pizza / Burger Box', 'ফুড বক্স', '🍱', 'Packaging', 'Box / Packaging / Carton', 'pcs', [500, 1000, 2000, 5000], [
      F('type', 'Box', 'বক্স', ['Burger box', 'Pizza box', 'Sweet box', 'Cake box', 'Biryani / meal box', 'Snacks box', 'Fries scoop']),
      F('size', 'Size', 'সাইজ', ['Small 4 × 4 × 3 in', 'Medium 6 × 6 × 3 in', 'Large 8 × 8 × 3.5 in', '8 in pizza (8 × 8 × 1.5 in)', '10 in pizza (10 × 10 × 1.5 in)', '12 in pizza (12 × 12 × 1.75 in)'], 'size', { hint: 'or type L × W × H' }),
      F('paper', 'Board', 'বোর্ড', ['Food grade board 300 GSM', 'Duplex board 300 GSM', 'Kraft board', 'Corrugated (E flute)'], 'paper'), F('colour', 'Colour', 'কালার', COLOUR, 'colour'),
      F('coating', 'Inside', 'ভেতর', ['Plain', 'Grease-proof coating', 'PE coated'], 'finishing'), F('window', 'Window', 'জানালা', ['No window', 'With window (PVC)'], 'finishing')]),
    P('gift-box', 'Gift Box / Rigid Box', 'গিফট বক্স', '🎁', 'Packaging', 'Box / Packaging / Carton', 'pcs', [100, 200, 500, 1000], [
      F('type', 'Style', 'ধরন', ['Lid & base', 'Magnetic flap', 'Drawer (sliding)', 'Book style']),
      F('size', 'Size', 'সাইজ', ['Small 6 × 4 × 2 in', 'Medium 8 × 6 × 3 in', 'Large 12 × 9 × 4 in'], 'size', { hint: 'or type L × W × H' }),
      F('paper', 'Board', 'বোর্ড', ['Grey board 2 mm + art paper wrap', 'Grey board 3 mm + art paper wrap', 'Kraft wrap', 'Texture paper wrap'], 'paper'),
      F('lamination', 'Finish', 'ফিনিশ', LAM, 'finishing'), F('foil', 'Foil / special', 'ফয়েল', FOIL, 'finishing'), F('insert', 'Inside', 'ভেতর', ['No insert', 'Foam insert', 'Velvet insert', 'Paper insert'], 'finishing')]),
    P('label', 'Product Label / Barcode Sticker', 'লেবেল / বারকোড স্টিকার', '🏷', 'Packaging', 'Poster / Leaflet / Brochure', 'pcs', [1000, 5000, 10000, 50000], [
      F('type', 'Label', 'লেবেল', ['Product label', 'Barcode label', 'Price label', 'Jar / bottle label', 'Shipping label', 'Tamper-proof seal']),
      F('size', 'Size', 'সাইজ', ['1 × 1 in', '2 × 1 in', '2 × 2 in', '3 × 2 in', '4 × 3 in', '4 × 6 in'], 'size'),
      F('paper', 'Material', 'ম্যাটেরিয়াল', ['Paper sticker (art)', 'Chromo paper', 'Vinyl (water-proof)', 'Transparent', 'Thermal paper', 'Silver / gold sticker'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('form', 'Comes as', 'যেভাবে', ['Roll', 'Sheet', 'Die-cut pieces'], 'finishing'), F('numbering', 'Numbering', 'নম্বর', ['No numbering', 'Serial / barcode numbering'], 'finishing')]),
    P('nonwoven-bag', 'Non-woven / Fabric Bag', 'নন-ওভেন ব্যাগ', '👜', 'Packaging', 'Box / Packaging / Carton', 'pcs', [200, 500, 1000, 2000], [
      F('size', 'Size', 'সাইজ', ['10 × 12 in', '12 × 16 in', '14 × 18 in', '16 × 20 in'], 'size'), F('paper', 'Fabric', 'কাপড়', ['Non-woven 70 GSM', 'Non-woven 80 GSM', 'Non-woven 100 GSM', 'Jute', 'Canvas / cotton'], 'paper'),
      F('handle', 'Handle', 'হাতল', ['D-cut handle', 'Loop handle', 'W-cut (vest)', 'Rope / drawstring'], 'finishing'), F('colour', 'Print', 'প্রিন্ট', ['1 colour', '2 colour', 'Full colour (laminated)'], 'colour'), F('sides', 'Print side', 'প্রিন্ট সাইড', SIDES, 'sides')]),
    P('tissue-box', 'Tissue Box', 'টিস্যু বক্স', '🧻', 'Packaging', 'Box / Packaging / Carton', 'pcs', [500, 1000, 2000], [
      F('size', 'Size', 'সাইজ', ['Standard (9 × 4.5 × 3.5 in)', 'Cube (4.5 × 4.5 × 5 in)', 'Car tissue (6 × 3 × 2.5 in)'], 'size'), F('paper', 'Board', 'বোর্ড', ['Duplex board 300 GSM', 'Art card 300 GSM'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('lamination', 'Finish', 'ফিনিশ', LAM, 'finishing')]),

    /* ---------- school, office & medical ---------- */
    P('school-forms', 'School Forms & Exam Papers', 'স্কুলের ফর্ম / পরীক্ষার কাগজ', '🏫', 'School, office & medical', 'Memo / Receipt Book', 'pcs', [100, 500, 1000, 5000], [
      F('type', 'Item', 'আইটেম', ['Answer script (খাতা)', 'Admission form', 'Admit card', 'Result card / mark sheet', 'Question paper', 'Testimonial / certificate', 'Routine / syllabus', 'Fee book']),
      F('size', 'Size', 'সাইজ', SIZES, 'size'), N('pages', 'Pages', 'পাতা', [1, 2, 4, 8, 16], 'desc', { suffix: 'pages' }),
      F('paper', 'Paper', 'কাগজ', ['Offset 60 GSM', 'Offset 70 GSM', 'Offset 80 GSM', 'Art card 250 GSM', 'Newsprint'], 'paper'), F('colour', 'Colour', 'কালার', ['1 colour', '2 colour', '4 colour (multicolour)'], 'colour'),
      F('numbering', 'Numbering', 'নম্বর', NUMBERING, 'finishing'), F('binding', 'Making', 'তৈরি', ['Loose sheets', 'Centre stitch (staple)', 'Pad (gum)', 'Folded'], 'finishing')], { pageField: 'pages' }),
    P('medical-file', 'Doctor / Hospital File & Forms', 'ডাক্তার / হাসপাতালের ফাইল ও ফর্ম', '🏥', 'School, office & medical', 'Memo / Receipt Book', 'pcs', [200, 500, 1000, 2000], [
      F('type', 'Item', 'আইটেম', ['Patient file folder', 'Report envelope / file', 'Discharge certificate', 'Test report pad', 'Appointment card', 'Money receipt pad']),
      F('size', 'Size', 'সাইজ', SIZES, 'size'), F('paper', 'Paper', 'কাগজ', ['Art card 300 GSM', 'Art card 250 GSM', 'Offset 80 GSM', 'Offset 100 GSM'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('lamination', 'Finish', 'ফিনিশ', LAM, 'finishing')]),
    P('company-profile', 'Company Profile / Catalogue', 'কোম্পানি প্রোফাইল / ক্যাটালগ', '📘', 'School, office & medical', 'Book', 'pcs', [50, 100, 200, 500, 1000], [
      F('size', 'Size', 'সাইজ', ['A4 (8.27 × 11.69 in)', 'A4 landscape', 'A5 (5.83 × 8.27 in)', 'Square 8 × 8 in'], 'size'),
      N('pages', 'Pages', 'পৃষ্ঠা', [8, 12, 16, 20, 24, 32], 'desc', { suffix: 'pages' }),
      F('paper', 'Inner paper', 'ভেতরের কাগজ', ['Art paper 130 GSM', 'Art paper 150 GSM', 'Art paper 170 GSM', 'Matt paper 150 GSM'], 'paper'),
      F('cover', 'Cover', 'কভার', ['Art card 300 GSM, matt laminated', 'Art card 300 GSM, glossy laminated', 'Art card 350 GSM + spot UV', 'Hard cover'], 'finishing'),
      F('binding', 'Binding', 'বাঁধাই', ['Saddle stitch (staple)', 'Perfect binding (glue)', 'Wire-O binding (metal double loop)', 'Spiral binding (plastic coil)'], 'finishing')], { pageField: 'pages' }),
    P('rubber-stamp', 'Rubber Stamp / Seal', 'রাবার স্ট্যাম্প / সিল', '🔏', 'School, office & medical', 'Other', 'pcs', [1, 2, 5, 10], [
      F('type', 'Type', 'ধরন', ['Self-inking stamp', 'Pre-inked stamp', 'Wooden handle stamp', 'Pocket stamp', 'Date stamp', 'Signature stamp']),
      F('shape', 'Shape', 'আকার', ['Round', 'Rectangle', 'Square', 'Oval']), F('size', 'Size', 'সাইজ', ['Small (up to 1.5 in)', 'Medium (1.5–2.5 in)', 'Large (2.5 in +)'], 'size'),
      F('colour', 'Ink', 'কালি', ['Blue', 'Black', 'Red', 'Violet', 'Green'], 'colour')], { design: 'inhouse' }),
    P('ticket', 'Token / Coupon / Raffle Ticket', 'টোকেন / কুপন / টিকিট', '🎟️', 'Marketing', 'Memo / Receipt Book', 'pcs', [500, 1000, 5000, 10000], [
      F('type', 'Item', 'আইটেম', ['Food token', 'Discount coupon', 'Gift voucher', 'Raffle / lottery ticket', 'Entry pass', 'Parking token']),
      F('size', 'Size', 'সাইজ', ['2 × 3 in', '2 × 4 in', '3 × 5.5 in', '3.5 × 8 in'], 'size'), F('paper', 'Paper', 'কাগজ', ['Offset 100 GSM', 'Art card 250 GSM', 'Art card 300 GSM'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('numbering', 'Numbering', 'নম্বর', ['With serial numbering', 'No numbering'], 'finishing'), F('perforation', 'Tear-off stub', 'ছিঁড়ার অংশ', ['With perforated stub', 'No stub'], 'finishing')]),
    P('greeting-card', 'Greeting / Eid Card & Bookmark', 'গ্রিটিং / ঈদ কার্ড', '🌙', 'Cards & stationery', 'Business / Invitation Card', 'pcs', [100, 200, 500, 1000], [
      F('type', 'Item', 'আইটেম', ['Eid card', 'New year card', 'Puja card', 'Thank-you card', 'Bookmark', 'Birth souvenir (জন্ম স্মরণিকা)']),
      F('size', 'Size', 'সাইজ', ['5 × 7 in', '4 × 6 in', '6 × 8 in', '2 × 6 in (bookmark)'], 'size'), F('paper', 'Card', 'কার্ড', ['Art card 300 GSM', 'Art card 350 GSM', 'Texture card', 'Metallic / pearl card'], 'paper'),
      F('foil', 'Foil / special', 'ফয়েল', FOIL, 'finishing'), F('envelope', 'Envelope', 'খাম', ['With envelope', 'No envelope'])]),
    P('festoon', 'Festoon / Paper Banner', 'ফেস্টুন', '🎏', 'Marketing', 'Poster / Leaflet / Brochure', 'pcs', [100, 500, 1000, 5000], [
      F('size', 'Size', 'সাইজ', ['Demy (18 × 23 in)', '1/2 Demy (11.5 × 18 in)', 'Double demy (23 × 36 in)', '12 × 18 in'], 'size'),
      F('paper', 'Paper', 'কাগজ', ['Art paper 100 GSM', 'Art paper 120 GSM', 'Offset 70 GSM', 'Newsprint'], 'paper'), F('colour', 'Colour', 'কালার', COLOUR, 'colour'),
      F('sides', 'Print side', 'প্রিন্ট সাইড', SIDES, 'sides', { def: 'Two side' }), F('string', 'Hanging', 'ঝুলানো', ['With string / rope', 'Folded top for rope', 'No string'], 'finishing')]),

    /* ---------- garments accessories ---------- */
    P('garments', 'Garments Accessories', 'গার্মেন্টস এক্সেসরিজ', '👕', 'Garments', 'Business / Invitation Card', 'pcs', [1000, 5000, 10000, 50000], [
      F('type', 'Item', 'আইটেম', ['Hang tag', 'Price ticket', 'Barcode sticker', 'Poly bag sticker', 'Carton sticker / marking', 'Care label (printed)', 'Size sticker', 'Back board / collar insert']),
      F('size', 'Size', 'সাইজ', ['1 × 2 in', '2 × 3.5 in', '2 × 4 in', '3 × 4 in', '4 × 6 in'], 'size'),
      F('paper', 'Material', 'ম্যাটেরিয়াল', ['Art card 300 GSM', 'Art card 350 GSM', 'Kraft card', 'Paper sticker', 'Satin / nylon tape', 'Duplex board'], 'paper'),
      F('colour', 'Colour', 'কালার', COLOUR, 'colour'), F('finish', 'Finish', 'ফিনিশ', ['No finish', 'Matt lamination', 'Spot UV', 'Foil', 'Eyelet + string'], 'finishing'),
      F('variable', 'Variable data', 'পরিবর্তনশীল তথ্য', ['Same on all', 'Size / colour / barcode change'], 'finishing')]),

    /* ---------- promotional & gifts ---------- */
    P('mug', 'Mug / T-shirt / Gift Print', 'মগ / টি-শার্ট / গিফট প্রিন্ট', '☕', 'Promotional & gifts', 'Other', 'pcs', [1, 10, 50, 100, 500], [
      F('type', 'Item', 'আইটেম', ['Mug (white)', 'Magic mug', 'T-shirt', 'Cap', 'Key ring', 'Pen', 'Water bottle', 'Cushion']),
      F('method', 'Print method', 'প্রিন্টের ধরন', ['Sublimation', 'DTF', 'Screen print', 'Laser engraving', 'UV print'], 'finishing'), F('sides', 'Print area', 'প্রিন্টের জায়গা', ['One side', 'Two side', 'Wrap around'], 'sides'),
      F('pack', 'Packing', 'প্যাকিং', ['No box', 'Gift box'], 'finishing')], { design: 'customer' }),
    P('id-badge', 'Employee Badge / Lanyard', 'ব্যাজ / লেনিয়ার্ড', '🪪', 'Promotional & gifts', 'ID Card', 'pcs', [10, 50, 100, 500], [
      F('type', 'Item', 'আইটেম', ['Lanyard (printed ribbon)', 'Card holder', 'Pin badge', 'Name badge (acrylic)', 'Event badge']),
      F('size', 'Width', 'চওড়া', ['15 mm', '20 mm', '25 mm'], 'size'), F('colour', 'Print', 'প্রিন্ট', ['Full colour (sublimation)', '1 colour', '2 colour'], 'colour'),
      F('hook', 'Hook', 'হুক', ['Metal hook', 'Plastic hook', 'Safety break'], 'finishing')], { design: 'inhouse' }),

    /* ---------- services & counter ---------- */
    P('id-card', 'ID Card', 'আইডি কার্ড', '🆔', 'Services & counter', 'ID Card', 'pcs', [1, 10, 50, 100, 500], [
      F('paper', 'Card', 'কার্ড', ['PVC card', 'Art card + lamination', 'Smart / RFID card'], 'paper'), F('sides', 'Print side', 'প্রিন্ট সাইড', SIDES, 'sides', { def: 'Two side' }),
      F('extra', 'With', 'সাথে', ['Card only', 'Card + holder', 'Card + holder + ribbon'], 'finishing')], { design: 'none' }),
    P('lamination', 'Lamination', 'ল্যামিনেশন', '✨', 'Services & counter', 'Lamination (service)', 'sheets', [1, 10, 50, 100, 500], [
      F('size', 'Size', 'সাইজ', ['A4', 'A3', 'Legal', 'Demy (18 × 23 in)', 'Double demy (23 × 36 in)', 'ID card size'], 'size'),
      F('type', 'Type', 'ধরন', ['Glossy', 'Matt', 'Thermal (thick pouch)', 'Velvet'], 'finishing'), F('sides', 'Side', 'সাইড', SIDES, 'sides', { def: 'Two side' })], { design: 'none' }),
    P('binding', 'Binding', 'বাঁধাই', '🔗', 'Services & counter', 'Cutting / Binding (service)', 'pcs', [1, 5, 10, 50, 100], [
      F('type', 'Binding', 'বাঁধাই', ['Spiral binding (plastic coil)', 'Wire-O binding (metal double loop)', 'Comb binding', 'Perfect binding (glue)', 'Hard cover binding', 'Tape binding'], 'finishing'),
      F('size', 'Size', 'সাইজ', ['A4', 'A5', 'Legal', 'A3'], 'size'), F('thickness', 'Pages', 'পাতা', ['Up to 50 pages', '51–100 pages', '101–200 pages', '200+ pages'])], { design: 'none' }),
    P('die-cutting', 'Die Cutting', 'ডাই কাটিং', '✂️', 'Services & counter', 'Die cutting (service)', 'sheets', [500, 1000, 2000, 5000], [
      F('size', 'Sheet size', 'শিটের সাইজ', ['Demy (18 × 23 in)', 'Double demy (23 × 36 in)', '20 × 30 in', '1/2 Demy (11.5 × 18 in)'], 'size'),
      F('die', 'Die', 'ডাই', ['Customer gives die', 'We make the die'], 'finishing')], { design: 'none' }),
    P('cutting', 'Cutting / Numbering / Perforation', 'কাটিং / নম্বরিং', '📐', 'Services & counter', 'Cutting / Binding (service)', 'pcs', [100, 500, 1000, 5000], [
      F('type', 'Work', 'কাজ', ['Paper cutting', 'Numbering', 'Perforation', 'Folding', 'Creasing'], 'finishing')], { design: 'none' }),
  ];
  /* ---------- starting prices (BDT, per unit) ----------
     Rough Bangladesh market rates (2026) for a small/medium offset press, so the price box is never empty.
     Every business should change them to its own rates in Press tools → Products & Prices.
     Method: unit price = (price for this quantity + per page × pages) × (1 + % for choices) + ৳ for choices + fixed job charge ÷ quantity
     t: [qty, price for that quantity and above] · pct: choice → % up/down · a: choice → ৳ per unit · pg: ৳ per page · s: fixed ৳ per job */
  const PRICES = {
    'visiting-card': { t: [[100, 3], [200, 2.2], [500, 1.2], [1000, 0.8], [2000, 0.65]], pct: { 'sides=Two side': 40, 'size=3.5 × 2.25 in (large)': 10, 'size=Square 2.5 × 2.5 in': 5, 'paper=Art card 350 GSM': 15, 'paper=Matt card 300 GSM': 10, 'paper=Texture card': 40, 'paper=Kraft card': 30, 'paper=PVC (non-tearable)': 300, 'colour=1 colour': -30, 'colour=2 colour': -20, 'colour=Black & white': -35 },
      a: { 'lamination=Matt lamination': 0.4, 'lamination=Glossy lamination': 0.4, 'lamination=Velvet lamination': 0.8, 'lamination=Spot UV': 0.8, 'lamination=UV coating': 0.2, 'foil=Gold foil': 1, 'foil=Silver foil': 1, 'foil=Spot UV': 0.8, 'foil=Emboss': 0.8, 'corner=Round corner': 0.15 } },
    letterhead: { t: [[500, 3.5], [1000, 2.2], [2000, 1.8], [5000, 1.4]], pct: { 'colour=1 colour': -40, 'colour=2 colour': -25, 'colour=Black & white': -45, 'paper=Offset 100 GSM': 10, 'paper=Bond 80 GSM': 15, 'paper=Bond 100 GSM': 25, 'paper=Executive bond 100 GSM': 40, 'paper=Art paper 100 GSM': 10, 'size=Legal (8.5 × 14 in)': 20, 'size=FS / Foolscap (8.5 × 13.5 in)': 18 },
      a: { 'pad=Pad of 50 sheets': 0.1, 'pad=Pad of 100 sheets': 0.1 } },
    envelope: { t: [[500, 5], [1000, 3.5], [2000, 2.8], [5000, 2.2]], pct: { 'size=A4 9 × 12 in': 60, 'size=10 × 12 in': 70, 'size=12 × 15 in': 110, 'size=A5 6.5 × 9 in': 10, 'size=Card 4.5 × 6.5 in': -30, 'paper=Offset 120 GSM': 10, 'paper=Kraft (brown) 120 GSM': 5, 'paper=Art paper 120 GSM': 15, 'colour=1 colour': -35, 'colour=2 colour': -20, 'colour=Black & white': -40 },
      a: { 'window=With window': 0.5 } },
    'memo-book': { t: [[10, 20], [20, 17], [50, 14], [100, 12]], pg: 0.8, pct: { 'copies=Duplicate (2 copy)': 70, 'copies=Triplicate (3 copy)': 130, 'paper=Carbonless (NCR)': 60, 'paper=Offset + carbon paper': 20, 'size=1/4 Demy (8.75 × 11.25 in)': 80, 'size=A5 (5.83 × 8.27 in)': 5, 'size=A4 (8.27 × 11.69 in)': 100, 'size=FS / Foolscap (8.5 × 13.5 in)': 110, 'colour=2 colour': 10, 'colour=4 colour (multicolour)': 30 },
      a: { 'numbering=With serial numbering': 8, 'binding=Perforated + stitched': 5, 'binding=Stitched book': 2 } },
    prescription: { t: [[10, 15], [20, 12], [50, 10], [100, 8]], pg: 0.6, pct: { 'colour=2 colour': 15, 'colour=4 colour (multicolour)': 40, 'colour=Black & white': -5, 'paper=Offset 80 GSM': 8, 'paper=Bond 80 GSM': 15, 'size=A4 (8.27 × 11.69 in)': 90, 'size=1/8 Demy (5.5 × 8.75 in)': 0 } },
    invitation: { t: [[100, 25], [200, 18], [300, 15], [500, 12], [1000, 9]], pct: { 'paper=Art card 350 GSM': 10, 'paper=Texture card': 20, 'paper=Metallic / pearl card': 30, 'paper=Handmade paper': 50, 'size=6 × 8 in': 15, 'size=7 × 9 in': 30, 'size=4 × 9 in (long)': 5, 'colour=1 colour': -25, 'colour=2 colour': -15 },
      a: { 'foil=Gold foil': 4, 'foil=Silver foil': 4, 'foil=Emboss': 3, 'foil=Foil + emboss': 6, 'pages=Folded card': 5, 'pages=Card + insert page': 4, 'envelope=With envelope': 3 } },
    certificate: { t: [[50, 25], [100, 18], [200, 14], [500, 10]], pct: { 'paper=Art card 300 GSM': 10, 'paper=Texture card': 20, 'paper=Bond 120 GSM': -20, 'size=A3 (11.69 × 16.54 in)': 90 }, a: { 'foil=Gold foil': 5, 'foil=Silver foil': 5 } },
    sticker: { t: [[500, 2.5], [1000, 1.6], [2000, 1.2], [5000, 0.8], [10000, 0.6]], pct: { 'size=3 × 3 in': 40, 'size=2 × 4 in': 40, 'size=4 × 6 in': 150, 'size=A4 sheet': 700, 'size=1 in round': -40, 'paper=Vinyl sticker': 80, 'paper=Transparent sticker': 100, 'paper=Silver / gold sticker': 120 },
      a: { 'cut=Die-cut (shape)': 0.3, 'cut=Kiss cut on sheet': 0.2, 'lamination=Matt lamination': 0.3, 'lamination=Glossy lamination': 0.3 } },
    'hang-tag': { t: [[500, 3], [1000, 2], [2000, 1.6], [5000, 1.2]], pct: { 'sides=Two side': 30, 'paper=Art card 350 GSM': 10, 'paper=Kraft card': 10, 'paper=Texture card': 25 },
      a: { 'lamination=Matt lamination': 0.3, 'lamination=Glossy lamination': 0.3, 'lamination=Velvet lamination': 0.6, 'lamination=Spot UV': 0.5, 'string=With hole + thread': 0.5, 'string=Hole only': 0.1 } },
    leaflet: { t: [[1000, 3.5], [2000, 2.4], [5000, 1.5], [10000, 1.1], [20000, 0.9]], pct: { 'size=A5 (5.83 × 8.27 in)': -40, 'size=1/4 Demy (8.75 × 11.25 in)': -5, 'size=1/8 Demy (5.5 × 8.75 in)': -45, 'size=DL (4 × 8.5 in)': -55,
      'paper=Offset 60 GSM': -35, 'paper=Offset 70 GSM': -30, 'paper=Offset 80 GSM': -25, 'paper=Art paper 120 GSM': 10, 'paper=Art paper 150 GSM': 25, 'paper=Newsprint': -45, 'colour=1 colour': -45, 'colour=2 colour': -30, 'colour=Black & white': -50, 'sides=Two side': 35 },
      a: { 'fold=Half fold': 0.2, 'fold=Tri fold': 0.25 } },
    poster: { t: [[500, 14], [1000, 9], [2000, 7], [5000, 5.5]], pct: { 'size=Double demy (23 × 36 in)': 100, 'size=1/2 Demy (11.5 × 18 in)': -45, 'size=A3 (11.69 × 16.54 in)': -50, 'size=A2 (16.5 × 23.4 in)': -10, 'size=20 × 30 in': 40,
      'paper=Art paper 100 GSM': -8, 'paper=Art paper 150 GSM': 12, 'paper=Art paper 170 GSM': 22, 'paper=Offset 70 GSM': -25, 'paper=Newsprint': -40, 'colour=1 colour': -40, 'colour=2 colour': -25, 'colour=Black & white': -45 },
      a: { 'lamination=Matt lamination': 3, 'lamination=Glossy lamination': 3, 'lamination=UV coating': 1.5 } },
    brochure: { t: [[500, 16], [1000, 11], [2000, 8], [5000, 6]], pct: { 'size=A3 (11.69 × 16.54 in)': 90, 'size=Legal (8.5 × 14 in)': 20, 'paper=Art paper 130 GSM': -8, 'paper=Art paper 170 GSM': 10, 'paper=Art card 200 GSM': 25, 'paper=Matt paper 150 GSM': 5, 'colour=1 colour': -40, 'colour=2 colour': -25, 'sides=One side': -25 },
      a: { 'lamination=Matt lamination': 2, 'lamination=Glossy lamination': 2, 'lamination=Velvet lamination': 4, 'lamination=Spot UV': 3, 'lamination=UV coating': 1 } },
    'file-folder': { t: [[200, 45], [500, 30], [1000, 22], [2000, 18]], pct: { 'size=A4 without pocket': -20, 'size=Legal with pocket': 15, 'paper=Art card 350 GSM': 10, 'paper=Duplex board 350 GSM': -5, 'colour=1 colour': -30, 'colour=2 colour': -20 },
      a: { 'lamination=Matt lamination': 4, 'lamination=Glossy lamination': 4, 'lamination=Velvet lamination': 7, 'lamination=Spot UV': 5, 'die=Die-cut only': -2 } },
    'menu-card': { t: [[20, 120], [50, 90], [100, 65], [200, 50]], pct: { 'size=A3 folded to A4': 60, 'size=Legal (8.5 × 14 in)': 20, 'size=A5 (5.83 × 8.27 in)': -45, 'paper=Art card 350 GSM': 10, 'paper=PVC sheet': 80, 'paper=Art paper 170 GSM': -20, 'lamination=Thermal lamination (thick)': 40, 'lamination=No lamination': -25, 'sides=One side': -30 } },
    'wall-calendar': { t: [[100, 30], [200, 22], [500, 16], [1000, 13], [2000, 11]], pg: 11, pct: { 'size=Double demy (23 × 36 in)': 90, 'size=1/2 Demy (11.5 × 18 in)': -40, 'size=15 × 20 in': -25, 'size=A3 (11.69 × 16.54 in)': -45,
      'paper=Art paper 100 GSM': -12, 'paper=Art paper 115 GSM': -6, 'paper=Offset 80 GSM': -20, 'paper=Art paper 150 GSM': 8, 'paper=Art paper 170 GSM': 15, 'paper=Art card 200 GSM': 25, 'colour=1 colour': -35, 'colour=2 colour': -20 },
      a: { 'binding=Wire-O binding (metal double loop)': 7.8, 'binding=Spiral binding (plastic coil)': 6, 'binding=Tin binding (top strip)': 4, 'binding=Stick / pasted top': 2, 'cover=Art card 250 GSM cover': 6, 'cover=Art card 300 GSM cover': 8, 'cover=Art card 300 GSM cover, laminated': 12, 'back=Grey board back': 5, 'back=Art card back (printed)': 4, 'hanger=With hook / hanger': 2, 'hanger=Hole only': 0.3, 'lamination=UV coating': 2, 'lamination=Matt lamination': 6, 'lamination=Glossy lamination': 6 } },
    'desk-calendar': { t: [[100, 60], [200, 45], [500, 35], [1000, 30]], pg: 4, pct: { 'size=7 × 5 in': -15, 'size=9 × 6 in': 10, 'size=10 × 7 in': 25, 'paper=Art card 250 GSM': 10, 'paper=Art card 300 GSM': 18 },
      a: { 'cover=Art card 300 GSM cover': 5, 'stand=Paper triangle stand': -15, 'stand=Acrylic stand': 60, 'binding=Comb binding': -2 } },
    'pocket-calendar': { t: [[500, 2.5], [1000, 1.6], [2000, 1.2], [5000, 0.9]], pct: { 'size=4 × 6 in': 80, 'paper=Art card 350 GSM': 10, 'sides=One side': -25 },
      a: { 'lamination=Matt lamination': 0.3, 'lamination=Glossy lamination': 0.3, 'lamination=Velvet lamination': 0.6, 'lamination=Spot UV': 0.5, 'lamination=UV coating': 0.15 } },
    diary: { t: [[50, 140], [100, 110], [200, 90], [500, 75], [1000, 65]], pg: 0.45, pct: { 'size=B5 (6.9 × 9.8 in)': 25, 'size=Crown 1/8 (5 × 7.5 in)': -10, 'size=Pocket (3.5 × 5.5 in)': -40, 'inner=2 colour (dated)': 15, 'inner=4 colour': 45, 'inner=Ruled only (undated)': -10,
      'paper=Offset 80 GSM': 8, 'paper=Bond 70 GSM': 12, 'paper=Cream paper 70 GSM': 10 },
      a: { 'cover=Rexine hard cover': 40, 'cover=PU leather cover': 90, 'cover=Soft cover (art card)': -35, 'binding=Perfect binding (glue)': -10, 'binding=Wire-O binding (metal double loop)': 6.5, 'binding=Spiral binding (plastic coil)': 5, 'extra=Ribbon marker': 8, 'extra=Elastic band': 12, 'extra=Gold foil logo': 15, 'extra=Ribbon + foil logo': 22 } },
    notebook: { t: [[100, 25], [200, 18], [500, 14], [1000, 12], [2000, 10]], pg: 0.22, pct: { 'size=A4 (8.27 × 11.69 in)': 60, 'size=Crown 1/8 (5 × 7.5 in)': -10, 'paper=Offset 55 GSM': -8, 'paper=Offset 70 GSM': 12 },
      a: { 'cover=Hard cover': 35, 'binding=Sewing binding': 6, 'binding=Wire-O binding (metal double loop)': 13, 'binding=Spiral binding (plastic coil)': 10, 'binding=Perfect binding (glue)': 4 } },
    book: { t: [[100, 40], [200, 28], [500, 18], [1000, 14], [2000, 12]], pg: 0.5, pct: { 'size=A4 (8.27 × 11.69 in)': 90, 'size=1/4 Demy (8.75 × 11.25 in)': 80, 'size=A5 (5.83 × 8.27 in)': 5, 'size=Crown 1/8 (5 × 7.5 in)': -10, 'inner=2 colour': 30, 'inner=4 colour': 120,
      'paper=Offset 60 GSM': -8, 'paper=Offset 80 GSM': 10, 'paper=Art paper 100 GSM': 40, 'paper=Art paper 120 GSM': 55, 'paper=Newsprint': -25 },
      a: { 'cover=Art card 300 GSM, laminated': 2, 'cover=Hard cover': 60, 'cover=Self cover (same paper)': -8, 'binding=Saddle stitch (staple)': -5, 'binding=Sewing binding': 8, 'binding=Wire-O binding (metal double loop)': 15.6, 'binding=Spiral binding (plastic coil)': 12 } },
    box: { t: [[1000, 12], [2000, 8], [5000, 5.5], [10000, 4.5], [20000, 3.8]], s: 2000, pct: { 'size=2.5 × 1 × 4.5 in (strip medicine)': -35, 'size=3 × 1.5 × 5 in (medicine)': -15, 'size=6 × 3 × 8 in (large)': 80, 'style=Crash-lock bottom': 10, 'style=Sleeve': -20, 'paper=Duplex board 250 GSM': -10, 'paper=Duplex board 350 GSM': 10, 'paper=Duplex board 400 GSM': 20, 'paper=Art card 300 GSM': 15, 'paper=Kraft board': 10, 'paper=Corrugated (3 ply)': 40,
      'colour=1 colour': -30, 'colour=2 colour': -20 },
      a: { 'lamination=Matt lamination': 1.5, 'lamination=Glossy lamination': 1.5, 'lamination=Velvet lamination': 3, 'lamination=Spot UV': 1, 'lamination=UV coating': 0.6, 'window=With window (PVC)': 1.2, 'pasting=Die-cut only (flat)': -0.8 } },
    carton: { t: [[100, 85], [200, 70], [500, 55], [1000, 45], [2000, 40]], pct: { 'size=Small 10 × 8 × 6 in': -40, 'size=Large 22 × 16 × 14 in': 70, 'paper=5 ply': 45, 'paper=7 ply': 90, 'colour=2 colour': 8, 'colour=No print': -10 } },
    'paper-bag': { t: [[200, 45], [500, 30], [1000, 22], [2000, 18], [5000, 15]], pct: { 'size=Small (8 × 10 × 3 in)': -30, 'size=Large (14 × 18 × 5 in)': 55, 'size=Bottle bag (4 × 14 × 4 in)': -35, 'paper=Kraft (brown) 150 GSM': 10, 'paper=White kraft 120 GSM': 15, 'paper=Art card 210 GSM': 35, 'paper=Art card 250 GSM': 50, 'colour=1 colour': -15, 'colour=2 colour': -10 },
      a: { 'lamination=Matt lamination': 4, 'lamination=Glossy lamination': 4, 'handle=Twisted paper handle': -2, 'handle=Ribbon handle': 3, 'handle=Die-cut handle': -4, 'handle=No handle': -5 } },
    'food-box': { t: [[500, 12], [1000, 8], [2000, 6], [5000, 4.5]], s: 1500, pct: { 'size=Small 4 × 4 × 3 in': -30, 'size=Large 8 × 8 × 3.5 in': 60, 'size=8 in pizza (8 × 8 × 1.5 in)': 50, 'size=10 in pizza (10 × 10 × 1.5 in)': 90, 'size=12 in pizza (12 × 12 × 1.75 in)': 140, 'paper=Kraft board': 5, 'paper=Corrugated (E flute)': 60, 'colour=1 colour': -25, 'colour=2 colour': -15 },
      a: { 'coating=Grease-proof coating': 0.8, 'coating=PE coated': 1.2, 'window=With window (PVC)': 1 } },
    'gift-box': { t: [[100, 220], [200, 180], [500, 140], [1000, 120]], pct: { 'type=Magnetic flap': 60, 'type=Drawer (sliding)': 35, 'type=Book style': 45, 'size=Small 6 × 4 × 2 in': -35, 'size=Large 12 × 9 × 4 in': 60, 'paper=Grey board 3 mm + art paper wrap': 15, 'paper=Kraft wrap': -5, 'paper=Texture paper wrap': 15 },
      a: { 'lamination=Matt lamination': 6, 'lamination=Glossy lamination': 6, 'lamination=Velvet lamination': 10, 'lamination=Spot UV': 8, 'foil=Gold foil': 10, 'foil=Silver foil': 10, 'foil=Emboss': 8, 'insert=Foam insert': 25, 'insert=Velvet insert': 45, 'insert=Paper insert': 8 } },
    label: { t: [[1000, 1.2], [5000, 0.6], [10000, 0.45], [50000, 0.3]], pct: { 'size=1 × 1 in': -55, 'size=2 × 1 in': -40, 'size=3 × 2 in': 40, 'size=4 × 3 in': 110, 'size=4 × 6 in': 220, 'paper=Chromo paper': -5, 'paper=Vinyl (water-proof)': 70, 'paper=Transparent': 80, 'paper=Thermal paper': -20, 'paper=Silver / gold sticker': 100, 'colour=1 colour': -30, 'colour=2 colour': -20 },
      a: { 'form=Die-cut pieces': 0.1, 'numbering=Serial / barcode numbering': 0.1 } },
    'nonwoven-bag': { t: [[200, 28], [500, 22], [1000, 18], [2000, 15]], pct: { 'size=10 × 12 in': -20, 'size=14 × 18 in': 25, 'size=16 × 20 in': 45, 'paper=Non-woven 80 GSM': 8, 'paper=Non-woven 100 GSM': 20, 'paper=Jute': 120, 'paper=Canvas / cotton': 150, 'sides=Two side': 20 },
      a: { 'handle=Loop handle': 4, 'handle=W-cut (vest)': -3, 'handle=Rope / drawstring': 6, 'colour=2 colour': 3, 'colour=Full colour (laminated)': 18 } },
    'tissue-box': { t: [[500, 9], [1000, 6.5], [2000, 5]], pct: { 'size=Cube (4.5 × 4.5 × 5 in)': -15, 'size=Car tissue (6 × 3 × 2.5 in)': -35, 'paper=Art card 300 GSM': 10, 'colour=1 colour': -25, 'colour=2 colour': -15 },
      a: { 'lamination=Matt lamination': 1, 'lamination=Glossy lamination': 1, 'lamination=Spot UV': 1, 'lamination=UV coating': 0.5 } },
    'school-forms': { t: [[100, 1.5], [500, 0.8], [1000, 0.6], [5000, 0.45]], pg: 0.35, pct: { 'size=A5 (5.83 × 8.27 in)': -45, 'size=Legal (8.5 × 14 in)': 20, 'size=FS / Foolscap (8.5 × 13.5 in)': 20, 'size=1/8 Demy (5.5 × 8.75 in)': -50, 'size=1/4 Demy (8.75 × 11.25 in)': -5, 'size=A3 (11.69 × 16.54 in)': 90,
      'paper=Offset 70 GSM': 8, 'paper=Offset 80 GSM': 15, 'paper=Art card 250 GSM': 150, 'paper=Newsprint': -25, 'colour=2 colour': 20, 'colour=4 colour (multicolour)': 60 },
      a: { 'numbering=With serial numbering': 0.2, 'binding=Centre stitch (staple)': 0.5, 'binding=Pad (gum)': 0.4, 'binding=Folded': 0.1 } },
    'medical-file': { t: [[200, 18], [500, 12], [1000, 9], [2000, 7]], pct: { 'paper=Art card 250 GSM': -10, 'paper=Offset 80 GSM': -60, 'paper=Offset 100 GSM': -55, 'size=Legal (8.5 × 14 in)': 15, 'size=FS / Foolscap (8.5 × 13.5 in)': 15, 'size=A5 (5.83 × 8.27 in)': -40, 'colour=1 colour': -30, 'colour=2 colour': -20 },
      a: { 'lamination=Matt lamination': 3, 'lamination=Glossy lamination': 3, 'lamination=Velvet lamination': 5, 'lamination=Spot UV': 4 } },
    'company-profile': { t: [[50, 120], [100, 80], [200, 60], [500, 45], [1000, 38]], pg: 3.5, pct: { 'size=A5 (5.83 × 8.27 in)': -40, 'size=Square 8 × 8 in': -15, 'paper=Art paper 130 GSM': -8, 'paper=Art paper 170 GSM': 10, 'paper=Matt paper 150 GSM': 5 },
      a: { 'cover=Art card 350 GSM + spot UV': 15, 'cover=Hard cover': 80, 'binding=Perfect binding (glue)': 10, 'binding=Wire-O binding (metal double loop)': 19.5, 'binding=Spiral binding (plastic coil)': 15 } },
    'rubber-stamp': { t: [[1, 450], [2, 420], [5, 380], [10, 350]], pct: { 'type=Pre-inked stamp': 20, 'type=Wooden handle stamp': -55, 'type=Pocket stamp': 10, 'type=Date stamp': 40, 'size=Small (up to 1.5 in)': -20, 'size=Large (2.5 in +)': 35 } },
    ticket: { t: [[500, 2], [1000, 1.3], [5000, 0.7], [10000, 0.55]], pct: { 'size=2 × 3 in': -15, 'size=3 × 5.5 in': 60, 'size=3.5 × 8 in': 120, 'paper=Art card 250 GSM': 40, 'paper=Art card 300 GSM': 55, 'colour=1 colour': -35, 'colour=2 colour': -20 },
      a: { 'numbering=With serial numbering': 0.15, 'perforation=With perforated stub': 0.1 } },
    'greeting-card': { t: [[100, 22], [200, 16], [500, 12], [1000, 9]], pct: { 'type=Bookmark': -60, 'size=2 × 6 in (bookmark)': -55, 'size=4 × 6 in': -15, 'size=6 × 8 in': 15, 'paper=Art card 350 GSM': 10, 'paper=Texture card': 20, 'paper=Metallic / pearl card': 30 },
      a: { 'foil=Gold foil': 3, 'foil=Silver foil': 3, 'foil=Spot UV': 2, 'foil=Emboss': 2, 'envelope=With envelope': 3 } },
    festoon: { t: [[100, 18], [500, 9], [1000, 7], [5000, 5]], pct: { 'size=1/2 Demy (11.5 × 18 in)': -45, 'size=Double demy (23 × 36 in)': 90, 'size=12 × 18 in': -40, 'paper=Art paper 120 GSM': 8, 'paper=Offset 70 GSM': -25, 'paper=Newsprint': -35, 'sides=One side': -25, 'colour=1 colour': -35, 'colour=2 colour': -20 },
      a: { 'string=With string / rope': 1.5, 'string=Folded top for rope': 0.5 } },
    garments: { t: [[1000, 1.2], [5000, 0.75], [10000, 0.55], [50000, 0.4]], pct: { 'size=1 × 2 in': -40, 'size=3 × 4 in': 40, 'size=4 × 6 in': 100, 'paper=Kraft card': 10, 'paper=Paper sticker': -20, 'paper=Satin / nylon tape': 40, 'paper=Duplex board': 30, 'colour=1 colour': -30, 'colour=2 colour': -20 },
      a: { 'finish=Matt lamination': 0.15, 'finish=Spot UV': 0.2, 'finish=Foil': 0.3, 'finish=Eyelet + string': 0.5, 'variable=Size / colour / barcode change': 0.1 } },
    mug: { t: [[1, 350], [10, 280], [50, 220], [100, 190], [500, 160]], pct: { 'type=Magic mug': 60, 'type=T-shirt': 50, 'type=Key ring': -50, 'type=Pen': -75, 'type=Water bottle': 40, 'type=Cushion': 60, 'sides=Two side': 10, 'sides=Wrap around': 15 }, a: { 'pack=Gift box': 30 } },
    'id-badge': { t: [[10, 60], [50, 40], [100, 30], [500, 22]], pct: { 'type=Card holder': -60, 'type=Pin badge': -30, 'type=Name badge (acrylic)': 100, 'type=Event badge': -50, 'size=15 mm': -10, 'size=25 mm': 15, 'colour=1 colour': -20, 'colour=2 colour': -10 }, a: { 'hook=Safety break': 3 } },
    'id-card': { t: [[1, 120], [10, 90], [50, 60], [100, 45], [500, 35]], pct: { 'paper=Art card + lamination': -60, 'paper=Smart / RFID card': 150, 'sides=One side': -15 }, a: { 'extra=Card + holder': 20, 'extra=Card + holder + ribbon': 45 } },
    lamination: { t: [[1, 20], [10, 15], [50, 10], [100, 8], [500, 6]], pct: { 'size=A3': 80, 'size=Legal': 20, 'size=Demy (18 × 23 in)': 250, 'size=Double demy (23 × 36 in)': 500, 'size=ID card size': -60, 'type=Matt': 10, 'type=Thermal (thick pouch)': 40, 'type=Velvet': 60, 'sides=One side': -40 } },
    binding: { t: [[1, 60], [5, 50], [10, 45], [50, 40], [100, 35]], pct: { 'type=Wire-O binding (metal double loop)': 30, 'type=Comb binding': -10, 'type=Perfect binding (glue)': 20, 'type=Hard cover binding': 250, 'type=Tape binding': -30, 'size=A5': -15, 'size=Legal': 10, 'size=A3': 60,
      'thickness=51–100 pages': 30, 'thickness=101–200 pages': 60, 'thickness=200+ pages': 100 } },
    'die-cutting': { t: [[500, 1.2], [1000, 0.9], [2000, 0.7], [5000, 0.55]], pct: { 'size=Double demy (23 × 36 in)': 50, 'size=20 × 30 in': 30, 'size=1/2 Demy (11.5 × 18 in)': -25 } },
    cutting: { t: [[100, 1], [500, 0.4], [1000, 0.3], [5000, 0.2]], a: { 'type=Numbering': 0.2, 'type=Perforation': 0.1, 'type=Creasing': 0.05 } },
  };
  for (const p of CATALOG) {
    const x = PRICES[p.key]; if (!x) continue;
    p.price = { tiers: x.t.map(([q, pr]) => ({ q, p: pr })), add: { ...(x.a || {}) }, pct: { ...(x.pct || {}) }, page: x.pg || 0, setup: x.s || 0 };
    p.price_src = 'market';
  }
  /* extra production templates the catalog uses (added to a business's list when missing) */
  const TEMPLATES = [
    { name: 'Calendar', steps: ['Design', 'Design approval', 'Plate', 'Printing', 'UV / lamination', 'Cutting', 'Spiral / tin binding', 'Hook fitting', 'Packing', 'Submit to office'] },
  ];
  const GROUPS = ['Cards & stationery', 'Marketing', 'Calendars, diaries & books', 'Packaging', 'School, office & medical', 'Garments', 'Promotional & gifts', 'Services & counter'];
  /* soft colour for each group's tiles */
  const GROUP_COLOR = { 'Cards & stationery': '#3b82f6', Marketing: '#f97316', 'Calendars, diaries & books': '#8b5cf6', Packaging: '#14b8a6', 'School, office & medical': '#0ea5e9', Garments: '#ec4899', 'Promotional & gifts': '#eab308', 'Services & counter': '#22c55e' };
  const COLS = ['size', 'paper', 'gsm', 'colour', 'sides', 'finishing', 'desc'];

  /** how the unit price is made — every part, so staff can see (and trust) the automatic price */
  function priceParts(p, specs, qty) {
    const pr = p.price || {}; qty = +qty || 0; const parts = [];
    const tiers = (pr.tiers || []).filter(t => +t.p > 0).sort((a, b) => a.q - b.q);
    let base = 0, tq = 0;
    if (tiers.length) { base = +tiers[0].p; tq = tiers[0].q; for (const t of tiers) if (qty >= +t.q) { base = +t.p; tq = t.q; } parts.push({ label: `${tq}+ ${p.unit || 'pcs'}`, v: base }); }
    if (+pr.page && p.pageField && +specs[p.pageField]) { const v = +pr.page * +specs[p.pageField]; base += v; const pf = (p.fields || []).find(f => f.k === p.pageField); parts.push({ label: `${specs[p.pageField]} ${pf?.suffix ? pf.suffix.replace(/([^s])$/, '$1s') : (pf?.label || 'pages').toLowerCase()} × ৳${pr.page}`, v }); }
    let pct = 0;
    for (const f of p.fields || []) { const x = (pr.pct || {})[`${f.k}=${specs[f.k]}`]; if (x) { pct += +x; parts.push({ label: `${specs[f.k]} ${x > 0 ? '+' : ''}${x}%`, v: Math.round(base * x) / 100 }); } }
    let unit = base * (1 + pct / 100);
    for (const f of p.fields || []) { const a = (pr.add || {})[`${f.k}=${specs[f.k]}`]; if (a) { unit += +a; parts.push({ label: specs[f.k], v: +a }); } }
    if (+pr.setup && qty > 0) { unit += +pr.setup / qty; parts.push({ label: `job charge ৳${pr.setup} ÷ ${qty}`, v: +pr.setup / qty }); }
    unit = Math.max(0, Math.round(unit * 100) / 100);
    return { unit: tiers.length || +pr.page ? unit : 0, parts };
  }
  /** unit price from the business's price list; 0 = no price set */
  const priceOf = (p, specs, qty) => priceParts(p, specs, qty).unit;
  /** spec choices → the order item's columns (size, paper, colour, sides, finishing, description) */
  function toItem(p, specs) {
    const out = { size: '', paper: '', gsm: '', colour: '', sides: '', finishing: [], desc: [] };
    for (const f of p.fields || []) {
      let v = specs[f.k]; if (v === undefined || v === null || v === '') continue; v = String(v);
      if ((f.to === 'finishing' || f.to === 'desc') && /^(No |None$|Card only$|Loose sheets$|Single card$|Ruled only)/i.test(v) && !/^Ruled only/.test(v)) continue;   // "no lamination" etc. need not be printed
      if (f.type === 'num') { const n = +v, sx = f.suffix || ''; v = `${v} ${n === 1 ? sx.replace(/s$/, '') : sx.replace(/([^s])$/, '$1s')}`.trim(); }
      const gsm = f.to === 'paper' && /(\d+)\s*GSM/i.exec(v);
      if (gsm) { out.gsm = gsm[1]; v = v.replace(/\s*\d+\s*GSM/i, '').replace(/,\s*$/, '').trim(); }
      if (f.to === 'finishing' || f.to === 'desc') out[f.to].push(f.type === 'num' && !f.suffix ? `${f.label}: ${v}` : v);
      else out[f.to] = v;
    }
    return { size: out.size, paper: out.paper, gsm: out.gsm, colour: out.colour, sides: out.sides, finishing: out.finishing.join(', '), description: out.desc.join(' · ') };
  }
  const defaults = p => Object.fromEntries((p.fields || []).map(f => [f.k, f.def ?? f.opts[0]]));
  /** a business's saved list + any standard products added to the app since it was saved */
  const emptyPrice = pr => !pr || (!(pr.tiers || []).some(t => +t.p > 0) && !+pr.page && !+pr.setup && !Object.keys(pr.add || {}).length && !Object.keys(pr.pct || {}).length);
  function merge(saved, known) {
    if (!Array.isArray(saved) || !saved.length) return CATALOG;
    const have = new Set(saved.map(p => p.key)), seen = new Set(known || saved.map(p => p.key));
    const std = Object.fromEntries(CATALOG.map(p => [p.key, p]));
    // a product saved before starting prices existed gets them; prices the business set itself are never touched
    const list = saved.map(p => (emptyPrice(p.price) && std[p.key] ? { ...p, price: std[p.key].price, price_src: 'market' } : p));
    return [...list, ...CATALOG.filter(p => !have.has(p.key) && !seen.has(p.key))];
  }
  return { CATALOG, TEMPLATES, GROUPS, GROUP_COLOR, COLS, PRICES, priceOf, priceParts, toItem, defaults, merge };
});
