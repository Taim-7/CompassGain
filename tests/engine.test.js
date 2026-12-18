const test=require('node:test'), a=require('node:assert/strict'), g=require('../app/engine');
function shots(fn,lateral=0){
  return g.training(g.rng(42),220).map(t=>{
    const b=g.basis(),v=fn(t.d);
    g.add(b,t.x*v-t.y*lateral,t.y*v+t.x*lateral,g.neutral());
    return g.score(t,b,450,v);
  });
}
test('angle seam and heading preserve scalar mapping',()=>{
  const p=[1.14,1.10,1,.95,.87,.94,.97,1.12],b=g.basis();
  a.ok(Math.abs(g.gain(1,1e-10,p)-g.gain(1,-1e-10,p))<1e-9);
  g.add(b,8,-3,p);
  a.ok(Math.abs(b.x*3+b.y*8)<1e-9);
});
test('replay matches per-packet gains on curved motion',()=>{
  const p=[1.14,1.10,1,.95,.87,.94,.97,1.12],b=g.basis(),c=g.basis(),r=g.rng(93);
  for(let i=0;i<900;i++){const x=r()*19-9.5,y=r()*19-9.5;g.add(b,x,y,g.neutral());g.add(c,x,y,p);}
  const [x,y]=g.replay(b,p);a.ok(Math.abs(x-c.x)<1e-8);a.ok(Math.abs(y-c.y)<1e-8);
});
test('all four gain model classes can win but no data defaults to neutral',()=>{
  for(const [fn,n] of [[()=>1,'Neutral'],[()=>1.16,'Uniform'],[d=>1+.17*Math.cos(d*Math.PI/2),'Axis-symmetric'],
    [d=>d===0?1.23:d===4?.77:1,'Eight directions']]){
    a.equal(g.choose(shots(fn),'Window pointer',.5).Model,n);
  }
  a.equal(g.choose([],'Window pointer',.5).Model,'Neutral');
});
test('signed ratios, lateral rejects, and bounded corrections',()=>{
  const p=g.choose(shots(d=>d===0?1.24:d===4?.76:1),'Window pointer',.5);
  a.ok(p.Gains[0]<1&&p.Gains[4]>1&&p.Gains.every(i=>i>=.85&&i<=1.15));
  a.ok(shots(()=>1,.6).every(v=>!g.usable(v)));
  a.ok(g.fit(shots(()=>1.3).filter(s=>s.t.d===0).slice(0,2),3).every(v=>v===1));
});
test('train 6 balanced passes, 4 warm up; ABBA/BAAB, exact held-out geometry',()=>{
  const s=g.training(g.rng(1),190);a.equal(s.length,52);a.equal(s.filter(x=>x.kind==='Practice').length,4);
  for(let i=0;i<6;i++) a.deepEqual(s.filter(x=>x.rep===i).map(x=>x.d).sort(),[0,1,2,3,4,5,6,7]);
  let start=new Set();
  for(let i=0;i<9;i++){
    const q=g.compare(g.rng(i*99274+13),190),c=q.filter(x=>x.kind==='Compare');
    a.equal(q.length,40);a.equal(c.length,32);
    start.add(c[0].candidate);a.equal(c[0].candidate,c[24].candidate);a.equal(c[8].candidate,c[16].candidate);a.notEqual(c[8].candidate,c[0].candidate);
    for(let j=0;j<16;j++){const [v,w]=c.filter(x=>x.pair===j);a.notEqual(v.candidate,w.candidate);
      a.deepEqual([v.d,v.x,v.y,v.radius],[w.d,w.x,w.y,w.radius]);assertUnseen(v);}
  }
  function assertUnseen(v){a.ok(!s.some(x=>x.x===v.x&&x.y===v.y));}
  a.equal(start.size,2);
});
test('profiles validate safely and drop unknown fields',()=>{
  const p=g.choose(shots(()=>1),'Windows relative raw',.5);
  a.ok(g.validate(p));a.equal(g.validate({...p,Model:'bogus'}),null);
  a.equal(g.validate({...p,Gains:[1,NaN,...Array(6).fill(1)]}),null);
  a.equal(g.validate({...p,Gains:[1,1,...Array(5).fill(1),1.3]}),null);
  a.equal(g.validate({...p,Context:{Dpr:1,Zoom:1,Adapter:'legacy'}}).Context,undefined);
  a.deepEqual(g.validate({...p,Unrecognized:'discard me'}),p);
  a.equal(g.validate({...p,Context:{Dpr:1,Zoom:1,Adapter:'Compass Gain browser 0.2'}}).Context.Dpr,1);
});
test('repeat seeds replay and track stays inside the board at each level',()=>{
  a.deepEqual(g.flickPattern(1234),g.flickPattern(1234));a.notDeepEqual(g.flickPattern(1234),g.flickPattern(4321));
  for(const l of Object.values(g.levels))for(let i=0;i<1000;i++){
    const q=g.track(i*.03,812,l,1000,600);a.ok(q.x-q.r>=0&&q.x+q.r<1000&&q.y-q.r>=0&&q.y+q.r<600);
  }
});
