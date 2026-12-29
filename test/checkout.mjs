import assert from 'node:assert/strict';
import test from 'node:test';
import '../core/text.js';
import '../core/parser.js';
import '../core/basket.js';
import '../core/live.js';

const {basket,parser,live} = globalThis.Sal;
const row = (price=7,qty=1) => ({on:true,method:'BY_UNIT',qty,pick:{method:'BY_UNIT',price,barcode:'777',unit:'500 גרם',inStock:true}});
test('quantity and recall request survive parsing',()=>{
  const items=parser.parse('שני חלב 3%, ביצים L, שמנת, קפה כמו בפעם הקודמת');
  assert.equal(items[0].count,2);
  assert.deepEqual(items.map(i=>i.query),['חלב 3%','ביצים L','שמנת','קפה']);
  assert.equal(items[3].repeat,true);
});
test('partial 180 cannot beat full 210 and unresolved choices stay out',()=>{
  const {full,partial,gap}=basket.rankQuotes([{rows:[row(180),null,{...row(),on:false}]},{rows:[row(180),row(15),row(15)]}]);
  assert.equal(full.length,1);assert.equal(full[0].sum,210);
  assert.equal(partial[0].sum,180);assert.equal(gap,null);
});
test('pair deal, expiry, membership and no double discount',()=>{
  const r=row(7,3);
  r.pick.promo={qty:2,price:10,from:10,until:20,verified:true};
  assert.equal(basket.line(r,10),17);assert.equal(basket.line(r,20),21);
  r.pick.promo.club=true;
  assert.equal(basket.line(r,12),21);assert.equal(basket.quote({rows:[r]}).clubUnknown,true);
  r.memberVerified=true;assert.equal(basket.line(r,12),17);
  r.pick.discounted=true;assert.equal(basket.line(r,12),21);
});
test('compare delivery only when known and enforce minimums',()=>{
  const a={rows:[row(12)],delivery:8},b={rows:[row(14)],delivery:1};
  assert.equal(basket.rankQuotes([a,b]).full[0].payable,15);
  assert.equal(basket.rankQuotes([a,{...b,delivery:null}]).delivered,false);
  assert.equal(basket.rankQuotes([{...a,minimum:20},b]).partial[0].short,true);
  b.rows[0].pick.barcode='888';assert.equal(basket.rankQuotes([a,b]).gap,null);
  b.rows[0].pick.barcode='777';b.rows[0].qty=2;assert.equal(basket.rankQuotes([a,b]).gap,null);
});
test('isolated Live session dispatches once across reconnect, no checkout tool',async()=>{
  let callbacks,released=0; const seen=[],replies=[];
  const tools=live(Object.fromEntries(['add','remove','quantity','compare','prepareShare'].map(n=>[n,()=>seen.push(n)])));
  const client={live:{connect:async config=>{
    callbacks=config.callbacks;
    return {sendToolResponse:({functionResponses:f})=>replies.push(...f),close(){}};
  }}};
  const options={client,model:'mock',state(){},microphone:async()=>()=>released++};
  await tools.start(options);
  const calls=['add','remove','quantity','compare','prepareShare','checkout'].map((name,i)=>({id:String(i),name,args:{item:'קפה',quantity:2}}));
  callbacks.onmessage({toolCall:{functionCalls:calls}});
  callbacks.onclose();
  const stop=await tools.start(options);
  callbacks.onmessage({toolCall:{functionCalls:calls}});
  stop();assert.equal(released,2);
  assert.deepEqual(seen,['add','remove','quantity','compare','prepareShare']);
  assert.equal(replies[5].response.status,'invalid');assert.equal(replies[6].response.status,'duplicate');
});
test('a mixed list of unavailable and unpriced items has no winner',()=>{
  const x=row();x.pick.price=null;
  const y=row();y.pick.inStock=false;y.on=false;
  const q=basket.rankQuotes([{rows:[x]},{rows:[y]}]);
  assert.equal(q.full.length,0);assert.equal(q.gap,null);
});

