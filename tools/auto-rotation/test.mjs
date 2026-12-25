// Prüfung der Rotation 6 mit erfundenen Titeln: node tools/auto-rotation/test.mjs
import assert from 'node:assert';
import { select, RULES, protectionOf } from './select.mjs';
import { trashInto, takeFromTrash, bury, lockedKeys } from '../../netlify-backend/netlify/functions/lib/trash.js';
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(7);
const mk=(i,b,o={})=>({id:'i'+i,symbol:'S'+i,exchange:'X',bucket:b,protect:[],score:Math.round(rnd()*100),sub:rnd()<.15?null:Math.round(rnd()*100),eye:false,eye_auto:false,ls_ok:true,stale:false,...o});
const rows=[];for(let i=0;i<120;i++)rows.push(mk(i,'watch',i<30?{protect:['Auge'],eye:true}:{}));for(let i=120;i<750;i++)rows.push(mk(i,'archive'));for(let i=750;i<850;i++)rows.push(mk(i,'inbox'));
const now=Date.now(); const apply=(rows,r)=>{const o=new Set(r.overflow),w=new Set([...r.watch,...r.pulled]),l=new Set(r.leave),e=new Set(r.eyes);return rows.filter(x=>!o.has(x)).map(x=>({...x,ranks:undefined,slot:undefined,bucket:w.has(x)?'watch':l.has(x)||x.bucket==='inbox'?'archive':x.bucket,...(x.eye&&!x.eye_auto?{}:{eye:e.has(x),eye_auto:e.has(x)})}))};
const r=select(rows,{now,fixed:{watch:5,total:10,eyes:1}});
assert(r.watch.length+30+5<=130); assert.equal(r.total_after,600); assert.equal(r.eyes.length,40-31); assert(!r.overflow.some(x=>x.protect.length||x.bucket==='watch'));
// Bei gleichen Werten kommt die Auswahl spätestens im dritten Lauf zur Ruhe
const day2=apply(rows,r), second=select(day2,{now,fixed:{watch:5,total:10,eyes:1}}); assert(second.enter.length<=5);
const r2=select(apply(day2,second),{now,fixed:{watch:5,total:10,eyes:1}});
assert.equal(r2.enter.length,0); assert.equal(r2.leave.length,0); assert.equal(r2.overflow.length,0); assert.equal(r2.eyes_on.length+r2.eyes_off.length,0);
// Schutz
assert.deepEqual(protectionOf({watch_flag:true,watch_src:'auto'}),[]); assert.deepEqual(protectionOf({watch_flag:true}),['Auge']);
// 45 Augen von Hand: keine automatischen
const r3=select(rows.map((x,i)=>i<45?{...x,protect:['Auge'],eye:true}:x),{now}); assert.equal(r3.eyes.length,0);
// zurückgeholt: nicht wegen Obergrenze löschen
const low=mk(9999,'archive',{score:0,sub:0,restored_at:new Date(now-5*864e5).toISOString()}); assert(!select([...rows,low],{now}).overflow.includes(low));
assert(select([...rows,{...low,restored_at:null}],{now}).overflow.some(x=>x.id==='i9999'));
// Papierkorb / Friedhof
const iso=d=>new Date(now-d*864e5).toISOString(); const F={candidates:[{id:'a',symbol:'AA',exchange:'NYSE',swing_analysis:{x:1},notes:'n'},{id:'b',symbol:'BB',exchange:'NYSE'}]},T={candidates:[]},G={items:{}};
assert.equal(trashInto(F,T,'watch',[{id:'a',reason:'x',blocked:false,score:5,sub:6}],iso(20)),1); assert.equal(F.candidates.length,1); assert(!T.candidates[0].swing_analysis);
assert(lockedKeys(T,G,now).has('AA:NYSE')); trashInto(F,T,'inbox',[{id:'b',blocked:true}],iso(1));
assert.equal(bury(T,G,14,now),1); assert.equal(T.candidates.length,1); assert.equal(G.items['AA:NYSE'].score,5);
assert(lockedKeys(T,G,now).has('AA:NYSE')); assert(!lockedKeys(T,G,now+80*864e5).has('AA:NYSE'));
const b=takeFromTrash(T,['b'],iso(0)); assert.equal(b[0].to,'archive'); assert(!b[0].candidate._trash); assert.equal(T.candidates.length,0);
console.log('ok',r.enter.length,r.leave.length,r.watch.length);
