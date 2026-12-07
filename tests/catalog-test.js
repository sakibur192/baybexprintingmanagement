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
 ok('6-page wall calendar, 500 pcs ≈ ৳90 (Bangladesh market ৳80–90)', PCAT.priceOf(PCAT.CATALOG.find(p=>p.key==='wall-calendar'),{...PCAT.defaults(PCAT.CATALOG.find(p=>p.key==='wall-calendar')),pages:6},500)===90);
 ok('Product with no prices → 0 (staff types it)', PCAT.priceOf({fields:[],price:{tiers:[{q:1,p:0}]}},{},10)===0);
 const old=PCAT.merge([{...vcp,price:{tiers:[{q:100,p:0}],add:{},page:0,setup:0}}],PCAT.CATALOG.map(p=>p.key));
 ok('A list saved before starting prices gets them; own prices untouched', old[0].price.tiers[0].p===3 && PCAT.merge([{...vcp,price:{tiers:[{q:100,p:5}]}}],PCAT.CATALOG.map(p=>p.key))[0].price.tiers[0].p===5);
 ok(`Catalog has ${PCAT.CATALOG.length} products in ${PCAT.GROUPS.length} groups`, PCAT.CATALOG.length>=25 && PCAT.CATALOG.every(p=>PCAT.GROUPS.includes(p.group) && p.fields.length));
 await c('POST','/api/login',{business:BIZ,username:'admin',password:'admin123'});
 let ps=(await c('GET','/api/press/settings')).d;
 ok('Settings send the catalog + Calendar steps', ps.catalog.length===PCAT.CATALOG.length && ps.templates.some(t=>t.name==='Calendar'));
 const cat=ps.catalog.map(p=>p.key==='wall-calendar'?{...p,price:cal.price}:p.key==='envelope'?{...p,on:false}:p);
 let r=await c('PUT','/api/press/settings',{catalog:cat});
 ok('Save prices + hide a product', r.s===200 && r.d.catalog.find(p=>p.key==='wall-calendar').price.page===1.5 && r.d.catalog.find(p=>p.key==='envelope').on===false, JSON.stringify(r.d).slice(0,200));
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
