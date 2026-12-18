const test=require('node:test'),A=require('node:assert/strict'),C=require('../app/core'),R=require('../app/yard-core');
const approx=(a,b,e=1e-8)=>A.ok(Math.abs(a-b)<e,[a,b,e]);
const shape=t=>{t=C.clamp(t,0,1);return t*t*t*(10+t*(-15+t*6));};
function sweep(t,reach,opt={}){
 const samples=[],step=opt.step||8;
 for(let ms=0;ms<=300;ms+=step){
  const total=reach*shape((ms-22)/104)+(1-reach)*shape((ms-160)/57);
  const jitter=opt.jitter?.(ms)||0;
  if(opt.drop?.(ms))continue;
  samples.push({t:ms,x:t.x*total-t.y*jitter,y:t.y*total+t.x*jitter});
 }
 return samples;
}
const flags={raw:true,stable:true,mode:'measure',calibrated:false,counts:800,hit:true};
for(const [name,ext,patch] of [
 ['drag is never evidence',1.28,{raw:false}],['free roam is never evidence',1.28,{mode:'roam'}],
 ['already calibrated is never evidence',1.28,{calibrated:true}],['tracking is never evidence',1.28,{tracking:true}],
 ['movement keys disqualify',1.28,{moved:true}],['misclicks disqualify',1.28,{hit:false}],
 ['timeout is not evidence',1.28,{hit:false,timeout:true}],['viewport/capture loss is not evidence',1.28,{stable:false}],
])test(name,()=>{const t=C.baseline(4)[0][0];A.equal(R.evidence(t,sweep(t,ext),{...flags,...patch}).ok,false);});
test('corrected +28% reach remains distinct from a neutral final hit, including diagonal paths',()=>{
 for(const d of [0,1,4,7]){
  const t=C.baseline(2)[0].find(t=>t.d===d&&t.k===1);
  const o=R.evidence(t,sweep(t,1.28),flags),a=R.evidence(t,sweep(t,1),flags);
  A.ok(o.ok,JSON.stringify(o));A.ok(a.ok,JSON.stringify(a));approx(o.reach,1.28,.018);approx(a.reach,1,.013);
  A.equal(R.hit({...R.at(),yaw:t.x,pitch:t.y},R.stationary(t),1280,648),true);
 }
});
test('opposite effects remain directional and noisy short or coalesced ambiguous traces abstain',()=>{
 const t=C.baseline(891)[0].find(t=>t.d===0);
 const good=R.evidence(t,sweep(t,.82,{jitter:j=>.004*Math.sin(j)}),flags);
 A.equal(good.ok,true,JSON.stringify(good));approx(good.reach,.82,.045);
 const bad=R.evidence(t,sweep(t,1.28,{step:40}),flags);A.equal(bad.ok,false);
 A.equal(R.evidence(t,sweep(t,1.28).slice(0,6),flags).ok,false);
 A.equal(R.evidence(t,sweep(t,1.28),{...flags,gaps:[[95,161]]}).ok,false);
 const baseline=C.baseline(2).flat().map(z=>({...z,ok:true,reach:z.d===0?1.28:z.d===4?.82:.94}));
 const p=C.qualify(baseline);A.ok(p.candidate.gains[0]<.98&&p.candidate.gains[4]>1.015);
 A.equal(C.qualify(baseline.map(x=>({...x,reach:.94}))).state,'neutral');
});
test('first person projection and hit consistency in both standard and narrow windows',()=>{
 for(const [w,h] of [[1230,625],[390,640]])for(const g of C.baseline(3)[0]){
  const pose=R.at(),t=R.stationary(g),m=R.camera(pose),q=R.frameTarget(m,t,w,h);
  A.ok(q&&q.x>0&&q.x<w&&q.y>0&&q.y<h);
  A.equal(R.hit({...pose,yaw:g.x,pitch:g.y},t,w,h),true);
  A.equal(R.hit({...pose,yaw:g.x+4,pitch:g.y},t,w,h),false);
  const y=Math.atan((q.x-w/2)/R.lens(w,h));approx(y/R.rad,g.x);
  approx(Math.atan((q.y-h/2)*Math.cos(y)/R.lens(w,h))/R.rad,g.y);
 }
});
test('movement is yaw-aligned, normalized on diagonals and arena boundaries clamp',()=>{
 const p=R.at();R.walk(p,new Set(['KeyW','KeyD']),1);approx(Math.hypot(p.x,p.z),4.7);
 p.yaw=90;const z=p.z;R.walk(p,new Set(['ArrowUp']),1);approx(p.z,z);
 for(let i=0;i<20;i++)R.walk(p,new Set(['ArrowUp']),1);A.equal(p.x,15.25);
 R.look(p,40000,40000,100,.025,C.N());A.equal(p.pitch,73);A.ok(p.yaw<180&&p.yaw>=-180);
});
test('score counts hits, misses, and possible variety without becoming calibration',()=>{
 const s=R.score();A.equal(R.applyScore(s,{style:'amber'}),100);A.equal(R.applyScore(s,{style:'mint'}),170);
 A.equal(R.applyScore(s,null),0);A.equal(s.bestStreak,2);A.equal(s.streak,0);A.equal(s.hits,2);A.equal(s.misses,1);
 const p=R.at(),rand=C.random(7);for(let i=0;i<12;i++){const v=R.spawn(p,rand,i);A.ok(v.life>0&&Math.abs(v.x)<14.7&&Math.abs(v.z)<14.7);}
});
test('context fingerprints include arena namespace, turn scale, browser size, and zoom',()=>{
 const d={w:1250,h:630,dpr:1,zoom:1},c=R.context(d,.025),p={gains:C.N()};
 A.equal(R.matching(c,R.context(d,.025)),true);A.equal(R.matching(c,R.context(d,.035)),false);
 for(const k of ['w','h','dpr','zoom'])A.equal(R.matching(c,R.context({...d,[k]:d[k]+1},.025)),false);
 A.notEqual(R.fingerprint(p,c),C.fingerprint(p,c));
 A.notEqual(R.fingerprint(p,c),R.fingerprint(p,R.context(d,.026)));
});
