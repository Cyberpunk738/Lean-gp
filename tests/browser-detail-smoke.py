import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1100,'height':700});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 page.goto('http://127.0.0.1:8080/',wait_until='domcontentloaded',timeout=90000)
 page.wait_for_selector('#scene[data-models="ready"]',state='attached',timeout=90000)
 page.select_option('#mode','race');page.select_option('#layout','alder');page.select_option('#quality','quality');page.click('#begin')
 page.wait_for_function("document.querySelector('#scene').dataset.detailedOpponent!=='none'&&document.querySelector('#scene').dataset.modelOpponents==='7'",timeout=90000)
 print('Detailed opponent',page.locator('#scene').get_attribute('data-detailed-opponent'),flush=True)
 page.click('#menu');page.select_option('#quality','performance');page.click('#resume')
 page.wait_for_function("document.querySelector('#scene').dataset.detailedOpponent==='none'",timeout=90000)
 assert 'kg' in page.locator('#fuel').inner_text();assert '°C' in page.locator('#tyreTemp').inner_text()
 page.click('#camera');page.wait_for_timeout(300);page.screenshot(path='lean-onboard.png',timeout=60000)
 print('Detailed LOD, condition HUD and camera errors:',errors);assert not errors;b.close()
