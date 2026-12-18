"""Load a synthetic legacy 80-shot history and retest through the real entrance."""
from pathlib import Path
import math
import os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
qa=root/'qa';qa.mkdir(exist_ok=True)
adapter="""
let lock=null;
Object.defineProperty(Document.prototype,'pointerLockElement',{get(){return lock},configurable:true});
HTMLElement.prototype.requestPointerLock=function(o){
 if(o?.unadjustedMovement!==true)return Promise.reject(Error('raw option missing'));
 lock=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve();
};
document.exitPointerLock=()=>{lock=null;document.dispatchEvent(new Event('pointerlockchange'));};
"""
def solve(p):
    q=p.locator('#arena')
    x,y=q.evaluate('''c=>{
      const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let x=0,y=0,n=0;
      for(let j=0;j<a.length;j+=4)if(a[j]===255&&a[j+1]===203&&a[j+2]===119){let i=j/4;x+=i%c.width;y+=Math.floor(i/c.width);n++;}
      if(n<4)throw Error('No target pixels found');
      const f=c.width/2/Math.tan(100*Math.PI/360);
      return [180/Math.PI*Math.atan((x/n-c.width/2)/f),180/Math.PI*Math.atan((y/n-c.height/2)/f)];
    }''')
    q.evaluate('''(c,[x,y])=>{
     const q=t=>{t=Math.max(0,Math.min(1,t));return t*t*t*(10+t*(-15+t*6));};
     let u=0,v=0;
     for(let i=0;i<=33;i++)setTimeout(()=>{
      const s=i*8,ff=.94*q((s-22)/104)+.06*q((s-160)/57);
      const a=Math.round(x*ff/.025),b=Math.round(y*ff/.025),dx=a-u,dy=b-v;
      u=a;v=b;if(dx||dy)document.dispatchEvent(new MouseEvent('mousemove',{movementX:dx,movementY:dy}));
     },i*8);
     setTimeout(()=>c.dispatchEvent(new PointerEvent('pointerdown',{button:0,pointerType:'mouse'})),282);
    }''',[x,y])
def data(p):
    return p.evaluate("JSON.parse(localStorage.getItem('compass-gain-03'))")

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':1240,'height':860},offline=True,accept_downloads=True)
    p=ctx.new_page();p.add_init_script(adapter);p.clock.install()
    errors=[];net=[]
    p.on('pageerror',lambda x:errors.append(str(x)))
    p.on('request',lambda r:net.append(r.url) if r.url.startswith(('http:','https:')) else None)
    p.goto((root/'app/index.html').as_uri())
    p.evaluate('''()=>{
     const work=document.querySelector('#work');
     work.hidden=false;document.querySelector('#page').hidden=true;
     const a=document.getElementById('arena').getBoundingClientRect();
     const setup={adapter:'relative',scale:.025,fov:100,cpi:'',cm:'',mouse:'',local:true,w:Math.round(a.width),h:Math.round(a.height),dpr:devicePixelRatio,zoom:visualViewport.scale};
     const seed=17,fail=[[0,4],[2,6,0,9],[8],[4,5,9],[2],[0,3,7,8],[3,7],[0,1,2,4,5,8]];
     const attempts=CG.baseline(seed,5).flat().map(t=>{
      const ok=!fail[t.d].includes(t.k+2*t.block);
      return {d:t.d,k:t.k,block:t.block,ok,reach:ok?.94:null,reason:ok?null:'Synthetic unclear trace'};
     });
     const base={seed,setup,attempts},proposal={...CG.qualify(attempts),setup,seed};
     localStorage.setItem('compass-gain-03',JSON.stringify({base,proposal}));
    }''')
    p.reload()
    p.get_by_role('button',name='Open last measurement').click()
    assert 'Your mouse input was read' in p.locator('#page').inner_text()
    assert '57 / 80' in p.locator('#page').inner_text()
    assert 'What needs more samples' in p.locator('#page').inner_text()
    assert 'Measure one extra block' not in p.locator('#page').inner_text()
    p.screenshot(path=qa/'Guided-Targeted-Retry.png',full_page=True)
    p.set_viewport_size({'width':390,'height':920});p.clock.run_for(60)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    p.screenshot(path=qa/'Guided-Targeted-Retry-Narrow.png',full_page=True)
    p.set_viewport_size({'width':1240,'height':860})
    original=data(p)['base']['attempts']
    plan=p.evaluate("CG.recoveryPlan(JSON.parse(localStorage.getItem('compass-gain-03')).base.attempts)")
    assert 3<=len(plan)<=16 and set(q['block']%2 for q in plan)=={0,1}
    p.locator('#targeted-retry').click();p.get_by_role('button',name='Start retry',exact=True).click()
    p.get_by_role('button',name='Start block',exact=True).click()
    p.set_viewport_size({'width':1210,'height':830})
    p.get_by_role('heading',name='Range or zoom changed').wait_for()
    assert p.evaluate('document.pointerLockElement === null')
    p.set_viewport_size({'width':1240,'height':860})
    p.get_by_role('button',name='Resume at original size').click()
    p.get_by_role('button',name='Start block',exact=True).click()
    for parity in [0,1]:
     for _ in [q for q in plan if q['block']%2==parity]:
      p.clock.run_for(510);solve(p);p.clock.run_for(300)
     if parity==0:
      p.get_by_role('button',name='Save and end',exact=True).click()
      checkpoint=data(p)['suspend']
      assert checkpoint['attempts']==original and checkpoint['retests']
      p.reload()
      p.get_by_role('button',name='Resume checkpoint',exact=True).click()
      p.get_by_role('button',name='Resume',exact=True).click()
      p.get_by_role('button',name='Start block',exact=True).click()
    after=data(p)
    assert after['suspend'] is None and after['proposal']['state']=='neutral',after['proposal']
    assert after['proposal']['valid']>=60 and after['proposal']['qualified']>=6,after['proposal']
    assert after['base']['retry']['original']==original
    assert after['proposal']['retry']['attempted']==len(plan)
    assert all(not a['ok'] or a==b for a,b in zip(original,after['base']['attempts']))
    assert p.locator('#targeted-retry').count()==0
    assert p.evaluate('document.pointerLockElement === null')
    p.screenshot(path=qa/'Guided-Targeted-Retry-Done.png',full_page=True)
    assert not errors and not net,(errors,net)
    print('PASS actual guided retry UI from an old 80-shot history: explanations, bounded exact slots, safe resize, two groups, save and resume, retained readable shots, no forced proposal and no further duplicate retry.',flush=True)
