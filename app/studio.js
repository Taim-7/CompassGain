/* Compass Gain's offline UI. Input is scoped to its active exercise. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), root=$('setup'), canvas=$('arena'), preview=$('preview');
  const g=CG, T=()=>performance.now(), finite=x=>Number.isFinite(x), savedKey='compass-gain-studio-v2';
  const page={tab:'practice',mode:'flick',quality:'standard',choice:'neutral',input:'Browser unadjusted',base:.5};
  const modeName={flick:'Flick practice',track:'Smooth track'};
  let local={p:null,history:[]}, run=null, renderFrame=0, lastRun=null, fileSelect=null, pendingNotice='';
  let temporary=false;
  try {
    const data=JSON.parse(localStorage.getItem(savedKey)||'null');
    if(data&&typeof data==='object'){
      local.p=g.validate(data.p);
      local.history=Array.isArray(data.history)?data.history.filter(x=>x&&Object.hasOwn(modeName,x.mode)&&Object.hasOwn(g.levels,x.quality)&&
          g.inputs.includes(x.input)&&x.input!=='Windows relative raw'&&finite(x.base)&&x.base>=.125&&x.base<=2&&
          typeof x.candidate==='boolean'&&typeof x.signature==='string'&&finite(x.v)&&finite(x.secondary)&&finite(x.seed)&&finite(x.time)).slice(0,30):[];
    }
  } catch {temporary=true;}
  function persist(){
    try{localStorage.setItem(savedKey,JSON.stringify(local));temporary=false;return true;}
    catch{temporary=true;return false;}
  }
  function node(tag,value,cls){const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n;}
  function button(label,on,cls='',pressed){
    const b=node('button',label,cls);b.type='button';if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));b.addEventListener('click',on);return b;
  }
  function field(label,name,items,selected,on){
    const w=node('div',null,'field'),l=node('label',label),s=node('select');l.htmlFor=name;s.id=name;
    for(const [v,k] of items){const o=node('option',k);o.value=v;s.append(o);}
    s.value=selected;s.addEventListener('change',()=>on(s.value));w.append(l,s);return w;
  }
  function section(title,desc,over){
    const div=node('div',null,'hero');div.append(node('div',over,'eyebrow'),node('h1',title),node('p',desc));return div;
  }
  function focusTitle(el){const h=el.querySelector('h1');h.tabIndex=-1;h.focus({preventScroll:true});}
  function inText(e){return e.target instanceof HTMLElement&&e.target.matches('input,select,button,textarea,a');}
  function shortInput(s){return s==='Browser unadjusted'?'Unadjusted lock':s==='Window pointer'?'Window pointer':'Native Windows';}
  function matchesInput(p){return p&&p.Input===page.input&&p.Base===page.base&&p.Context&&p.Context.Dpr===devicePixelRatio&&p.Context.Zoom===(window.visualViewport?.scale||1);}
  function modeReady(){return matchesInput(local.p);}
  function choiceSignature(){return page.choice==='neutral'?'neutral':local.p?local.p.Gains.map(x=>x.toFixed(5)).join('/'):'neutral';}
  function notice(msg){
    pendingNotice=msg;
    if(!root.hidden)$('feedback').textContent=msg;
  }
  const nav=[...document.querySelectorAll('[data-nav]')];
  for(const b of nav)b.addEventListener('click',()=>{
    if(run)return;
    page.tab=b.dataset.nav;notice('');show(true);
  });
  function show(focus=false){
    $('results').hidden=true;$('session').hidden=true;root.hidden=page.tab==='profile';$('profile-page').hidden=page.tab!=='profile';
    for(const b of nav){b.disabled=false;if(b.dataset.nav===page.tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
    if(page.tab==='profile'){profilePage();if(focus)focusTitle($('profile-page'));return;}
    setup();
    if(focus)focusTitle(root);
  }
  function update(name,v){
    page[name]=v;
    if(name==='input')page.base=v==='Window pointer'?1:.5;
    if(!local.p)page.choice='neutral';
    setup(name);
  }
  function setup(retain=''){
    const b=$('controls'), cfg=page.tab==='calibrate', tr=page.mode==='track';
    $('eyebrow').textContent=cfg?'CALIBRATION LAB':'THE PRACTICE RANGE';
    $('page-title').textContent=cfg?'Measure before you change.':'Build steadier aim.';
    $('intro').textContent=cfg?'Find repeatable directional differences, then compare neutral and fitted gains without knowing which one is active.':
        'Flick to a fixed point, or follow a moving target. Train with neutral gain or the directional profile you’ve measured.';
    $('range-title').textContent=cfg?'Directional calibration':modeName[page.mode];
    $('range-note').textContent=cfg?'Recenter at the cross, then press Space for a fresh target. Click only once.':
        tr?'Follow the moving target without clicking. Keep the crosshair inside its ring.':'Click each target as quickly as you can without sacrificing accuracy.';
    $('range-tag').textContent='PREVIEW';$('course-no').textContent=cfg?'CAL':tr?'02':'01';$('stage-note').textContent=cfg?'8 DIRECTIONS':tr?'SMOOTH MOTION':'FIXED TARGETS';
    preview.setAttribute('aria-label',cfg?'Eight directions around a central crosshair':tr?'Illustration of a tracking path':'Illustration of a static flick target');
    $('feedback').textContent=pendingNotice;
    b.replaceChildren(node('h2',cfg?'Your setup':'Set up a round'));
    if(!cfg){
      const fs=node('fieldset'),l=node('legend','Drill'),seg=node('div',null,'segment');
      for(const k of ['flick','track']){
        const bb=button(k==='flick'?'Flick':'Track',()=>update('mode',k),'',page.mode===k);bb.id='mode-'+k;seg.append(bb);
      }
      fs.append(l,seg);b.append(fs);
      b.append(field('Difficulty','quality',[['relaxed','Relaxed · larger target'],['standard','Standard'],['precise','Precise · smaller target']],page.quality,v=>update('quality',v)));
      const p=field('Sensitivity','choice',[['neutral','Neutral'],['candidate',local.p?(modeReady()?'Calibrated profile':'Saved shape · experimental'):'Calibrated (none saved)']],page.choice,v=>update('choice',v));
      p.querySelector('select').options[1].disabled=!local.p;
      b.append(p);
      if(page.choice==='candidate'&&!modeReady())b.append(node('small','Input or scale differs. Only the shape is reused. Calibrate again to validate this setup.','warn'));
    }
    const choice=node('div',null,'choice');
    choice.append(field('Mouse input','input', [['Browser unadjusted','Raw lock'],['Window pointer','Window pointer']],page.input,v=>update('input',v)));
    choice.append(field('Base scale','base',[['0.125','0.125×'],['0.25','0.25×'],['0.5','0.5×'],['1','1×'],['2','2×']],String(page.base),v=>update('base',Number(v))));
    b.append(choice,node('small',page.input==='Browser unadjusted'?
        'Requests unadjusted movement and locks the pointer. Esc releases it.': 'Reads cursor motion inside this window; OS acceleration may apply.'));
    const start=button(cfg?'Start calibration':'Start 30-second round',()=>startRound(),'primary');start.id='start';b.append(start);
    if(cfg&&modeReady()){const retry=button('Repeat blind comparison',()=>startRound(true),'quiet');retry.id='rerun';b.append(retry);}
    if(cfg){b.append(node('small','4 practice + 48 fit shots. Then 32 scored comparison shots and 8 warm-ups. You can pause at any time.'));}
    $('history').hidden=cfg;
    if(!cfg)writeHistory();
    if(retain){const ctrl=document.getElementById(retain==='mode'?'mode-'+page.mode:retain);if(ctrl)ctrl.focus();}
    requestAnimationFrame(drawPreview);
  }
  function matches(x) {return x.mode===page.mode&&x.quality===page.quality&&x.input===page.input&&x.base===page.base&&x.signature===choiceSignature();}
  function writeHistory(){
    const w=$('history-list');w.replaceChildren();
    const a=local.history.filter(matches).slice(0,4);
    if(!a.length)w.append(node('p','Finish one round to see your results for this drill and setup.','tiny'));
    for(const x of a){
      const row=node('div',null,'history-row');
      row.append(node('strong',x.mode==='flick'?x.v+(x.v===1?' hit':' hits'):x.v.toFixed(1)+'% on target'),
        node('span',x.mode==='flick'?x.secondary.toFixed(0)+'% accuracy':x.secondary.toFixed(1)+' px mean error','muted'),
        node('span',new Date(x.time).toLocaleDateString(),'muted'));
      w.append(row);
    }
    if(temporary)w.append(node('p','Browser storage is unavailable; attempts remain in this tab only.','tiny'));
  }
  function paintGrid(ctx,w,h){
    ctx.fillStyle='#13201e';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#263d36';ctx.lineWidth=1;ctx.beginPath();
    for(let x=w/2%34;x<w;x+=34){ctx.moveTo(x,0);ctx.lineTo(x,h);}
    for(let y=h/2%34;y<h;y+=34){ctx.moveTo(0,y);ctx.lineTo(w,y);}
    ctx.stroke();
  }
  function ring(ctx,x,y,r,c,hit=false){
    ctx.lineWidth=hit?3:2;ctx.strokeStyle=c;ctx.fillStyle=hit?'#42615a':'#3b3427';
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,2.1,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();
  }
  function cross(ctx,x,y,color='#e8fbf2',r=8){
    ctx.lineWidth=1.8;ctx.strokeStyle='#142523';ctx.beginPath();ctx.arc(x,y,3.0,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x-3,y);ctx.moveTo(x+3,y);ctx.lineTo(x+r,y);
    ctx.moveTo(x,y-r);ctx.lineTo(x,y-3);ctx.moveTo(x,y+3);ctx.lineTo(x,y+r);ctx.stroke();
  }
  function sized(elem){
    const br=elem.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1),w=Math.max(1,Math.round(br.width)),h=Math.max(1,Math.round(br.height));
    if(elem.width!==Math.round(w*d)||elem.height!==Math.round(h*d)){elem.width=Math.round(w*d);elem.height=Math.round(h*d);}
    const c=elem.getContext('2d');c.setTransform(d,0,0,d,0,0);return [c,w,h];
  }
  function drawPreview(){
    if(root.hidden)return;
    const [c,w,h]=sized(preview);paintGrid(c,w,h);
    const cx=w*.5,cy=h*.49,u=Math.min(w,h);
    if(page.tab==='calibrate'){
      c.lineWidth=1;c.strokeStyle='#638c7b';
      for(const k of [0.20,0.34]){c.beginPath();c.arc(cx,cy,u*k,0,Math.PI*2);c.stroke();}
      for(let i=0;i<8;i++){let a=Math.PI*i/4;ring(c,cx+Math.cos(a)*u*.34,cy+Math.sin(a)*u*.34,8,i===7?'#ffd498':'#a3e7ce',i!==7);}
      cross(c,cx,cy,'#f5fbf4',10);
    } else if(page.mode==='track'){
      c.beginPath();
      for(let k=0;k<=64;k++){const a=k/64*Math.PI*2;const x=cx+Math.cos(a)*w*.28,y=cy+Math.sin(2*a)*h*.29;if(!k)c.moveTo(x,y);else c.lineTo(x,y);}
      c.lineWidth=2;c.strokeStyle='#658c79';c.setLineDash([4,6]);c.stroke();c.setLineDash([]);
      const a=.52,x=cx+Math.cos(a)*w*.28,y=cy+Math.sin(2*a)*h*.29;
      ring(c,x,y,u*.070,'#ffd498');cross(c,x-5,y+4);
    } else {
      const x=w*.70,y=h*.27;
      c.beginPath();c.moveTo(w*.37,h*.65);c.lineTo(x,y);
      c.setLineDash([4,7]);c.lineWidth=2;c.strokeStyle='#658c79';c.stroke();c.setLineDash([]);
      ring(c,w*.22,h*.42,u*.05,'#93b7a6',true);ring(c,w*.66,h*.73,u*.05,'#93b7a6',true);
      ring(c,x,y,u*.079,'#ffd498');cross(c,w*.37,h*.65,'#e8fbf2',10);
    }
  }
  function overlay(k,title,msg,main=null,fn=null,extra=false){
    const box=$('overlay');box.hidden=!title;
    $('over-kicker').textContent=k;$('over-title').textContent=title;$('over-msg').textContent=msg;
    const m=$('overlay-main'),a=$('overlay-alt');m.hidden=!main;m.textContent=main||'';m.onclick=fn;a.hidden=!extra;a.onclick=abort;
    if(main)requestAnimationFrame(()=>!box.hidden&&!m.hidden&&m.focus({preventScroll:true}));
  }
  function announce(s){$('session-status').textContent=s;}
  function cue(s){$('cue').hidden=!s;$('cue').textContent=s||'';}
  function elapsed(now=T()){return run?run.elapsed+(run.phase==='play'?Math.max(0,now-run.started):0):0;}
  function info(){
    const s=run;if(!s)return;
    if(s.kind==='practice'){
      const left=Math.max(0,Math.ceil((30000-elapsed())/1000));
      $('clock').textContent='0:'+String(left).padStart(2,'0');$('progress-fill').style.width=(100-left/30*100)+'%';
      $('session-title').textContent=modeName[s.mode];
      $('session-eyebrow').textContent=(s.experimental?'EXPERIMENTAL SHAPE':s.candidate?'CALIBRATED':'NEUTRAL')+' · '+s.quality.toUpperCase();
      return;
    }
    const q=s.seq[s.index];
    if(!q)return;
    const stage=q.kind==='Practice'?'Warm-up':q.kind==='Calibrate'?'Calibration':q.kind==='Settle'?'Comparison warm-up':'Blind comparison';
    const total=s.seq.filter(a=>a.kind===q.kind).length,index=s.seq.slice(0,s.index+1).filter(a=>a.kind===q.kind).length;
    $('session-eyebrow').textContent=q.kind==='Compare'||q.kind==='Settle'?'MATCHED TARGETS · PROFILE HIDDEN':'EIGHT DIRECTIONS';
    $('session-title').textContent=stage;$('clock').textContent=index+' / '+total;
    $('progress-fill').style.width=((s.index/s.seq.length)*100)+'%';
  }
  function seed(){const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0];}
  function zoomSnap(){return [window.devicePixelRatio,window.visualViewport?.scale||1,Math.round(canvas.getBoundingClientRect().width),Math.round(canvas.getBoundingClientRect().height)];}
  function sameZoom(a,b){return a.every((v,i)=>v===b[i]);}
  function startRound(rerun=false,replay=null){
    const kind=page.tab==='calibrate'?'calibrate':'practice';
    if(kind==='calibrate'&&rerun&&!modeReady())return;
    if(replay&&replay.mode){
      page.mode=replay.mode;page.quality=replay.quality;page.base=replay.base;page.input=replay.input;
      if(replay.candidate&&(!local.p||!local.p.Gains.every((v,i)=>v===replay.gains[i]))){notice('The saved profile changed; choose a sensitivity and start a new round.');show();return;}
      page.choice=replay.candidate?'candidate':'neutral';
    }
    let valid=g.validate(local.p);
    const s={kind,rerun,mode:page.mode,quality:page.quality,input:page.input,base:page.base,seed:replay?replay.seed:seed(),
      candidate:kind==='practice'&&page.choice==='candidate'&&valid,experimental:kind==='practice'&&page.choice==='candidate'&&valid&&!modeReady(),
      profile:kind==='calibrate'&&rerun?valid:null,gains:kind==='practice'&&page.choice==='candidate'&&valid?valid.Gains:g.neutral(),
      elapsed:0,started:0,phase:'opening',index:0,shots:[],b:null,last:null,peak:0,frozen:null,needMove:true,
      hitCount:0,shotCount:0,firstTimes:[],errors:[],onMs:0,distMs:0,measureMs:0,lastMeasure:null,first:true};
    $('profile-page').hidden=true;root.hidden=true;$('results').hidden=true;$('session').hidden=false;
    for(const b of nav)b.disabled=true;
    const [c,w,h]=sized(canvas);s.w=w;s.h=h;s.zoom=zoomSnap();s.rng=g.rng(s.seed);s.cross={x:w/2,y:h/2};
    if(kind==='calibrate')s.seq=rerun?g.compare(s.rng,Math.min(w,h)*.41):g.training(s.rng,Math.min(w,h)*.41);
    else s.pattern=g.flickPattern(s.seed);
    run=s;info();$('session-input').textContent=shortInput(s.input);$('session-footer').textContent=s.input==='Browser unadjusted'?'Unadjusted Pointer Lock · Esc pauses and releases the pointer.':'Window-pointer units · Hold Space to reposition in practice. Esc pauses.';
    cue('');
    activate();
    paintGrid(c,w,h);cancelAnimationFrame(renderFrame);renderFrame=requestAnimationFrame(frame);
  }
  function attachRaw(s) {
    let request;
    try { request=canvas.requestPointerLock({unadjustedMovement:true}); }
    catch { inputFailure(s);return; }
    const fail=()=>{if(run===s&&s.phase==='opening')inputFailure(s);};
    if(request&&typeof request.then==='function')request.then(()=>{if(run!==s||s.phase!=='opening')return;s.rawGranted=true;if(document.pointerLockElement===canvas)afterCapture();},fail);
    // Some older browsers don't expose the Promise. Never label those runs unadjusted.
    else {if(document.pointerLockElement===canvas) releaseLock();inputFailure(s);return;}
    setTimeout(fail,1800);
  }
  function activate(){
    if(!run)return;const s=run;
    if(!sameZoom(s.zoom,zoomSnap())){resizePause();return;}
    s.phase='opening';s.rawGranted=false;s.last=null;cue('');
    overlay('',s.input==='Browser unadjusted'?'Capturing the mouse':'Getting ready','You stay inside this exercise. Press Esc any time to pause.');
    if(s.input==='Browser unadjusted'){
      if(!canvas.requestPointerLock){inputFailure(s);return;}
      attachRaw(s);
    }else afterCapture();
  }
  function afterCapture(){
    if(!run||run.phase!=='opening')return;
    const s=run;s.last=null;s.countUntil=T()+3000;s.phase='countdown';
    canvas.focus({preventScroll:true});$('session').classList.add('live');announce('Starting in three seconds.');
  }
  function inputFailure(s){
    if(run!==s)return;s.phase='failed';releaseLock();$('session').classList.remove('live');announce('Unadjusted input was not available.');
    overlay('INPUT NOT AVAILABLE','Use window pointer?','This browser did not grant unadjusted Pointer Lock. Switching will start a completely new session using window-pointer units.',
      'Start in window pointer',()=>{const r=s.rerun;stop();page.input='Window pointer';page.base=1;
      if(r){notice('A new input mode needs a fresh calibration.');show();}else startRound();},true);
  }
  function releaseLock(){if(document.pointerLockElement===canvas&&document.exitPointerLock) document.exitPointerLock();}
  function stop(){run=null;releaseLock();$('session').classList.remove('live');cancelAnimationFrame(renderFrame);}
  function abort(){stop();notice('Session ended. No incomplete results were saved.');show(true);}
  function resizePause(){
    if(!run)return;
    const s=run;if(s.phase==='play'&&s.kind==='practice')s.elapsed=elapsed();
    s.phase='resize';s.last=null;s.clutch=false;releaseLock();$('session').classList.remove('live');
    overlay('SETUP CHANGED','Range size or zoom changed','Restore the same size and zoom before resuming. Restart if the setup has changed permanently.',
      'Resume at original size',activate,true);announce('Paused because range size or zoom changed.');
  }
  function pause(){
    if(!run||['paused','resize','failed'].includes(run.phase))return;
    const s=run;if(s.phase==='play'&&s.kind==='practice')s.elapsed=elapsed();
    s.phase='paused';s.last=null;s.clutch=false;s.lastMeasure=null;releaseLock();$('session').classList.remove('live');cue('');
    overlay('ROUND PAUSED','Take a breath',s.kind==='calibrate'?'The unfinished shot will be retried.':'The timer stopped. Resume when you’re ready.',
      'Resume',activate,true);$('pause').disabled=false;announce('Session paused.');
  }
  $('pause').addEventListener('click',pause);
  document.addEventListener('pointerlockchange',()=>{
    if(!run)return;
    if(document.pointerLockElement===canvas){
      if(run.phase==='opening'){if(run.rawGranted)afterCapture();}else if(!['countdown','play','ready','shot'].includes(run.phase))releaseLock();
    }else if(run.input==='Browser unadjusted'&&!['opening','failed','paused','resize'].includes(run.phase))pause();
  });
  document.addEventListener('pointerlockerror',()=>{if(run?.phase==='opening'&&run.input==='Browser unadjusted')inputFailure(run);});
  addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  addEventListener('resize',()=>{drawPreview();if(run&&!sameZoom(run.zoom,zoomSnap()))resizePause();});
  addEventListener('keydown',e=>{
    if(!run)return;
    if(e.key==='Escape'){e.preventDefault();pause();return;}
    if(e.code==='Space'&&run.input==='Window pointer'&&run.phase==='play'&&!inText(e)){e.preventDefault();run.clutch=true;cue('Reposition without moving the crosshair. Release Space to continue.');return;}
    if(e.code==='Space'&&!e.repeat&&!inText(e)&&run.phase==='ready'){
      e.preventDefault();showTrial();
    }
  });
  addEventListener('keyup',e=>{if(e.code==='Space'&&run?.clutch){run.clutch=false;cue('');}});
  function showTrial(){
    const s=run;
    if(!s||s.kind!=='calibrate'||s.phase!=='ready')return;
    if(!sameZoom(s.zoom,zoomSnap())){resizePause();return;}
    s.b=g.basis();s.peak=0;s.phase='shot';s.shotAt=T();
    cue('');announce('Target ready. Click once.');
  }
  function ready(text='Recenter, then press Space for the next target.'){
    const s=run;
    s.phase='ready';s.b=null;overlay('','','');cue(text);info();
    canvas.focus({preventScroll:true});announce(text);
  }
  function placed(s){
    if(s.mode!=='flick')return;
    const p=s.pattern[s.hitCount%s.pattern.length],r=Math.min(s.w,s.h)*g.levels[s.quality].flick;
    s.target={x:s.w/2+p.x*(s.w/2-r-18),y:s.h/2+p.y*(s.h/2-r-18),r};s.first=true;s.spawnElapsed=elapsed();
  }
  function getTarget(s,ms=elapsed()){
    if(s.mode==='track')return g.track(ms/1000,s.seed,g.levels[s.quality],s.w,s.h);
    return s.target;
  }
  function stepMove(dx,dy){
    const s=run;
    if(!s||!finite(dx)||!finite(dy))return;
    if(s.phase==='play'){
      const m=g.gain(dx,dy,s.gains)*s.base;
      s.cross.x=g.clamp(s.cross.x+dx*m,0,s.w);s.cross.y=g.clamp(s.cross.y+dy*m,0,s.h);
    }else if(s.phase==='shot'){
      const q=s.seq[s.index];g.add(s.b,dx*s.base,dy*s.base,q.candidate?s.profile.Gains:g.neutral());
      s.peak=Math.max(s.peak,(s.b.x*Math.cos(q.angle)+s.b.y*Math.sin(q.angle))/q.dist);
    }
  }
  function screenPointer(e){
    const s=run;if(!s||e.pointerType==='touch'||e.pointerType==='pen')return;
    if(s.input!=='Window pointer')return;
    const pos=[e.clientX,e.clientY];
    if(!s.clutch&&s.last&&['play','shot'].includes(s.phase))stepMove(pos[0]-s.last[0],pos[1]-s.last[1]);s.last=pos;
  }
  canvas.addEventListener('pointermove',screenPointer);
  canvas.addEventListener('pointerleave',()=>{if(run&&run.input==='Window pointer'){run.last=null;if(['shot','play'].includes(run.phase))pause();}});
  document.addEventListener('mousemove',e=>{
    if(run?.input==='Browser unadjusted'&&document.pointerLockElement===canvas)stepMove(e.movementX,e.movementY);
  });
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(!run||e.button!==0||e.pointerType==='touch'||e.pointerType==='pen')return;
    if(!sameZoom(run.zoom,zoomSnap())){resizePause();return;}
    if(run.input==='Window pointer')screenPointer(e);
    if(run.phase==='ready'){if(run.input==='Window pointer')showTrial();e.preventDefault();return;}
    if(run.phase==='play'&&run.mode==='flick'&&!run.clutch){clickFlick();e.preventDefault();}
    if(run.phase==='shot'){clickCalibrate();e.preventDefault();}
  });
  function clickFlick(){
    const s=run,ms=elapsed(),p=getTarget(s,ms);
    if(!p||ms>=30000||ms-s.spawnElapsed<100)return;
    const d=Math.hypot(s.cross.x-p.x,s.cross.y-p.y);s.shotCount++;
    if(s.first){s.firstTimes.push(ms-s.spawnElapsed);s.errors.push(d);s.first=false;}
    if(d<=p.r){s.hitCount++;s.hitFlash={x:p.x,y:p.y,r:p.r,until:T()+120};placed(s);}
    else s.missUntil=T()+140;
  }
  function clickCalibrate(){
    const s=run,t=s.seq[s.index],ms=T()-s.shotAt;
    if(ms<100||ms>15000||s.b.travel<2){
      ready(ms<100?'That click came too early. Recenter and press Space.':
        ms>15000?'That target timed out. Recenter and press Space.':'No movement was measured. Recenter and press Space.');
      return;
    }
    s.shots.push(g.score(t,s.b,ms,s.peak));s.index++;
    if(s.index>=s.seq.length){
      if(s.profile){calibrationResult(s);return;}
      s.profile=g.choose(s.shots,s.input,s.base);s.profile.Context={Adapter:'Compass Gain browser 0.2',Dpr:s.zoom[0],Zoom:s.zoom[1]};s.seq=g.compare(s.rng,Math.min(s.w,s.h)*.41);s.index=0;
      ready('Fit complete. Start the blind comparison with Space.');return;
    }
    ready();
  }
  function finish(s){
    if(run!==s)return;
    stop();$('session').hidden=true;$('results').hidden=false;
    nav.forEach(b=>b.disabled=false);window.scrollTo(0,0);
  }
  function frame(now){
    const s=run;if(!s)return;
    if(!['paused','resize','failed'].includes(s.phase)&&!sameZoom(s.zoom,zoomSnap()))resizePause();
    const [c,w,h]=sized(canvas);paintGrid(c,w,h);
    if(s.phase==='countdown'){
      if(now<s.countUntil)overlay('GET READY',String(Math.max(1,Math.ceil((s.countUntil-now)/1000))),s.kind==='calibrate'?'Rest your mouse comfortably.':s.mode==='track'?'Follow without clicking.':'Click targets once you’re on them.');
      else if(s.kind==='calibrate')ready('Recenter your mouse. Press Space or, in window-pointer mode, click to begin.');
      else{
        overlay('','','');s.phase='play';s.started=T();s.lastMeasure=null;
        if(!s.target&&s.mode==='flick')placed(s);
        announce('Practice started.');
      }
    }
    if(s.phase==='play'){
      const ms=Math.min(30000,elapsed(now)),p=getTarget(s,ms);
      if(p){
        const d=Math.hypot(s.cross.x-p.x,s.cross.y-p.y),on=d<=p.r;
        if(s.mode==='track'){
          const dt=s.lastMeasure===null?0:g.clamp(ms-s.lastMeasure,0,100);s.lastMeasure=ms;
          s.measureMs+=dt;s.distMs+=d*dt;if(on)s.onMs+=dt;
        }
        if(s.hitFlash&&s.hitFlash.until>now)ring(c,s.hitFlash.x,s.hitFlash.y,s.hitFlash.r+6,'#98e7c5',true);
        ring(c,p.x,p.y,p.r,on&&s.mode==='track'?'#a3e7ce':'#ffd498',s.mode==='track'&&on);
        cross(c,s.cross.x,s.cross.y,s.missUntil>now?'#ffd498':'#f4fbf6');
      }
      info();
      if(ms>=30000){practiceResult(s);return;}
    }
    if(s.phase==='ready')cross(c,w/2,h/2,'#a3e7ce');
    if(s.phase==='shot'){
      const q=s.seq[s.index];ring(c,w/2+q.x,h/2+q.y,q.radius,'#ffd498');
      cross(c,g.clamp(w/2+s.b.x,2,w-2),g.clamp(h/2+s.b.y,2,h-2));
    }
    if(run===s)renderFrame=requestAnimationFrame(frame);
  }
  function metric(label,value,note){
    const d=node('div',null,'metric');d.append(node('span',label,'muted'),node('strong',value),node('small',note,'tiny'));return d;
  }
  function disclaimer(el,msg){const p=node('p',msg,'result-copy');el.append(p);return p;}
  function practiceResult(s){
    lastRun={mode:s.mode,quality:s.quality,input:s.input,base:s.base,seed:s.seed,gains:s.gains.slice(),candidate:!!s.candidate};
    const el=$('results');finish(s);el.replaceChildren(section('Round complete',modeName[s.mode]+' · '+shortInput(s.input)+' · '+(s.experimental?'experimental shape':s.candidate?'calibrated':'neutral')+' · '+s.quality,'TRAINING RESULT'));
    const metrics=node('div',null,'metric-grid');const isF=s.mode==='flick';
    let hit=s.hitCount,accuracy=s.shotCount?100*hit/s.shotCount:0,tracking=s.measureMs?100*s.onMs/s.measureMs:0,err=s.measureMs?s.distMs/s.measureMs:0;
    if(isF){
      metrics.append(metric('Targets hit',String(hit),'Out of '+s.shotCount+' clicks'),
        metric('Click accuracy',s.shotCount?accuracy.toFixed(0)+'%':'–','Hits ÷ clicks'),
        metric('First shot',s.firstTimes.length?g.median(s.firstTimes).toFixed(0)+' ms':'–','Median after a new target'));
    }else{
      metrics.append(metric('Time on target',s.measureMs?tracking.toFixed(1)+'%':'–','While the moving ring was active'),
        metric('Mean center error',s.measureMs?err.toFixed(1)+' px':'–','Lower is steadier'),
        metric('Active time',(s.measureMs/1000).toFixed(1)+' s','Time sampled in the live range'));
    }
    el.append(metrics);
    const activeInput=isF?s.shotCount>0:s.measureMs>0;
    if(activeInput){
      local.history.unshift({mode:s.mode,quality:s.quality,input:s.input,base:s.base,candidate:!!s.candidate,
        signature:s.candidate?s.gains.map(x=>x.toFixed(5)).join('/'):'neutral',
        v:isF?hit:tracking,secondary:isF?accuracy:err,seed:s.seed,time:Date.now()});
      local.history=local.history.slice(0,30);persist();
    }
    disclaimer(el,isF?'Misses count, but the current target stays until you hit it. First-shot time includes both hits and misses.':
      'Time and error are weighted by how long each measurement was visible. This is a practice score, not a blind gain comparison.');
    const actions=node('div',null,'actions');
    actions.append(button('Repeat same pattern',()=>{page.tab='practice';startRound(false,lastRun);},'primary'),
      button('Back to practice',()=>{page.tab='practice';show(true);},'quiet'));el.append(actions);
    focusTitle(el);
  }
  function formatVal(x,prop){
    if(prop==='error')return x.error.toFixed(1)+' px';if(prop==='ms')return x.ms.toFixed(0)+' ms';
    if(prop==='mad')return x.mad.toFixed(1)+'%';return x[prop]+' / '+x.n;
  }
  function comparisonTable(out){
    const t=node('table',null,'card');let row=node('tr');for(const h of ['Score','Neutral','Candidate'])row.append(node('th',h));t.append(row);
    for(const [key,desc] of [['error','Median first-click error'],['ms','Median shot time'],['hits','Hits'],['crosses','Crossed the far edge'],['mad','Radial spread (MAD)']]){
      row=node('tr');row.append(node('td',desc),node('td',formatVal(out.neutral,key)),node('td',formatVal(out.candidate,key)));t.append(row);
    }
    return t;
  }
  function dialog(title,msg,commit,label){
    const d=node('dialog');d.append(node('h2',title),node('p',msg));const buttons=node('div',null,'dialog-actions');
    buttons.append(button('Cancel',()=>d.close(),'quiet'),button(label,()=>{d.close();commit();},'primary'));
    d.append(buttons);document.body.append(d);
    d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();buttons.firstElementChild.focus();
  }
  function download(name,txt,mime){
    const b=new Blob([txt],{type:mime}),link=node('a');link.href=URL.createObjectURL(b);link.download=name;link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  function save(p,el){
    const doSave=()=>{
      local.p=p;
      const ok=persist();
      el.textContent=ok?'Profile saved on this browser.':'Profile is available in this tab. Export it if you want to keep it.';
    };
    if(local.p&&!local.p.Gains.every((v,i)=>v===p.Gains[i]))dialog('Replace saved profile?','The existing local profile will be replaced. Any exported JSON files stay intact.',doSave,'Replace');
    else doSave();
  }
  function calibrationResult(s){
    const out=g.summary(s.shots),p=s.profile;finish(s);const el=$('results');
    const a=out.neutral,b=out.candidate;
    const headline=p.Model==='Neutral'?'No consistent correction found.':
      b.error<a.error*.95&&b.ms<=a.ms*1.05?'The profile was promising here.':
      b.error>a.error*1.05?'Neutral was more accurate here.':'No clear accuracy advantage.';
    el.replaceChildren(section(headline,p.Model+' · '+shortInput(s.input)+' · 16 matched targets per profile. This is one session.','BLIND COMPARISON'));
    el.append(comparisonTable(out));
    disclaimer(el,'The candidate was closer on '+out.wins+' of 16 target pairs. A lower error with a slower shot time may not be a worthwhile trade. Retest on another day.');
    const d=node('div',null,'profile-grid');
    d.append(plot(p),directionTable(p,s.rerun?null:s.shots));
    el.append(d);const msg=node('p','','tiny');msg.setAttribute('role','status');
    const acts=node('div',null,'actions');acts.append(button('Save profile',()=>save(p,msg),'primary'),
      button('Export profile',()=>download('CompassGain-profile.json',JSON.stringify(p,null,2),'application/json'),'quiet'),
      button('Export trials',()=>trialCsv(s.shots),'quiet'),button('Back to calibration',()=>{show(true);},'quiet'));
    el.append(acts,msg);focusTitle(el);
  }
  function trialCsv(s){
    const h='phase,block,pair,direction,profile,angle_deg,target_x_px,target_y_px,target_radius_px,click_x_px,click_y_px,error_px,signed_radial_fraction,shot_ms,peak_radial_fraction\n';
    download('CompassGain-trials.csv',h+s.map(o=>[o.t.kind,o.t.rep+1,o.t.pair,g.directions[o.t.d],o.t.candidate?'candidate':'neutral',
      ...[o.t.angle*180/Math.PI,o.t.x,o.t.y,o.t.radius,o.b.x,o.b.y,o.error,o.ratio-1,o.ms,o.peak].map(x=>x.toFixed(4))].join(',')).join('\n'),'text/csv');
  }
  const SVG='http://www.w3.org/2000/svg';
  function svgNode(tag,attrs,text){
    const n=document.createElementNS(SVG,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,String(v)));
    if(text)n.textContent=text;return n;
  }
  function plot(p){
    const card=node('div',null,'card');card.append(node('h2','Directional response'));
    const z=svgNode('svg',{viewBox:'0 0 250 250',role:'img','aria-label':'Polar plot of eight directional gains; the dashed ring represents neutral'});
    const c=125;
    for(const r of [48,67,86])z.append(svgNode('circle',{cx:c,cy:c,r,fill:'none',stroke:r===67?'#a9c7b9':'#3c564c','stroke-dasharray':r===67?'4 4':'none'}));
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,cs=Math.cos(a),sn=Math.sin(a);
      z.append(svgNode('line',{x1:c,y1:c,x2:c+cs*88,y2:c+sn*88,stroke:'#3c564c'}),
        svgNode('text',{x:c+cs*104,y:c+sn*104+4,fill:'#c6e0d4','text-anchor':'middle','font-size':11},g.directions[i]));
    }
    const outline=Array.from({length:160},(_,i)=>{
      const a=i/160*Math.PI*2,u=Math.cos(a),v=Math.sin(a),r=67+(g.gain(u,v,p.Gains)-1)*125;
      return (c+u*r).toFixed(1)+','+(c+v*r).toFixed(1);
    }).join(' ');
    z.append(svgNode('polygon',{points:outline,fill:'#a3e7ce33',stroke:'#a3e7ce','stroke-width':2}));card.append(z);return card;
  }
  function directionTable(p,shots){
    const card=node('div',null,'card');card.append(node('h2','Gain by direction'));
    const t=node('table');let row=node('tr');for(const k of ['Direction','Gain',...(shots?['Usable fit shots']:[])])row.append(node('th',k));t.append(row);
    for(let i=0;i<8;i++){
      row=node('tr');row.append(node('td',g.directions[i]),node('td',p.Gains[i].toFixed(3)+'×'));
      if(shots)row.append(node('td',shots.filter(o=>o.t.kind==='Calibrate'&&o.t.d===i&&g.usable(o)).length+' / 6'));
      t.append(row);
    }
    card.append(t);
    const drift=Math.max(...p.Gains.slice(0,4).map((v,i)=>Math.abs(v-p.Gains[i+4])));
    if(drift>.001)card.append(node('p','Opposite directions can drift by up to '+(drift*100).toFixed(1)+' px per 100 base pixels out and back on these axes.','tiny warn'));
    return card;
  }
  function profilePage(){
    const el=$('profile-page');el.replaceChildren(section('Your sensitivity profile',
      'Review gains, import a previous experiment, or go back to neutral. Nothing here applies outside Compass Gain.','PROFILE'));
    const p=local.p;
    if(p){
      const a=node('div',null,'profile-grid');a.append(plot(p),directionTable(p));el.append(a);
      disclaimer(el,p.Model+' · '+shortInput(p.Input)+' · scale '+p.Base+'×. '+(modeReady()?'Matches the current input and scale.':'Does not match the current input and scale; only experimental practice is allowed.'));
    }else disclaimer(el,'No profile saved yet. Calibrate first, or import a Compass Gain JSON file.');
    const acts=node('div',null,'actions'),label=node('label','Import JSON','file'+(p?'':' primary'));
    fileSelect=node('input');fileSelect.type='file';fileSelect.accept='application/json,.json';fileSelect.setAttribute('aria-label','Import JSON');
    fileSelect.addEventListener('change',async ()=>{
      const f=fileSelect.files?.[0],inp=fileSelect;if(!f)return;inp.value='';
      const msg=$('profile-msg');
      try {
        if(f.size>32768)throw new Error('File is larger than 32 KB.');
        const shape=g.validate(JSON.parse(await f.text()));
        if(!shape)throw new Error('Not a valid Compass Gain profile.');
        const apply=()=>{local.p=shape;const ok=persist();profilePage();focusTitle(el);$('profile-msg').textContent=
          (ok?'Profile imported.':'Profile imported into this tab only.')+(modeReady()?'':' This input differs; treat it as a practice shape.');};
        if(p||!matchesInput(shape))
          dialog('Import this profile?',(p?'This will replace your saved profile. ':'')+(!matchesInput(shape)?
            'Input or scale differs. Only the gain shape can be tried experimentally in practice.':'The input and scale match the current setup.'),apply,'Import');
        else apply();
      }catch(e){msg.textContent='Could not import. '+e.message;}
    });
    label.append(fileSelect);acts.append(label);
    if(p)acts.append(button('Export JSON',()=>download('CompassGain-profile.json',JSON.stringify(p,null,2),'application/json'),'quiet'),
      button('Reset saved profile',()=>dialog('Reset saved profile?','Exported files and past practice scores stay unchanged.',()=>{
        local.p=null;page.choice='neutral';persist();profilePage();focusTitle(el);$('profile-msg').textContent='Profile reset. Practice is neutral.';
      },'Reset'),'quiet'));
    const msg=node('p','','tiny');msg.id='profile-msg';msg.setAttribute('role','status');el.append(acts,msg);
    const compat=node('div',null,'below');compat.append(node('h2','Use alongside Aimlabs'),
      node('p','Keep the same physical DPI. In Aimlabs, match your normal game’s sensitivity using its Game Profile or cm/360 setting. This app’s 2D Base scale and eight gains are not Aimlabs settings.'));
    const l=node('a','Read the Aimlabs PC Sensitivity Guide ↗');l.href='https://support.aimlabs.com/hc/en-us/articles/38493112353815-PC-Sensitivity-Guide';l.rel='noopener';l.target='_blank';compat.append(l);el.append(compat);
  }
  show();
})();
