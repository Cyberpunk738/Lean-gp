import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=browser.new_page(viewport={'width':1440,'height':900})
  errors=[]; page.on('pageerror',lambda e: errors.append(str(e))); page.on('console',lambda m: print('CONSOLE',m.type,m.text[:200]) if m.type=='error' else None)
  page.goto('http://127.0.0.1:8080/',wait_until='networkidle',timeout=90000)
  page.wait_for_timeout(2000)
  page.screenshot(path='lean-menu.png')
  page.select_option('#layout','straight');page.click('#begin')
  page.wait_for_timeout(1500)
  page.keyboard.down('w');page.wait_for_timeout(4000);page.keyboard.up('w')
  print('Speed/gear',page.locator('#speed').inner_text(),page.locator('#gear').inner_text(), 'zero',page.locator('#zero').inner_text())
  page.screenshot(path='lean-running.png')
  assert int(page.locator('#speed').inner_text())>0
  page.keyboard.press('r');page.wait_for_timeout(300);assert int(page.locator('#speed').inner_text())==0
  page.click('#menu');page.select_option('#layout','skid');page.click('#begin');assert page.locator('#courseName').inner_text()=='Skidpad'
  page.click('#camera');page.click('#auto');assert page.locator('#trans').inner_text()=='MANUAL'
  page.keyboard.press('e');page.wait_for_timeout(300);assert page.locator('#gear').inner_text()=='2'
  page.keyboard.press('Escape');assert page.locator('#start').is_visible()
  print('PAGE ERRORS',errors);assert not errors
  browser.close()
