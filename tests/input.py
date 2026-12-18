from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
url=(root/'app/index.html').as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    base=b.new_context(viewport={'width':1120,'height':790},offline=True)
    a=base.new_page();a.clock.install();a.goto(url)
    a.locator('#start').click()
    a.clock.fast_forward(3500)
    a.locator('#overlay').wait_for(state='visible',timeout=2000) if a.evaluate('document.pointerLockElement===null') else None
    if a.evaluate('document.pointerLockElement?.id')=='arena':
        assert a.locator('#session-input').inner_text()=='Unadjusted lock'
        a.keyboard.press('Escape')
        assert a.evaluate('document.pointerLockElement') is None
        a.get_by_role('heading',name='Take a breath').wait_for()
        print('PASS: Browser granted unadjusted request; Escape paused and released lock (synthetic headless session).')
    else:
        assert 'Use window pointer?' in a.locator('#overlay').inner_text()
        assert a.evaluate('document.pointerLockElement') is None
        a.get_by_role('button',name='Start in window pointer').click();a.clock.fast_forward(3200)
        assert a.locator('#session-input').inner_text()=='Window pointer'
        a.keyboard.press('Escape');a.get_by_role('heading',name='Take a breath').wait_for()
        print('PASS: Actual browser rejected raw; explicit fallback began a new pointer session, Escape paused.')
    a.close()
    c=base.new_page()
    c.add_init_script('HTMLElement.prototype.requestPointerLock=function(){return Promise.reject(new DOMException("test denial","NotSupportedError"));};')
    c.clock.install();c.goto(url)
    c.locator('#start').click()
    c.get_by_role('heading',name='Use window pointer?').wait_for()
    assert c.evaluate('document.pointerLockElement') is None
    c.get_by_role('button',name='Start in window pointer').click();c.clock.fast_forward(3200)
    c.locator('#overlay').wait_for(state='hidden')
    assert c.locator('#session-input').inner_text()=='Window pointer'
    c.locator('#pause').click()
    c.get_by_role('heading',name='Take a breath').wait_for()
    c.get_by_role('button',name='Resume',exact=True).click();c.clock.fast_forward(3200)
    c.locator('#overlay').wait_for(state='hidden')
    c.evaluate('window.dispatchEvent(new Event("blur"))')
    c.get_by_role('heading',name='Take a breath').wait_for()
    c.get_by_role('button',name='End session',exact=True).click()
    c.get_by_role('heading',name='Build steadier aim.').wait_for()
    print('PASS: Forced denial did not score raw; labeled fallback; pause button, blur, resume and end work.')
    r=base.new_page()
    r.add_init_script("""
      let lock=null;
      Object.defineProperty(Document.prototype,'pointerLockElement',{get(){return lock},configurable:true});
      HTMLElement.prototype.requestPointerLock=function(opts){
        if(!opts?.unadjustedMovement)return Promise.reject(Error('unadjusted option missing'));
        lock=this;
        document.dispatchEvent(new Event('pointerlockchange'));
        return Promise.resolve();
      };
      document.exitPointerLock=()=>{lock=null;document.dispatchEvent(new Event('pointerlockchange'));};
    """)
    r.clock.install();r.goto(url);r.locator('#start').click();r.clock.fast_forward(3200)
    r.locator('#overlay').wait_for(state='hidden')
    assert r.evaluate('document.pointerLockElement.id')=='arena'
    r.locator('#arena').evaluate("""c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let x=0,y=0,n=0;
      for(let i=0;i<a.length;i+=4)if(a[i]===255&&a[i+1]===212&&a[i+2]===152){let j=i/4;x+=j%c.width;y+=Math.floor(j/c.width);n++;}
      if(!n)throw Error('target not found');
      document.dispatchEvent(new MouseEvent('mousemove',{movementX:Math.round((x/n-c.width/2)*2),movementY:Math.round((y/n-c.height/2)*2)}));
    }""")
    r.clock.fast_forward(200)
    r.locator('#arena').evaluate("c=>c.dispatchEvent(new PointerEvent('pointerdown',{button:0,pointerType:'mouse'}))")
    r.evaluate('document.exitPointerLock()');r.get_by_role('heading',name='Take a breath').wait_for()
    r.get_by_role('button',name='Resume',exact=True).click();r.clock.fast_forward(3200)
    r.locator('#overlay').wait_for(state='hidden')
    r.clock.fast_forward(30600);r.get_by_role('heading',name='Round complete').wait_for()
    assert r.locator('.metric strong').first.inner_text()=='1'
    assert r.evaluate('document.pointerLockElement') is None
    print('PASS: Simulated supported adapter passed unadjusted flag, relative motion scored, lock loss paused, finish released capture.')
