const test=require('node:test'),A=require('node:assert/strict'),C=require('../app/core');
function saved(blocks=5){
 // Arbitrary synthetic neutral setup. Deliberately leave three directions
 // under-covered without using a person’s input or a saved profile.
 return C.baseline(17,blocks).flat().map(t=>{
  const key=t.k+2*t.block;
  const fail=blocks===5?
   [[0,4],[2,6,0,9],[8],[4,5,9],[2],[0,3,7,8],[3,7],[0,1,2,4,5,8]][t.d]:
   [[0],[2,6,0,7],[3],[4,5],[2],[0,3,7],[3,7],[0,1,2,4,5]][t.d];
  const ok=!fail.includes(key);
  return {d:t.d,k:t.k,block:t.block,ok,reach:ok?.94:null,reason:ok?null:'Synthetic unclear trace'};
 });
}
for(const size of [4,5])test('targeted recovery from '+size+' balanced blocks uses failed exact slots only',()=>{
 const original=saved(size),a=C.qualify(original),p=C.recoveryPlan(original);
 A.equal(a.state,'insufficient');A.ok(p.length>0&&p.length<=16);
 A.equal(p.length,new Set(p.map(q=>q.id)).size);
 const gaps=C.gapsFor(original);
 for(const x of p)A.equal(original.find(o=>C.slot(o)===x.id).ok,false);
 for(const g of gaps)for(const m of g.missing)A.ok(p.some(x=>x.d===g.d&&x.k===m.k&&x.block%2===m.split));
 const completed=p.map(x=>({...x,ok:true,reach:.94}));
 const next=C.combineRecovery(original,completed,p);
 A.equal(next.length,original.length);
 A.ok(original.every((o,i)=>!o.ok||o===next[i]));
 A.equal(C.qualify(next).state,'neutral');
 A.ok(next.filter(x=>x.recovered).length>0);
});
test('a failed attempt, an unassigned try or a duplicate attempt cannot replace a readable shot',()=>{
 const a=saved(),p=C.recoveryPlan(a),bad=p[0],good=a.find(x=>x.ok);
 const next=C.combineRecovery(a,[{...bad,ok:false,reach:null},{...bad,ok:true,reach:1.28},{...good,ok:true,reach:1.6}],p);
 A.deepEqual(next,a);
});
test('sparse input and invalid schedule do not invite repeated or broad retries',()=>{
 const a=saved();
 A.deepEqual(C.recoveryPlan(a.map((q,i)=>i>30?{...q,ok:false}:q)),[]);
 A.deepEqual(C.recoveryPlan([a[1],...a.slice(1)]),[]);
 A.deepEqual(C.recoveryPlan(a,2).length,2);
});
