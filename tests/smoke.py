from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os
p=Path(__file__).resolve().parents[1]
out=p/'qa'; out.mkdir(exist_ok=True)
url=(p/'app/index.html').as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':1280,'height':850},offline=True,accept_downloads=True)
    app=ctx.new_page()
    app.clock.install()
    errors=[]; net=[]
    app.on('pageerror',lambda e: errors.append(str(e)))
    app.on('request',lambda r: net.append(r.url) if r.url.startswith(('http:','https:')) else None)
    app.goto(url)
    app.get_by_role('heading',name='Build steadier aim.').wait_for()
    assert app.locator('#start').is_visible(),app.locator('#controls').inner_text()
    app.screenshot(path=out/'01-Practice.png')
    app.locator('#input').select_option('Window pointer')
    app.locator('#base').select_option('1')
    app.locator('#start').click()
    app.clock.fast_forward(3200)
    app.locator('#overlay').wait_for(state='hidden')
    pause=app.locator('#pause')
    assert app.locator('#session').is_visible() and app.locator('#session-input').inner_text()=='Window pointer'
    app.keyboard.press('Escape'); app.get_by_role('heading',name='Take a breath').wait_for()
    marker=app.locator('#clock').inner_text()
    app.clock.fast_forward(2000);assert app.locator('#clock').inner_text()==marker
    app.get_by_role('button',name='Resume',exact=True).click();app.clock.fast_forward(3200);app.locator('#overlay').wait_for(state='hidden')
    area=app.locator('#arena')
    def target():
        return area.evaluate('''c=>{
          const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data, b=c.getBoundingClientRect();let x=0,y=0,n=0;
          for(let i=0;i<a.length;i+=4)if(a[i]===255&&a[i+1]===212&&a[i+2]===152){const j=i/4;x+=j%c.width;y+=Math.floor(j/c.width);n++;}
          if(n<10)throw Error('target not rendered');
          return {x:b.left+x/n/c.width*b.width,y:b.top+y/n/c.height*b.height,cx:b.left+b.width/2,cy:b.top+b.height/2};
        }''')
    def aim(t,delay=170,anchor=True):
        if anchor: app.mouse.move(t['cx'],t['cy'])
        app.mouse.move(t['x'],t['y']);app.clock.fast_forward(delay);app.mouse.click(t['x'],t['y'])
    pt=target(); aim(pt)
    app.keyboard.down('Space'); app.locator('#cue').wait_for(state='visible'); app.keyboard.up('Space'); app.locator('#cue').wait_for(state='hidden')
    app.screenshot(path=out/'02-Flick.png')
    app.clock.fast_forward(30500)
    app.get_by_role('heading',name='Round complete').wait_for()
    assert app.locator('.metric strong').first.inner_text()=='1'
    assert app.locator('.metric strong').nth(1).inner_text()=='100%'
    app.get_by_role('button',name='Back to practice').click()
    assert '1 hit' in app.locator('#history-list').inner_text()
    app.get_by_role('button',name='Track',exact=True).click()
    app.locator('#start').click();app.clock.fast_forward(3200)
    app.locator('#overlay').wait_for(state='hidden')
    box=area.bounding_box();app.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
    app.clock.run_for(1000);app.screenshot(path=out/'03-Track.png')
    app.set_viewport_size({'width':1250,'height':825})
    app.get_by_role('heading',name='Range size or zoom changed').wait_for()
    app.set_viewport_size({'width':1280,'height':850})
    app.get_by_role('button',name='Resume at original size').click();app.clock.fast_forward(3200);app.locator('#overlay').wait_for(state='hidden')
    app.clock.run_for(1200);app.clock.fast_forward(30600)
    app.get_by_role('heading',name='Round complete').wait_for()
    assert '%' in app.locator('.metric strong').first.inner_text()
    app.get_by_role('button',name='Back to practice').click()
    app.get_by_role('button',name='Calibrate',exact=True).click()
    app.locator('#start').click();app.clock.fast_forward(3200)
    app.locator('#cue').wait_for(state='visible')
    # Real browser events, synthetic consistent neutral endpoints. Solver observes only canvas pixels.
    ss=0
    for i in range(92):
      box=area.bounding_box();app.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
      app.keyboard.press('Space');app.clock.run_for(34)
      pt=target();aim(pt,anchor=False)
      ss+=1
    assert ss==92
    app.get_by_role('heading',name='No consistent correction found.').wait_for()
    assert '16 matched targets per profile' in app.locator('#results').inner_text()
    assert app.locator('#results table').first.locator('tr').nth(3).inner_text().count('16 / 16')==2
    app.screenshot(path=out/'04-Comparison.png')
    with app.expect_download() as d:
      app.get_by_role('button',name='Export trials',exact=True).click()
    lines=Path(d.value.path()).read_text().splitlines()
    assert len(lines)==93 and sum(l.startswith('Compare,') for l in lines)==32
    app.get_by_role('button',name='Save profile',exact=True).click()
    assert 'Profile saved' in app.locator('#results [role=status]').inner_text()
    app.get_by_role('button',name='Profile',exact=True).click()
    with app.expect_download() as d:
      app.get_by_role('button',name='Export JSON').click()
    obj=json.loads(Path(d.value.path()).read_text());assert obj['Model']=='Neutral' and obj['Input']=='Window pointer'
    native={**obj,'Input':'Windows relative raw','Gains':[1.06,1.04,1.02,.98,.95,.97,1,1.01],'Model':'Eight directions'}
    the_file={'name':'native.json','mimeType':'application/json','buffer':json.dumps(native).encode()}
    app.locator('input[type=file]').set_input_files(the_file)
    app.get_by_role('button',name='Import',exact=True).click()
    assert 'only' not in app.locator('#profile-msg').inner_text() or 'practice shape' in app.locator('#profile-msg').inner_text()
    assert 'Native Windows' in app.locator('#profile-page').inner_text()
    app.screenshot(path=out/'05-Profile.png')
    app.get_by_role('button',name='Practice',exact=True).click()
    app.locator('#choice').select_option('candidate')
    assert 'Only the shape is reused' in app.locator('#controls').inner_text()
    app.set_viewport_size({'width':390,'height':950})
    app.screenshot(path=out/'06-Mobile-layout.png')
    assert app.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    app.get_by_role('button',name='Profile',exact=True).click()
    app.get_by_role('button',name='Reset saved profile',exact=True).click()
    app.get_by_role('button',name='Reset',exact=True).click()
    assert 'No profile saved' in app.locator('#profile-page').inner_text()
    assert not net,net
    assert not errors,errors
    b.close()
    print('PASS: offline file launch; desktop/mobile UI; flick hit and metrics; keyboard pause and timer freeze; tracking; resize-safe pause and restoration; all 92 calibration/warm-up/holdout shots; neutral results; CSV; storage; native JSON import warning; reset; no network or page errors.')
