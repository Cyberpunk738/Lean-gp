import os
from playwright.sync_api import sync_playwright
base=os.environ.get('LEAN_TEST_URL','http://127.0.0.1:8080')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1280,'height':800})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script("""window.testPad={id:'Test standard controller',index:0,timestamp:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
 Object.defineProperty(navigator,'getGamepads',{value:()=>[window.testPad]});""")
 page.goto(base+'/',wait_until='networkidle')
 page.wait_for_selector('#scene[data-models="ready"]',state='attached',timeout=90000)
 page.select_option('#quality','performance');page.select_option('#mode','qualifying')
 assert page.locator('#difficulty').is_visible() and page.locator('#laps').is_visible()
 assert page.locator('#layout').input_value()=='alder';page.select_option('#layout','skid')
 page.click('#begin')
 assert page.locator('#racePosition').inner_text()=='QUALIFYING'
 assert page.locator('#lapDisplay').inner_text()=='OUT LAP'
 assert page.locator('#standings .rank-row').count()==0
 page.wait_for_selector('#countdown',state='hidden',timeout=120000)
 page.evaluate('testPad.buttons[7].value=1')
 page.wait_for_function("Number(document.getElementById('speed').textContent)>15",timeout=60000)
 page.evaluate('testPad.buttons[7].value=0; testPad.buttons[9].pressed=true')
 page.wait_for_selector('#start',state='visible',timeout=30000)
 page.evaluate('testPad.buttons[9].pressed=false');page.wait_for_timeout(700)
 page.evaluate('testPad.buttons[9].pressed=true');page.wait_for_selector('#start',state='hidden',timeout=30000)
 page.evaluate('testPad.buttons[9].pressed=false');page.wait_for_timeout(500)
 old=page.locator('#camera').inner_text()
 page.evaluate('testPad.buttons[3].pressed=true')
 page.wait_for_function('(old)=>document.getElementById("camera").textContent!==old',arg=old,timeout=30000)
 camera=page.locator('#camera').inner_text();page.wait_for_timeout(900);assert page.locator('#camera').inner_text()==camera
 page.evaluate('testPad.connected=false')
 page.wait_for_selector('#start',state='visible',timeout=30000)
 assert not errors,errors
 print('Qualifying menu, live trigger, pause/resume, camera edge, disconnect safety passed.')
 b.close()
