// Signal Yard game state and projection. No browser, storage or device operations.
(function(host,f){if(typeof module==='object'&&module.exports)module.exports=f(require('./core.js'));else host.YC=f(host.CG);})(globalThis,C=>{
'use strict';
const rad=Math.PI/180, fov=88, duration=60000, gain=.025, yard=15.25, hold=245;
const at=()=>({x:0,y:1.65,z:0,yaw:0,pitch:0,heading:{}});
function camera(p){
 const u=p.yaw*rad,v=p.pitch*rad,co=Math.cos(u),si=Math.sin(u),ci=Math.cos(v),ti=Math.sin(v);
 return {p,right:[co,0,-si],up:[si*ti,ci,co*ti],front:[si*ci,-ti,co*ci]};
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const point=(m,x,y,z)=>{
 const q=[x-m.p.x,y-m.p.y,z-m.p.z];return [dot(q,m.right),dot(q,m.up),dot(q,m.front)];
};
function lens(w,h){return h/2/Math.tan(fov*rad/2);}
function project(v,w,h){
 const z=v[2];if(z<.12)return null;
 const l=lens(w,h);return {x:w/2+l*v[0]/z,y:h/2-l*v[1]/z,z};
}
function location(p,yaw,pitch,d){
 const a=yaw*rad,b=pitch*rad;
 return {x:p.x+d*Math.sin(a)*Math.cos(b),y:p.y-d*Math.sin(b),z:p.z+d*Math.cos(a)*Math.cos(b)};
}
function frameTarget(camera,t,w,h){
 const p=project(point(camera,t.x,t.y,t.z),w,h);
 return p&&{...p,r:Math.min(90,Math.tan(t.radius*rad)*lens(w,h)*(t.depth||p.z)/p.z)};
}
function hit(p,t,w,h){
 const out=frameTarget(camera(p),t,w,h);
 return out&&Math.hypot(out.x-w/2,out.y-h/2)<=out.r;
}
function stationary(t) {
 return {...location(at(),t.x,t.y,10.5),radius:t.r,depth:10.5,id:t.id,style:'amber',lane:true};
}
function look(p,dx,dy,ms,g,gs,lane=false){
 const [x,y]=C.adapt(p.heading,dx*g,dy*g,ms,gs);
 p.yaw+=x;p.pitch=C.clamp(p.pitch+y,lane?-84:-73,lane?84:73);
 if(!lane)p.yaw=((p.yaw+180)%360+360)%360-180;
}
function walk(p,keys,sec){
 const f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
 const s=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
 if(!f&&!s)return false;
 const speed=4.7*sec/Math.hypot(s,f),r=p.yaw*rad;
 const x=p.x,z=p.z;
 p.x=C.clamp(x+speed*(f*Math.sin(r)+s*Math.cos(r)),-yard,yard);
 p.z=C.clamp(z+speed*(f*Math.cos(r)-s*Math.sin(r)),-yard,yard);
 return x!==p.x||z!==p.z;
}
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
const score=()=>({points:0,hits:0,misses:0,expired:0,streak:0,bestStreak:0,heldMs:0,travel:0});
function applyScore(s,t){
 if(!t){s.misses++;s.streak=0;return 0;}
 s.hits++;s.streak++;s.bestStreak=Math.max(s.bestStreak,s.streak);
 const n=(t.style==='mint'?150:t.style==='rose'?130:100)+Math.min(100,(s.streak-1)*20);
 s.points+=n;return n;
}
function spawn(p,r,serial){
 const base=p.yaw,i=(serial%3), offset=i===1?10+9*r():i===2?(-11-6*r()):4+4*r(),
  pitch=(i===1?-6:i===2?-11:-3)+(r()-.5)*4,d=7.5+r()*3.7,
  headings=[base+offset,base-offset,base+20,base-20,base+36,base-36,base+58,base-58,base+90,base-90,base+165,base-165];
 let pos,heading=base;
 for(const dir of headings){const q=location(p,dir,pitch,d);if(Math.abs(q.x)<14.7&&Math.abs(q.z)<14.7){pos=q;heading=dir;break;}}
 if(!pos)pos=location(p,base+180,pitch,4.8);
 return {...pos,id:serial,radius:i===1?1.02:i===2?1.3:1.55,depth:d,heading,
  style:['amber','mint','rose'][i],life:i===1?6400:7600,born:0};
}
function context(r,scale){return {adapter:'yard-relative',scale,fov,w:r.w,h:r.h,dpr:r.dpr,zoom:r.zoom};}
const matching=(a,b)=>!!a&&!!b&&['adapter','scale','fov','w','h','dpr','zoom'].every(k=>a[k]===b[k]);
function fingerprint(c,s){return 'yard-fps-1|'+C.fingerprint(c,s);}
function evidence(trial,points,flags={}){
 const no=reason=>({ok:false,reason});
 if(!flags.raw||!flags.stable||flags.mode!=='measure'||flags.calibrated||flags.tracking)return no('Not neutral fixed-position raw input');
 if(flags.moved)return no('Movement key pressed');
 if(!flags.hit)return no(flags.timeout?'Timed out':'Miss click');
 return C.traceMetrics(points,trial,{rawCounts:flags.counts,gaps:flags.gaps,quietSlope:flags.quietSlope});
}
return {rad,fov,duration,gain,hold,at,camera,point,lens,project,location,frameTarget,hit,stationary,look,walk,movementKeys,score,applyScore,spawn,context,matching,fingerprint,evidence};
});