await import('../core/request.js');
await import('../core/matcher.js');
const {packPlan,rank,detail}=globalThis.Sal.matcher;
function product(unit,name='חלב 3%',barcode=unit,brand='') {
  return {unit,name,barcode,brand,method:'BY_UNIT',price:7,inStock:true,code:barcode};
}
function plan(text,a,b,preferred) {
  const [item]=parser.parse(text);
  const make=products=>({options:rank(item,products,{remembered:products[0]?.code,cheap:true})});
  return packPlan(item.query,item,{shufersal:make(a),ramilevy:make(b)},preferred);
}
const one=product('1 ליטר'),two=product('2 ליטר');
test('3 percent is not volume, reversed order and conflicting store history require one choice',()=>{
  for (const text of ['חלב 3 אחוז','חלב 3%','חלב 3 %','שני חלב 3 אחוזים']) {
    const result=plan(text,[two,one],[one,two]);
    assert.equal(result.target,null);
    assert.deepEqual(result.choices.map(c=>c.size),['1000ml','2000ml']);
    const match=plan(text,[two,one],[one,two],result.choices[0].token);
    assert.deepEqual(Object.values(match.target.products).map(p=>p.unit),['1 ליטר','1 ליטר']);
  }
});
test('explicit litre wins over remembered two litres, unavailable pack stays missing',()=>{
  const same=product('1000 מ״ל','חלב 3 %','1 ליטר');
  const result=plan('חלב 3 אחוז 1 ליטר',[two,one],[same]);
  assert.equal(result.choices.length,1);
  assert.equal(result.target.products.ramilevy.code,one.code);
  const missing=plan('חלב 3% 1 ליטר',[two],[one]);
  assert.equal(missing.target.products.shufersal,undefined);
  assert.equal(plan('חלב 3%',[two],[two],result.target.token).target,null);
});
test('wrong fat, unknown sizes, multipacks and special variants cannot be automatic matches',()=>{
  const invalid=[product('1 ליטר','חלב 1%'),product('','חלב 3%'),product('2x500 מ"ל'),product('1 ליטר','חלב נטול לקטוז 3%')];
  assert.equal(plan('חלב 3%',invalid,invalid).choices.length,0);
  assert.equal(detail(product('','חלב 3% 1 ליטר')),'1000ml');
});
test('coffee type and brand survive size matching, different barcodes stay separate',()=>{
  const coffee=product('200 גרם','קפה נמס','222','עלית');
  const small=product('100 גרם','קפה נמס','111','עלית');
  const other=product('200 גרם','קפה נמס','333','אחר');
  const bad=product('200 גרם','קפה נמס נטול קפאין','444');
  const result=plan('קפה נמס',[small,bad,coffee],[coffee,other]);
  assert.equal(result.choices.length,3);
  assert.equal(result.target,null);
  assert.equal(result.choices[0].products.ramilevy.code,'222');
  assert.equal(plan('קפה נמס עלית 200 גרם',[other,coffee],[coffee,small]).target.products.shufersal.code,'222');
});

test('Rami Levy matches numeric and text branch IDs and distinguishes unreadable responses', async () => {
  const {runInNewContext}=await import('node:vm');
  const {readFileSync}=await import('node:fs');
  let data;
  const context={window:{$nuxt:{$store:{state:{cart:{}},getters:{'cart/getStoreId':331}}}},
    Sal:{site:{ask:async()=>({ok:true}),json:async()=>data,fail:message=>new Error(message)}}};
  runInNewContext(readFileSync('chains/ramilevy.js','utf8'),context);
  const {search}=context.Sal.chains.ramilevy;
  data={data:['331',331,332].map((id,i)=>({id:i,name:'בננה',available_in:[id],prop:{by_kilo:'1'},price:{price:'8.90'}}))};
  const results=await search('בננה');
  assert.deepEqual(Array.from(results,p=>p.inStock),[true,true,false]);
  assert.equal(results[0].method,'BY_WEIGHT');
  assert.equal(results[0].price,8.9);
  // כמה שוקלת חבילה שנשקלת, כשהאתר מוסר: בקילו או בגרמים. 1 יכול להיות גם "כן"
  context.Sal.matcher=globalThis.Sal.matcher;
  data={data:[1.5,500,1,.5].map((by_kilo_content,id)=>({id,name:'סלמון',prop:{by_kilo:1,by_kilo_content},gs:id===3?{Net_Content:{text:'400 גרם'}}:{},price:{price:80}}))};
  assert.deepEqual(Array.from(await search('סלמון'),p=>[p.method,p.unit].join(' ')),['BY_PACKAGE כ-1.5 ק"ג','BY_PACKAGE כ-500 גרם','BY_PACKAGE ','BY_PACKAGE 400 גרם']);
  data={};
  await assert.rejects(search('בננה'),/לא ניתן לקרוא/);
});

test('fresh fruit excludes flavor matches from review, even for remembered codes',()=>{
  const items=['דניאלה תות בננה 88 גרם','מעדן גמדים תות בננה 8*100 מ"ל','בננה מיובשת','בננה בטעם שוקולד','תות בננה','בננה קפואה'].map((name,i)=>({name,code:String(i),method:'BY_UNIT',inStock:true}));
  for(const query of ['בננה','בננות']){
    assert.deepEqual(rank({query},items,{remembered:'0'}),[]);
    const fruit={name:'בננה טרייה לק"ג',code:'fruit',method:'BY_WEIGHT',inStock:true};
    assert.deepEqual(rank({query},[...items,fruit],{remembered:'0'}).map(p=>p.code),['fruit']);
    assert.deepEqual(rank({query:'דניאלה תות בננה'},items,{intent:query}),[]);
  }
  assert.equal(rank({query:'דניאלה תות בננה'},items)[0].code,'0');
  assert.deepEqual(rank({query:'תותים'},items),[]);
  assert.deepEqual(rank({query:'תפוחים'},[{name:'תפוח אדמה',method:'BY_WEIGHT'}]),[]);
});
