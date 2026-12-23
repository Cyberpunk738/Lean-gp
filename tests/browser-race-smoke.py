import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1280,'height':800})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8080/',wait_until='networkidle')
 page.wait_for_selector('#scene[data-models="ready"]',state='attached',timeout=90000)
 page.select_option('#quality','performance');page.select_option('#mode','race'); assert page.locator('#layout').input_value()=='alder';page.select_option('#difficulty','easy');page.click('#begin')
 page.wait_for_timeout(8500)
 assert page.locator('#scene').get_attribute('data-model-opponents')=='7'
 assert page.locator('#raceHud').is_visible(); assert page.locator('.rank-row').count()==8
 page.keyboard.down('w');page.wait_for_timeout(3500);page.keyboard.up('w')
 print('race speed',page.locator('#speed').inner_text(),'rank',page.locator('#racePosition').inner_text(),'errors',errors)
 assert int(page.locator('#speed').inner_text())>0
 page.screenshot(path='lean-race.png')
 page.keyboard.press('r');page.wait_for_timeout(300);assert '+3s' in page.locator('#penalty').inner_text()
 page.keyboard.press('Escape');page.select_option('#mode','time');page.click('#begin');page.wait_for_timeout(500);assert page.locator('#racePosition').inner_text()=='TIME TRIAL'
 page.keyboard.press('Escape');page.select_option('#mode','practice');page.select_option('#layout','straight');page.click('#begin');assert not page.locator('#raceHud').is_visible()
 assert not errors
 b.close()
