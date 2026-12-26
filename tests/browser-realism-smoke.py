"""Production-build regression, real keyboard input, no physics injection."""
import os
from playwright.sync_api import sync_playwright
base=os.environ.get('LEAN_TEST_URL','http://127.0.0.1:8080')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1200,'height':600}); errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(base+'/',wait_until='domcontentloaded',timeout=90000)
 page.wait_for_selector('#scene[data-models="ready"]',state='attached',timeout=90000)
 assert page.locator('#layout').input_value()=='alder'
 assert page.locator('#scene').get_attribute('data-livery')=='ready'
 assert page.locator('#scene').get_attribute('data-dashboard')=='ready'
 page.click('#fullscreen');page.wait_for_function('!!document.fullscreenElement',timeout=10000)
 page.click('#fullscreen');page.wait_for_function('!document.fullscreenElement',timeout=10000)
 page.select_option('#quality','performance');page.select_option('#layout','straight');page.click('#begin')
 page.wait_for_function('Number(document.querySelector("#scene").dataset.footDown)>.8',timeout=30000)
 page.keyboard.down('d')
 page.wait_for_function('Number(document.querySelector("#scene").dataset.footRight)>.8',timeout=30000)
 page.keyboard.up('d')
 page.keyboard.down('a')
 page.wait_for_function('Number(document.querySelector("#scene").dataset.footLeft)>.8',timeout=30000)
 page.keyboard.up('a')
 page.wait_for_selector('#scene[data-audio="running"][data-flyby="true"]',state='attached',timeout=90000)
 page.click('#audio');assert page.locator('#audio').inner_text()=='SOUND OFF'
 page.click('#audio');assert page.locator('#audio').inner_text()=='SOUND ON'
 page.keyboard.down('w')
 page.wait_for_function('Number(document.querySelector("#speed").textContent)>105',timeout=90000)
 page.keyboard.up('w')
 assert float(page.locator('#scene').get_attribute('data-foot-down'))<.1
 distance=float(page.locator('#scene').get_attribute('data-camera-distance'));assert distance<5,distance
 page.screenshot(path='/tmp/lean-v20-chase.png')
 page.keyboard.press('c')
 page.wait_for_function('document.querySelector("#scene").dataset.cameraMode==="onboard"',timeout=30000)
 assert float(page.locator('#scene').get_attribute('data-camera-distance'))<2.6
 page.wait_for_function('Number(document.querySelector("#scene").dataset.dashboardSpeed)>80',timeout=30000)
 page.screenshot(path='/tmp/lean-v20-onboard.png')
 page.keyboard.press('c');page.keyboard.down('s')
 page.wait_for_function('Number(document.querySelector("#speed").textContent)===0',timeout=90000)
 page.keyboard.up('s')
 page.keyboard.press('Escape');page.select_option('#mode','race');page.select_option('#layout','alder');page.click('#begin')
 page.wait_for_selector('#countdown',state='hidden',timeout=120000)
 assert page.locator('#scene').get_attribute('data-model-opponents')=='7'
 assert int(page.locator('#scene').get_attribute('data-kerb-triangles'))>100
 for h in [540,640,768]:
  page.set_viewport_size({'width':1366,'height':h})
  box=page.locator('.map').bounding_box();hud=page.locator('.race-hud').bounding_box()
  assert box and box['x']<40 and box['y']>h/2,box
  assert hud['y']+hud['height']<=box['y']+2,(h,hud,box)
 page.set_viewport_size({'width':1366,'height':640});page.screenshot(path='/tmp/lean-v20-race.png')
 page.evaluate("window.crashEvidence={riderSpeed:0,separation:0,dust:0};new MutationObserver(()=>{const d=document.querySelector('#scene').dataset,e=window.crashEvidence;e.riderSpeed=Math.max(e.riderSpeed,Number(d.detachedRiderSpeed)||0);e.separation=Math.max(e.separation,Number(d.riderSeparation)||0);e.dust=Math.max(e.dust,Number(d.dustRate)||0);}).observe(document.querySelector('#scene'),{attributes:true});")
 page.keyboard.down('w')
 page.wait_for_function('Number(document.querySelector("#speed").textContent)>70',timeout=90000)
 page.keyboard.down('a')
 page.wait_for_function('document.querySelector("#scene").dataset.crashed==="true"',timeout=90000)
 page.keyboard.up('a');page.keyboard.up('w')
 page.screenshot(path='/tmp/lean-v20-impact.png')
 page.wait_for_function('document.querySelector("#scene").dataset.crashed==="false"',timeout=120000)
 evidence=page.evaluate('window.crashEvidence');assert evidence['riderSpeed']>1 and evidence['separation']>.5 and evidence['dust']>0,evidence
 print('Detached-rider and dust evidence:',evidence,flush=True)
 assert page.locator('#surface').text_content()=='ASPHALT'
 page.keyboard.down('w');page.wait_for_function('Number(document.querySelector("#speed").textContent)>30',timeout=90000);page.keyboard.up('w')
 page.keyboard.press('Escape');assert page.locator('#resume').is_visible()
 assert not errors,errors
 print('PASS: default Alder, fullscreen, audio decode/mute, 105km/h chase camera, onboard, braking, live dashboard, original livery, support-foot switching, bevelled kerbs, 8-bike grid, corner map at 3 heights, independent rider slide, dust and recovery, post crash throttle, pause.',flush=True)
 b.close()
