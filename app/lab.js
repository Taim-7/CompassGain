(() => {
'use strict';
const C=CG,$=k=>document.getElementById(k), page=$('page'),work=$('work'),cv=$('arena');
const KEY='compass-gain-03', now=()=>performance.now();
const blank=()=>({setup:{cpi:'',cm:'',fov:100,mouse:'',local:true},base:null,proposal:null,profile:null,compares:[],practice:[],suspend:null});
let data=blank(),run=null,tab='home',stamp=0,ephemeral=false,practice={mode:'flick',use:false,input:'pointer'};
try {const d=JSON.parse(localStorage.getItem(KEY));if(d&&typeof d==='object')data={...blank(),...d};}catch{ephemeral=true;}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(data));ephemeral=false;return true;}catch{ephemeral=true;return false;}}
function msg(s){$('status').textContent=s;}
function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function btn(label,fn,cls='quiet',id=''){const b=el('button',label,cls);b.type='button';if(id)b.id=id;b.addEventListener('click',fn);return b;}
function actions(...nodes){const p=el('div',null,'actions');p.append(...nodes);return p;}
function title(k,t,copy){const d=el('div',null,'pageTitle');d.append(el('div',k,'kicker'),el('h1',t),el('p',copy));return d;}
function focus(){
 const h=page.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
}
function panel(t,d){const b=el('div',null,'card');b.append(el('h3',t),el('p',d));return b;}
function profileValid(p){return !!(p&&p.gains?.length===8&&p.gains.every(x=>Number.isFinite(x)&&x>=.75&&x<=1.25));}
function stepRail(i){
 const s=el('ol',null,'steps');
 ['Setup','Measure','Review','Compare'].forEach((x,j)=>{const n=el('li','0'+(j+1)+'  '+x);if(j===i)n.setAttribute('aria-current','step');s.append(n);});
 return s;
}
function nav(t,render,refocus=true){if(run)return;tab=t;work.hidden=true;page.hidden=false;
 for(const k of ['home','practice','data']){const n=$('nav-'+k);n.disabled=false;if(k===t)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');}
 $('nav-yard').removeAttribute('aria-disabled');$('nav-yard').removeAttribute('tabindex');
 page.replaceChildren();msg('');render();if(refocus)focus();
}
$('nav-home').onclick=()=>nav('home',home);$('nav-practice').onclick=()=>nav('practice',practicePage);$('nav-data').onclick=()=>nav('data',dataPage);
$('nav-yard').onclick=e=>{if(run)e.preventDefault();};
const svgNS='http://www.w3.org/2000/svg';
function svg(tag,attr,text){const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attr))n.setAttribute(k,v);if(text)n.textContent=text;return n;}
function dial(){
 const s=svg('svg',{viewBox:'0 0 310 260',class:'dial-svg',role:'img','aria-label':'Illustration of eight sampled directions around one starting point'});
 for(const r of [25,51,77,103])s.append(svg('circle',{cx:154,cy:123,r,fill:'none',stroke:'#62536e','stroke-dasharray':r===77?'4 5':'none'}));
 for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a),y=Math.sin(a);
  s.append(svg('line',{x1:154+x*25,y1:123+y*25,x2:154+x*102,y2:123+y*102,stroke:'#71617e'}));
  s.append(svg('circle',{cx:154+x*(i===7?83:77),cy:123+y*(i===7?83:77),r:i===7?8:4.5,fill:i===7?'#efc17c':'#a7a6cb'}));
  s.append(svg('text',{x:154+x*116,y:123+y*116+3,fill:'#d7ccd9','text-anchor':'middle','font-size':'10'},C.DIR[i]));
 }
 s.append(svg('path',{d:'M145 123h18m-9 -9v18',stroke:'#f4dfad','stroke-width':'2',fill:'none'}));
 s.append(svg('path',{d:'M160 118 Q181 108 214 65 T217 60',stroke:'#eac489','stroke-width':'1.4',fill:'none','stroke-dasharray':'5 4'}));
 return s;
}
function home(){
 const h=el('div',null,'hero'),a=el('div',null,'hero-text'),b=el('div',null,'instrument');
 a.append(el('div','CALIBRATION','kicker'),el('h1','Calibrate your aim.'),el('p','See where your first flick lands. Compare a small adjustment only if a pattern repeats.'));
 const row=actions(btn('Start calibration',()=>nav('home',setupPage),'primary','start-calibrate'),btn('Open practice',()=>nav('practice',practicePage)));
 if(data.suspend)row.append(btn('Resume checkpoint',resumeCheckpoint));
 a.append(row);
 b.append(el('span','8 DIRECTIONS / 2 RANGES','badge'),dial(),el('span','DIRECTION GUIDE','kicker'));h.append(a,b);page.append(h);
 const lower=el('div',null,'cards3');
 lower.append(panel('01  Measure','A guided input check and four short measurement blocks.'),panel('02  Review','See where you tended to land. Unclear traces stay out of the estimate.'),panel('03  Compare','Accuracy and time to a successful hit, including misses and timeouts.'));
 page.append(lower);
 if(data.proposal||data.profile){
  const p=data.proposal||data.profile,s=panel(data.profile?'Saved profile':'Previous measurement','Choose whether to keep using your current settings.');
  s.append(actions(btn(data.proposal?'Open last measurement':'View profile',()=>data.proposal?nav('home',()=>review(data.proposal)):nav('data',dataPage))));
  page.append(s);
 }
}
function field(label,id,val,type,min,max){
 const d=el('div',null,'field'),l=el('label',label),i=el('input');l.htmlFor=id;i.id=id;i.type=type;i.value=val??'';if(min!==undefined)i.min=min;if(max!==undefined)i.max=max;
 if(type==='number')i.step='any';else i.maxLength=45;
 d.append(l,i);return d;
}
function select(label,id,choices,val){
 const d=el('div',null,'field'),l=el('label',label),i=el('select');l.htmlFor=id;i.id=id;for(const [k,v] of choices){const o=el('option',v);o.value=k;i.append(o);}
 i.value=val;d.append(l,i);return d;
}
function setupPage(){
 const old=data.setup||blank().setup;
 page.append(stepRail(0),title('SETUP','Check your setup.','Use your usual mouse and DPI. Matching game travel is optional.'));
 const c=el('div',null,'card compact'), f=el('div',null,'fields');
 f.append(select('Sensitivity scale','setup-mode',[['local','Default scale'],['matched','Approximate game travel']],old.local?'local':'matched'),
   field('Horizontal field of view (°)','setup-fov',old.fov||100,'number',65,125),
   field('Mouse DPI / CPI (optional)','setup-cpi',old.cpi,'number',100,32000),
   field('Game travel in cm per 360° (optional)','setup-cm',old.cm,'number',4,160),
   field('Mouse / setup label (optional)','setup-mouse',old.mouse,'text'));
 c.append(f,el('p','If game travel is entered, its angle conversion uses the nominal CPI and assumes one delivered unit per count. The device may report different counts. The default scale uses 0.025° per input unit.','finebox'));
 c.append(actions(btn('Check mouse input',()=>{
  const match=$('setup-mode').value==='matched',fov=Number($('setup-fov').value),cpi=Number($('setup-cpi').value),cm=Number($('setup-cm').value),mouse=$('setup-mouse').value.trim();
  if(!Number.isFinite(fov)||fov<65||fov>125||($('setup-cpi').value&&(cpi<100||cpi>32000))||($('setup-cm').value&&(cm<4||cm>160))||
   (match&&(!cpi||!cm))){msg('Enter a field of view from 65° to 125°. Approximate game travel needs both a valid CPI and a measured cm/360.');return;}
  const setup={fov,cpi:cpi||'',cm:cm||'',mouse,local:!match};
  const scale=match?360/(cpi*cm/2.54):.025;
  if(scale<.001||scale>.25){msg('Use the default scale or check the DPI and travel you entered.');return;}
  data.setup=setup;persist();
  launch({kind:'preflight',setup:{...setup,scale,adapter:'relative'}});
 },'primary','start-input'),btn('Use window-pointer practice',()=>{practice.input='pointer';nav('practice',practicePage);})));
 page.append(c);
}
function heads(got,extra=''){const d=el('div',null,'cover');for(const [n,l] of got){const x=el('div');x.append(el('strong',n),el('small',l));d.append(x);}if(extra)d.append(el('p',extra,'fine'));return d;}
function resultSections(p){
 const c=el('div',null,'card');c.append(el('h2','Observed first sweeps'));
 const b=el('div',null,'bias-plot');
 const typical=C.median(p.common.filter(Number.isFinite));
 const span=Math.max(15,...p.summary.filter(v=>v.reach!==null).map(v=>Math.ceil(Math.abs(100*(v.reach-typical))/5)*5));
 for(const x of p.summary){
  const row=el('div',null,'bi-row'), lane=el('div',null,'bi-lane');row.append(el('span',C.DIR[x.d]));
  let t='–';
  if(x.reach!==null&&typical){const y=C.clamp(100*(x.reach-typical)/span,-1,1)*49;const fill=el('span',null,'bi-fill'+(y<0?' neg':''));
   fill.style.left=(50+Math.min(0,y))+'%';fill.style.width=(Math.abs(y))+'%';lane.append(fill);t=(y>0?'+':'')+Math.round(100*(x.reach-typical))+' pp';}
  row.title=C.names[x.d]+': '+x.n+' readable of '+x.total;row.append(lane,el('span',t));b.append(row);
 }
 c.append(b,el('p','Relative to your typical first sweep (percentage points). This display pools both ranges; fitting accounts for range. Unresolved traces are not zero.','fine'));
 return c;
}
function tabValues(head,rows){
 const t=el('table'), top=el('thead'),tr=el('tr');
 for(const x of head){const h=el('th',x);h.scope='col';tr.append(h);}top.append(tr);t.append(top);
 const body=el('tbody');for(const row of rows){const r=el('tr');for(const x of row)r.append(el('td',x));body.append(r);}t.append(body);return t;
}
function details(label,elmt){const x=el('details');x.append(el('summary',label),elmt);return x;}
function review(p){
 page.append(stepRail(2));
 const status=p.state==='insufficient'?(p.retry?'No change recommended.':p.valid?'Some shots need another try.':'No readable first sweeps.'):p.state==='neutral'?'Keep your current sensitivity.':'You have a small adjustment to test.';
 const desc=p.state==='insufficient'?(p.valid?'Your mouse input was read. Some directions or distances did not have enough clear first sweeps to recommend a change.':'No movement trace was clear enough to measure. Check your mouse input before repeating.'):
  p.state==='neutral'?'I didn’t find a consistent directional difference across the balanced rounds. This result does not mean every flick was perfect.':
  'The same pattern appeared across separate rounds. Compare the adjustment before using it.';
 page.append(title('MEASUREMENT',status,desc));
 const grid=el('div',null,'columns');grid.append(resultSections(p));
 const c=el('div',null,'card proofcard');c.append(el('h2','Measurement results'),heads([[p.valid+' / '+p.total,'readable first sweeps'],[p.qualified+' / 8','directions covered']]));
 if(p.retry)c.append(el('p',p.retry.recovered+' unreadable slots recovered from '+p.retry.attempted+' targeted shots. Earlier readable shots were kept.','fine'));
 if(p.candidate){
  const g=p.candidate.gains;
  const i=g.reduce((v,x,i)=>Math.abs(x-1)>Math.abs(g[v]-1)?i:v,0);
  c.append(el('p',C.names[i]+': '+(100*Math.abs(g[i]-1)).toFixed(1)+'% '+(g[i]>1?'faster':'slower')+' in this range. Overall angular gain stays centered.'),el('p','This is a proposal, not a measured improvement.','finebox'));
  c.append(btn('Start blind comparison',()=>compareStart(p),'primary','start-compare'));
 }else if(p.state==='insufficient'&&data.base?.seed===p.seed){
  const attempts=data.base.attempts||[],plan=data.base.retry?[]:C.recoveryPlan(attempts);
  if(p.valid<Math.ceil(p.total*.75)||p.qualified<6)c.append(el('p','Needed: '+Math.ceil(p.total*.75)+' of '+p.total+' readable shots and 6 directions with both distances covered across the rounds.','finebox'));
  if(plan.length)c.append(btn('Retry '+plan.length+' targeted shots',()=>retryStart(p,plan),'primary','targeted-retry'));
  else {
   if(data.base.retry)c.append(el('p','The targeted retry is complete. Low-confidence shots are still excluded. No profile was changed.','fine'));
   c.append(btn('Start a new input check',()=>nav('home',setupPage),'quiet'));
  }
 }else if(p.state==='insufficient')c.append(btn('Start a new input check',()=>nav('home',setupPage),'quiet'));
 c.append(btn('Keep baseline',()=>nav('home',home)));grid.append(c);page.append(grid);
 const rows=p.summary.map(o=>[C.names[o.d],o.n+' / '+o.total,o.reach===null?'–':Math.round(o.reach*100)+'%',p.candidate?p.candidate.gains[o.d].toFixed(3)+'×':'–']);
 page.append(details('See coverage and gain values',tabValues(['Direction','Readable','First reach','Proposal'],rows)));
 if(p.state==='insufficient'&&data.base?.seed===p.seed){
  const gaps=C.gapsFor(data.base.attempts||[]).filter(g=>!g.covered);
  if(gaps.length){
   const card=el('div',null,'card');
   card.append(el('h2','What needs more samples'),
    tabValues(['Direction','Missing distance and round group','Readable count'],gaps.map(g=>[C.names[g.d],
     g.missing.length?g.missing.map(m=>(m.k?'Far':'Near')+' · group '+(m.split+1)).join(', '):'Both distances read; more clear shots needed',
     g.n+' readable'+(g.wanted?' (need '+g.wanted+' more)':'')])),
    el('p','A clear shot is kept. Group 1 and Group 2 use different sets of rounds; each distance needs a readable shot in both.','fine'));
   page.append(card);
  }
 }
}
function download(n,o){
 const u=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200);
}
function ask(t,s,accept,label='Confirm'){
 const d=el('dialog',null,'card');d.append(el('h2',t),el('p',s),actions(btn('Cancel',()=>d.close()),btn(label,()=>{d.close();accept();},'primary')));
 document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
}
function dataPage(){
 page.append(title('SAVED RESULTS','Results and profiles.','Your data stays in this browser. Export a profile or session report before moving the folder or clearing storage.'));
 for(const [name,p] of [['Selected practice profile',data.profile],['Last measured proposal',data.proposal]]){
  const c=panel(name,p?(p.candidate?C.activeStatus(data.compares,p.key):'Measurement saved'):'Nothing saved.'); 
  if(p)c.append(actions(btn('Export JSON',()=>download('CompassGain-profile.json',{version:C.VERSION,setup:p.setup,candidate:p.candidate,key:p.key,state:p.state}))));
  if(p&&name.startsWith('Selected'))c.append(actions(btn('Reset to neutral',()=>ask('Reset the profile?','Saved comparisons and files you exported stay in place.',()=>{data.profile=null;practice.use=false;persist();nav('data',dataPage);msg('Practice is back to neutral.');},'Reset'))));
  page.append(c);
 }
 if(data.base)page.append(actions(btn('Export measurement summary',()=>download('CompassGain-evidence.json',{version:C.VERSION,measurement:data.base,proposal:data.proposal,compares:data.compares}))));
 const info=panel('Older profile files','An old Compass Gain file does not measure this setup. You can open it here as an informational shape, not activate it or count it as tested.');
 const f=el('label','Inspect JSON','file');const i=el('input');i.className='sr-only';i.setAttribute('aria-label','Inspect JSON profile');i.type='file';i.accept='.json,application/json';f.append(i);
 i.addEventListener('change',async()=>{const p=i.files?.[0];if(!p)return;try{if(p.size>65536)throw Error();const j=JSON.parse(await p.text()),g=j.Gains||j?.candidate?.gains;if(!Array.isArray(g)||g.length!==8||g.some(x=>!Number.isFinite(x)||x<.75||x>1.25))throw Error();msg('Unverified shape only: '+g.map(x=>x.toFixed(3)+'×').join(' · ')+'. No profile was selected.');}catch{msg('That file is not a supported Compass Gain profile.');}i.value='';});
 info.append(actions(f));page.append(info);if(ephemeral)page.append(el('p','Local storage is unavailable; keep any result you need by exporting it.','warn'));
}
function practicePage(){
 page.append(title('PRACTICE','Practice flicks or tracking.','Practice does not change your calibration.'));
 const c=el('div',null,'card compact'),f=el('div',null,'fields');
 f.append(select('Drill','practice-mode',[['flick','Flick to fixed targets'],['track','Smooth tracking']],practice.mode),
 select('Mouse input','practice-input',[['pointer','Window pointer · 2D'],['relative','Unadjusted lock · angular']],practice.input),
 select('Sensitivity','practice-gain',[['neutral','Neutral'],['saved','Saved profile']],practice.use?'saved':'neutral'));c.append(f);
 if(!data.profile)c.querySelector('#practice-gain').options[1].disabled=true;
 c.append(actions(btn('Start 30-second practice',()=>{
  practice={mode:$('practice-mode').value,input:$('practice-input').value,use:$('practice-gain').value==='saved'};
  if(practice.use&&practice.input!=='relative'){msg('The saved profile was measured in relative input. Use neutral in Window pointer mode, or choose unadjusted lock.');return;}
  const setup=practice.use?data.profile.setup:{...data.setup,scale:.025,adapter:practice.input};
  launch({kind:'practice',mode:practice.mode,profile:practice.use?data.profile.candidate:null,setup});
 },'primary','practice-start')));
 c.append(el('p','Window pointer is always practice only. It uses screen position, not physical DPI.','fine'));page.append(c);
}
function seed(){return crypto.getRandomValues(new Uint32Array(1))[0];}
function snap(){
 const r=cv.getBoundingClientRect();
 return {w:Math.round(r.width),h:Math.round(r.height),dpr:devicePixelRatio,zoom:visualViewport?.scale||1};
}
const same=(a,b)=>a&&b&&['w','h','dpr','zoom'].every(k=>a[k]===b[k]);
function adjust(){
 const r=cv.getBoundingClientRect(),w=Math.round(r.width),h=Math.round(r.height),d=Math.min(3,devicePixelRatio||1);
 if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d);}
 const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);return [x,w,h];
}
function beginAssessment(s){
 const base={kind:'baseline',setup:s.setup,seed:seed(),block:0,idx:0,attempts:[],rows:[],blockAttempts:[],blockRows:[]};
 data.base=null;data.proposal=null;launch(base);
}
function retryStart(p,plan){
 const base=data.base;
 if(!base||base.seed!==p.seed||base.retry||!plan.length)return;
 if(data.suspend?.recovery&&data.suspend.seed===p.seed){resumeCheckpoint();return;}
 ask('Use the same mouse and settings?','Keep your DPI, window size and zoom unchanged. Only missed or unclear slots are retried; your readable shots stay.',()=>{
  launch({kind:'baseline',setup:base.setup,seed:base.seed,block:0,idx:0,attempts:base.attempts,
    rows:[],recovery:plan,retests:[]});
 },'Start retry');
}
function compareStart(p) {
 if(!profileValid(p.candidate))return;
 const prev=data.compares.find(x=>x.key===p.key);
 launch({kind:'compare',setup:p.setup,profile:p.candidate,p,seed:seed(),block:0,idx:0,attempts:[],rows:[],blockAttempts:[],blockRows:[],
  reverse:prev?!prev.reverse:null});
}
function resumeCheckpoint(){
 const d=data.suspend;
 if(!d||!['baseline','compare'].includes(d.kind))return;
 ask('Resume from the block start?','Use the same physical mouse, DPI and screen setup. Any unfinished measurement block will restart.',()=>launch({...d,idx:0,blockAttempts:[],blockRows:[]}), 'Resume');
}
function saveCheckpoint(s){
 if(!['baseline','compare'].includes(s.kind))return;
 const {kind,setup,profile,p,seed,block,attempts,rows,reverse,extra,recovery,retests}=s;
 data.suspend={kind,setup,profile,p,seed,block,attempts,rows,reverse,extra,recovery,retests};persist();
}
function release(){if(document.pointerLockElement===cv&&document.exitPointerLock)document.exitPointerLock();}
function stop(){const r=run;run=null;release();work.classList.remove('playing');cancelAnimationFrame(stamp);return r;}
function layer(k,t,d,label,fn,alt,fnAlt){
 const o=$('stage-card');o.hidden=!t;
 $('op-kicker').textContent=k;$('op-title').textContent=t;$('op-info').textContent=d;
 const a=$('op-main'),b=$('op-alt');
 a.hidden=!label;a.textContent=label||'';a.onclick=fn||null;
 b.hidden=!alt;b.textContent=alt||'';b.onclick=fnAlt||null;
 if(label)requestAnimationFrame(()=>{if(!a.hidden&&!o.hidden)a.focus({preventScroll:true});});
}
function cue(x){$('stage-cue').textContent=x||'';$('stage-cue').hidden=!x;}
function launch(options){
 stop();page.hidden=true;work.hidden=false;
 for(const k of ['home','practice','data'])$('nav-'+k).disabled=true;
 $('nav-yard').setAttribute('aria-disabled','true');$('nav-yard').tabIndex=-1;
 msg('');window.scrollTo(0,0);
 const here=snap(),s={...options,setup:{...options.setup},seed:options.seed??seed(),context:here,phase:'entry',paused:null,x:0,y:0,last:null,
  gains:C.N(),heading:{},block:options.block||0,idx:options.idx||0,attempts:[...(options.attempts||[])],rows:[...(options.rows||[])],
  blockAttempts:[],blockRows:[],started:0,elapsed:0,counts:0,selected:'',trial:null,
  metrics:{hit:0,shots:0,errors:[],on:0,total:0,sum:0,target:null,frame:0}};
 const expected=options.setup.w?options.setup:null;
 Object.assign(s.setup,here);
 if(s.kind==='preflight'){s.mov=[];s.preX=0;s.preY=0;s.quietT=0;}
 if(s.kind==='baseline'){
  const normal=C.baseline(s.seed,s.extra||s.attempts.length===80?5:4);
  if(s.recovery){
   s.retests=[...(s.retests||[])];const wanted=new Set(s.recovery.map(o=>o.id));
   const missing=normal.flat().filter(o=>wanted.has(C.slot(o)));
   const rand=C.random(s.seed^0x1a37b924);
   s.schedule=[0,1].map(split=>C.shuffled(missing.filter(o=>o.block%2===split),rand)).filter(g=>g.length);
  }else s.schedule=normal;
 }
 if(s.kind==='compare'){
  s.schedule=C.blind(s.seed,s.reverse);
  s.reverse=s.schedule[0].find(q=>!q.settle).on;
 }
 if(s.kind==='practice'){s.rng=C.random(s.seed);s.gains=s.profile?.gains||C.N();}
 run=s;display(s);cue('');
 if(expected&&!same(expected,here)&&s.kind!=='preflight'){
  s.context={w:expected.w,h:expected.h,dpr:expected.dpr,zoom:expected.zoom};s.setup={...options.setup};
  invalidContext();
 } else activate();
 stamp=requestAnimationFrame(draw);
}
function activate(){
 const s=run;if(!s)return;
 if(!same(s.context,snap())){invalidContext();return;}
 if(s.phase==='opening')return;
 if(s.setup.adapter==='pointer'){
  s.phase='opening';caught(s);return;
 }
 s.phase='opening';s.grant=false;
 layer('INPUT','Connecting mouse input','The browser will ask for unadjusted pointer lock. Escape always releases it.');
 try{
  const p=cv.requestPointerLock?.({unadjustedMovement:true});
  if(!p||typeof p.then!=='function'){deny(s);return;}
  p.then(()=>{if(run!==s||s.phase!=='opening')return;s.grant=true;if(document.pointerLockElement===cv)caught(s);},()=>deny(s));
  setTimeout(()=>{if(run===s&&s.phase==='opening')deny(s);},2200);
 }catch{deny(s);}
}
function deny(s){
 if(run!==s||s.phase!=='opening')return;
 s.phase='denied';release();work.classList.remove('playing');cue('');
 layer('NO CALIBRATION RECORDED','Relative input wasn’t available','This browser did not grant unadjusted pointer lock. A 2D practice round is still available, but it cannot measure a game profile.',
   'Open 2D practice',()=>{stop();practice.input='pointer';practice.use=false;nav('practice',practicePage);},'Back',()=>{stop();nav('home',s.kind==='preflight'?setupPage:home);});
}
function caught(s){
 if(run!==s||s.phase!=='opening')return;
 work.classList.add('playing');
 s.last=null;s.heading={};if(s.kind!=='practice'||s.elapsed===0){s.x=0;s.y=0;}
 if(s.kind==='preflight'){
  s.phase='quiet';s.quietT=now();s.mov=[];s.quietDistance=0;s.quietSlope=0;s.preX=0;s.preY=0;
  layer('','','');cue('Hold still briefly. Then move naturally left, right, up and down.');cv.focus({preventScroll:true});
 }else if(s.kind==='practice'){
  s.phase='practice-count';s.wait=now()+1600;layer('','','');cue('Get ready.');cv.focus({preventScroll:true});
 }else{
  s.phase='block';
  saveCheckpoint(s);
  const compare=s.kind==='compare';
  layer(compare?'BLIND BLOCK '+(s.block+1)+' / 4':(s.recovery?'RETRY GROUP ':'MEASURE BLOCK ')+(s.block+1)+' / '+s.schedule.length,
    s.paused==='retry'?'Resume the block':compare?'Get a clean hit':'Flick, correct, click',
    compare?'Keep shooting the same target until it is hit or times out. Misses count. The profile identity stays hidden.':
      'Aim as you normally would. Correct naturally, then click once. Motion before the cue is not scored.',
    'Start block',()=>{
     if(!run||run!==s)return;
     layer('','','');cue('');s.paused=null;
     cv.focus({preventScroll:true});nextTarget(s);
    },'End session',()=>endSession());
 }
}
document.addEventListener('pointerlockchange',()=>{
 const s=run;if(!s)return;
 if(document.pointerLockElement===cv){
  if(s.phase==='opening'&&s.grant)caught(s);
  else if(['denied','paused','context'].includes(s.phase))release();
 }else if(s.setup.adapter==='relative'&&!['opening','paused','context','denied','block-break'].includes(s.phase))pause('Mouse capture ended.');
});
document.addEventListener('pointerlockerror',()=>{if(run?.phase==='opening')deny(run);});
function invalidContext(){
 const s=run;if(!s||s.phase==='context')return;
 s.phase='context';if(s.kind==='practice')s.metrics.frame=0;
 release();work.classList.remove('playing');
 layer('NO MIXED SETTINGS','Range or zoom changed','Restore the original window size and zoom before resuming. This attempt was discarded; the assigned target remains.',
  'Resume at original size',activate,'End session',endSession);
}
function pause(note='Round paused.'){
 const s=run;if(!s||['paused','denied','context','block-break'].includes(s.phase))return;
 if(s.phase==='practice')s.elapsed=Math.min(30000,s.elapsed+Math.max(0,now()-s.started));
 s.phase='paused';s.paused='retry';s.metrics.frame=0;s.last=null;s.clutch=false;
 release();work.classList.remove('playing');cue('');
 layer('PAUSED',note,s.kind==='preflight'?'The input check starts again on resume.':s.kind==='practice'?'The practice clock has stopped.':'The unfinished target will be retried.',
  'Resume',activate,'End session',endSession);
}
$('pause').onclick=()=>pause();
addEventListener('blur',()=>pause('Window focus changed.'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('Window focus changed.');});
addEventListener('keydown',e=>{if(e.key==='Escape'&&run){e.preventDefault();pause();}});
addEventListener('resize',()=>{if(run&&!same(run.context,snap()))invalidContext();});
function endSession(){
 const s=run;
 if(s&&['baseline','compare'].includes(s.kind))saveCheckpoint(s);
 stop();nav('home',home);msg(s&&['baseline','compare'].includes(s.kind)?'Completed blocks were saved. Resume restarts the unfinished block.':'Session ended. No unfinished score was saved.');
}
function nextTarget(s){
 if(!same(s.context,snap())){invalidContext();return;}
 const t=s.schedule[s.block][s.idx];
 if(!t){finishBlock(s);return;}
 s.t=t;s.phase='cue';s.targetAt=now()+t.cue;s.x=0;s.y=0;s.heading={};s.counts=0;s.misses=0;s.points=[];
 s.gains=s.kind==='compare'&&t.on?s.profile.gains:C.N();cue('');
 display(s);
}
function finishedTrial(s,hit,ms){
 if(s.phase!=='target')return;
 const t=s.t,trace=C.traceMetrics(s.points,t,{rawCounts:s.counts,quietSlope:s.setup.quietSlope||0,gaps:s.gaps,disturbed:s.overflow});
 const firstError=trace.ok?Math.abs(trace.reach-1)*t.dist:null;
 if(s.kind==='baseline'){
  s.blockAttempts.push({d:t.d,k:t.k,block:t.block,ok:trace.ok,reach:trace.ok?trace.reach:null,
    lateral:trace.ok?trace.lateral:null,kind:trace.ok?trace.kind:null,reason:trace.ok?null:trace.reason,hit,ms});
 }else{
  s.blockRows.push({id:t.id,block:s.block,d:t.d,k:t.k,on:t.on,settle:t.settle,hit,ms,misses:s.misses,firstError,reach:trace.ok?trace.reach:null,traceReason:trace.ok?null:trace.reason});
 }
 s.idx++;nextTarget(s);
}
function finishBlock(s){
 if(s.recovery)s.retests.push(...s.blockAttempts);else s.attempts.push(...s.blockAttempts);
 s.rows.push(...s.blockRows);s.block++;s.idx=0;s.blockAttempts=[];s.blockRows=[];
 if(s.block>=s.schedule.length){
  if(s.kind==='baseline')baselineResult(s);else blindResult(s);
  return;
 }
 saveCheckpoint(s);
 const n=s.kind==='baseline'?(s.recovery?C.combineRecovery(s.attempts,s.retests,s.recovery):s.attempts).filter(q=>q.ok).length:null;
 s.phase='block-break';release();work.classList.remove('playing');
 layer('CHECKPOINT','Block '+s.block+' complete',n===null?'Ready for the next blind block. Keep your mouse and settings unchanged.':n+' readable first sweeps so far. Rest your hand before the next block.',
  'Next block',activate,'Save and end',endSession);
}
function baselineResult(s){
 data.suspend=null;
 const attempts=s.recovery?C.combineRecovery(s.attempts,s.retests,s.recovery):s.attempts;
 const retry=s.recovery?{plan:s.recovery,retests:s.retests,previousReadable:s.attempts.filter(q=>q.ok).length,original:s.attempts}:undefined;
 data.base={seed:s.seed,setup:s.setup,attempts,retry};
 const r=C.qualify(attempts),p={...r,setup:s.setup,seed:s.seed};
 if(retry)p.retry={attempted:retry.retests.length,recovered:attempts.filter(q=>q.recovered).length};
 if(p.candidate)p.key=C.fingerprint(p.candidate,p.setup);
 data.proposal=p;persist();stop();nav('home',()=>review(p));
}
function blindResult(s){
 const r=C.comparison(s.rows);
 const by=new Map();for(const v of s.rows.filter(x=>!x.settle)){const box=by.get(v.id)||{};box[v.on?'after':'before']=v;by.set(v.id,box);}
 const observed=Array.from({length:8},(_,d)=>{
  const pairs=[...by.values()].filter(z=>z.before?.d===d&&Number.isFinite(z.before.reach)&&Number.isFinite(z.after?.reach));
  return {d,n:pairs.length,before:pairs.length?C.median(pairs.map(z=>z.before.reach)):null,after:pairs.length?C.median(pairs.map(z=>z.after.reach)):null};
 });
 const skipped={};for(const row of s.rows){if(row.settle||!row.traceReason)continue;skipped[row.traceReason]=(skipped[row.traceReason]||0)+1;}
 const entry={...r,observed,skipped,key:s.p.key,seed:s.seed,reverse:s.reverse,at:Date.now()};
 data.compares=[entry,...data.compares].slice(0,30);data.suspend=null;
 if(r.state==='keep baseline'&&data.profile?.key===s.p.key){data.profile=null;practice.use=false;}
 persist();
 stop();nav('home',()=>comparisonPage(s.p,entry));
}
function comparisonPage(p,r){
 const status=C.activeStatus(data.compares,p.key);
 page.append(stepRail(3),title('COMPARISON',r.state==='promising'?'Promising in this range.':r.state==='keep baseline'?'Keep the baseline.':'The comparison was mixed.',
  'The profiles used matched targets. Faster aiming only counts if you still hit. Failed trials contribute the full 2.5 seconds.'));
 if(r.state==='incomplete'){page.append(el('p','No paired outcome could be scored.','warn'));return;}
 const c=el('div',null,'card');
 const time=x=>x===null?'–':x.toFixed(0)+' ms';
 c.append(el('h2','Observed performance'),tabValues(['Measure','Baseline','Proposal'],[
  ['Mean time to hit, including timeouts',time(r.a.time),time(r.b.time)],['Targets hit',r.a.hits+' / 24',r.b.hits+' / 24'],
  ['Median for hits only',time(r.a.successMedian),time(r.b.successMedian)],['Miss clicks',String(r.a.misses),String(r.b.misses)],['Readable first sweeps',String(r.a.covered),String(r.b.covered)]]));
 c.append(el('p','The proposal was faster on '+r.wins+' of 24 pairs. '+status+'. Repeat the same map on another day before treating it as supported.','finebox'));
 page.append(c);
 if(r.observed?.some(o=>o.n>=2)){
  const d=el('div',null,'card');
  d.append(el('p','These are measured first-sweep endpoints on matched targets. Where fewer than two of three pairs were readable, no direction comparison is shown. Moving closer to 100% does not by itself prove improvement.','fine'),
   tabValues(['Direction','Readable pairs','Baseline reach','Proposal reach'],r.observed.map(o=>[C.names[o.d],o.n+' / 3',o.n>=2?(100*o.before).toFixed(0)+'%':'–',o.n>=2?(100*o.after).toFixed(0)+'%':'–'])));
  page.append(details('Measured first-sweep results by direction',d));
 } else page.append(el('p','There aren’t enough readable matched first sweeps for a direction-by-direction after view. Hit and time results still count.','finebox'));
 const save=btn('Use in practice',()=>{
  ask('Use this profile in practice?','This profile only affects practice here. Reset it from Results.',()=>{
    data.profile=p;practice.use=true;practice.input='relative';persist();nav('practice',practicePage);msg('Profile selected for practice.');},'Select profile');
 },'primary','select-profile');
 save.disabled=r.state!=='promising'&&status!=='Supported here';
 page.append(actions(btn('Repeat same proposal',()=>compareStart(p),'quiet','repeat-compare'),save,
  btn('Export result',()=>download('CompassGain-comparison.json',{version:C.VERSION,proposal:p,comparison:r})),btn('Keep baseline',()=>nav('home',home))));
}
function coords(s,x,y){
 const w=s.context.w,h=s.context.h,f=w/2/Math.tan(s.setup.fov*Math.PI/360),q=Math.PI/180;
 return [w/2+Math.tan(C.clamp(x-s.x,-65,65)*q)*f,h/2+Math.tan(C.clamp(y-s.y,-55,55)*q)*f,f*q];
}
function grid(g,w,h,s){
 g.fillStyle='#181a28';g.fillRect(0,0,w,h);
 const ox=w/2+(s.x*-5)%40,oy=h/2+(s.y*-5)%40;
 g.beginPath();g.lineWidth=1;g.strokeStyle='#2d2d45';
 for(let x=(ox%40+40)%40;x<w;x+=40){g.moveTo(x,0);g.lineTo(x,h);}
 for(let y=(oy%40+40)%40;y<h;y+=40){g.moveTo(0,y);g.lineTo(w,y);}
 g.stroke();
 g.strokeStyle='#46415c';g.beginPath();g.moveTo(0,h*.77-oy%17);g.lineTo(w,h*.77-oy%17);g.stroke();
}
function cross(g,w,h){
 g.beginPath();g.lineWidth=1.5;g.strokeStyle='#f7ead2';
 const x=w/2,y=h/2;
 g.moveTo(x-9,y);g.lineTo(x-3,y);g.moveTo(x+3,y);g.lineTo(x+9,y);g.moveTo(x,y-9);g.lineTo(x,y-3);g.moveTo(x,y+3);g.lineTo(x,y+9);g.stroke();
}
function ring(g,s,t){
 const [x,y,factor]=coords(s,t.x,t.y),r=Math.max(4,t.r*factor);
 if(x< -r||x>s.context.w+r||y< -r||y>s.context.h+r)return;
 g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle='#5b3b29';g.fill();g.strokeStyle='#ffcb77';g.lineWidth=2.3;g.stroke();
 g.beginPath();g.arc(x,y,1.9,0,Math.PI*2);g.fillStyle='#ffcb77';g.fill();
}
const elapsed=(s,t=now())=>s.elapsed+(s.phase==='practice'?Math.max(0,t-s.started):0);
function display(s){
 const practiceTask=s.kind==='practice', measure=s.kind==='baseline', compare=s.kind==='compare';
 $('work-step').textContent=s.kind==='preflight'?'SETUP / INPUT CHECK':practiceTask?'PRACTICE / NO CALIBRATION':measure?'MEASURE / BASELINE':'COMPARE / PROFILE HIDDEN';
 $('work-title').textContent=s.kind==='preflight'?'Check your mouse':practiceTask?(s.mode==='track'?'Smooth tracking':'Flick practice'):measure?'First-sweep measurement':'Blind precision comparison';
 $('work-source').textContent=s.setup.adapter==='pointer'?'Window-pointer units':s.setup.local?'Relative · default scale':'Relative · approximate game travel';
 let label='',p=0;
 if(measure||compare){
  const total=s.schedule.reduce((v,b)=>v+b.length,0),count=Math.min(total,s.schedule.slice(0,s.block).reduce((v,b)=>v+b.length,0)+s.idx);
  label='Block '+Math.min(s.block+1,s.schedule.length)+' / '+s.schedule.length+' · '+Math.min(count+1,total)+' / '+total;p=count/total;
 }else if(practiceTask){const ms=C.clamp(elapsed(s),0,30000);label='0:'+String(Math.ceil((30000-ms)/1000)).padStart(2,'0');p=ms/30000;}
 $('counter').textContent=label;$('meter').style.transform='scaleX('+p+')';
 $('help').textContent=s.setup.adapter==='pointer'?'Mouse movement is limited to this surface. Hold Space to reposition in practice. Escape pauses.':'Escape always pauses and releases the pointer. Motion never leaves this app.';
}
function draw(t){
 const s=run;if(!s)return;
 if(!['paused','context','denied','opening','block-break'].includes(s.phase)&&!same(s.context,snap()))invalidContext();
 const [g,w,h]=adjust();grid(g,w,h,s);cross(g,w,h);
 if(s.phase==='quiet'&&t-s.quietT>550){s.phase='preflight';s.preAt=now();cue('Move comfortably across the range. Then click to finish the input check.');}
 if(s.phase==='preflight'){
   const r={x:Math.sin((t-s.preAt)/530)*8,y:Math.cos((t-s.preAt)/800)*5,r:.8};
   ring(g,s,r);
 }
 if(s.phase==='cue'&&t>=s.targetAt){
  s.phase='target';s.shown=now();s.points=[{t:0,x:0,y:0,held:true}];s.frameAt=0;s.gaps=[];s.overflow=false;s.counts=0;s.x=0;s.y=0;
 }
 if(s.phase==='target'){
  const v=now()-s.shown;if(s.frameAt&&v-s.frameAt>55)s.gaps.push([s.frameAt,v]);s.frameAt=v;
  // A render observation of a stationary processed position is not a raw packet.
  // The classifier separately requires real movement samples across the first lobe.
  if(v-(s.points.at(-1)?.t||0)>4)addSample(s,now(),true);
  ring(g,s,s.t);
  if(now()-s.shown>=C.deadline){finishedTrial(s,false,C.deadline);if(run!==s)return;}
 }
 if(s.phase==='practice-count'&&t>=s.wait){s.phase='practice';s.started=now();s.metrics.frame=0;cue('');}
 if(s.phase==='practice'){
  const ms=C.clamp(elapsed(s,t),0,30000);
  if(s.mode==='track'){
   const u=ms/1000;s.metrics.target={x:8*Math.sin(u*1.07)+2*Math.sin(u*1.8),y:6*Math.cos(u*.74)+1.3*Math.sin(u*2.38),r:1.5};
   const d=Math.hypot(s.x-s.metrics.target.x,s.y-s.metrics.target.y),dt=s.metrics.frame?C.clamp(ms-s.metrics.frame,0,100):0;
   s.metrics.frame=ms;s.metrics.sum+=d*dt;s.metrics.total+=dt;if(d<=1.5)s.metrics.on+=dt;
  }else if(!s.metrics.target)spawnPractice(s);
  ring(g,s,s.metrics.target);display(s);
  if(ms>=30000){practiceResult(s);return;}
 }
 if(run===s)stamp=requestAnimationFrame(draw);
}
function spawnPractice(s){
 const a=s.rng()*Math.PI*2,r=7+s.rng()*6;
 s.metrics.target={x:r*Math.cos(a),y:r*Math.sin(a),r:1.15};
 s.metrics.targetAt=now();
}
function addSample(s,t,held=false){
 const a=s.points,p={t:Math.max(0,t-s.shown),x:s.x,y:s.y,held};
 while(!held&&a.at(-1)?.held&&a.at(-1).t>p.t)a.pop();
 const l=a.at(-1);
 if(l&&p.t<l.t){if(!held)s.overflow=true;return;}
 if(l&&p.t===l.t){p.held=p.held&&l.held;a[a.length-1]=p;return;}
 if(a.length>=6000){s.overflow=true;return;}
 a.push(p);
}
function movement(dx,dy,stamp){
 const s=run;if(!s||(!dx&&!dy)||!Number.isFinite(dx)||!Number.isFinite(dy))return;
 const t=Number.isFinite(stamp)&&Math.abs(stamp-now())<2000?Math.min(stamp,now()):now();
 if(s.phase==='quiet'){s.quietDistance=(s.quietDistance||0)+Math.hypot(dx,dy);return;}
 if(s.phase==='preflight'){
  const amp=Math.hypot(dx,dy);
  s.mov.push({t,dx,dy});if(s.mov.length>12000)s.mov.shift();
  s.preX+=Math.abs(dx);s.preY+=Math.abs(dy);
  s.x=C.clamp(s.x+dx*s.setup.scale,-30,30);s.y=C.clamp(s.y+dy*s.setup.scale,-20,20);
  if(amp>0)cue('Motion detected. Click once after a few sweeps in both axes.');
  return;
 }
 if(s.phase==='target'||s.phase==='practice'){
  if(s.clutch)return;
  const unit=s.setup.adapter==='pointer'?.055:s.setup.scale;
  if(s.phase==='target'&&t<s.shown)return;
  s.counts+=Math.abs(dx)+Math.abs(dy);
  const [ax,ay]=C.adapt(s.heading,dx*unit,dy*unit,t,s.gains);
  s.x+=ax;s.y+=ay;
  if(s.phase==='practice'){s.x=C.clamp(s.x,-34,34);s.y=C.clamp(s.y,-22,22);}
  else{addSample(s,t);}
 }
}
document.addEventListener('mousemove',e=>{
 if(run?.setup.adapter==='relative'&&document.pointerLockElement===cv)movement(e.movementX,e.movementY,e.timeStamp);
});
function pointer(e){
 const s=run;if(!s||s.setup.adapter!=='pointer'||e.pointerType!=='mouse')return;
 const p=[e.clientX,e.clientY];
 if(s.last)movement(p[0]-s.last[0],p[1]-s.last[1],e.timeStamp);
 s.last=p;
}
cv.addEventListener('pointermove',pointer);
cv.addEventListener('pointerleave',()=>{if(run?.setup.adapter==='pointer'){run.last=null;if(run.phase==='practice')pause('Pointer left the range.');}});
addEventListener('keydown',e=>{if(run?.kind==='practice'&&run.setup.adapter==='pointer'&&run.phase==='practice'&&e.code==='Space'&&e.target===cv){
  e.preventDefault();run.clutch=true;cue('Reposition while holding Space.');}});
