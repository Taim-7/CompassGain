// Original vector scenery drawn at runtime. No downloaded textures or external art.
(() => {
'use strict';
const R=YC;
const inks={amber:['#ffc773','#80512d','#201c1a'],mint:['#9bf6d8','#326b63','#132a2d'],rose:['#f8aac4','#743e63','#291b2a']};
function prep(c){
 const b=c.getBoundingClientRect(),w=Math.round(b.width),h=Math.round(b.height),d=Math.min(2,devicePixelRatio||1);
 if(w<1||h<1)return null;
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);}
 const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);return {g,w,h,d};
}
function line(g,a,b,col,th=1){
 g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.strokeStyle=col;g.lineWidth=th;g.stroke();
}
function poly(g,pts,col,outline){
 if(!pts.length)return;
 g.beginPath();g.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))g.lineTo(p.x,p.y);g.closePath();if(col){g.fillStyle=col;g.fill();}if(outline){g.strokeStyle=outline;g.lineWidth=1;g.stroke();}
}
function path(g,w,h,m,coords,col,th=1){
 for(let k=1;k<coords.length;k++){
  let a=R.point(m,...coords[k-1]),b=R.point(m,...coords[k]);
  if(a[2]<.32&&b[2]<.32)continue;
  const cut=(a,b)=>{const p=(.32-a[2])/(b[2]-a[2]);return [a[0]+p*(b[0]-a[0]),a[1]+p*(b[1]-a[1]),.32];};
  if(a[2]<.32)a=cut(a,b);else if(b[2]<.32)b=cut(b,a);
  line(g,R.project(a,w,h),R.project(b,w,h),col,th);
 }
}
function hex(g,x,y,r,n){return Array.from({length:6},(_,i)=>{const a=(i/6+n)*Math.PI*2;return{x:x+r*Math.cos(a),y:y+r*Math.sin(a)};});}
function rect(g,w,h,m,vertices,fill,stroke){
 const p=vertices.map(v=>R.project(R.point(m,...v),w,h));
 if(p.every(Boolean))poly(g,p,fill,stroke);
}
function backdrop(g,w,h,m,cam){
 const horizon=h/2-Math.tan(cam.pitch*R.rad)*R.lens(w,h);
 const edge=Math.max(-h*1.8,Math.min(h*2.8,horizon));
 const sky=g.createLinearGradient(0,-h*.22,0,Math.max(2,edge));sky.addColorStop(0,'#101f2a');sky.addColorStop(.58,'#25454b');sky.addColorStop(1,'#54665b');
 g.fillStyle=sky;g.fillRect(0,0,w,h);
 if(edge<h){
  const ground=g.createLinearGradient(0,Math.min(h-1,edge),0,h);ground.addColorStop(0,'#405348');ground.addColorStop(.14,'#263a37');ground.addColorStop(1,'#182627');
  g.fillStyle=ground;g.fillRect(0,Math.max(0,edge),w,h-Math.max(0,edge));
 }
 for(let i=-16;i<=16;i+=2){
  const hi=i===0?'#7f7250':i%4===0?'#465a53':'#334844';
  path(g,w,h,m,[[-16,0,i],[16,0,i]],hi,i===0?1.35:.72);
  path(g,w,h,m,[[i,0,-16],[i,0,16]],hi,i===0?1.35:.72);
 }
 for(const sign of [-1,1]){
  path(g,w,h,m,[[-16,.05,16*sign],[16,.05,16*sign]],'#ca9a57',2);
  path(g,w,h,m,[[16*sign,.05,-16],[16*sign,.05,16]],'#94784c',2);
  path(g,w,h,m,[[-16,1.2,16*sign],[16,1.2,16*sign]],'#86a5a1',1.5);
  path(g,w,h,m,[[16*sign,1.2,-16],[16*sign,1.2,16]],'#6d8e8d',1.5);
  for(let i=-16;i<=16;i+=4){
   path(g,w,h,m,[[i,0,16*sign],[i,1.4,16*sign]],'#8ba8a0',2);
   path(g,w,h,m,[[16*sign,0,i],[16*sign,1.4,i]],'#718d86',2);
  }
 }
 const eye=(a,b)=>Math.hypot(a-cam.x,b-cam.z);
 const loc=[[-4,14],[4,14],[-12,11],[12,11],[-8,5],[8,5],[-13,-6],[13,-6],[-8,-14],[8,-14],[-4,-6],[4,-6]];
 for(const [x,z] of loc.sort((a,b)=>eye(...b)-eye(...a))){
  const enter=Math.abs(x)===4&&z>10,accent=enter?'#cfa875':'#63928e',hgt=enter?4.7:3.3;
  rect(g,w,h,m,[[x-.46,0,z],[x+.46,0,z],[x+.46,hgt,z],[x-.46,hgt,z]],'#22363a','#44605f');
  rect(g,w,h,m,[[x+.46,0,z],[x+.46,0,z+.52],[x+.46,hgt,z+.52],[x+.46,hgt,z]],'#18282b','#394b4c');
  rect(g,w,h,m,[[x-.3,hgt-.24,z-.015],[x+.3,hgt-.24,z-.015],[x+.3,hgt-.13,z-.015],[x-.3,hgt-.13,z-.015]],accent);
  path(g,w,h,m,[[x-.32,.25,z-.02],[x-.32,hgt-.25,z-.02]],accent,1.5);
 }
 rect(g,w,h,m,[[-3.5,4.17,14],[3.5,4.17,14],[3.5,4.65,14],[-3.5,4.65,14]],'#233639','#ae9064');
 const pos=R.project(R.point(m,0,4.35,13.99),w,h);
 if(pos&&pos.z>2&&pos.z<24){g.font='700 '+Math.max(6,Math.min(18,155/pos.z))+'px Consolas,monospace';g.fillStyle='#f4c993';g.textAlign='center';g.fillText('S I G N A L   Y A R D',pos.x,pos.y);}
}
function target(g,w,h,m,t,ts,still){
 const a=R.frameTarget(m,t,w,h);
 if(!a||a.x<-.18*w||a.x>1.18*w||a.y<-.18*h||a.y>1.18*h)return;
 const [bright,mid,base]=inks[t.style]||inks.amber;
 const r=Math.min(90,a.r), x=a.x,y=a.y;
 const real=Math.max(1,r); if(real<1.4)return;
 if(!t.lane){
  const ground=R.project(R.point(m,t.x,.04,t.z),w,h);
  if(ground){line(g,{x,y:y+real*1.4},ground,mid,.85);g.beginPath();g.ellipse(ground.x,ground.y,Math.max(real,5),Math.max(real*.24,1),0,0,2*Math.PI);g.strokeStyle=mid;g.stroke();}
 }
 const g0=g.createRadialGradient(x,y,real*.5,x,y,Math.max(real*2.6,3));
 g0.addColorStop(0,bright+'40');g0.addColorStop(1,bright+'00');
 g.fillStyle=g0;g.fillRect(x-real*2.6,y-real*2.6,real*5.2,real*5.2);
 // The precise clickable circle is visible; outer hex and brackets are decorative.
 poly(g,hex(g,x,y,real*1.6,0),base+'e8',mid);
 g.beginPath();g.arc(x,y,real,0,Math.PI*2);g.fillStyle=mid;g.fill();g.lineWidth=1.6;g.strokeStyle=bright;g.stroke();
 g.beginPath();g.arc(x,y,Math.max(t.lane?1.65:1,real*.26),0,Math.PI*2);g.fillStyle=bright;g.fill();
 if(!still&&!t.lane&&t.life>0){
  const fraction=Math.max(0,1-(ts-t.born)/t.life);
  g.beginPath();g.arc(x,y,real*1.25,-Math.PI/2,-Math.PI/2+fraction*Math.PI*2);g.strokeStyle=bright;g.lineWidth=.8;g.stroke();
 }
}
function draw(node,cam,targets,{ts=0,cross=true,still=false,flash=null,moved=false}={}){
 const a=prep(node);if(!a)return;
 const {g,w,h}=a,m=R.camera(cam);
 backdrop(g,w,h,m,cam);
 const inOrder=[...targets].sort((a,b)=>R.point(m,b.x,b.y,b.z)[2]-R.point(m,a.x,a.y,a.z)[2]);
 for(const t of inOrder)target(g,w,h,m,t,ts,still);
 if(cross) {
  const u=w/2,v=h/2,c=flash?.hit?'#90f7c8':flash?'#ffab91':'#e8f3ef';
  if(flash?.target){
   const a=R.frameTarget(m,flash.target,w,h);
   if(a){g.beginPath();g.arc(a.x,a.y,Math.max(4,Math.min(70,a.r)+12-8*(flash.until-ts)/260),0,Math.PI*2);g.strokeStyle='#b7ffdb';g.lineWidth=2;g.stroke();}
  }
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])line(g,{x:u+x*5,y:v+y*5},{x:u+x*10,y:v+y*10},c,1.4);
  g.fillStyle=c;g.fillRect(u-1,v-1,2,2);
 }
 const vignette=g.createRadialGradient(w/2,h*.5,Math.min(w,h)*.28,w/2,h*.5,Math.hypot(w,h)*.54);
 vignette.addColorStop(0,'#07111300');vignette.addColorStop(1,'#070e13a0');g.fillStyle=vignette;g.fillRect(0,0,w,h);
 if(cross&&w>500){
  const sway=moved?Math.sin(ts/90)*3:0,x=w-86+sway,y=h-42+sway;
  poly(g,[{x:x-26,y:y+45},{x:x-23,y:y+7},{x:x-8,y:y-11},{x:x+25,y:y-11},{x:x+39,y:y+6},{x:x+37,y:y+44}],'#1b2c30','#496360');
  poly(g,[{x:x-7,y:y-5},{x:x+21,y:y-5},{x:x+29,y:y+9},{x:x+25,y:y+25},{x:x-7,y:y+24}],'#324c4c','#7a9a8f');
  g.fillStyle=flash?.hit?'#90f7c8':'#d2a05a';g.fillRect(x-3,y+5,20,3);
 }
}
function preview(node){
 const p=R.at();p.x=-2.35;p.z=-5;p.yaw=6.7;p.pitch=-3;
 draw(node,p,[
  {x:-2.2,y:2.65,z:5.25,style:'amber',radius:3.1,depth:10},
  {x:2.6,y:3.3,z:9.4,style:'mint',radius:2.1,depth:14},
  {x:5.2,y:2.9,z:13.8,style:'rose',radius:1.9,depth:19}
 ],{cross:false,still:true});
}
window.YardView={draw,preview};
})();
