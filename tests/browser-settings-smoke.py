import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1280,'height':720});errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
 page.goto('http://127.0.0.1:8080/',wait_until='networkidle');page.select_option('#quality','performance');page.select_option('#mode','race');page.select_option('#layout','alder');page.select_option('#laps','5');assert page.locator('#previewName').inner_text()=='Alder Park Circuit';assert page.locator('#previewLength').inner_text().endswith('km');page.screenshot(path='lean-setup.png');page.click('#begin');page.wait_for_timeout(4800)
 assert page.locator('#courseName').inner_text()=='Alder Park Circuit'
 assert page.locator('.rank-row').count()==8;assert '/ 5' in page.locator('#lapDisplay').inner_text();assert page.locator('#metricsPanel').is_hidden();page.click('#telemetry');assert page.locator('#metricsPanel').is_visible();page.click('#telemetry')
 page.keyboard.down('w');page.wait_for_timeout(3000);page.keyboard.up('w');page.keyboard.press('Escape')
 page.wait_for_timeout(500);speed=page.locator('#speed').text_content();assert int(speed)>0
 assert page.locator('#resume').is_visible();page.wait_for_timeout(1000);assert page.locator('#speed').text_content()==speed
 page.click('#resume');page.wait_for_timeout(1000);assert not page.locator('#start').is_visible()
 page.click('#audio');assert page.locator('#audio').inner_text()=='SOUND OFF'
 page.keyboard.press('Escape');page.reload(wait_until='networkidle');assert page.locator('#quality').input_value()=='performance'
 print('Settings and pause test passed, errors:',errs);assert not errs
 b.close()
