import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1440,'height':900});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:print(m.type,m.text[:500]) if m.type in ('warning','error') else None)
 page.goto('http://127.0.0.1:8080/',wait_until='domcontentloaded',timeout=90000)
 page.wait_for_selector('#scene[data-models="ready"]',timeout=90000,state='attached');assert int(page.locator('#scene').get_attribute('data-pose-tracks'))>10;page.select_option('#quality','performance');page.select_option('#layout','straight');page.click('#begin');page.wait_for_timeout(1500);page.screenshot(path='lean-models.png')
 page.keyboard.down('w');page.wait_for_timeout(4500);page.keyboard.down('d');page.wait_for_timeout(1300);page.keyboard.up('d');page.keyboard.up('w');assert float(page.locator('#scene').get_attribute('data-rider-lean'))>.15;page.screenshot(path='lean-corner.png');print('SPEED',page.locator('#speed').inner_text());assert int(page.locator('#speed').inner_text())>0
 page.keyboard.down('s');page.wait_for_timeout(1400);page.keyboard.up('s');assert float(page.locator('#scene').get_attribute('data-rider-stance'))>.1;page.screenshot(path='lean-brake.png');
 print('errors',errors);assert not errors;b.close()
