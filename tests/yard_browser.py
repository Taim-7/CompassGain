"""User entry, offline UI and an explicitly synthetic raw-input transport. No hardware test."""
from pathlib import Path
import json
import math
import os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'qa';out.mkdir(exist_ok=True)
home=(root/'app/index.html').as_uri()
adapter="""
let lock=null;
window.__fixtureSeed=439579;
Object.defineProperty(Document.prototype,'pointerLockElement',{get(){return lock},configurable:true});
HTMLElement.prototype.requestPointerLock=function(o){
 if(o?.unadjustedMovement!==true)return Promise.reject(Error('raw option missing'));
 lock=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve();
};
document.exitPointerLock=()=>{lock=null;document.dispatchEvent(new Event('pointerlockchange'));};
Object.defineProperty(Crypto.prototype,'getRandomValues',{value:function(q){q[0]=window.__fixtureSeed;return q;},configurable:true});
"""
def connect(context, fake=False):
    p=context.new_page()
    if fake:p.add_init_script(adapter)
    p.clock.install()
    errors=[];network=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r: network.append(r.url) if r.url.startswith(('http:','https:')) else None)
    p.goto(home)
    p.get_by_role('link',name='3D Arena').click()
    assert p.url.endswith('signal-yard.html')
    return p,errors,network
def status(p):
    return p.evaluate("JSON.parse(localStorage.getItem('compass-gain-signal-yard-1'))")
def read_pixels(p,color='#ffc773'):
    return p.locator('#yard').evaluate('''(c,col)=>{
     const q=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
     const rgb=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16));
     const data=[];let x=0,y=0,n=0;
     for(let j=0;j<q.length;j+=4)if(rgb.every((v,k)=>q[j+k]===v)){
       const px=(j/4)%c.width,py=Math.floor(j/4/c.width);
       // Only the actual target fill. Exclude columns or the bottom signal receiver.
       if(py<c.height*.26||py>c.height*.75||px<c.width*.18||px>c.width*.81)continue;
       x+=px;y+=py;n++;
     }
     if(n<3)throw Error('Target fill not found. Pixels='+n+' color='+col+', '+document.getElementById('notice').textContent);
     const u=c.height/2/Math.tan(88*Math.PI/360);
     const yaw=Math.atan((x/n-c.width/2)/u);
     return [yaw*180/Math.PI, Math.atan((y/n-c.height/2)*Math.cos(yaw)/u)*180/Math.PI];
    }''',color)
def shot(p,x=0,y=0,reach=1,delay=0):
    p.locator('#yard').evaluate('''(c,z)=>{
     const {x,y,reach,delay}=z;
     const q=t=>{t=Math.min(1,Math.max(0,t));return t*t*t*(10+t*(-15+t*6));};
     let ax=0,ay=0;
     for(let i=0;i<=33;i++)setTimeout(()=>{
      const t=i*8,f=reach*q((t-22)/104)+(1-reach)*q((t-160)/57);
      const xx=Math.round(x*f/.025),yy=Math.round(y*f/.025),dx=xx-ax,dy=yy-ay;
      ax=xx;ay=yy;if(dx||dy)document.dispatchEvent(new MouseEvent('mousemove',{movementX:dx,movementY:dy}));
     },i*8);
     setTimeout(()=>c.dispatchEvent(new PointerEvent('pointerdown',{button:0,pointerType:'mouse'})),281+delay);
    }''',{'x':x,'y':y,'reach':reach,'delay':delay})
def click(p,t=0):
    p.locator('#yard').evaluate('''(c,t)=>setTimeout(()=>c.dispatchEvent(new PointerEvent('pointerdown',{button:0,pointerType:'mouse'})),t)''',t)
def raw_preflight(p):
    p.locator('#capture-yard').click()
    p.clock.run_for(650)
    assert p.evaluate("document.pointerLockElement.id === 'yard'")
    p.evaluate('''() => {
      for(let i=0;i<36;i++)setTimeout(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:i%2?5:-4,movementY:i%3?3:-5})),i*14);
    }''')
    p.clock.run_for(570)
    click(p);p.clock.run_for(30)
    assert p.locator('#overlay').is_hidden(),p.locator('#plate-copy').inner_text()
def setup(p,mode):
    p.locator('#open-'+mode).click()
    p.locator('#enter-'+mode).click()
