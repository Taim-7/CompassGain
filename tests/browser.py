"""Offline UI acceptance. No game/device input or real hardware test."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json,math
root=Path(__file__).resolve().parents[1]
out=root/'qa';out.mkdir(exist_ok=True)
url=(root/'app/index.html').as_uri()
fake_lock="""
let lock=null;
Object.defineProperty(Document.prototype,'pointerLockElement',{get(){return lock},configurable:true});
HTMLElement.prototype.requestPointerLock=function(options){
 if(!options?.unadjustedMovement) return Promise.reject(Error('No unadjusted option'));
 lock=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve();
};
document.exitPointerLock=()=>{lock=null;document.dispatchEvent(new Event('pointerlockchange'));};
Object.defineProperty(Crypto.prototype,'getRandomValues',{value:function(array){array[0]=439579;return array;},configurable:true});
"""
def connect(page,context):
    page.clock.install()
    errors=[];network=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:network.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.goto(url)
    return errors,network
def start(page):
    page.get_by_role('button',name='Start calibration',exact=True).click()
    page.get_by_role('button',name='Check mouse input',exact=True).click()
def solve(q,reach=1,delay=0,scale=.025,target_gain=None):
    q.evaluate('''(c,o)=>{
     const {x,y,reach,delay,scale,gg} = o;
     const q=(k)=>k*k*k*(10+k*(-15+k*6)), u=k=>q(Math.max(0,Math.min(1,k)));
     let sx=0,sy=0;
     for(let i=0;i<=33;i++)setTimeout(()=>{
      const t=i*8,p=reach*u((t-22)/104)+(1-reach)*u((t-160)/57);
      const yy=Math.round(y*p/scale),xx=Math.round(x*p/scale),dx=xx-sx,dy=yy-sy;sx=xx;sy=yy;
      if(dx||dy)document.dispatchEvent(new MouseEvent('mousemove',{movementX:dx,movementY:dy}));
     },i*8);
     setTimeout(()=>c.dispatchEvent(new PointerEvent('pointerdown',{button:0,pointerType:'mouse'})),281+delay);
    }''',{'x':target_gain[0] if target_gain else vis_target(q)[0],'y':target_gain[1] if target_gain else vis_target(q)[1],'reach':reach,'delay':delay,'scale':scale,'gg':None})
def vis_target(q):
    return q.evaluate('''c=>{
      const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let x=0,y=0,n=0;
      for(let j=0;j<a.length;j+=4)if(a[j]===255&&a[j+1]===203&&a[j+2]===119){let i=j/4;x+=i%c.width;y+=Math.floor(i/c.width);n++;}
      if(n<4)throw Error('No target pixels found');
      const f=c.width/2/Math.tan(100*Math.PI/360);
      return [180/Math.PI*Math.atan((x/n-c.width/2)/f),180/Math.PI*Math.atan((y/n-c.height/2)/f)];
    }''')
def click_surface(q,delay=0):
    q.evaluate('''(c,delay)=>setTimeout(()=>c.dispatchEvent(new PointerEvent('pointerdown',{button:0,pointerType:'mouse'})),delay)''',delay)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':1240,'height':860},offline=True,accept_downloads=True)
    p=ctx.new_page();errors,net=connect(p,ctx)
    p.get_by_role('heading',name='Calibrate your aim.').wait_for()
    p.screenshot(path=out/'01-Calibration-home.png')
    p.set_viewport_size({'width':390,'height':920})
    p.screenshot(path=out/'02-Narrow-layout.png')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    p.set_viewport_size({'width':1240,'height':860})
    start(p);p.clock.fast_forward(2400)
    if p.evaluate('document.pointerLockElement') is None:
      p.get_by_role('heading',name='Relative input wasn’t available').wait_for()
      p.get_by_role('button',name='Open 2D practice').click()
    else:
      p.keyboard.press('Escape');assert p.evaluate('document.pointerLockElement') is None
      p.get_by_role('button',name='End session',exact=True).click()
      p.get_by_role('button',name='Practice',exact=True).click()
    p.get_by_role('button',name='Start 30-second practice').click()
    p.clock.fast_forward(1800)
    arena=p.locator('#arena');box=arena.bounding_box()
    p.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
    p.keyboard.press('Escape');p.get_by_role('heading',name='Round paused.').wait_for()
    left=p.locator('#counter').inner_text();p.clock.fast_forward(2800);assert p.locator('#counter').inner_text()==left
    p.get_by_role('button',name='Resume',exact=True).click();p.clock.fast_forward(1800)
    p.locator('#stage-card').wait_for(state='hidden')
    p.clock.fast_forward(30500);p.get_by_role('heading',name='Round complete.').wait_for()
    assert not errors,errors
    assert not net,net
    p.close()
    print('PASS: actual offline entrance, desktop and narrow layout, honest raw status, real Window pointer and keyboard pause/resume, no network or script error.',flush=True)
    p=ctx.new_page();p.add_init_script(fake_lock);errors,net=connect(p,ctx);start(p)
    p.clock.run_for(650)
    p.evaluate('''() => {
      for(let i=0;i<36;i++)setTimeout(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:i%2?5:-4,movementY:i%3?3:-5})),i*14);
    }''')
    p.clock.run_for(570);click_surface(p.locator('#arena'));p.clock.run_for(50)
    p.get_by_role('heading',name='Input check passed.').wait_for()
    p.screenshot(path=out/'03-Verified-UI-preflight.png')
    p.get_by_role('button',name='Start baseline measurement').click()
    p.get_by_role('button',name='Start block',exact=True).click()
    p.clock.run_for(515)
    p.screenshot(path=out/'04-Measurement.png')
    p.set_viewport_size({'width':1200,'height':840})
    p.get_by_role('heading',name='Range or zoom changed').wait_for()
    assert p.evaluate('document.pointerLockElement') is None
    p.set_viewport_size({'width':1240,'height':860})
    p.get_by_role('button',name='Resume at original size').click()
    p.get_by_role('button',name='Start block',exact=True).click()
    arena=p.locator('#arena')
    for block in range(4):
      for i in range(16):
        p.clock.run_for(520)
        x,y=vis_target(arena)
        d=round(math.atan2(y,x)*4/math.pi)%8
        reach=1.28 if d==0 else .82 if d==4 else .94
        solve(arena,reach,target_gain=(x,y));p.clock.run_for(300)
      print('Baseline block',block+1,flush=True)
      if block<3:
        if block==0:
          p.get_by_role('button',name='Save and end',exact=True).click()
          p.reload()
          p.get_by_role('button',name='Resume checkpoint',exact=True).click()
          p.get_by_role('button',name='Resume',exact=True).click()
          assert 'Block 2 / 4' in p.locator('#counter').inner_text()
        else:
          p.get_by_role('button',name='Next block',exact=True).click()
        p.get_by_role('button',name='Start block',exact=True).click()
    dat=p.evaluate("JSON.parse(localStorage.getItem('compass-gain-03'))")
    assert dat.get('base') is not None, p.locator('main').inner_text()
    report=dat['proposal']
    if not report['candidate']: print([(x['d'],x['n']) for x in report['summary']],{r:sum(x['reason']==r for x in dat['base']['attempts']) for r in set(x['reason'] for x in dat['base']['attempts'])},flush=True)
    assert len(dat['base']['attempts'])==64 and report['candidate'] is not None and report['candidate']['gains'][0]<.985 and report['candidate']['gains'][4]>1.012,report
    p.get_by_role('heading',name='You have a small adjustment to test.').wait_for()
    p.screenshot(path=out/'05-Observed-vs-proposed.png',full_page=True)
    gains=dat['proposal']['candidate']['gains']
    schedule=p.evaluate('CG.blind(439579,null)')
    p.get_by_role('button',name='Start blind comparison').click()
    p.get_by_role('button',name='Start block',exact=True).click()
    for j,block in enumerate(schedule):
      for q in block:
        p.clock.run_for(520)
        x,y=vis_target(arena)
        f=p.evaluate('([g,a])=>CG.gainAt(g,a)',[gains,math.atan2(y,x)]) if q['on'] else 1
        # Actual browser UI, but synthetic deltas and known labels. Intentionally make the
        # test fixture faster on B, and include exactly one baseline timeout and one miss.
        if not q['on'] and q['id']==13 and not q['settle']:
          click_surface(arena,100);p.clock.run_for(2480)
        else:
          if not q['on'] and q['id']==10 and not q['settle']: click_surface(arena,110)
          solve(arena,.96,110 if not q['on'] else 0,target_gain=(x/f,y/f))
          p.clock.run_for(415)
      print('Comparison block',j+1,flush=True)
      if j<3:
        p.get_by_role('button',name='Next block',exact=True).click()
        p.get_by_role('button',name='Start block',exact=True).click()
    before=p.evaluate("JSON.parse(localStorage.getItem('compass-gain-03')).compares[0]")
    assert before is not None and before['state']=='promising',before
    p.get_by_role('heading',name='Promising in this range.').wait_for()
    assert 'Promising · repeat' in p.locator('#page').inner_text()
    assert '23 / 24' in p.locator('#page').inner_text() and '24 / 24' in p.locator('#page').inner_text()
    assert p.evaluate('document.pointerLockElement') is None
    observed=p.evaluate("JSON.parse(localStorage.getItem('compass-gain-03')).compares[0]")
    print('A/B read coverage:',[(v['d'],v['n']) for v in observed['observed']],'unresolved:',observed['skipped'],flush=True)
    if any(v['n']>=2 for v in observed['observed']):
      p.get_by_text('Measured first-sweep results by direction',exact=True).click()
      assert 'Readable pairs' in p.locator('#page').inner_text()
    else:
      assert 'enough readable matched first sweeps' in p.locator('#page').inner_text()
    assert p.evaluate("JSON.parse(localStorage.getItem('compass-gain-03')).profile") is None
    p.screenshot(path=out/'06-Comparison.png',full_page=True)
    p.get_by_role('button',name='Use in practice',exact=True).click()
    p.get_by_role('button',name='Select profile',exact=True).click()
    p.get_by_role('heading',name='Practice flicks or tracking.').wait_for()
    p.get_by_role('button',name='Results',exact=True).click()
    with p.expect_download() as d:
      p.get_by_role('button',name='Export measurement summary').click()
    ex=json.loads(Path(d.value.path()).read_text())
    assert ex['compares'][0]['pairs']==24
    p.get_by_role('button',name='Reset to neutral').click()
    p.get_by_role('button',name='Reset',exact=True).click()
    assert p.evaluate("JSON.parse(localStorage.getItem('compass-gain-03')).profile") is None
    assert not errors,errors
    assert not net,net
    b.close()
    print('PASS: synthetic accepted raw adapter, preflight, resize release, all 64 baseline trials, recognized corrected bias, all 54 blind/settling trials, timeout/miss scoring, delayed recommendation, explicit local selection/reset, report export.',flush=True)
