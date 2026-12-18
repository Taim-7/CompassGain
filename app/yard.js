(() => {
'use strict';
const C=CG,R=YC,V=YardView,$=id=>document.getElementById(id), canvas=$('yard');
const KEY='compass-gain-signal-yard-1', now=()=>performance.now(), seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const fresh=()=>({scale:R.gain,best:0,measurement:null,compares:[],selected:null});
let store=fresh(),st=null,raf=0,token=0,storage=true,choice='neutral';
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&typeof s==='object')store={...store,...s};}catch{storage=false;}
let activeScale=Number.isFinite(store.scale)&&store.scale>=.004&&store.scale<=.12?store.scale:R.gain;
const finiteMap=p=>Array.isArray(p?.candidate?.gains)&&p.candidate.gains.length===8&&p.candidate.gains.every(n=>Number.isFinite(n)&&n>=.92&&n<=1.08);
function persist(){try{localStorage.setItem(KEY,JSON.stringify(store));storage=true;}catch{storage=false;}}
function E(k,text,cls){const n=document.createElement(k);if(text!==null&&text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,cb,cls='',id=''){const a=E('button',text,cls);a.type='button';a.id=id;a.onclick=cb;return a;}
function actions(...ns){const a=E('div',null,'actions screen-actions');a.append(...ns);return a;}
function tile(title,...ns){const a=E('div',null,'tile');a.append(E('h2',title),...ns);return a;}
function notify(s=''){$('yard-status').textContent=s;}
function text(id,s){const n=$(id);if(n.textContent!==s)n.textContent=s;}
function resetPage(view) {
 if(st)stop();
 for(const id of ['front','screen','game'])$(id).hidden=id!==view;
 notify('');
 if(view==='front'){
  text('best',store.best?'Best score: '+store.best.toLocaleString()+' · saved on this browser.':'Best score: no saved runs.');
  text('last',store.measurement?'Last measured: '+store.measurement.valid+' readable sweeps. View results below.':'No measurement yet.');
  V.preview($('preview'));
 }
}
function screen(k,t,d){
 resetPage('screen');
 const s=$('screen'),h=E('h1',t,'screen-title');
 h.id='screen-title';h.tabIndex=-1;
 s.replaceChildren(E('p',k,'eyebrow'),h,E('p',d,'screen-copy'));
 h.focus({preventScroll:true});return s;
}
function summary(box){
 const n=E('div',null,'summary-grid');
 for(const [value,name] of box){const g=E('div');g.append(E('strong',value),E('small',name));n.append(g);}
 return n;
}
function table(head,rows){
 const t=E('table',null,'data'),th=E('thead'),b=E('tbody'),title=E('tr');
 head.forEach(k=>title.append(E('th',k)));th.append(title);t.append(th,b);
 for(const row of rows){const r=E('tr');row.forEach(x=>r.append(E('td',x)));b.append(r);}
 return t;
}
function tryScale(i){
 // Use textual precision as entered instead of silently combining two scales.
 if(i.value.trim()===''){notify('Enter a mouse turn value between 0.004 and 0.120.');i.focus();return false;}
 const n=Number(i.value);if(!Number.isFinite(n)||n<.004||n>.12){notify('Enter a mouse turn value between 0.004 and 0.120.');i.focus();return false;}
 activeScale=n;store.scale=n;persist();return true;
}
function setup(mode){
 const play=mode==='roam';
 const s=screen(play?'FREE ROAM':'MEASURED LANE',play?'Set up a run.':'Measure a neutral flick.',
  play?'You have one minute. Move around the yard, find fresh signals and beat your best score.':'Four blocks of 16 fixed pop-ups. The game measures your first sweep, not where you eventually settle.');
 const i=E('input');i.id='yard-scale';i.type='number';i.step='.001';i.min='.004';i.max='.120';i.value=activeScale;
 const label=E('label','Relative mouse turn (degrees per input unit) ');label.htmlFor=i.id;label.append(i);
 const row=tile('Mouse setup',label,E('p',play?'Mouse capture lets you look continuously. If your browser won’t capture the mouse, drag to look and click without dragging to tag. Drag mode never measures a profile.':'Unadjusted capture is required. Use one mouse, the same DPI, the same zoom and the same window size for measurement and comparison.'));
 const opt=finiteMap(store.selected)&&play?E('select'):null;
 if(opt){
  opt.id='play-profile';const l=E('label','Profile for this run ');l.htmlFor=opt.id;
  for(const [v,n] of [['neutral','Neutral'],['saved','Saved profile (matching input only)']]){const o=E('option',n);o.value=v;opt.append(o);}
  opt.value=choice;l.append(opt);row.append(l);
 }
 const v=E('div',null,'results');
 const instructions=play?tile('Controls',E('p','WASD / arrows move. Mouse looks. Click tags a signal. Escape releases the mouse and freezes the timer.')):
 tile('What counts',E('p','Keep your movement keys up. Only neutral, fixed-position hits with clear first-sweep data can contribute. Misses, timeouts and unclear motion are reported but not fitted.'));
 v.append(row,instructions);s.append(v);
 s.append(actions(button(play?'Start run':'Start raw input check',()=>{
  if(!tryScale(i))return;choice=opt?.value||'neutral';start(mode);
 },'primary',play?'enter-roam':'enter-lane'),button('Back',()=>resetPage('front'))));
}
function snap(){
 const b=canvas.getBoundingClientRect();return {w:Math.round(b.width),h:Math.round(b.height),dpr:devicePixelRatio||1,zoom:window.visualViewport?.scale||1};
}
function release(){
 if(document.pointerLockElement===canvas&&typeof document.exitPointerLock==='function'){
  try{const p=document.exitPointerLock();if(p&&typeof p.catch==='function')p.catch(()=>{});}catch{}
 }
}
function stop(){
 const s=st;st=null;token++;cancelAnimationFrame(raf);
 if(s?.drag&&canvas.hasPointerCapture?.(s.drag.id))canvas.releasePointerCapture(s.drag.id);
 release();
 return s;
}
function plate(k,t,d,choices=[]){
 text('plate-kicker',k);text('plate-title',t);text('plate-copy',d);
 $('plate-actions').replaceChildren(...choices.map(a=>button(...a)));
 $('overlay').hidden=false;
 const a=$('plate-actions').querySelector('button');if(a)a.focus({preventScroll:true});
}
function tuck(){$('overlay').hidden=true;canvas.focus({preventScroll:true});}
function notices(s,n=''){text('notice',n);s.notice=n;}
function elapsed(s){return Math.max(0,s.ms||0);}
function time(ms){const n=Math.ceil(ms/1000);return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function hud(s){
 const roam=s.mode==='roam', targets=s.schedule?.[s.block]?.length||0;
 text('left-key',roam?'SCORE':s.phase==='preflight'||s.phase==='preflight-quiet'?'INPUT CHECK':'POP-UPS');
 text('left-val',roam?String(s.score.points).padStart(3,'0'):s.phase==='preflight'||s.phase==='preflight-quiet'?'–':Math.min(targets,s.idx+1)+' / '+targets);
 text('right-key',roam?'REMAINING':'BLOCK');
 text('right-val',roam?time(R.duration-elapsed(s)):Math.min(4,s.block+1)+' / 4');
 text('tactical',roam?s.score.hits+' HIT · '+s.score.misses+' MISS · '+s.score.streak+' STREAK':'FIXED POSITION · '+(s.mode==='compare'?'HIDDEN SETTINGS':'NEUTRAL'));
}
function start(mode,p){
 resetPage('game');
 const chosen=seed(),scale=p?.context.scale??activeScale;
 st={mode,p,random:C.random(chosen),seed:chosen,scale,roamTargets:[],cam:R.at(),keys:new Set(),
  score:R.score(),ms:0,flash:null,notice:'',input:null,phase:'awaiting',block:0,idx:0,attempts:[],pairs:[],serial:0,guess:null};
 const s=st;
 s.context=R.context(snap(),scale);
 if(mode==='compare'&&!R.matching(s.context,p.context)){
  showMeasurement(p,'Same setup required: the game size, zoom or display scale differs from this measurement.');
  return;
 }
 if(mode==='measure')s.schedule=C.baseline(chosen);
 if(mode==='compare'){
  const prior=store.compares.find(q=>q.key===p.key);
  s.reverse=prior?!prior.reverse:null;s.schedule=C.blind(chosen,s.reverse);s.reverse=s.schedule[0][0].on;
 }
 text('mode-tag',mode==='roam'?'FREE ROAM':mode==='measure'?'MEASURED LANE':'BLIND COMPARISON');
 text('game-title',mode==='roam'?'Signal Yard':mode==='measure'?'Portal lane':'Matched portal trials');
 text('game-input','MOUSE NOT CAPTURED');
 text('game-help',mode==='roam'?'WASD / arrows move · Mouse looks · Click tags · Esc pauses':'Wait for the signal. Flick and click. Esc pauses and releases the mouse.');
 plate('READY',mode==='roam'?'Enter Signal Yard':'Check unadjusted input',
  mode==='roam'?'Use mouse capture for free look, or use drag mode without capture.':'Stay still during the brief zero check, then make a few movements in both directions before clicking.',
  [['Capture mouse',()=>capture(s), 'primary','capture-yard'],...(mode==='roam'?[['Play without capture',()=>fallback(s),'','drag-yard']]:[]),['Exit',exit]]);
 hud(s);V.draw(canvas,s.cam,mode==='roam'?previewTargets(s.cam):[]);raf=requestAnimationFrame(t=>frame(t,s));
}
function previewTargets(cam){
 return [{...R.location(cam,7,-3,9),radius:1.8,style:'amber',depth:9},{...R.location(cam,-12,-9,12),radius:1.27,style:'mint',depth:12}];
}
function fallback(s){
 if(st!==s||s.mode!=='roam')return;
 token++;s.input='drag';release();s.phase='holding';begin(s);
}
function denied(s){
 if(st!==s||s.phase!=='locking')return;
 token++;s.phase='awaiting';s.pending=false;
 const g=s.mode==='roam';
 text('game-input','CAPTURE UNAVAILABLE');
 plate('MOUSE CAPTURE UNAVAILABLE',g?'Use drag to look':'Unadjusted capture is required',
  g?'This browser didn’t grant unadjusted mouse capture. You can still move, drag to look and tag signals; no calibration data is taken.':'No data was fitted. Try a supported desktop browser from a normal window, or use the drag-mode free-roam game.',
  [...(g?[['Play without capture',()=>fallback(s),'primary','drag-yard']]:[]),['Try capture again',()=>capture(s),'','retry-yard'],['Exit',exit]]);
}
function capture(s){
 if(st!==s||!['pause','awaiting','break'].includes(s.phase))return;
 if(s.mode!=='roam'&&!R.matching(R.context(snap(),s.scale),s.context)){badContext(s);return;}
 if(typeof canvas.requestPointerLock!=='function'){s.phase='locking';denied(s);return;}
 s.phase='locking';s.pending=true;s.verifiedLock=false;
 const t=++token;
 try{
  const p=canvas.requestPointerLock({unadjustedMovement:true});
  if(p&&typeof p.catch==='function')p.catch(()=>{if(t===token)denied(s);});
  // Void form cannot verify the unadjusted option. Keep it out of measurement.
  if(!p||typeof p.then!=='function'){release();denied(s);return;}
  p.then(()=>{if(t!==token||st!==s||!s.pending)return;s.verifiedLock=true;if(document.pointerLockElement===canvas)locked(s);}).catch(()=>{});
 }catch{denied(s);return;}
 setTimeout(()=>{if(t===token&&st===s&&s.pending)denied(s);},1800);
}
function locked(s){
 if(st!==s||s.phase!=='locking'||!s.pending)return;
 s.input='raw';s.pending=false;begin(s);
}
function begin(s){
 s.lastFrame=now();s.keys.clear();s.flash=null;
 text('game-input',s.input==='raw'?'UNADJUSTED LOCK':'DRAG LOOK · PRACTICE');
 if(s.mode==='roam'){
  const applied=choice==='saved'&&s.input==='raw'&&finiteMap(store.selected)&&R.matching(store.selected.context,R.context(snap(),s.scale));
  const map=applied?[...store.selected.candidate.gains]:C.N();
  const mark=s.input+'|'+map.join(',');
  if(s.runMark&&mark!==s.runMark&&s.ms>0){
   s.cam=R.at();s.ms=0;s.score=R.score();s.roamTargets=[];s.serial=0;notices(s,'NEW RUN: INPUT SETUP CHANGED');
  }else notices(s,'');
  s.runMark=mark;s.map=map;s.context=R.context(snap(),s.scale);
  text('game-help',s.input==='drag'?'WASD / arrows move · Drag to look · Click without dragging to tag · Esc pauses':
   'WASD / arrows move · Mouse looks · Click tags · Esc pauses · '+(applied?'Selected arena map':'Neutral'));
  s.phase='run';
  if(!s.roamTargets.length)pop(s,3);
  if(choice==='saved'&&!applied)notices(s,'NEUTRAL: INPUT OR VIEWPORT DOES NOT MATCH');
 }else if(!s.prechecked){
  s.phase='preflight-quiet';s.cam=R.at();s.quietUntil=now()+560;s.check={quiet:0,packets:[],x:0,y:0};
  notices(s,'HOLD STILL');
 }else {
  s.cam=R.at();next(s);
 }
 tuck();
}
function badContext(s){
 if(st!==s)return;
 if(s.mode==='roam'){pause('Viewport changed. The timer is paused. A selected map needs the same raw setup.');return;}
 const p=s.p;stop();
 if(p)showMeasurement(p,'The viewport changed. The blind comparison was discarded; a fresh one must use the measured setup.');
 else setup('measure');
 notify('The viewport or input context changed. This measurement was discarded.');
}
function pause(reason='Paused. Mouse released.'){
 const s=st;
 if(!s||!['run','cue','target','preflight','preflight-quiet','locking'].includes(s.phase))return;
 s.phase='pause';s.pending=false;token++;s.keys.clear();
 const k=s.drag;s.drag=null;
 if(k&&canvas.hasPointerCapture?.(k.id))canvas.releasePointerCapture(k.id);
 release();
 if(s.mode!=='roam'){s.samples=[];s.cam=R.at();}
 plate('PAUSED','Paused.',reason+(s.mode==='roam'?'':' The unfinished pop-up will restart.'),
  s.input==='drag'?[['Resume drag mode',()=>fallback(s),'primary','resume-yard'],['Exit',exit]]:
  [['Resume and capture',()=>capture(s),'primary','resume-yard'],...(s.mode==='roam'?[['Resume with drag',()=>fallback(s),'','resume-drag']]:[]),['Exit',exit]]);
}
function exit(){stop();resetPage('front');$('open-roam').focus({preventScroll:true});}
function pop(s,n){
 while(n-->0){
  let t=R.spawn(s.cam,s.random,s.serial++);
  // Avoid overlapping projected hit zones with the existing wave.
  for(let j=0;j<5&&s.roamTargets.some(q=>Math.hypot(q.x-t.x,(q.y-t.y)*2,q.z-t.z)<1.1);j++)t=R.spawn(s.cam,s.random,s.serial++);
  t.born=elapsed(s);s.roamTargets.push(t);
 }
}
function next(s){
 const t=s.schedule[s.block]?.[s.idx];if(!t){endBlock(s);return;}
 s.t=t;s.world=R.stationary(t);s.cam=R.at();s.flash=null;
 s.phase='cue';s.wait=now()+t.cue;s.baseWait=now();s.lastCueMotion=0;s.early=0;
 notices(s,'GET READY');
}
function showTarget(s,t){
 s.phase='target';s.shown=t;s.cam=R.at();s.flash=null;s.samples=[{t,x:0,y:0,held:true}];s.gaps=[];s.counts=0;s.packet=-Infinity;
 s.misses=0;s.moved=s.keys.size>0;s.degraded=s.early>12;s.overflow=false;
 notices(s,'');
}
function samples(s,t,held){
 const p=s.samples.at(-1);if(!p||t<p.t||t<s.shown)return;
 if(held&&t-p.t<11)return;
 if(s.samples.length>=6000){s.overflow=true;return;}
 s.samples.push({t,x:s.cam.yaw,y:s.cam.pitch,held});
}
function preflight(s){
 const c=s.check, span=c.packets.length?c.packets.at(-1)-c.packets[0]:0;
 if(c.quiet>=18||span<240||new Set(c.packets.map(t=>Math.floor(t/4))).size<12||c.x<35||c.y<35){
  s.phase='pause';release();
  plate('INPUT NOT VERIFIED','Try the motion check again.','Hold the mouse still first, then make a few horizontal and vertical sweeps before clicking. No trials were recorded.',
  [['Retry input check',()=>capture(s),'primary','retry-check'],['Exit',exit]]);
  return;
 }
 s.prechecked=true;s.quietSlope=C.clamp(c.quiet*s.scale/560/7*4,0,.0015);next(s);
}
function pass(s,hit,ms,timeout=false){
 const t=s.t;
 const flags={raw:s.input==='raw',stable:!s.degraded&&!s.overflow,mode:s.mode,
  calibrated:s.mode==='compare'&&t.on,hit,moved:s.moved,timeout,counts:s.counts,gaps:s.gaps,quietSlope:s.quietSlope};
 if(s.mode==='measure'){
  const a=R.evidence(t,s.samples,flags);
  s.attempts.push({d:t.d,k:t.k,block:s.block,ok:a.ok,reach:a.ok?a.reach:null,
   lateral:a.ok?a.lateral:null,kind:a.ok?a.kind:null,reason:a.ok?null:a.reason});
 }else {
  const a=!s.moved&&!s.degraded&&!s.overflow&&hit?C.traceMetrics(s.samples,t,{rawCounts:s.counts,gaps:s.gaps,quietSlope:s.quietSlope}):null;
  s.pairs.push({id:t.id,block:s.block,d:t.d,k:t.k,on:t.on,settle:t.settle,hit,ms,misses:s.misses,
   firstError:a?.ok?Math.abs(a.reach-1)*t.dist:null});
 }
 const flash={hit,target:hit?s.world:null,until:now()+260};
 s.idx++;next(s);
 if(st===s&&s.phase==='cue'){
  s.flash=flash;
  notices(s,hit?'✓  SIGNAL TAGGED':timeout?'TIME OUT':'×  MISS');
 }
}
function endBlock(s){
 s.block++;s.idx=0;
 if(s.block===4){if(s.mode==='measure')result(s);else endCompare(s);return;}
 s.phase='break';release();s.keys.clear();
 const a=s.mode==='measure'?s.attempts.filter(q=>q.ok).length+' readable first sweeps so far.':'The next block starts when you’re ready. Settings stay hidden.';
 plate('BLOCK '+s.block+' / 4 COMPLETE','Rest your hand.',a+' Keep your mouse and viewport unchanged.',
   [['Capture and continue',()=>capture(s),'primary','next-yard-block'],['Exit without saving',exit]]);
}
function frame(t,s){
 if(st!==s)return;
 const dt=Math.max(0,t-(s.lastFrame||t));s.lastFrame=t;
 if(s.mode==='roam'&&s.phase==='run'){
  s.ms=Math.min(R.duration,s.ms+dt);
  if(R.walk(s.cam,s.keys,Math.min(dt,60)/1000)){s.score.heldMs+=Math.min(dt,60);s.walking=true;}else s.walking=false;
  let expired=0;const n=elapsed(s);
  s.roamTargets=s.roamTargets.filter(q=>{if(n-q.born>q.life){expired++;return false;}return true;});
  if(expired){s.score.expired+=expired;pop(s,expired);}
  if(s.ms>=R.duration){playResult(s);return;}
 }else if(s.phase==='preflight-quiet'&&t>=s.quietUntil){
  s.phase='preflight';notices(s,'SWEEP IN BOTH AXES, THEN CLICK');
 }else if(s.phase==='cue'&&t>=s.wait&&((s.lastCueMotion===0||t-s.lastCueMotion>120)||t-s.baseWait>950)){
  showTarget(s,t);
 }else if(s.phase==='target'){
  if(dt>52)s.gaps.push([t-dt,t]);
  if(t-s.shown>=C.deadline){pass(s,false,C.deadline,true);if(st!==s)return;}
  else samples(s,t,true);
 }
 if(s.flash&&t>s.flash.until){s.flash=null;notices(s,s.phase==='cue'?'GET READY':'');}
 if(s.phase==='run'||s.phase==='target'||s.phase==='cue'||s.phase.startsWith('preflight')||s.phase==='holding'){
  V.draw(canvas,s.cam,s.mode==='roam'?s.roamTargets:s.phase==='target'?[s.world]:[],{ts:s.mode==='roam'?elapsed(s):t,flash:s.flash,moved:s.walking});
  hud(s);
 }
 raf=requestAnimationFrame(x=>frame(x,s));
}
function motion(s,dx,dy,stamp){
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||(!dx&&!dy))return;
 const time=now(), t=Number.isFinite(stamp)&&Math.abs(time-stamp)<1200?Math.min(stamp,time):time;
 if(s.phase==='preflight-quiet'){s.check.quiet+=Math.hypot(dx,dy);return;}
 if(s.phase==='preflight'){
  const c=s.check;c.x+=Math.abs(dx);c.y+=Math.abs(dy);if(c.packets.length<14000)c.packets.push(t);
  R.look(s.cam,dx,dy,t,s.scale,C.N());return;
 }
 if(s.phase==='run'){
  R.look(s.cam,dx,dy,t,s.input==='drag'?.265:s.scale,s.map);
  return;
 }
 if(s.phase==='cue'){s.lastCueMotion=t;s.early+=Math.hypot(dx,dy);return;}
 if(s.phase==='target'&&t>=s.shown){
  if(t<s.packet||time-t>36){s.degraded=true;return;}s.packet=t;
  // Replace held observations that raced a queued real report; a real packet
  // must not be silently treated as a held frame for phase identification.
  while(s.samples.length>1&&s.samples.at(-1).held&&s.samples.at(-1).t>=t)s.samples.pop();
  // Record the raw input unit count separately from the screen-space orbit.
  s.counts+=Math.abs(dx)+Math.abs(dy);
  R.look(s.cam,dx,dy,t,s.scale,s.mode==='compare'&&s.t.on?s.p.candidate.gains:C.N(),true);samples(s,t,false);
 }
}
function click(s){
 if(st!==s)return;
 if(s.mode!=='roam'&&!R.matching(s.context,R.context(snap(),s.scale))){badContext(s);return;}
 if(s.phase==='preflight'){preflight(s);return;}
 if(s.phase==='run'){
  const q=snap();
  const t=s.roamTargets.filter(x=>R.hit(s.cam,x,q.w,q.h)).sort((a,b)=>R.point(R.camera(s.cam),a.x,a.y,a.z)[2]-R.point(R.camera(s.cam),b.x,b.y,b.z)[2])[0];
  const n=R.applyScore(s.score,t);
  if(t){s.roamTargets=s.roamTargets.filter(a=>a!==t);pop(s,1);}
  s.flash={hit:Boolean(t),target:t,until:elapsed(s)+420};notices(s,t?'✓  +'+n:'×  MISS');hud(s);return;
 }
 if(s.phase==='cue'){s.early+=20;notices(s,'WAIT FOR THE SIGNAL');return;}
 if(s.phase!=='target')return;
 const ms=now()-s.shown,q=snap();
 if(ms<85){s.degraded=true;notices(s,'WAIT FOR THE SIGNAL');return;}
 if(ms>=C.deadline){pass(s,false,C.deadline,true);return;}
 const hit=!!R.hit(s.cam,s.world,q.w,q.h);if(!hit)s.misses++;
 samples(s,now(),true);
 if(s.mode==='measure'||hit)pass(s,hit,ms);
 else notices(s,'×  MISS · KEEP AIMING');
}
function playResult(s){
 const o=s.score;
 const p=screen('FREE ROAM / RUN COMPLETE','Run complete.','This run is practice. Its targets, movement and scores never change your calibration.');
 p.append(summary([[o.points.toLocaleString(),'Score'],[String(o.hits),'Signals tagged'],[String(o.bestStreak),'Best streak']]));
 p.append(tile('Run details',table(['Count','Result'],[['Inputs',''+s.score.hits+' hit · '+s.score.misses+' miss'],['Expired signals',String(o.expired)],['Time spent moving',(o.heldMs/1000).toFixed(1)+' s'],['Run length','60 seconds']])));
 p.append(actions(button('Play again',()=>setup('roam'),'primary','replay-yard'),button('Save best score',()=>{
  if(o.points<=store.best){notify('Your best is already '+store.best.toLocaleString()+'.');return;}
  store.best=o.points;persist();notify(storage?'Best score saved on this browser.':'The result stays in this tab. Browser storage is unavailable.');
 },'','save-yard-score'),button('Back to Signal Yard',exit)));
}
function result(s){
 const r=C.qualify(s.attempts),bad={};
 for(const a of s.attempts)if(!a.ok)bad[a.reason]=(bad[a.reason]||0)+1;
 const p={...r,bad,context:s.context,seed:s.seed};
 if(p.candidate)p.key=R.fingerprint(p.candidate,p.context);
 store.measurement=p;persist();showMeasurement(p);
}
function mapName(p){
 return C.activeStatus(store.compares,p.key);
}
function showMeasurement(p,n=''){
 const s=screen('MEASUREMENT RESULTS',
  p.state==='proposal'?'An adjustment is ready to compare.':p.state==='neutral'?'Keep your current sensitivity.':'No reliable map this time.',
  p.state==='proposal'?'A directional difference repeated across independent blocks. Check whether the same frozen map helps on new targets.':
  p.state==='neutral'?'This neutral run didn’t show a repeatable directional difference large enough to test. No sensitivity was changed.':
  'Only clear first sweeps on fixed targets count. An excluded shot does not show a directional bias.');
 if(n)s.append(E('p',n,'warning'));
 s.append(summary([[p.valid+' / '+p.total,'Readable first sweeps'],[p.qualified+' / 8','Directions covered'],[p.candidate?mapName(p):'Neutral','Arena recommendation']]));
 const r=E('div',null,'results');
 r.append(tile('What the signals showed',table(['Direction','Readable','First reach','Proposed gain'],p.summary.map((d,i)=>[
  C.names[i],d.n+' / '+d.total,d.reach===null?'–':Math.round(100*d.reach)+'%',p.candidate?Math.round(p.candidate.gains[i]*1000)/10+'%':'–'
 ]))));
 const b=Object.entries(p.bad||{});
 r.append(tile('What was left out',b.length?table(['Reason','Trials'],b.map(([k,v])=>[k,String(v)])):E('p','Every first sweep passed the evidence checks. This is not proof the map helps.'),
  E('p','100% first reach means the first movement reached the center. A later correction and a final hit are separate outcomes.','note')));
 s.append(r,actions(...(finiteMap(p)?[button('Start blind comparison',()=>start('compare',p),'primary','yard-compare')]:[]),
   button('New measurement',()=>setup('measure'),'','yard-measure-again'),button('Back to Signal Yard',exit)));
}
function endCompare(s){
 const r=C.comparison(s.pairs),entry={...r,key:s.p.key,seed:s.seed,reverse:s.reverse,at:Date.now()};
 if(r.state!=='incomplete'){
  store.compares=[entry,...store.compares].slice(0,30);
  if(r.state==='keep baseline'&&store.selected?.key===s.p.key){store.selected=null;choice='neutral';}
  persist();
 }
 comparison(s.p,entry);
}
function comparison(p,r){
 const status=mapName(p), supported=status==='Supported here'&&r.state==='promising';
 const s=screen('COMPARISON RESULTS',
  r.state==='promising'?'The adjustment helped in this test.':r.state==='keep baseline'?'Stay with neutral.':r.state==='mixed'?'No clear winner.':'Comparison incomplete.',
  'Both settings used the same 24 target positions in shuffled order. Scores, streaks and moving targets do not count here.');
 if(r.state!=='incomplete'){
  const ms=n=>Number.isFinite(n)?Math.round(n)+' ms':'–';
  s.append(tile('Required comparison',table(['Measure','Neutral','Frozen map'],[
   ['Mean time to hit, including full 2.5 s timeouts',ms(r.a.time),ms(r.b.time)],
   ['Signals tagged',r.a.hits+' / 24',r.b.hits+' / 24'],['Miss clicks',String(r.a.misses),String(r.b.misses)],
   ['Readable first sweeps',String(r.a.covered),String(r.b.covered)]
  ]),E('p','Frozen map was faster on '+r.wins+' of 24 pairs. '+status+'.','note')));
  if(!supported&&r.state==='promising')s.append(E('p','Not ready to enable. Repeat the same frozen map in a separate run at least ten minutes apart, ideally another day.','warning'));
 }
 s.append(actions(button('Repeat same map',()=>start('compare',p),'primary','yard-repeat'),
  ...(supported?[button('Choose map for free roam',()=>consent(p),'','yard-select-map')]:[]),
  button('Back to evidence',()=>showMeasurement(p)),button('Back to Signal Yard',exit)));
}
function consent(p){
 const s=screen('PROFILE','Save this profile for free roam?','You choose the map when entering an arena run. It applies only with a matching unadjusted input setup. Other apps and your mouse are not changed.');
 s.append(actions(button('Save as an option',()=>{
  if(mapName(p)!=='Supported here'){arenaData();notify('The map no longer has repeat support.');return;}
  store.selected={...p};persist();choice='saved';arenaData();
  notify(storage?'Map saved as a free-roam option. It was not applied to any device.':'Map is available in this tab only.');
 },'primary','yard-confirm'),button('Cancel',arenaData)));
}
function arenaData(){
 const s=screen('RESULTS','Results and profiles.','These results are separate from your guided calibration. Raw mouse motion is not saved.');
 const p=store.measurement,last=p&&store.compares.find(q=>q.key===p.key);
 s.append(tile('Arena map',E('p',finiteMap(store.selected)?'One map selected for matching unadjusted mouse capture. Neutral is always available.':'No arena map selected.'),
  ...(finiteMap(store.selected)?[button('Reset selected map',()=>{
   const n=screen('RESET','Reset to neutral?','This removes the free-roam map selection. It does not erase measurements or previously exported reports.');
   n.append(actions(button('Reset to neutral',()=>{store.selected=null;choice='neutral';persist();arenaData();notify('Sensitivity is back to neutral.');},'primary','confirm-y-reset'),button('Cancel',arenaData)));
  },'','yard-reset')]:[])));
 if(p)s.append(actions(button('Open last evidence',()=>showMeasurement(p),'primary','last-yard-evidence'),
  ...(last?[button('Open last comparison',()=>comparison(p,last),'','last-yard-comparison')]:[]),
  button('Export summary JSON',()=>{
   const a=E('a');const url=URL.createObjectURL(new Blob([JSON.stringify({format:'compass-gain-signal-yard-1',measurement:store.measurement,runs:store.compares,selected:store.selected},null,2)],{type:'application/json'}));
   a.href=url;a.download='CompassGain-SignalYard-summary.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1300);
  })));
 s.append(actions(button('Back to Signal Yard',exit)));
 if(!storage)s.append(E('p','Local storage is unavailable. Export any results you need.','warning'));
}
$('open-roam').onclick=()=>setup('roam');$('open-lane').onclick=()=>setup('measure');$('arena-data').onclick=arenaData;
$('pause-yard').onclick=()=>pause();
canvas.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{
 const s=st;
 if(document.pointerLockElement===canvas){
  // Wait for the options-aware promise before classifying this as unadjusted.
  if(!s||s.phase!=='locking'&&s.input!=='raw')release();
  else if(s.phase==='locking'&&s.verifiedLock)locked(s);
  return;
 }
 if(s?.input==='raw'&&['run','preflight','preflight-quiet','cue','target'].includes(s.phase))pause('Mouse capture was released.');
});
document.addEventListener('pointerlockerror',()=>{if(st)denied(st);});
document.addEventListener('mousemove',e=>{const s=st;if(s?.input==='raw'&&document.pointerLockElement===canvas)motion(s,e.movementX,e.movementY,e.timeStamp);});
canvas.addEventListener('pointerdown',e=>{
 const s=st;if(!s||e.pointerType!=='mouse'||e.button!==0)return;
 if(s.input==='raw'&&document.pointerLockElement===canvas){click(s);return;}
 if(s.input!=='drag'||s.phase!=='run')return;
 s.drag={id:e.pointerId,x:e.clientX,y:e.clientY,net:0,path:[]};canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
});
canvas.addEventListener('pointermove',e=>{
 const s=st,d=s?.drag;if(s?.input!=='drag'||!d||d.id!==e.pointerId)return;
 const x=e.clientX-d.x,y=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;d.net+=Math.hypot(x,y);
 if(d.net<=3){d.path.push([x,y,e.timeStamp]);return;}
 if(d.path.length){for(const q of d.path)motion(s,...q);d.path=[];}
 motion(s,x,y,e.timeStamp);
});
canvas.addEventListener('pointerup',e=>{
 const s=st,d=s?.drag;if(!d||d.id!==e.pointerId)return;
 s.drag=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
 if(d.net<=3)click(s);
});
canvas.addEventListener('pointercancel',()=>{if(st?.drag)pause('Pointer interaction was cancelled.');});
window.addEventListener('keydown',e=>{
 const s=st;if(!s)return;
 if(e.code==='Escape'&&['run','cue','target','preflight','preflight-quiet','locking'].includes(s.phase)){e.preventDefault();pause();return;}
 if(!R.movementKeys.has(e.code)||!['run','cue','target'].includes(s.phase))return;
 e.preventDefault();s.keys.add(e.code);
 if(s.phase==='target'){s.moved=true;notices(s,'MOVEMENT KEY · NOT EVIDENCE');}
});
window.addEventListener('keyup',e=>{st?.keys.delete(e.code);});
window.addEventListener('blur',()=>pause('The window lost focus. The mouse was released.'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('The tab was hidden. The mouse was released.');});
const onSize=()=>{
 const s=st;
 if(s&&['locking','run','cue','target','preflight','preflight-quiet'].includes(s.phase)&&!R.matching(s.context,R.context(snap(),s.scale)))badContext(s);
 if(!s&&!$('front').hidden)V.preview($('preview'));
};
window.addEventListener('resize',onSize);
window.visualViewport?.addEventListener('resize',onSize);
if(typeof ResizeObserver==='function')new ResizeObserver(onSize).observe(canvas);
resetPage('front');
})();
