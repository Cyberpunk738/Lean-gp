import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1280,'height':800});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8080/',wait_until='domcontentloaded',timeout=90000)
 page.wait_for_selector('#scene[data-models="ready"]',state='attached',timeout=90000)
 page.select_option('#quality','performance');page.select_option('#layout','straight');page.click('#begin')
 page.wait_for_selector('#scene[data-audio="running"][data-flyby="true"][data-audio-layers="10"]',state='attached',timeout=90000)
 page.keyboard.down('w');page.wait_for_timeout(1600);page.keyboard.up('w');assert int(page.locator('#speed').inner_text())>0
 page.click('#audio');assert page.locator('#audio').inner_text()=='SOUND OFF'
 page.click('#audio');assert page.locator('#audio').inner_text()=='SOUND ON'
 page.keyboard.press('Escape');assert page.locator('#start').is_visible()
 print('Audio running, recording decoded, mute toggle works. Errors:',errors);assert not errors;b.close()
