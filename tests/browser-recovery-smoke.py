"""Vite dev integration test: inject crash test fixture into the real game module."""
import os
from playwright.sync_api import sync_playwright
base=os.environ.get('LEAN_DEV_URL','http://127.0.0.1:5173')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1366,'height':640});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def instrument(route):
  res=route.fetch();route.fulfill(response=res,body=res.text()+"""
window.fixturePhases=[];
new MutationObserver(()=>{const phase=document.getElementById('scene').dataset.remount;
 if(phase&&window.fixturePhases.at(-1)!==phase)window.fixturePhases.push(phase);
}).observe(document.getElementById('scene'),{attributes:true,attributeFilter:['data-remount']});
window.fixtureCrash=()=>{
 window.fixturePhases.length=0;
 Object.assign(bike,routePointForTest(makeRoute(course),674,12),{crashed:true,crashKind:'low-side',crashSpeed:25,crashYaw:0,speed:0,lean:1.49,gear:4,remount:0,fuel:11,distance:674,slideTime:5});
 recoveryElapsed=0;recoveryRequested=false;render.update(bike,0,true);hud();
};
window.fixtureHighSide=()=>{
 window.fixturePhases.length=0;
 Object.assign(bike,routePointForTest(makeRoute(course),674,0),{crashed:false,speed:14,lean:.8,gear:3,fuel:11,distance:674});
 beginCrashForTest(bike,'high-side',-1);
 recoveryElapsed=0;recoveryRequested=false;render.update(bike,0,true);hud();
};
window.fixtureState=()=>({crashed:bike.crashed,gear:bike.gear,speed:bike.speed,fuel:bike.fuel,along:nearest(course,bike.x,bike.z).along,penalty:race?.player.penalty,remount:bike.remount});
import {beginCrash as beginCrashForTest} from '/src/crash-dynamics.js';
import {routePoint as routePointForTest} from '/src/race.js';
""")
 page.route('**/src/main.js*',instrument)
 page.goto(base+'/',wait_until='networkidle')
 page.wait_for_selector('#scene[data-models="ready"]',state='attached',timeout=90000)
 page.select_option('#quality','performance');page.select_option('#layout','alder');page.click('#begin')
 assert page.locator('.map').is_visible()
 page.evaluate('fixtureCrash()')
 assert page.locator('#reset').inner_text()=='RECOVER'
 page.screenshot(path='lean-crash-recovery.png')
 page.wait_for_function('!fixtureState().crashed',timeout=90000)
 phases=page.evaluate('fixturePhases')
 assert all(phase in phases for phase in ['Getting up','Lifting motorcycle','Mounting motorcycle','Settling into saddle','riding']),phases
 print('Recorded remount stages:',phases,flush=True)
 page.screenshot(path='lean-rider-recovered.png')
 state=page.evaluate('fixtureState()');assert state['gear']==1 and abs(state['along']-674)<5 and state['fuel']>10
 page.keyboard.down('w');page.wait_for_function('fixtureState().speed>2',timeout=45000);page.keyboard.up('w')
 page.evaluate('fixtureCrash()');page.keyboard.press('r');page.wait_for_function('!fixtureState().crashed',timeout=90000)
 page.evaluate('fixtureCrash()');page.click('#reset');page.wait_for_function('!fixtureState().crashed',timeout=90000)
 assert page.locator('.map').is_visible()
 page.evaluate('fixtureHighSide()')
 assert page.locator('#scene').get_attribute('data-crash-kind')=='high-side'
 page.wait_for_function('fixtureState().speed<.5',timeout=90000)
 page.keyboard.press('r');page.wait_for_function('!fixtureState().crashed',timeout=90000)
 assert page.evaluate('fixtureState().gear')==1
 assert 'Lifting motorcycle' in page.evaluate('fixturePhases')
 page.keyboard.press('Escape');page.select_option('#mode','race');page.click('#begin')
 assert page.locator('.map').is_visible();page.wait_for_selector('#countdown',state='hidden',timeout=120000)
 page.evaluate('fixtureCrash()');page.keyboard.press('r');page.wait_for_function('!fixtureState().crashed',timeout=90000)
 assert page.evaluate('fixtureState().penalty')>=3
 for height in [540,640,768]:
  page.set_viewport_size({'width':1366,'height':height});assert page.locator('.map').is_visible()
 page.screenshot(path='lean-race-minimap.png')
 assert not errors,errors
 print('Laptop minimap, automatic crash recovery, R recovery, button recovery, throttle after recovery and race recovery and high-side recovery passed.')
 b.close()
