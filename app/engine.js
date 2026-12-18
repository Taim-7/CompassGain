/* Compass Gain: profile and trial logic; no device APIs. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CG = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const names = ['Neutral','Uniform','Axis-symmetric','Eight directions'];
  const directions = ['E','SE','S','SW','W','NW','N','NE'];
  const convention = 'E,SE,S,SW,W,NW,N,NE; screen Y down; raised-cosine scalar';
  const inputs = ['Browser unadjusted', 'Window pointer','Windows relative raw'];
  const clamp = (x,a,b) => Math.min(b, Math.max(a,x));
  const neutral = () => Array(8).fill(1);
  const median = a => a.length ? ((b) => (b[(b.length-1)>>1]+b[b.length>>1])/2)([...a].sort((x,y)=>x-y)) : 0;
  const avg = a => a.reduce((v,x) => v+x,0)/Math.max(1,a.length);
  const weights = (dx,dy) => {
    const t=(Math.atan2(dy,dx)*4/Math.PI+8)%8, i=Math.floor(t);
    return [i,(1-Math.cos((t-i)*Math.PI))/2];
  };
  const gain = (dx,dy,g) => { const [i,w]=weights(dx,dy); return g[i]*(1-w)+g[(i+1)%8]*w; };
  const rng = seed => {
    let x = seed >>> 0;
    return () => { x = (Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296; };
  };
  const shuffle = (a,r) => {
    const b=[...a];
    for(let i=b.length-1;i>0;i--) { const j=Math.floor(r()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; }
    return b;
  };
  const dirs = Array.from({length:8},(_,i)=>i);
  function trial(r,d,rep,radius,kind,scale,candidate=false,pair=-1) {
    const angle=(d+(r()-.5)*.35)*Math.PI/4, dist=scale*(.64+r()*.33);
    return { d,rep,kind,angle,dist,radius:scale*(radius[0]+r()*radius[1]),
      x:Math.cos(angle)*dist, y:Math.sin(angle)*dist,candidate,pair };
  }
  function training(r,scale) {
    const out=[];
    for(let rep=-1;rep<6;rep++) {
      const kind=rep<0?'Practice':'Calibrate';
      for(const d of shuffle(dirs,r).slice(0,rep<0?4:8)) out.push(trial(r,d,rep,[.054,.04],kind,scale));
    }
    return out;
  }
  function compare(r,scale) {
    const out=[], first=r()<.5;
    const geometry=Array.from({length:16},(_,i)=>trial(r,i%8,i>>3,[.054,.04],'Compare',scale,false,i));
    for(let b=0;b<4;b++) {
      const candidate=b===0||b===3?first:!first;
      for(let i=0;i<2;i++) out.push(trial(r,Math.floor(r()*8),b,[.054,.04],'Settle',scale,candidate));
      for(const d of shuffle(dirs,r)) out.push({...geometry[d+(b>=2?8:0)],rep:b,candidate});
    }
    return out;
  }
  function basis(){return {xx:Array(8).fill(0),yy:Array(8).fill(0),x:0,y:0,travel:0};}
  function add(b,dx,dy,g){
    if(dx===0&&dy===0)return;
    const [i,w]=weights(dx,dy),j=(i+1)%8,m=g[i]*(1-w)+g[j]*w;
    b.xx[i]+=dx*(1-w);b.xx[j]+=dx*w;b.yy[i]+=dy*(1-w);b.yy[j]+=dy*w;
    b.x+=dx*m;b.y+=dy*m;b.travel+=Math.abs(dx)+Math.abs(dy);
  }
  const replay = (b,g) => [b.xx.reduce((v,x,i)=>v+x*g[i],0),b.yy.reduce((v,y,i)=>v+y*g[i],0)];
  function score(t,b,ms,peak) {
    return {t,b,ms,peak,error:Math.hypot(b.x-t.x,b.y-t.y),
      ratio:(b.x*Math.cos(t.angle)+b.y*Math.sin(t.angle))/t.dist,
      lateral:(b.y*Math.cos(t.angle)-b.x*Math.sin(t.angle))/t.dist};
  }
  const usable = o => o.ratio>=.55 && o.ratio<=1.65 && Math.abs(o.lateral)<.32;
  function estimate(s,min) {
    const a=s.filter(usable).map(o=>Math.log(o.ratio));
    if(a.length<min) return 1;
    const m=median(a), mad=median(a.map(i=>Math.abs(i-m)));
    return clamp(Math.exp(-Math.sign(m)*Math.max(0,Math.abs(m)-1.4826*mad/Math.sqrt(a.length)-.009)*a.length/(a.length+2)),.85,1.15);
  }
  function fit(s,k){
    if(k===1)return neutral().fill(estimate(s,14));
    if(k===2){
      const h=estimate(s.filter(o=>o.t.d===0||o.t.d===4),6),v=estimate(s.filter(o=>o.t.d===2||o.t.d===6),6);
      return dirs.map(d=>{const a=Math.cos(d*Math.PI/4)**2;return clamp(a*h+(1-a)*v,.85,1.15);});
    }
    if(k===3) return dirs.map(d=>estimate(s.filter(o=>o.t.d===d),4));
    return neutral();
  }
  function choose(s,input,base){
    const a=s.filter(o=>o.t.kind==='Calibrate'), losses=[];
    for(let k=0;k<4;k++){
      const errors=[];
      for(let rep=0;rep<6;rep++){
        const g=fit(a.filter(o=>o.t.rep!==rep),k);
        for(const o of a.filter(o=>o.t.rep===rep)){
          const [x,y]=replay(o.b,g); errors.push(Math.min(1,Math.hypot(x-o.t.x,y-o.t.y)/o.t.dist));
        }
      }
      losses.push(avg(errors));
    }
    let best=0;
    for(let k=1;k<4;k++) if(losses[k]+.0015<losses[best]*.96) best=k;
    return {Version:1,Model:names[best],Input:input,Base:base,Convention:convention,Gains:fit(a,best)};
  }
  function validate(p){
    if(!p||p.Version!==1||!names.includes(p.Model)||!inputs.includes(p.Input)||p.Convention!==convention||
       !Number.isFinite(p.Base)||p.Base<.125||p.Base>2||!Array.isArray(p.Gains)||p.Gains.length!==8||
       !p.Gains.every(x=>Number.isFinite(x)&&x>=.85&&x<=1.15))return null;
    if(p.Model==='Neutral' && p.Gains.some(g=>g!==1))return null;
    if(p.Model==='Uniform' && p.Gains.some(g=>Math.abs(g-p.Gains[0])>1e-8))return null;
    if(p.Model==='Axis-symmetric' && p.Gains.some((g,i)=>Math.abs(g-p.Gains[(i+4)%8])>1e-8))return null;
    const v={Version:1,Model:p.Model,Input:p.Input,Base:p.Base,Convention:convention,Gains:p.Gains.slice()};
    if(p.Context&&p.Context.Adapter==='Compass Gain browser 0.2'&&Number.isFinite(p.Context.Dpr)&&p.Context.Dpr>0&&p.Context.Dpr<=8&&
       Number.isFinite(p.Context.Zoom)&&p.Context.Zoom>0&&p.Context.Zoom<=8)
      v.Context={Adapter:p.Context.Adapter,Dpr:p.Context.Dpr,Zoom:p.Context.Zoom};
    return v;
  }
  const perf = a => ({
    error:median(a.map(x=>x.error)), ms:median(a.map(x=>x.ms)),
    hits:a.filter(x=>x.error<=x.t.radius).length,
    crosses:a.filter(x=>(x.peak-1)*x.t.dist>x.t.radius).length,
    mad:median(a.map(x=>Math.abs(x.ratio-median(a.map(y=>y.ratio)))))*100,
    n:a.length
  });
  function summary(s){
    const a=s.filter(o=>o.t.kind==='Compare'&&!o.t.candidate),b=s.filter(o=>o.t.kind==='Compare'&&o.t.candidate);
    const other=new Map(b.map(o=>[o.t.pair,o]));
    return {neutral:perf(a),candidate:perf(b),wins:a.filter(o=>other.has(o.t.pair)&&other.get(o.t.pair).error<o.error).length};
  }
  const levels={
    relaxed:{secs:30,flick:.060,track:.081,speed:.62},
    standard:{secs:30,flick:.046,track:.062,speed:1},
    precise:{secs:30,flick:.031,track:.044,speed:1.28}
  };
  function flickPattern(seed,count=300) {
    const r=rng(seed),out=[];
    while(out.length<count){
      for(const d of shuffle(dirs,r)){
        const a=(d+(r()-.5)*.6)*Math.PI/4,distance=.56+r()*.36;
        out.push({x:Math.cos(a)*distance,y:Math.sin(a)*distance});
      }
    }
    return out;
  }
  function track(t,seed,l,w,h){
    // In each level, a differentiable combination of incommensurate arcs.
    const u=t*l.speed, p=(seed%1000)/1000*Math.PI*2;
    return {x:w*(.5+.29*Math.sin(u*1.23+p)+.075*Math.sin(u*2.42+p*.7)),
      y:h*(.5+.25*Math.sin(u*.85+p*.6)+.092*Math.sin(u*1.76+p)),
      r:Math.min(w,h)*l.track};
  }
  return {names,directions,convention,inputs,clamp,neutral,median,weights,gain,rng,training,compare,basis,add,replay,score,usable,fit,choose,validate,summary,levels,flickPattern,track};
});
