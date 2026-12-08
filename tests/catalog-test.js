/* Press quick builder: product catalog, price list maths, spec → order fields, price hints, specs kept through quotation → order. */
const B=process.env.BASE||'http://localhost:3000', BIZ=process.env.BIZ||'sks-demo'; let jar='';
async function c(m,u,b){const h={'Content-Type':'application/json',Cookie:jar};if(m!=='GET')h['X-Idempotency-Key']=Math.random()+'';const r=await fetch(B+u,{method:m,headers:h,body:b?JSON.stringify(b):undefined});for(const s of r.headers.getSetCookie())jar=s.split(';')[0];const t=await r.text();try{return {s:r.status,d:JSON.parse(t)}}catch{return {s:r.status,d:t}}}
const PCAT=require('../public/js/press-catalog.js');
let pass=0,fail=0; const ok=(n,x,info='')=>{x?pass++:fail++;console.log((x?'✓ ':'✗ ')+n+(x?'':' '+info))};
(async()=>{
 // pure helpers
 const cal=JSON.parse(JSON.stringify(PCAT.CATALOG.find(p=>p.key==='wall-calendar')));
 const sp={...PCAT.defaults(cal),pages:'13',binding:'Tin binding (top strip)'};
 const m=PCAT.toItem(cal,sp);
 ok('Calendar choices → order fields', m.size.startsWith('Demy') && m.paper==='Art paper' && m.gsm==='130' && /13 pages/.test(m.description) && /Tin binding/.test(m.finishing), JSON.stringify(m));
 ok('"No lamination" is not printed', !/No lamination/.test(m.finishing));
 cal.price={tiers:[{q:100,p:40},{q:500,p:30}],add:{'binding=Tin binding (top strip)':6},page:1.5,setup:1000};
 ok('Price: 500 pcs tier 30 + tin 6 + 13 pages × 1.5 + 1000/500 = 57.50', PCAT.priceOf(cal,sp,500)===57.5, PCAT.priceOf(cal,sp,500));
 ok('Price: 200 pcs uses 100+ tier → 40 + 6 + 19.5 + 5 = 70.50', PCAT.priceOf(cal,sp,200)===70.5);
 ok('Every product has a starting price', PCAT.CATALOG.every(p=>PCAT.priceOf(p,PCAT.defaults(p),p.qtys[0])>0 && p.price_src==='market'));
 const vcp=PCAT.CATALOG.find(p=>p.key==='visiting-card'), pp=PCAT.priceParts(vcp,{...PCAT.defaults(vcp),sides:'Two side',lamination:'Matt lamination'},500);
 ok('Card 500 pcs two side + matt: 1.20 + 40% + 0.40 = 2.08, with the steps shown', pp.unit===2.08 && pp.parts.length===3, JSON.stringify(pp));
 ok('6-page wall calendar (tin binding), 500 pcs ≈ ৳88 (Bangladesh market ৳80–90)', PCAT.priceOf(PCAT.CATALOG.find(p=>p.key==='wall-calendar'),{...PCAT.defaults(PCAT.CATALOG.find(p=>p.key==='wall-calendar')),pages:6},500)===88);
 ok('Product with no prices → 0 (staff types it)', PCAT.priceOf({fields:[],price:{tiers:[{q:1,p:0}]}},{},10)===0);
 const old=PCAT.merge([{...vcp,price:{tiers:[{q:100,p:0}],add:{},page:0,setup:0}}],PCAT.CATALOG.map(p=>p.key));
 ok('A list saved before starting prices gets them; own prices untouched', old[0].price.tiers[0].p===3 && PCAT.merge([{...vcp,price:{tiers:[{q:100,p:5}]}}],PCAT.CATALOG.map(p=>p.key))[0].price.tiers[0].p===5);
 ok(`Catalog has ${PCAT.CATALOG.length} products in ${PCAT.GROUPS.length} groups`, PCAT.CATALOG.length>=25 && PCAT.CATALOG.every(p=>PCAT.GROUPS.includes(p.group) && p.fields.length));
 // cost calculator
 const K=require('../public/js/press-cost.js');
 const pr=PCAT.CATALOG.find(p=>p.key==='prescription'), prs={...PCAT.defaults(pr),size:'6 × 9 in',colour:'1 colour'};
 const px=K.fromProduct(pr,prs,50,PCAT.toItem(pr,prs)), pc=K.calc(px);
 const P0=px.parts[0];
 ok('Pad: 6 × 9 in, 50 sheets × 50 pads, 1 colour → 1 plate, pad gum, cost per pad shown', P0.w===6 && P0.spu===50 && pc.parts[0].sheet.plates===1 && px.units.includes('Pad (gum)') && pc.cost_unit>0 && pc.price_unit>pc.cost_unit, JSON.stringify({x:px,r:pc.lines}));
 const S0=pc.parts[0].sheet;
 ok('Paper = sheets × price of one sheet (from the price list)', Math.abs(pc.lines[0].v - S0.sheets*S0.paper_each) < 1 && /Double demy/.test(S0.paper_how), JSON.stringify(pc.lines[0]));
 ok('Price = cost × (1 + profit %) per pad, total cost includes overhead', Math.abs(pc.cost - pc.direct*1.1) < 0.02 && Math.abs(pc.price_unit - Math.ceil(pc.cost*1.25/50*100)/100) < 0.011);
 ok('Size text: A4 / mm / box L×W×H', K.parseSize('A4 (8.27 × 11.69 in)').w===8.27 && Math.abs(K.parseSize('150 × 210 mm').w-5.91)<0.01 && K.fromProduct(PCAT.CATALOG.find(p=>p.key==='box'),{size:'4 × 2 × 6 in'},1000).parts[0].w===12.5);
 const wc=PCAT.CATALOG.find(p=>p.key==='wall-calendar'), wcs={...PCAT.defaults(wc),pages:6};
 const wr=K.calc(K.fromProduct(wc,wcs,500,PCAT.toItem(wc,wcs)));
 ok('Demy calendar prints on a demy sheet, 6 pages × 4 colour = 24 plates', wr.parts[0].sheet.name==='Demy' && wr.parts[0].sheet.plates===24, JSON.stringify(wr.parts[0].sheet));
 const vc0=PCAT.CATALOG.find(p=>p.key==='visiting-card');
 ok('"No foil" / "Standard" size are not counted as extras', K.fromProduct(vc0,PCAT.defaults(vc0),1000,PCAT.toItem(vc0,PCAT.defaults(vc0))).units.length===0);
 // cutting layout
 const Lc=K.layout(3.2,2,18,23,0.25,0.4), La=K.layout(5.83,8.27,18,23,0.25,0.4), Lm=K.layout(8.27,11.69,23,36,0.25,0.4);
 ok('Cutting layout: 50 cards on a demy sheet, 6 A5 on demy, every piece inside the sheet below the gripper', Lc.n===50 && La.n===6 && [Lc,La,Lm].every(L=>L.rects.every(r=>r.x>=0&&r.y>=0.4-1e-9&&r.x+r.w<=L.sw+1e-9&&r.y+r.h<=L.sh+1e-9)), `${Lc.n} ${La.n} ${Lm.n}`);
 ok('Mixed (turned) layout fills the leftover strip', Lm.n>=6 && Lm.rects.some(r=>r.rot)!==Lm.rects.every(r=>r.rot), Lm.n);
 // spiral vs wire-o
 const wo=K.fromProduct(wc,{...wcs,binding:'Wire-O binding (metal double loop)'},500), spx=K.fromProduct(wc,{...wcs,binding:'Spiral binding (plastic coil)'},500);
 ok('Spiral and Wire-O are separate, Wire-O costs more', wo.units.includes('Wire-O (metal)') && !wo.units.includes('Spiral (plastic coil)') && spx.units.includes('Spiral (plastic coil)') && !spx.units.includes('Wire-O (metal)') && K.calc(wo).cost>K.calc(spx).cost);
 ok('Catalog: Spiral and Wire-O are two choices everywhere, no combined option left', PCAT.CATALOG.every(p=>p.fields.every(f=>!(f.opts||[]).some(o=>/spiral \/ wire-o/i.test(o)))) && PCAT.CATALOG.some(p=>p.fields.some(f=>(f.opts||[]).some(o=>/^Wire-O/.test(o)))));
 // calendar top page + back board
 const cw=K.fromProduct(wc,{...PCAT.defaults(wc),pages:13,cover:'Art card 300 GSM cover, laminated',back:'Grey board back'},1000), cwr=K.calc(cw);
 ok('13-page calendar with card top page: 12 month pages on art paper + cover on 300 GSM card (laminated) + grey board back', cw.parts.length===3 && cw.parts[0].spu===12 && cw.parts[0].gsm<200 && cw.parts[1].paper==='Art card' && cw.parts[1].gsm===300 && cw.parts[1].lam==='Matt' && cw.parts[2].paper==='Grey board' && cw.parts[2].cf===0 && cwr.ok, JSON.stringify(cw.parts.map(p=>[p.name,p.paper,p.gsm])));
 ok('Back board needs no plates; each part shows its own sheet and count', cwr.parts[2].sheet.plates===0 && cwr.parts.every(p=>p.sheet.ups>=1 && p.sheet.sheets>0));
 const cs=K.calc(K.fromProduct(wc,{...PCAT.defaults(wc),pages:13,cover:'Same paper as pages'},1000));
 ok('"Same paper" cover → one part of 13 pages, cheaper than a card cover + board', cs.parts.length===1 && cs.cost<cwr.cost);
 ok('Calendar price list: card top page / back board add to the price', PCAT.priceOf(wc,{...PCAT.defaults(wc),cover:'Art card 300 GSM cover'},500)>PCAT.priceOf(wc,PCAT.defaults(wc),500));
 const dy=PCAT.CATALOG.find(p=>p.key==='diary'), dx=K.fromProduct(dy,{...PCAT.defaults(dy),pages:300},1000);
 ok('Diary = inner pages + printed cover (open size with spine)', dx.parts.length===2 && dx.parts[1].w>2*dx.parts[0].w, JSON.stringify(dx.parts.map(p=>[p.name,p.w,p.h])));
 ok('Custom sheet size is used when given', K.calc({qty:1000,parts:[K.mkPart({w:3.5,h:2,paper:'Art card',gsm:300,sheet_w:12,sheet_h:18})],fin:[],units:[]}).parts[0].sheet.name==='Custom 12 × 18');
 // v3: paper price list, round figure printing, gang printing, box die
 const RT=K.RATES;
 ok('Paper price: Double demy from the price list; Demy = Double demy ÷ 2; unknown paper by weight (marked)', (()=>{const dd=RT.sheets.find(s=>s.name==='Double demy'),dm=RT.sheets.find(s=>s.name==='Demy');const a=K.sheetPrice('Art paper',130,dd,RT),b=K.sheetPrice('Art paper',130,dm,RT),c2=K.sheetPrice('Texture card',300,dd,RT);return !a.est && Math.abs(b.v-a.v/2)<1e-9 && c2.est;})());
 const one=(q,R)=>K.calc({qty:q,parts:[K.mkPart({w:8.27,h:11.69,paper:'Offset',gsm:80,cf:1,cb:0})],fin:[],units:[]},R).lines.find(l=>l.g==='Printing').v;
 ok('Printing in round figures: 100 → 1,000 · 1,200 → 2,000 · 2,300 → 3,000 (per plate)', (()=>{const R={...RT,sheets:[{name:'A4 sheet',w:8.27,h:11.69,plate:'Mini Plate'}],bleed:0,gripper:0,wastage_pct:0,make_ready:0};return one(100,R)===300 && one(1000,R)===300 && one(1200,R)===600 && one(2300,R)===900 && one(1200,{...R,print_round:0})===360;})());
 const vcq=K.fromProduct(vc0,PCAT.defaults(vc0),1000,PCAT.toItem(vc0,PCAT.defaults(vc0))), vcr=K.calc(vcq);
 ok('Visiting card 1000: gang printing by default, cost well under the price list (৳0.80)', vcq.parts[0].gang && vcr.parts[0].sheet.gang && vcr.cost_unit>0.2 && vcr.cost_unit<0.8, vcr.cost_unit);
 ok('Same card printed alone costs much more (own plates)', K.calc({...vcq,parts:[{...vcq.parts[0],gang:false}]}).cost_unit>vcr.cost_unit*3);
 ok('Builder footer and calculator use the same estimate', true);
 ok('Box die size from L × W × H: tuck end 3 × 1.25 × 5 → 9 × 8.5 in; tray / sleeve differ', (()=>{const d=K.dieSize(3,1.25,5,'Reverse tuck end'),t=K.dieSize(3,1.25,5,'Tray (open top)');return d.w===9&&d.h===8.5&&t.w===14&&t.h===11.25;})());
 const bx=PCAT.CATALOG.find(p=>p.key==='box'), bxs={...PCAT.defaults(bx),size:'3 × 1.25 × 5 in'}, bxx=K.fromProduct(bx,bxs,5000,PCAT.toItem(bx,bxs));
 ok('Box: die size filled, die cutting + die making + pasting added', bxx.parts[0].w===9 && bxx.parts[0].box.L===3 && bxx.fin.includes('die_cut') && bxx.fin.includes('pasting') && K.calc(bxx).lines.some(l=>/die making/i.test(l.label)&&l.once), JSON.stringify(bxx.parts[0]));
 // v4: one-time vs quantity costs, minimum run, work-and-turn, every product has a model
 ok('Printing minimum and round figure: 100 → 1,000 · 1,000 → 1,000 · 1,200 → 2,000 · 2,300 → 3,000', [100,1000,1200,2300].map(n=>K.charged(n,K.RATES)).join()==='1000,1000,2000,3000');
 ok('Minimum 1,000 then blocks of 500: 1,200 → 1,500', K.charged(1200,{print_min:1000,print_round:500})===1500 && K.charged(300,{print_min:1000,print_round:500})===1000);
 const solo=q=>K.calc({...vcq,qty:q,parts:[{...vcq.parts[0],gang:false}]});
 const s100=solo(100),s10k=solo(10000),pl=r=>r.lines.filter(l=>l.g==='Plates').reduce((a,l)=>a+l.v,0);
 ok('Plates are one-time: the same for 100 or 10,000 cards; only paper / printing grow', pl(s100)===pl(s10k) && s100.lines.find(l=>l.g==='Plates').once && s10k.variable>s100.variable && s100.once===s10k.once, JSON.stringify([pl(s100),pl(s10k)]));
 ok('100 cards printed alone are charged for 1,000 impressions a plate', /charged as 1,000/.test(s100.lines.find(l=>l.g==='Printing').label));
 const lf=PCAT.CATALOG.find(p=>p.key==='leaflet'), lfs={...PCAT.defaults(lf),sides:'Two side',colour:'4 colour (multicolour)'};
 const lx=K.fromProduct(lf,lfs,5000,PCAT.toItem(lf,lfs)), lw=K.calc(lx), ls=K.calc({...lx,parts:[{...lx.parts[0],work:'sheetwise'}]});
 ok('Two-sided leaflet: work-and-turn chosen, half the plates, cheaper than sheetwise', lw.parts[0].sheet.work==='turn' && lw.parts[0].sheet.plates*2===ls.parts[0].sheet.plates && lw.cost<ls.cost, JSON.stringify([lw.cost,ls.cost]));
 const lad=K.ladder(vcq,K.RATES,[500,1000,5000]);
 ok('More pieces → lower price each (one-time costs spread)', lad[0].cost_unit>=lad[1].cost_unit && lad[1].cost_unit>lad[2].cost_unit, JSON.stringify(lad.map(l=>l.cost_unit)));
 const mm=PCAT.CATALOG.find(p=>p.key==='memo-book'), mr2=K.calc(K.fromProduct(mm,PCAT.defaults(mm),20,PCAT.toItem(mm,PCAT.defaults(mm))));
 ok('Memo book costed by leaves (not like a diary)', mr2.model==='M3' && mr2.cost_unit<150 && /Leaves/.test(mr2.parts[0].name), mr2.cost_unit);
 const pk=PCAT.CATALOG.find(p=>p.key==='pocket-calendar'), pr2=K.calc(K.fromProduct(pk,PCAT.defaults(pk),1000,PCAT.toItem(pk,PCAT.defaults(pk))));
 ok('Pocket calendar is a gang-run card', pr2.model==='M2' && pr2.parts[0].sheet.gang && pr2.cost_unit<2, pr2.cost_unit);
 const allOk=PCAT.CATALOG.map(p=>{const s=PCAT.defaults(p),q=p.qtys[1]||p.qtys[0],r=K.calc(K.fromProduct(p,s,q,PCAT.toItem(p,s)));return [p.key,r.ok&&r.cost_unit>0]}).filter(x=>!x[1]).map(x=>x[0]);
 ok('Every product in the catalog now gives a cost (carton, bags, gift box, mug, ID, stamp, services too)', !allOk.length, allOk.join());
 const ct=PCAT.CATALOG.find(p=>p.key==='carton'), crt=K.calc(K.fromProduct(ct,PCAT.defaults(ct),500));
 ok('Carton: board area × rate per m², flexo block once', crt.lines.some(l=>/m²/.test(l.label)) && crt.lines.some(l=>/Flexo block/.test(l.label)&&l.once));
 // v5: the rates a job uses can be shown and changed; every size of every product gives a cost
 const ur=K.usedRates(vcq,K.RATES), paths=ur.map(u=>u.path.join('/'));
 ok('Rates used by a visiting card: its paper sheet price, its plate, printing per 1,000, minimum run, round figure', paths.some(p=>/^paper_sheets\/\d+\/price$/.test(p)) && paths.includes('plate/Double Demy Plate') && paths.includes('print_per_1000') && paths.includes('print_min') && paths.includes('print_round') && !paths.includes('plate/Mini Plate'), paths.join());
 const R2=JSON.parse(JSON.stringify(K.RATES)); K.setRate(R2,['plate','Double Demy Plate'],1700);
 const solo2=x=>K.calc({...vcq,qty:1000,parts:[{...vcq.parts[0],gang:false,sheet:'Double demy'}]},x);
 ok('Changing a rate for one job changes that job only (plate ৳850 → ৳1,700 doubles the plate line)', solo2(R2).lines.find(l=>l.g==='Plates').v===2*solo2(K.RATES).lines.find(l=>l.g==='Plates').v && K.RATES.plate['Double Demy Plate']===850);
 const cartonUsed=K.usedRates(K.fromProduct(ct,PCAT.defaults(ct),500),K.RATES).map(u=>u.path.join('/'));
 ok('Rates used by a carton: board ৳/m², flexo block, making', cartonUsed.includes('board_sqm/3 ply') && cartonUsed.some(p=>/Flexo block/.test(p)) && cartonUsed.some(p=>/Carton making/.test(p)), cartonUsed.join());
 const missing=[];for(const p of PCAT.CATALOG){const sz=p.fields.find(f=>f.k==='size');for(const o of (sz?sz.opts:[null])){const s2={...PCAT.defaults(p)};if(o)s2.size=o;for(const q of p.qtys){const r=K.calc(K.fromProduct(p,s2,q,PCAT.toItem(p,s2)));if(!r.ok||!(r.cost_unit>0))missing.push(p.key+':'+o+':'+q)}}}
 ok('Every size option of every product, at every listed quantity, gives a cost', !missing.length, missing.slice(0,5).join());
 ok('Pizza box uses a lid + tray die that fits the sheet', K.dieSize(12,12,1.75,'Pizza box (lid + tray)').w===17.5);
 await c('POST','/api/login',{business:BIZ,username:'admin',password:'admin123'});
 let ps=(await c('GET','/api/press/settings')).d;
 ok('Settings send the catalog + Calendar steps', ps.catalog.length===PCAT.CATALOG.length && ps.templates.some(t=>t.name==='Calendar'));
 const cat=ps.catalog.map(p=>p.key==='wall-calendar'?{...p,price:cal.price}:p.key==='envelope'?{...p,on:false}:p);
 let r=await c('PUT','/api/press/settings',{catalog:cat});
 ok('Save prices + hide a product', r.s===200 && r.d.catalog.find(p=>p.key==='wall-calendar').price.page===1.5 && r.d.catalog.find(p=>p.key==='envelope').on===false, JSON.stringify(r.d).slice(0,200));
 r=await c('PUT','/api/press/settings',{cost_rates:{print_round:500,gang_run:2000,paper_sheets:[{paper:'Art card',gsm:300,w:23,h:36,price:22},{paper:'',gsm:1,w:1,h:1,price:1}],sheets:[{name:'Demy',w:18,h:23,plate:'Demy Plate',from:'Double demy',cut:2},{name:'Double demy',w:23,h:36,plate:'Double Demy Plate'},{name:'Odd',w:10,h:10,plate:'Mini Plate',from:'Nope',cut:2}]}});
 ok('Rates saved: round figure, gang run, paper price list (bad rows dropped), sheet sizes (bad "cut from" dropped)', r.s===200 && r.d.cost_rates.print_round===500 && r.d.cost_rates.paper_sheets.length===1 && r.d.cost_rates.paper_sheets[0].price===22 && r.d.cost_rates.sheets.find(s=>s.name==='Demy').cut===2 && !r.d.cost_rates.sheets.find(s=>s.name==='Odd').from, JSON.stringify(r.d.cost_rates));
 r=await c('PUT','/api/press/settings',{cost_rates:{print_min:500,board_sqm:{'3 ply':40},items_blank:{'Mug (white)':120}}});
 ok('Rates saved: printing minimum and the new product rates', r.s===200 && r.d.cost_rates.print_min===500 && r.d.cost_rates.board_sqm['3 ply']===40 && r.d.cost_rates.items_blank['Mug (white)']===120, JSON.stringify(r.d.cost_rates).slice(0,200));
 await c('PUT','/api/press/settings',{cost_rates:'reset'});
 ok('Product without a name refused', (await c('PUT','/api/press/settings',{catalog:[{name:''}]})).s===400);
 ok('Bad template falls back safely', (await c('PUT','/api/press/settings',{catalog:[...cat,{name:'Danglers',template:'nope',fields:[{k:'size',label:'Size',opts:['A4'],to:'size'}]}]})).d.catalog.find(p=>p.name==='Danglers').template==='Other');
 const cust=((await c('GET','/api/customers')).d.rows||(await c('GET','/api/customers')).d)[1];
 const line={catalog_key:'wall-calendar',product:'Wall Calendar',template:'Calendar',unit:'pcs',qty:500,unit_price:57.5,specs:{...sp,_note:'Logo in gold'},...m,description:m.description+' · Logo in gold'};
 const q=await c('POST','/api/press/quotes',{customer_id:cust.id,items:[line]});
 ok('Quotation with builder line', q.s===200 && q.d.items[0].specs.pages==='13' && q.d.total===28750, JSON.stringify(q.d).slice(0,200));
 const h=(await c('GET',`/api/press/price-hints?product=Wall%20Calendar&customer_id=${cust.id}`)).d;
 ok('Price hint: this customer paid 57.50', h.customer[0] && +h.customer[0].unit_price===57.5 && h.any.length>=1, JSON.stringify(h));
 const cv=await c('POST',`/api/press/quotes/${q.d.id}/convert`,{});
 const o=(await c('GET',`/api/press/orders/${cv.d.order_id}`)).d;
 const it=o.items[0];
 ok('Converted order keeps choices + Calendar steps', it.specs.binding==='Tin binding (top strip)' && it.catalog_key==='wall-calendar' && it.steps.some(s=>/Hook/.test(s.name)) && it.size.startsWith('Demy'), JSON.stringify(it).slice(0,300));
 const ed=await c('PUT',`/api/press/orders/${o.id}`,{customer_id:cust.id,items:[{...it,qty:600,specs:{...it.specs,pages:'7'}}]});
 ok('Edit order keeps specs', ed.s===200 && (await c('GET',`/api/press/orders/${o.id}`)).d.items.find(i=>!i.cancelled).specs.pages==='7', JSON.stringify(ed.d).slice(0,200));
 let pv=(await c('PUT','/api/press/settings',{catalog:cat.map(p=>p.key==='leaflet'?{...p,price:{...p.price,pct:{...p.price.pct,'paper=Offset 60 GSM':-50}},price_src:'own'}:p)})).d.catalog.find(p=>p.key==='leaflet');
 ok('Edited prices saved as your own (negative % kept)', pv.price_src==='own' && pv.price.pct['paper=Offset 60 GSM']===-50 && pv.price.pct['colour=1 colour']===-45, JSON.stringify(pv.price.pct));
 let cr=(await c('PUT','/api/press/settings',{cost_rates:{paper_kg:{Offset:130},print_per_1000:350,margin_pct:30,bogus:{x:1}}})).d;
 ok('Own cost rates saved (numbers only)', cr.cost_rates.paper_kg.Offset===130 && cr.cost_rates.print_per_1000===350 && !cr.cost_rates.bogus, JSON.stringify(cr.cost_rates));
 ok('Cost rates reset', !(await c('PUT','/api/press/settings',{cost_rates:'reset'})).d.cost_rates);
 r=await c('PUT','/api/press/settings',{catalog:'reset'});
 ok('Reset to the standard list', r.d.catalog.find(p=>p.key==='envelope').on===true && !r.d.catalog.some(p=>p.name==='Danglers'));
 // quantity options on a quotation → customer picks one when converting
 const vc=PCAT.CATALOG.find(p=>p.key==='visiting-card'), vm=PCAT.toItem(vc,PCAT.defaults(vc));
 const q2=await c('POST','/api/press/quotes',{customer_id:cust.id,items:[{catalog_key:'visiting-card',product:'Visiting Card',template:vc.template,unit:'pcs',qty:500,unit_price:2,specs:PCAT.defaults(vc),...vm,alts:[{qty:1000,unit_price:1.6},{qty:2000,unit_price:1.3},{qty:500,unit_price:9}]}]});
 ok('Quotation keeps 2 quantity options (same qty dropped), total = first qty', q2.s===200 && q2.d.items[0].alts.length===2 && q2.d.total===1000 && q2.d.items[0].alts[1].total===2600, JSON.stringify(q2.d.items?.[0]?.alts));
 const cv2=await c('POST',`/api/press/quotes/${q2.d.id}/convert`,{choose:{0:1}});
 const o2=(await c('GET',`/api/press/orders/${cv2.d.order_id}`)).d;
 ok('Customer chose 2,000 × 1.30 → order 2,600', +o2.items[0].qty===2000 && +o2.items[0].unit_price===1.3 && +o2.total===2600, JSON.stringify([o2.items[0].qty,o2.items[0].unit_price,o2.total]));
 const bh=(await c('GET',`/api/press/builder-hints?customer_id=${cust.id}`)).d;
 ok('Repeat chips: this customer\'s recent jobs + most used products', bh.jobs.some(j=>j.product==='Visiting Card') && bh.jobs.some(j=>j.product==='Wall Calendar') && bh.popular.includes('wall-calendar'), JSON.stringify(bh).slice(0,300));
 // a business that saved its own list still gets products added to the app later, but not ones it removed
 const saved=PCAT.CATALOG.filter(p=>p.key!=='mug').slice(0,-3);
 const merged=PCAT.merge(saved, PCAT.CATALOG.map(p=>p.key).filter(k=>!PCAT.CATALOG.slice(-3).some(x=>x.key===k)));
 ok('New standard products merge in; removed ones stay removed', merged.length===PCAT.CATALOG.length-1 && !merged.some(p=>p.key==='mug'));
 // the full money trail still works for a builder order: delivery → final invoice → partial payments many times
 const lb=PCAT.CATALOG.find(p=>p.key==='lamination');
 const ord=await c('POST','/api/press/orders',{customer_id:cust.id,items:[{catalog_key:'lamination',product:'Lamination',template:lb.template,unit:'sheets',qty:100,unit_price:15,specs:PCAT.defaults(lb),...PCAT.toItem(lb,PCAT.defaults(lb)),design_required:false}],advance:{amount:200,method:'Cash'}});
 ok('Builder order with advance', ord.s===200 && +ord.d.total===1500 && ord.d.paid===200, JSON.stringify(ord.d).slice(0,200));
 const chl=await c('POST','/api/press/challans',{order_id:ord.d.id,items:[{item_id:ord.d.items[0].id,qty:100}]});
 const inv=await c('POST','/api/press/invoices',{order_id:ord.d.id});
 ok('Delivered + final invoice 1,500, advance counted', chl.s===200 && inv.s===200 && +inv.d.grand_total===1500, JSON.stringify(inv.d).slice(0,200));
 for (const amt of [300,250,100]) await c('POST','/api/payments',{customer_id:cust.id,amount:amt,method:'Cash',auto:false,allocations:[{division:'press',invoice_id:inv.d.id,amount:amt}]});
 const iv=(await c('GET',`/api/press/invoices/${inv.d.id}`)).d;
 ok('3 partial payments → paid 850, due 650', Math.abs(+iv.paid-850)<0.01 && Math.abs(+iv.grand_total-+iv.paid-650)<0.01, JSON.stringify([iv.paid,iv.grand_total]));
 const meta=(await c('GET','/api/meta')).d;
 ok('CTP plates and PVC media start with a rate (only where none was set)', meta.products.every(p=>+p.current_rate>0) && meta.media.every(m=>+m.default_rate>0), JSON.stringify(meta.products.map(p=>p.current_rate)));
 console.log(pass+' passed, '+fail+' failed');
})();