addEventListener('keyup',e=>{if(run?.clutch&&e.code==='Space'){run.clutch=false;cue('');}});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{
 const s=run;if(!s||e.button!==0||e.pointerType!=='mouse')return;
 if(!same(s.context,snap())){invalidContext();return;}
 if(s.setup.adapter==='pointer')pointer(e);
 if(s.phase==='preflight'){preflightFinish(s);return;}
 if(s.phase==='practice'&&s.mode==='flick'&&s.metrics.target&&!s.clutch){
  if(now()-s.metrics.targetAt<90)return;
  const p=s.metrics.target,d=Math.hypot(s.x-p.x,s.y-p.y);
  s.metrics.shots++;s.metrics.errors.push(d);if(d<=p.r){s.metrics.hit++;spawnPractice(s);}return;
 }
 if(s.phase!=='target')return;
 const ms=now()-s.shown;
 if(ms<85){cue('Wait for the target, then flick.');return;}
 if(ms>=C.deadline){finishedTrial(s,false,C.deadline);return;}
 const hit=Math.hypot(s.x-s.t.x,s.y-s.t.y)<=s.t.r;
 if(!hit)s.misses++;
 if(s.kind==='baseline'||hit){addSample(s,now(),true);finishedTrial(s,hit,ms);}
 else cue('Miss. The clock is still running.');
});
function preflightFinish(s){
 const m=s.mov,duration=m.length?m.at(-1).t-m[0].t:0;
 const timings=new Set(m.map(x=>Math.floor(x.t/4))).size;
 const good=duration>=250&&timings>=12&&s.preX>=35&&s.preY>=35&&s.quietDistance<18;
 const context={...s.setup};
 context.quietSlope=C.clamp(s.quietDistance*s.setup.scale/550/7*4,0,.0015);
 stop();nav('home',()=>{
  page.append(stepRail(0),title('INPUT CHECK',good?'Input check passed.':'Motion was not measurable yet.',good?
   'Unadjusted mouse input is available. This check does not measure hardware polling rate.':
   'Hold still at the start, then make several normal sweeps both ways. Sparse data or continual movement during the quiet check can prevent a profile.'));
  const z=el('div',null,'card compact');z.append(heads([[String(timings),'distinct 4 ms movement buckets'],[Math.round(duration)+' ms','observed movement span']]));
  z.append(actions(good?btn('Start baseline measurement',()=>{
    // Lock is reacquired from this explicit click. No measurement was taken in preflight.
    beginAssessment({setup:context});
   },'primary','start-baseline'):btn('Retry input check',()=>launch({kind:'preflight',setup:context}),'primary'),
   btn('Back to setup',()=>nav('home',setupPage)),btn('Open 2D practice',()=>nav('practice',practicePage))));
  page.append(z);
 });
}
function practiceResult(s){
 const m=s.metrics,result=s.mode==='track'?
  {a:m.total?(100*m.on/m.total).toFixed(1)+'%':'–',al:'time on target',b:m.total?(m.sum/m.total).toFixed(2)+'°':'–',bl:'mean center error (range units)'}:
  {a:String(m.hit),al:'targets hit',b:m.shots?(100*m.hit/m.shots).toFixed(1)+'%':'–',bl:'click accuracy'};
 data.practice=[{mode:s.mode,input:s.setup.adapter,at:Date.now(),...result},...data.practice].slice(0,25);persist();
 stop();nav('practice',()=>{page.append(title('PRACTICE RESULT','Round complete.','Practice results do not validate or change a profile.'));const c=el('div',null,'card');c.append(heads([[result.a,result.al],[result.b,result.bl]]));
  page.append(c,actions(btn('Back to practice',()=>nav('practice',practicePage),'primary'),btn('Start calibration',()=>nav('home',setupPage))));});
}
nav('home',home,false);
})();
