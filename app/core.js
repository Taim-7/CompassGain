/* Compass Gain 0.3. No input capture, storage, rendering or device operations here. */
(function(host,f){if(typeof module==='object'&&module.exports)module.exports=f();else host.CG=f();})(globalThis,()=>{
'use strict';
const VERSION='0.3.0', DIR=['E','SE','S','SW','W','NW','N','NE'], names=['Right','Down-right','Down','Down-left','Left','Up-left','Up','Up-right'];
const N=()=>Array(8).fill(1), clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), avg=a=>a.reduce((v,x)=>v+x,0)/Math.max(a.length,1);
const median=a=>a.length?((z)=>(z[(z.length-1)>>1]+z[z.length>>1])/2)([...a].sort((a,b)=>a-b)):0;
function random(seed){let x=seed>>>0;return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};}
function shuffled(a,r){const q=[...a];for(let i=q.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[q[i],q[j]]=[q[j],q[i]];}return q;}
function geometry(r,id,d,k,block){
 const angle=(d+(r()-.5)*.26)*Math.PI/4, dist=(k?13:7)*(1+(r()-.5)*.08);
 return {id,d,k,block,angle,dist,x:Math.cos(angle)*dist,y:Math.sin(angle)*dist,r:k?.69:.53,cue:220+Math.floor(r()*250)};
}
function baseline(seed,blocks=4){
 const r=random(seed),out=[];
 for(let block=0;block<blocks;block++) {
  const g=Array.from({length:16},(_,i)=>geometry(r,block*16+i,i%8,i>>3,block));
  out.push(shuffled(g,r));
 }
 return out;
}
function blind(seed,reverse=null){
 const r=random((seed^0x2938ba31)>>>0), p=[[],[]];
 for(let d=0;d<8;d++)for(let i=0;i<3;i++){
  // Each direction gets 3 matched pairs across the complete test, with both distances represented.
  const period=(d+i)%2;
  p[period].push(geometry(r,d*3+i,d,(i+Math.floor(d/2))%2,period));
 }
 // Period groups 12+12. Same geometry, independently shuffled order. Do not balance by identical order.
 const first=reverse===null?r()<.5:!!reverse;
 return Array.from({length:4},(_,block)=>{
  const on=(block===0||block===3)?first:!first;
  const settle=Array.from({length:(block===2?0:2)},(_,i)=>({...geometry(r,100+block*2+i,(block+i*3)%8,i,block),on,settle:true}));
  return settle.concat(shuffled(p[block>>1],r).map(z=>({...z,block,on,settle:false})));
 });
}
function gainAt(g,angle){
 const u=((angle*4/Math.PI)%8+8)%8, i=Math.floor(u),w=(1-Math.cos(Math.PI*(u-i)))/2;
 return g[i]*(1-w)+g[(i+1)%8]*w;
}
function adapt(prev,dx,dy,t,g){
 if(dx===0&&dy===0)return [0,0];
 const q=Math.hypot(dx,dy),h=Math.hypot(prev.x||0,prev.y||0);
 if(!h||t-prev.t>38||(prev.x*dx+prev.y*dy)<-.6*h*q){
  prev.x=dx;prev.y=dy;
 }else{
  const k=Math.exp(-q/.20);
  prev.x=prev.x*k+dx;prev.y=prev.y*k+dy;
 }
 prev.t=t;
 const v=gainAt(g,Math.atan2(prev.y,prev.x));
 return [dx*v,dy*v];
}
function traceMetrics(points,target,flags={}){
 const no=reason=>({ok:false,reason});
 if(flags.interrupted||flags.disturbed)return no('Interrupted acquisition');
 if(!points||points.length<7)return no('Too little measured motion');
 const D=target.dist,C=Math.cos(target.angle),S=Math.sin(target.angle);
 if(!Number.isFinite(D)||D<=0)return no('Invalid target geometry');
 let a=[];
 for(const q of points) {
  if(![q.t,q.x,q.y].every(Number.isFinite))return no('Broken sample');
  if(a.length&&q.t<a.at(-1).t)return no('Out-of-order samples');
  const p={t:q.t,r:(q.x*C+q.y*S)/D,l:(-q.x*S+q.y*C)/D,held:q.held===true};
  if(a.length&&p.t===a.at(-1).t){p.held=p.held&&a.at(-1).held;a[a.length-1]=p;}else a.push(p);
 }
 if(a.length<7)return no('Too few distinct movement times');
 const last=a.at(-1), ref=points[0], freq=a.length;
 if(Number.isFinite(flags.rawCounts)&&flags.rawCounts<12)return no('Below reliable movement resolution');
 const duration=last.t-a[0].t;
 if(duration<55)return no('Too short to separate');
 function based(window){
  // WLS would overweight dense batches; use actual elapsed-time differences and median of adjacent derivatives.
  const speed=a.map((z,i)=>{
   let l=i,h=i;
   while(l>0&&z.t-a[l].t<window)l--;
   while(h<a.length-1&&a[h].t-z.t<window)h++;
   const dt=a[h].t-a[l].t;
   return dt>0&&dt<=Math.max(48,window*5)?(a[h].r-a[l].r)/dt:NaN;
  });
  let start=-1,peak=-1,pv=0,peakLock=false;
  const threshold=Math.max(.00045,Number(flags.quietSlope)||0);
  for(let i=1;i<a.length-1;i++){
   const v=speed[i],q=a[i];
   if(q.t-ref.t<10||!Number.isFinite(v))continue;
   if(start<0&&q.r>.025&&v>threshold){start=i;}
   if(start<0)continue;
   if(peak<0||v>pv){pv=v;peak=i;}
   if(peak>=0&&q.r>=.34&&a[i].t-a[peak].t>=10&&v<pv*.66){peakLock=true;break;}
  }
  if(!peakLock||peak<2||pv<threshold*2)return null;
  // A real reversal changes signed reach beyond the noise band, not just the derivative sign.
  let max=peak, previousMin=null;
  for(let i=peak+1;i<a.length;i++){
   if(a[i].r>a[max].r)max=i;
   const at=a[i],top=a[max];
   if(top.r>=.40&&i>max&&at.t-top.t>=12&&top.r-at.r>=.035&&top.r>=1.015&&
       Math.hypot(at.r-1,at.l)<Math.hypot(top.r-1,top.l)-.012){
     return {i:max,kind:'Reversal',peak,start};
   }
   if(i>=a.length-2||i<=peak+1||!Number.isFinite(speed[i])||at.r<.36)continue;
   const next=i+1;
   if(speed[i]<=pv*.27&&speed[i]>=-pv*.09){
    if(previousMin===null)previousMin=i;
    const dt=at.t-a[previousMin].t;
    if(dt>=11){
     const m=a[Math.round((i+previousMin)/2)];
     // Allow a small genuine cleanup after a sustained plateau. Pacing of this
     // cleanup need not reach a fixed fraction of the initial high-speed burst.
     if(m.r<.978&&at.r-a[previousMin].r<.013&&last.t-at.t>=20&&
         last.r-m.r>=.031&&Math.hypot(last.r-1,last.l)<Math.hypot(m.r-1,m.l)-.019){
       return {i:Math.round((i+previousMin)/2),kind:'Separate correction',peak,start};
     }
     // Stable first endpoint with a later meaningful movement toward the target.
     const j=a.findIndex((p,j)=>j>next&&p.t-at.t>=12&&p.t-at.t<145&&
         p.r-at.r>=.032&&Math.hypot(p.r-1,p.l)<Math.hypot(at.r-1,at.l)-.014&&speed[j]>Math.max(threshold*.75,pv*.085));
     if(j>=0&&at.r<.982)return {i:Math.round((i+previousMin)/2),kind:'Separate correction',peak,start};
     // A clean stop can be recognized by a stable tail, never a click by itself.
     if(last.t-a[previousMin].t>=23&&Math.abs(last.r-at.r)<=.018&&Math.abs(last.l-at.l)<=.025){
      const tail=a.slice(previousMin);if(tail.every(z=>Math.abs(z.r-last.r)<.022&&Math.abs(z.l-last.l)<.026)){
       return {i:previousMin,kind:'Stable stop',peak,start};
      }
     }
    }
   }else previousMin=null;
  }
  return null;
 }
 const b=based(8),c=based(16);
 if(!b||!c)return no('First sweep not separated');
 const x=a[b.i],y=a[c.i],i=Math.min(b.i,c.i),k=Math.max(b.i,c.i);
 if(Math.abs(x.t-y.t)>21||Math.abs(x.r-y.r)>.045)return no('Unclear first-sweep boundary');
 if(freq<8||k<5||b.peak<2||c.peak<2||Math.abs((x.l+y.l)/2)>.15)return no('Too little or off-axis motion');
 const actual=a.slice(Math.max(0,Math.min(b.start,c.start)-1),k+1).filter(p=>!p.held);
 if(actual.length<6)return no('Too few real reports in the first sweep');
 if((flags.gaps||[]).some(z=>z[0]<=Math.max(x.t,y.t)+20&&z[1]>=Math.min(x.t,y.t)-28))return no('Rendering stalled at the estimated boundary');
 const real=a.filter(o=>!o.held);
 for(let j=1;j<real.length;j++){
  const z=real[j],v=real[j-1];
  if(v.t<=Math.max(x.t,y.t)+22&&z.t>=Math.min(x.t,y.t)-28&&z.t-v.t>24&&
    Math.hypot(z.r-v.r,z.l-v.l)>.055)return no('Unresolved motion jump near first sweep');
 }
 for(let j=Math.max(1,i-3);j<=Math.min(freq-1,k+3);j++)if(a[j].t-a[j-1].t>24)return no('Sampling gap around the first sweep');
 const t=(x.t+y.t)/2,reach=(x.r+y.r)/2;
 if(reach<.36||reach>1.65)return no('Unreliable first-sweep extent');
 return {ok:true,reach,lateral:(x.l+y.l)/2,kind:b.kind===c.kind?b.kind:'Resolved sweep',t,correctiveTime:Math.max(0,last.t-t)};
}
function residuals(obs){
 const ref=[0,1].map(k=>median(obs.filter(o=>o.k===k).map(o=>Math.log(o.reach))));
 return obs.map(o=>({...o,e:Math.log(o.reach)-ref[o.k]}));
}
const coverage=a=>a.length>=6 && [0,1].every(k=>[0,1].every(split=>a.some(o=>o.k===k&&o.block%2===split)));
const goodSweep=o=>o.ok&&Number.isFinite(o.reach)&&o.reach>=.36&&o.reach<=1.65;
const slot=o=>o.block+':'+o.d+':'+o.k;
function gapsFor(attempts){
 return DIR.map((_,d)=>{
  const good=attempts.filter(o=>o.d===d&&goodSweep(o)), missing=[];
  for(const k of [0,1])for(const split of [0,1])
   if(!good.some(o=>o.k===k&&o.block%2===split))missing.push({k,split});
  return {d,n:good.length,wanted:Math.max(0,6-good.length),missing,covered:coverage(good)};
 });
}
function recoveryPlan(attempts,limit=16){
 // Retry the original failed slots; do not replace a readable sweep or choose
 // retries based on the direction or magnitude of its observed effect.
 if(![64,80].includes(attempts.length))return [];
 const slots=attempts.map(slot);
 if(new Set(slots).size!==slots.length||attempts.some(o=>!Number.isInteger(o.block)||o.block<0||o.block>=attempts.length/16||
 !Number.isInteger(o.d)||o.d<0||o.d>7||![0,1].includes(o.k)))return [];
 const hit=attempts.filter(goodSweep).length;
 if(hit<40)return [];
 const gaps=gapsFor(attempts),bad=attempts.filter(o=>!goodSweep(o)).sort((a,b)=>a.block-b.block||a.d-b.d||a.k-b.k),picked=[];
 const choose=(d,k=null,split=null)=>{
  if(picked.length>=limit)return false;
  const v=bad.find(o=>o.d===d&&(k===null||o.k===k)&&(split===null||o.block%2===split)&&!picked.includes(o));
  if(!v)return false;
  picked.push(v);return true;
 };
 for(const g of gaps.filter(o=>!o.covered))for(const x of g.missing)choose(g.d,x.k,x.split);
 for(const g of gaps.filter(o=>!o.covered))
  for(let j=picked.filter(o=>o.d===g.d).length;j<g.wanted;j++)if(!choose(g.d))break;
 // A small reserve deals with repeat abstentions; all selected shots still
 // replace a failed original slot instead of changing the denominator.
 const deficit=Math.max(0,Math.ceil(attempts.length*.75)-hit);
 const budget=Math.min(limit,Math.max(picked.length,deficit)+2);
 for(const g of gaps.filter(o=>!o.covered)){
  const missingRanges=new Set(g.missing.map(o=>o.k));
  for(const k of (missingRanges.size?[...missingRanges]:[0,1]))while(picked.length<budget&&choose(g.d,k)){}
 }
 for(const v of bad)if(picked.length<budget&&!picked.includes(v))picked.push(v);
 return picked.map(o=>({id:slot(o),block:o.block,d:o.d,k:o.k}));
}
function combineRecovery(attempts,reviewed,plan){
 const allowed=new Set(plan.map(o=>o.id)), by=new Map();
 for(const q of reviewed){
  const id=slot(q);if(allowed.has(id)&&!by.has(id))by.set(id,q);
 }
 return attempts.map(o=>{
  const q=by.get(slot(o));
  return !goodSweep(o)&&q&&goodSweep(q)?{...q,recovered:true}:o;
 });
}
function constraints(logs, mask){
 // Project on the zero-sum bounded box, then uniformly limit strongest opposed contrast.
 let lo=-1,hi=1;
 const bound=Math.log(1.06), active=(v,i,m)=>mask[i]?clamp(v+m,-bound,bound):0;
 for(let j=0;j<45;j++){const m=(lo+hi)/2;if(avg(logs.map((v,i)=>active(v,i,m)))>0)hi=m;else lo=m;}
 let q=logs.map((v,i)=>active(v,i,(lo+hi)/2));
 const maxOpp=Math.max(...q.slice(0,4).map((v,i)=>Math.abs(v-q[i+4])));
 if(maxOpp>.08)q=q.map(v=>v*.08/maxOpp);
 return q.map(v=>Math.exp(v));
}
function estimate(ss,sym,globalCoverage){
 const a=residuals(ss), out=[];
 for(let d=0;d<8;d++){
  const eligible=sym?(globalCoverage[d]&&globalCoverage[(d+4)%8]):globalCoverage[d];
  const z=a.filter(o=>o.d===d||(sym&&o.d===(d+4)%8));
  out.push(eligible&&z.length?median(z.map(o=>o.e)):0);
 }
 return out;
}
function qualify(attempts){
 const good=attempts.filter(goodSweep);
 const qualified=Array.from({length:8},(_,d)=>coverage(good.filter(o=>o.d===d)));
 const summary=Array.from({length:8},(_,d)=>{
  const z=good.filter(o=>o.d===d);
  return {d,n:z.length,total:attempts.filter(o=>o.d===d).length,reach:z.length?median(z.map(o=>o.reach)):null,eligible:qualified[d]};
 });
 const common=[0,1].map(k=>{const a=good.filter(o=>o.k===k);return a.length?median(a.map(o=>o.reach)):null;});
 const base={total:attempts.length,valid:good.length,common,summary,qualified:qualified.filter(Boolean).length};
 if(attempts.length<48||good.length/attempts.length<.75||base.qualified<6)return {...base,state:'insufficient',candidate:null};
 const sides=[0,1].map(split=>good.filter(o=>o.block%2===split));
 function candidate(sym){
  const split=sides.map(s=>estimate(s,sym,qualified)), all=estimate(good,sym,qualified);
  const effect=all.map((e,d)=>{
   const a=split[0][d],b=split[1][d];
   const agree=Math.sign(a)===Math.sign(b)&&Math.sign(a)===Math.sign(e)&&Math.min(Math.abs(a),Math.abs(b))>=.027&&
       Math.abs(a-b)<=Math.max(.030,Math.abs(e)*.72);
   return agree?-Math.sign(e)*.5*Math.max(0,Math.abs(e)-.039):0;
  });
  if(!effect.some(x=>x!==0))return null;
  const evals=[0,1].map(i=>{
   const h=residuals(sides[1-i]),x=split[i];
   const k=h.filter(o=>qualified[o.d]);
   const neutral=avg(k.map(j=>Math.min(.35,Math.abs(j.e))));
   const actual=avg(k.map(j=>Math.min(.35,Math.abs(j.e+Math.sign(effect[j.d])*Math.max(0,Math.abs(x[j.d])-.039)*.5))));
   return neutral-actual;
  });
  if(evals.some(x=>x<.0012)||avg(evals)<.0025)return null;
  return {model:sym?'Symmetric':'Directional',gains:constraints(effect,qualified.map((v,i)=>v&&(!sym||qualified[(i+4)%8]))),lossImprovement:avg(evals)};
 }
 const symmetric=candidate(true),signed=candidate(false);
 const selected=signed&&(!symmetric||signed.lossImprovement>symmetric.lossImprovement+.0015)?signed:symmetric;
 return {...base,state:selected?'proposal':'neutral',candidate:selected};
}
const deadline=2500;
function comparison(rows){
 const m=new Map();
 for(const r of rows){if(r.settle)continue;const row=m.get(r.id)||{};const k=r.on?'b':'a';if(row[k])return {state:'incomplete',reason:'Duplicate paired trial'};row[k]=r;m.set(r.id,row);}
 if(m.size!==24||[...m.values()].some(x=>!x.a||!x.b))return {state:'incomplete',reason:'Independent pairs not complete'};
 const list=[...m.values()];
 const one=k=>{
  const t=list.map(p=>p[k]);const valid=t.filter(o=>o.hit);
  return {time:avg(t.map(o=>o.hit?clamp(o.ms,0,deadline):deadline)),hits:valid.length,
    successMedian:valid.length?median(valid.map(o=>o.ms)):null,misses:t.reduce((s,o)=>s+o.misses,0),
    firstError:t.some(o=>Number.isFinite(o.firstError))?median(t.filter(o=>Number.isFinite(o.firstError)).map(o=>o.firstError)):null,
    covered:t.filter(o=>Number.isFinite(o.firstError)).length};
 };
 const a=one('a'),b=one('b'),delta=a.time-b.time, margin=Math.max(20,.05*a.time);
 const wins=list.filter(p=>(p.b.hit?p.b.ms:deadline)<(p.a.hit?p.a.ms:deadline)).length;
 const errorsComparable=a.covered>=14&&b.covered>=14;
 const protection=b.hits>=a.hits-1&&b.hits>=17&&b.misses<=a.misses+3&&(!errorsComparable||b.firstError<=a.firstError*1.15+.07);
 const state=protection&&delta>=margin?'promising':delta<=-margin||b.hits<a.hits-1?'keep baseline':'mixed';
 return {state,a,b,delta,margin,wins,pairs:24,protection};
}
function fingerprint(p,c) {
 return [VERSION,c.adapter,c.scale,c.fov,c.zoom,c.dpr,c.w,c.h,c.mouse||'',c.cpi||'',c.cm||'',(p?.gains||N()).map(i=>i.toFixed(7)).join(',')].join('|');
}
function activeStatus(history,key){
 const h=history.filter(x=>x.key===key);
 if(!h.length)return 'Not compared';
 if(h[0].state!=='promising')return 'Keep baseline';
 if(h.length>1&&h[1].state==='promising'&&h[0].seed!==h[1].seed&&Math.abs(h[0].at-h[1].at)>=600000)return 'Supported here';
 return 'Promising · repeat';
}
return {VERSION,DIR,names,N,clamp,avg,median,random,shuffled,baseline,blind,gainAt,adapt,traceMetrics,qualify,gapsFor,recoveryPlan,combineRecovery,slot,comparison,fingerprint,activeStatus,deadline};
});
