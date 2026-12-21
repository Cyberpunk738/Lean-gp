from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1000,'height':650});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8090/tools/inspect-alder.html?static=1',wait_until='domcontentloaded',timeout=90000)
 page.wait_for_selector('#scene[data-models="ready"][data-contact-chains="4"]',state='attached',timeout=90000)
 for name,lean,controls in [('neutral',0,{'speed':0,'throttle':0}),('tuck',0,{'speed':75,'throttle':1,'frontTravel':.015,'rearTravel':.06}),('corner',.93,{'speed':28,'throttle':.25,'steeringAngle':.035}),('brake',-.5,{'speed':35,'throttle':0,'brake':1,'frontTravel':.08,'rearTravel':.012})]:
  page.evaluate('(x)=>inspectAt(.33,x.lean,"performance",x.controls)',{'lean':lean,'controls':controls})
  data=page.evaluate('inspectBike()');print(name, data, flush=True)
  assert float(data['contactError'])<.055,data
 print('errors',errors);assert not errors;b.close()
