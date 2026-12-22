"""Run against Vite dev server; browser-only instrumentation fast-forwards real solo physics."""
import os
from playwright.sync_api import sync_playwright
base=os.environ.get('LEAN_DEV_URL','http://127.0.0.1:5173')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1280,'height':800})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def instrument(route):
  res=route.fetch()
  route.fulfill(response=res,body=res.text()+"""
import { aiInput as testAI } from '/src/race.js';
window.completeQualifyingForTest=()=>{
 for(let i=0;i<120*240 && race.phase!=='finished';i++)stepRace(race,testAI(race,race.player),1/120);
 if(race.phase!=='finished')throw Error('Qualifying simulation timed out');
 tick(1/120);hud();
 return {grid:[...weekend.grid],best:race.player.bestLap};
};
""")
 page.route('**/src/main.js*',instrument)
 page.goto(base+'/',wait_until='networkidle')
 page.select_option('#quality','performance');page.select_option('#mode','qualifying');page.select_option('#layout','skid');page.select_option('#difficulty','easy');page.select_option('#laps','5')
 page.click('#begin')
 outcome=page.evaluate('completeQualifyingForTest()')
 assert outcome['best']>0
 assert page.locator('#results').is_visible()
 assert page.locator('#qualifyingResults .rank-row').count()==8
 assert page.locator('#qualifyingResults .player').inner_text().startswith(str(outcome['grid'].index(0)+1))
 page.screenshot(path='lean-qualifying.png')
 page.click('#startRace')
 assert page.locator('#sessionHeading').inner_text()=='QUICK RACE'
 assert page.locator('#results').is_hidden()
 assert page.locator('#standings .rank-row').count()==8
 assert '/ 5' in page.locator('#lapDisplay').inner_text()
 assert not errors,errors
 print('Actual qualifying physics completes, classification renders, race starts in configured grid and distance.')
 b.close()
