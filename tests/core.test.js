const t=require('node:test'), a=require('node:assert/strict'), G=require('../app/core');
const smooth=x=>{const f=G.clamp(x,0,1);return f*f*f*(10+f*(-15+6*f));};
function trace(target,reach=1,sample=8,opts={}){
 const points=[],end=opts.end||265,r=G.random(opts.seed||3);
 for(let j=0,k=0;j<=end;j+=sample,k++){
  const tt=j+(k&&opts.jitter?(r()-.5)*Math.min(sample*.3,2):0);
  if(opts.gap&&j>90&&j<160)continue;
  let p=reach*smooth((tt-22)/104);
  if(opts.correct)p+=(1-reach)*smooth((tt-160)/57);
  const err=Number(opts.jitter||0)*(r()-.5),l=(opts.lateral||0)*smooth((tt-22)/104);
  if(opts.linear)p=Math.min(1,tt/235);
  const X=(p+err)*target.dist,Y=(l+err*.35)*target.dist;
  points.push({t:tt,x:Math.cos(target.angle)*X-Math.sin(target.angle)*Y,y:Math.sin(target.angle)*X+Math.cos(target.angle)*Y});
 }
 return points;
}
const T=(d=0,k=0)=>({d,k,angle:d*Math.PI/4,dist:k?13:7,x:Math.cos(d*Math.PI/4)*7,y:Math.sin(d*Math.PI/4)*7});
t('28% initial east overshoot, perfect final click: not equivalent to neutral',()=>{
 const clean=G.traceMetrics(trace(T(),1,8),T(),{rawCounts:238}), overshot=G.traceMetrics(trace(T(),1.28,8,{correct:true}),T(),{rawCounts:355});
 a.equal(clean.ok,true);a.equal(overshot.ok,true);a.ok(Math.abs(overshot.reach-1.28)<.05,JSON.stringify(overshot));
 a.ok(overshot.reach-clean.reach>.24);a.equal(overshot.kind,'Reversal');
});
t('separate forward correction is directional, not its perfect endpoint',()=>{
 for(const d of [0,3,5]){const p=T(d),r=G.traceMetrics(trace(p,.82,8,{correct:true}),p,{rawCounts:245});a.equal(r.ok,true,JSON.stringify(r));a.ok(Math.abs(r.reach-.82)<.05,JSON.stringify(r));}
});
t('comparable heading and rate under jitter; samples alone never claim polling',()=>{
 for(const period of [8,4,2,1,.125])for(const d of [0,1,3,5,7]){
  const p=T(d),r=G.traceMetrics(trace(p,1.14,period,{correct:true,jitter:.002,seed:21+d}),p,{rawCounts:338});
  a.equal(r.ok,true,JSON.stringify([period,d,r]));a.ok(Math.abs(r.reach-1.14)<.055);
 }
});
t('downsample, coalescing, microflick and gaps abstain rather than fake phase',()=>{
 const P=T(1);
 const short=G.traceMetrics(trace(P,.7,8,{end:36}),P,{rawCounts:10});a.equal(short.ok,false);
 const coarse=G.traceMetrics(trace(P,1.28,32,{correct:true}),P,{rawCounts:160});a.equal(coarse.ok,false);
 const gap=G.traceMetrics(trace(P,1.28,8,{correct:true,gap:true}),P,{rawCounts:160});a.equal(gap.ok,false);
 const lateral=G.traceMetrics(trace(P,1.14,8,{correct:true,lateral:.24}),P,{rawCounts:160});a.equal(lateral.ok,false);
 const glide=G.traceMetrics(trace(P,1.17,8,{linear:true,end:230}),P,{rawCounts:160});a.equal(glide.ok,false);
 const repeat=trace(P,1.28,8,{correct:true}).flatMap(z=>[z,z]);const v=G.traceMetrics(repeat,P,{rawCounts:160});a.equal(v.ok,true);a.ok(v.reach>1.23);
 a.equal(G.traceMetrics([...trace(P),{t:0,x:2,y:1}],P,{}).ok,false);
});
function measurements(pattern,salt=2,noise=.003){
 const r=G.random(salt);
 return G.baseline(5).flat().map(q=>{
   const reach=pattern(q)+(r()-.5)*noise;
   const z=G.traceMetrics(trace(q,reach,8,{correct:true,jitter:.001,seed:q.id+7}),q,{rawCounts:260});
   return {...q,reach:z.ok?z.reach:null,ok:z.ok};
 });
}
t('corrected overshoot and undershoot get small opposite corrections',()=>{
 const arr=measurements(q=>q.d===0?1.28:q.d===4?.82:.94),p=G.qualify(arr);a.equal(p.state,'proposal',JSON.stringify(p));a.ok(p.candidate.gains[0]<.985);a.ok(p.candidate.gains[4]>1.012);
 a.ok(Math.abs(p.candidate.gains.reduce((s,g)=>s+Math.log(g),0))<1e-8);
 a.ok(p.candidate.gains.every(x=>x<=1.060001&&x>=.9433));
 for(let k=0;k<4;k++)a.ok(Math.abs(Math.log(p.candidate.gains[k]/p.candidate.gains[k+4]))<=.080001);
});
t('uniform short sweep, no bias, and split disagreement do not fit',()=>{
 for(const v of [.94,1]){
  const p=G.qualify(measurements(()=>v));a.equal(p.state,'neutral');
 }
 const p=G.qualify(measurements(q=>q.d===0?(q.block%2===0?1.22:.76):.94));a.equal(p.state,'neutral');
 const short=measurements(()=>.94).map((o,i)=>i%2===0?{...o,ok:false}:o);
 a.equal(G.qualify(short).state,'insufficient');
});
t('scripted unbiased noisy cohorts do not repeatedly propose gain',()=>{
 let falseCount=0;for(let s=1;s<=36;s++)if(G.qualify(measurements(()=>.94,s,.14)).candidate)falseCount++;
 a.ok(falseCount<=1,'false proposals='+falseCount+'/36');console.log('Unbiased synthetic noise: '+falseCount+'/36 proposed (not a human false-positive estimate).');
});
t('angular interpolation is continuous, bounded, identity, and dx/dy are scaled together',()=>{
 const g=[.95,.99,1,1,1.05,1,1,1],p={};
 a.ok(Math.abs(G.gainAt(g,.000001)-G.gainAt(g,-.000001))<1e-9);
 const [x,y]=G.adapt(p,.2,.2,10,g);a.equal(x,y);
 const [m,n]=G.adapt({},.3,-.2,10,G.N());a.equal(m,.3);a.equal(n,-.2);
 a.ok(G.gainAt(g,Math.PI*1.8)>=Math.min(...g));
 const h={};let xx=0,yy=0;for(let j=0;j<150;j++){const [u,v]=G.adapt(h,j%2===0?.015:0,j%2===1?.015:0,j,g);xx+=u;yy+=v;}a.ok(Math.abs(xx-yy)<.006);
 const sym=[.96,1,1.04,1,.96,1,1.04,1],dir={};
 const p1=G.adapt(dir,.8,0,0,sym)[0],p2=G.adapt(dir,-.8,0,60,sym)[0];a.ok(Math.abs(p1+p2)<1e-12);
});
t('matched paired schedules, both distances and held-out geometry',()=>{
 const train=G.baseline(58).flat(); const a1=G.blind(58,false);
 a.equal(train.length,64);
 for(const order of [false,true]){
   const a1=G.blind(58,order), rows=a1.flat().filter(x=>!x.settle), by=rows.map(o=>o.id);
   a.equal(new Set(by).size,24);a.equal(rows.length,48);
   for(let i=0;i<24;i++){
    const [x,y]=rows.filter(v=>v.id===i);a.notEqual(x.on,y.on);
    a.deepEqual([x.d,x.angle,x.dist,x.r,x.cue],[y.d,y.angle,y.dist,y.r,y.cue]);
    a.ok(!train.some(z=>z.x===x.x&&z.y===x.y));
   }
   a.equal(a1[0][2].on,order);a.equal(a1[3][2].on,order);
   a.notEqual(a1[1][2].on,order);a.notEqual(a1[2][2].on,order);
   for(let d=0;d<8;d++){const a2=rows.filter(x=>x.d===d&&!x.on);a.equal(a2.length,3);a.equal(new Set(a2.map(x=>x.k)).size,2);}
 }
});
t('timeouts count, speed loses if hits regress, repeated evidence is delayed',()=>{
 const mk=(f)=>G.blind(4,false).flat().map(v=>({...v,...f(v)}));
 const w=G.comparison(mk(v=>({hit:true,ms:v.on?410:495,misses:0})));
 a.equal(w.state,'promising');a.equal(w.delta,85);a.equal(w.pairs,24);
 const bad=G.comparison(mk(v=>({hit:!v.on||v.id>=3,ms:v.on?280:495,misses:0})));
 a.equal(bad.state,'keep baseline');a.equal(bad.b.hits,21);a.equal(bad.b.time,(21*280+2500*3)/24);
 const incomplete=G.comparison(mk(v=>({hit:true,ms:1,misses:0})).filter(v=>v.id!==0||!v.on));a.equal(incomplete.state,'incomplete');
 const one={state:'promising',seed:71,at:2000000,key:'cfg'},dup={...one,at:1000000},soon={...one,seed:72,at:1990000},late={...one,seed:73,at:1000000};
 a.equal(G.activeStatus([one],'cfg'),'Promising · repeat');a.equal(G.activeStatus([one,dup],'cfg'),'Promising · repeat');a.equal(G.activeStatus([one,soon],'cfg'),'Promising · repeat');
 a.equal(G.activeStatus([one,late],'cfg'),'Supported here');a.equal(G.activeStatus([{...one,state:'mixed'},late],'cfg'),'Keep baseline');
});
t('fingerprints are bound to input, angle scale, zoom, viewport, setup and candidate content',()=>{
 const p={gains:G.N()},c={adapter:'relative',scale:.02,fov:95,w:1000,h:600,dpr:1,zoom:1,mouse:'mouse',cpi:800,cm:40},base=G.fingerprint(p,c);
 for(const [k,v] of Object.entries(c))a.notEqual(G.fingerprint(p,{...c,[k]:typeof v==='string'?v+'diff':v+1}),base);
 a.notEqual(G.fingerprint({gains:[1.01,...G.N().slice(1)]},c),base);
});
