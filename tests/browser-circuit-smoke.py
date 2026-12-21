import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1440,'height':900});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 page.goto('http://127.0.0.1:8080/',wait_until='domcontentloaded',timeout=90000)
 page.wait_for_selector('#scene[data-models="ready"][data-surface-maps="ready"][data-environment-map="ready"]',state='attached',timeout=90000)
 page.select_option('#layout','alder');page.select_option('#quality','balanced');page.click('#begin');page.wait_for_timeout(1500)
 page.wait_for_selector('#scene[data-foliage="ready"][data-sky-photo="ready"]',timeout=90000,state='attached')
 assert int(page.locator('#scene').get_attribute('data-scenery-count'))>300
 page.screenshot(path='lean-alder.png')
 page.keyboard.down('w');page.wait_for_timeout(2400);page.keyboard.up('w');assert int(page.locator('#speed').inner_text())>0
 page.click('#menu');page.select_option('#layout','skid');page.select_option('#quality','performance');page.click('#begin');page.wait_for_timeout(500)
 assert page.locator('#courseName').inner_text()=='Skidpad';assert int(page.locator('#scene').get_attribute('data-scenery-count'))>40
 print('Circuit errors:',errors);assert not errors;b.close()