def context(browser,w=1240,h=860):
    return browser.new_context(viewport={'width':w,'height':h},offline=True,accept_downloads=True)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=context(b);p,err,net=connect(ctx)
    p.screenshot(path=out/'Signal-Yard-Home.png',full_page=True)
    p.set_viewport_size({'width':390,'height':920});p.clock.run_for(80)
    p.screenshot(path=out/'Signal-Yard-Narrow-Home.png',full_page=True)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    setup(p,'lane');p.locator('#capture-yard').click();p.clock.fast_forward(2000)
    if p.evaluate('document.pointerLockElement===null'):
        assert 'required' in p.locator('#plate-title').inner_text()
        p.get_by_role('button',name='Exit',exact=True).click()
        assert status(p) is None or status(p)['measurement'] is None
    else:
        p.keyboard.press('Escape');assert p.evaluate('document.pointerLockElement===null')
        p.get_by_role('button',name='Exit',exact=True).click()
    p.set_viewport_size({'width':1240,'height':860})
    setup(p,'roam');p.locator('#drag-yard').click()
    assert 'PRACTICE' in p.locator('#game-input').inner_text()
    p.clock.run_for(60);q=p.locator('#yard').bounding_box()
    x=q['x']+q['width']*.5;y=q['y']+q['height']*.5
    p.mouse.click(x,y);assert '1 MISS' in p.locator('#tactical').inner_text()
    p.clock.run_for(350)
    # Aim from the canvas image, not hidden game state. Moving the real Playwright
    # pointer across the canvas drags the camera; a click tags only after release.
    yaw,pitch=read_pixels(p)
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+yaw/.265,y+pitch/.265,steps=6);p.mouse.up()
    p.clock.run_for(40);p.mouse.click(x,y);p.clock.run_for(53)
    assert '1 HIT' in p.locator('#tactical').inner_text(),p.locator('#tactical').inner_text()
    assert int(p.locator('#left-val').inner_text())>=100
    p.screenshot(path=out/'Signal-Yard-Live-Hit.png',full_page=True)
    # A move changes the visible scene and is measured in run details; it cannot affect the lab.
    p.keyboard.down('KeyW');p.keyboard.down('ArrowRight');p.clock.run_for(1260)
    p.keyboard.up('KeyW');p.keyboard.up('ArrowRight')
    p.keyboard.press('Escape')
    assert p.locator('#plate-title').inner_text()=='Paused.'
    t=p.locator('#right-val').inner_text();p.clock.fast_forward(3000);assert t==p.locator('#right-val').inner_text()
    assert p.evaluate('document.pointerLockElement===null')
    p.locator('#resume-yard').click();p.clock.run_for(100)
    p.set_viewport_size({'width':390,'height':920});p.clock.run_for(80)
    assert 'Viewport changed' in p.locator('#plate-copy').inner_text()
    p.locator('#resume-yard').click();p.clock.run_for(88)
    p.screenshot(path=out/'Signal-Yard-Narrow-Game.png',full_page=True)
    p.clock.fast_forward(60500)
    p.get_by_role('heading',name='Run complete.').wait_for()
    moved=float(p.locator('tr').filter(has_text='Time spent moving').locator('td').nth(1).inner_text().split()[0])
    assert .65 <= moved <= 2.60,moved
    assert status(p)['best']==0 and status(p)['measurement'] is None
    p.locator('#save-yard-score').click();assert status(p)['best']>=100
    p.reload();assert 'Best score:' in p.locator('#best').inner_text()
    assert not err and not net,(err,net)
    p.close()
    print('PASS real offline entry, narrow and desktop layout, honestly refused headless raw lane, drag aim, hit, miss, WASD + arrows, Escape pause, frozen timer, resize pause, full timed run and opt-in score.',flush=True)
    if not os.environ.get('YARD_REAL_ONLY'):
      p,err,net=connect(ctx,True);setup(p,'lane');raw_preflight(p)
      # Resize must abandon a raw matched measurement, not silently mix setups.
      p.set_viewport_size({'width':1200,'height':840});p.clock.run_for(85)
      assert p.evaluate('document.pointerLockElement===null')
      assert 'discarded' in p.locator('#yard-status').inner_text()
      assert status(p)['measurement'] is None
      p.set_viewport_size({'width':1240,'height':860})
      p.locator('#enter-lane').click();raw_preflight(p)
      for bno in range(4):
        for ix in range(16):
          p.clock.run_for(505)
          if (bno,ix)==(0,0):p.screenshot(path=out/'Signal-Yard-Raw-First.png',full_page=True)
          x,y=read_pixels(p);d=round(math.atan2(y,x)*4/math.pi)%8
          if (bno,ix)==(0,0):
            p.screenshot(path=out/'Signal-Yard-Fixed-Lane.png',full_page=True)
            p.keyboard.press('Escape');assert p.evaluate('document.pointerLockElement===null')
            p.locator('#resume-yard').click();p.clock.run_for(505)
            x2,y2=read_pixels(p);assert abs(x-x2)<.05 and abs(y-y2)<.05
            p.keyboard.down('KeyW');p.clock.run_for(32);p.keyboard.up('KeyW')
          if (bno,ix)==(0,1):
            click(p,100);p.clock.run_for(470);continue
          if (bno,ix)==(0,2):
            p.clock.run_for(2630);continue
          shot(p,x,y,1.28 if d==0 else .82 if d==4 else .94);p.clock.run_for(300)
        print('Measured block',bno+1,flush=True)
        if bno<3:
          assert p.evaluate('document.pointerLockElement===null')
          p.locator('#next-yard-block').click();p.clock.run_for(30)
      ev=status(p)['measurement'];assert ev['total']==64 and ev['valid']>=48,ev
      assert ev['bad']['Movement key pressed']==1 and ev['bad']['Miss click']==1 and ev['bad']['Timed out']==1,ev
      g=ev['candidate']['gains'];assert g[0]<.98 and g[4]>1.015 and ev['summary'][0]['reach']>1.24,ev
      assert status(p)['selected'] is None and status(p)['compares']==[]
      p.screenshot(path=out/'Signal-Yard-Evidence.png',full_page=True)
      print('PASS synthetic raw transport: real game, matched lane restart, input and viewport gate, exact 28% overshoot, eligible evidence, movement/miss/timeout exclusions.',flush=True)
      for attempt in range(2):
        sid=839123+attempt*275
        p.evaluate('(n)=>window.__fixtureSeed=n',sid)
        prev=status(p)['compares']
        reverse=None if not prev else not prev[0]['reverse']
        plan=p.evaluate('([s,r])=>CG.blind(s,r)',[sid,reverse])
        p.locator('#yard-compare' if attempt==0 else '#yard-repeat').click()
        raw_preflight(p)
        for bno,block in enumerate(plan):
          for q in block:
            p.clock.run_for(500)
            x,y=read_pixels(p)
            gain=p.evaluate('([g,a])=>CG.gainAt(g,a)',[g,math.atan2(y,x)]) if q['on'] else 1
            if not q['on'] and q['id']==13 and not q['settle']:
              click(p,110);p.clock.run_for(2550)
            else:
              if not q['on'] and q['id']==10 and not q['settle']:click(p,100)
              shot(p,x/gain,y/gain,.96,126 if not q['on'] else 0);p.clock.run_for(430)
          if bno<3:
            p.locator('#next-yard-block').click();p.clock.run_for(24)
          print('Blind run',attempt+1,'block',bno+1,flush=True)
        r=status(p)['compares'][0]
        assert r['state']=='promising' and r['a']['hits']==23 and r['b']['hits']==24 and r['a']['misses']==2,r
        assert status(p)['selected'] is None
        assert p.evaluate('document.pointerLockElement===null')
        if attempt==0:
          assert p.locator('#yard-select-map').count()==0
          assert 'Not ready to enable' in p.locator('#screen').inner_text()
          p.screenshot(path=out/'Signal-Yard-Comparison.png',full_page=True)
          p.clock.fast_forward(610000)
      assert p.locator('#yard-select-map').count()==1
      p.locator('#yard-select-map').click()
      assert status(p)['selected'] is None
      p.locator('#yard-confirm').click()
      assert status(p)['selected']['key']==ev['key']
      p.get_by_role('button',name='Back to Signal Yard').click()
      p.locator('#open-roam').click();p.locator('#enter-roam').click()
      p.locator('#capture-yard').click();p.clock.run_for(90)
      assert 'Selected arena map' in p.locator('#game-help').inner_text()
      p.keyboard.press('Escape');p.get_by_role('button',name='Exit',exact=True).click()
      p.locator('#arena-data').click()
      with p.expect_download() as d:p.get_by_role('button',name='Export summary JSON').click()
      f=json.loads(Path(d.value.path()).read_text())
      assert f['runs'][0]['pairs']==24 and len(f['runs'])==2 and 'samples' not in json.dumps(f) and 'attempts' not in f['measurement']
      p.locator('#yard-reset').click();p.locator('#confirm-y-reset').click()
      assert status(p)['selected'] is None
      assert not err and not net,(err,net)
      print('PASS synthetic raw: both fresh paired runs, misses/timeouts preserved, delayed diff-seed guidance, explicit enable, tested free-roam application, export and reset. No network.',flush=True)
    b.close()
