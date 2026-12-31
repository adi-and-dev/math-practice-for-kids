'use strict';
const {chromium}=require('playwright');
const {strict:assert}=require('node:assert');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const site=path.join(__dirname,'../site');
const prefix='/math-practice-for-kids/';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{
 let launch={headless:true,args:['--no-sandbox']};
 if(process.env.CHROME_PACKAGE){const c=(await import(process.env.CHROME_PACKAGE)).default;launch={...launch,executablePath:await c.executablePath(),args:[...c.args,'--no-sandbox']};}
 else if(process.env.CHROME_PATH)launch.executablePath=process.env.CHROME_PATH;
 const browser=await chromium.launch(launch);
 const remote=process.env.TEST_URL;
 let server, simulateUpdate=false;
 if(!remote){
  server=http.createServer((req,res)=>{
   const u=new URL(req.url,'http://localhost');
   if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<!doctype html><title>Test origin</title>');}
   if(u.pathname==='/sibling/test.txt'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('network sibling');}
   const f=u.pathname===prefix?'index.html':u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
   if(!f||f.includes('/')||!fs.existsSync(path.join(site,f))||!fs.statSync(path.join(site,f)).isFile()){res.writeHead(404);return res.end('not found');}
   res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(f==='sw.js'&&simulateUpdate?fs.readFileSync(path.join(site,f),'utf8').replace('1.5.1','1.5.2-test'):fs.readFileSync(path.join(site,f)));
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 }
 const url=remote||'http://127.0.0.1:'+server.address().port+prefix;
 const origin=new URL(url).origin;
 const context=await browser.newContext({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
 const errors=[],violations=[],external=[];let checks=0;
 const check=(condition,label)=>{assert(condition,label);checks++;};
 await context.addInitScript(()=>{window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective));});
 context.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url());});
 const pg=await context.newPage();pg.on('pageerror',e=>errors.push(e.message));
 try{
  if(!remote){
   await pg.goto(origin+'/');
   await pg.evaluate(async()=>{const c=await caches.open('math-club-other-app');await c.put('/sibling/test.txt',new Response('stale sibling'));});
  }
  await pg.goto(url+'?q=%3Cscript%3Ealert(1)%3C/script%3E#%3Cimg%3E');
  await pg.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  await pg.waitForFunction(()=>document.querySelector('#offline-status').textContent.includes('Offline ready'));
  check((await pg.locator('#offline-status').innerText()).includes('v1.5.1'),'visible release version');
  check((await pg.locator('h1').innerText())==='Hi, maths star!','public greeting, untrusted URL inert');
  check(await pg.locator('#profile-dialog').isVisible(),'first-launch profile');
  await pg.locator('#profile-name').fill('Maths Star');await pg.locator('[data-avatar=girl]').click();await pg.locator('#profile-save').click();
  check((await pg.locator('#home-greeting').innerText())==='Hi, Maths Star!','profile greeting');
  check((await pg.locator('#profile-avatar').getAttribute('src'))==='./avatar-girl.svg','avatar selected');
  await pg.reload();check(!(await pg.locator('#profile-dialog').isVisible()),'profile persisted');
  check((await pg.locator('#home-greeting').innerText())==='Hi, Maths Star!','nickname restored');
  await pg.locator('#profile-open').click();await pg.locator('#profile-name').fill('<img onerror=alert(1)>');await pg.locator('#profile-save').click();
  check(await pg.locator('#home-greeting img').count()===0,'nickname rendered as text, not HTML');
  check(!(await pg.locator('#home-greeting').innerText()).includes('<'),'disallowed nickname characters removed');
  await pg.locator('#profile-open').click();await pg.locator('#profile-clear').click();check((await pg.locator('#home-greeting').innerText())==='Hi, maths star!','remove profile restores default');
  await pg.locator('#profile-open').click();await pg.locator('#profile-name').fill('Maths Star');await pg.locator('[data-avatar=girl]').click();await pg.locator('#profile-save').click();
  const cacheState=await pg.evaluate(async()=>{const keys=await caches.keys();const scope=(await navigator.serviceWorker.getRegistration()).scope;const name='math-club::'+encodeURIComponent(scope)+'::1.5.1';const c=await caches.open(name);return{keys,scope,assets:(await c.keys()).map(r=>r.url)};});
  check(cacheState.scope===url,'project path service worker scope');
  check(cacheState.assets.length===10&&cacheState.assets.every(r=>r.startsWith(url)),'exact ten scoped assets');
  if(!remote){
   check(cacheState.keys.includes('math-club-other-app'),'sibling cache preserved');
   check(await pg.evaluate(()=>fetch('/sibling/test.txt').then(r=>r.text()))==='network sibling','sibling network not intercepted');
   const unknown=await context.newPage();const response=await unknown.goto(url+'unknown');check(response.status()===404,'unknown navigation 404');await unknown.close();
  }
  const devtools=await context.newCDPSession(pg);
  const manifest=await devtools.send('Page.getAppManifest');check(!manifest.errors.some(e=>e.critical),'valid PWA manifest');
  const install=await devtools.send('Page.getInstallabilityErrors');check(install.installabilityErrors.length===0,JSON.stringify(install.installabilityErrors));
  check((await pg.evaluate(()=>window.__csp)).length===0,'no CSP violations normal use');
  // Controlled injection probe: policy must actually block inline JS.
  await pg.evaluate(()=>{const s=document.createElement('script');s.textContent='window.__unsafeRan=true';document.body.append(s);});
  check(!(await pg.evaluate(()=>window.__unsafeRan===true)),'inline script blocked');
  await pg.waitForFunction(()=>window.__csp.some(v=>v.startsWith('script-src')));
  await pg.evaluate(()=>window.__csp=[]);
  const fit=async()=>{const problems=await pg.evaluate(()=>{const b=document.querySelector('main').getBoundingClientRect();return [...document.querySelectorAll('main, main section, main button,main input,main form,main select,main .field,main .table-list,main .feedback,main .actions')].filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect();return r.bottom>b.bottom+1||r.top<b.top-1||r.right>innerWidth+1||r.left< -1||e.scrollHeight>e.clientHeight+3||e.scrollWidth>e.clientWidth+3;}).map(e=>e.className);});check(problems.length===0,'screen overflow: '+problems.join(', '));};
  const click=s=>pg.locator(s).click();
  for(const [w,h] of [[320,480],[360,568],[390,650],[360,800],[390,844],[768,1024],[640,360],[844,390]]){
   await pg.setViewportSize({width:w,height:h});await click('[data-nav=home]');await click('[data-op=multiplication]');await pg.selectOption('#table-choice','12');await click('[data-count="5"]');await fit();
   await click('[data-action=start]');await fit();
   for(let i=0;i<5;i++){
    const [a,,b]=(await pg.locator('.equation').innerText()).split(' '),v=+a*+b;
    if(i===0)await pg.locator('.answer').evaluateAll((els,n)=>els.find(e=>Number(e.dataset.answer)!==n).click(),v);
    else await click('[data-answer="'+v+'"]');
    check(await pg.locator('.answer.correct').count()===1,'correct marked');check(await pg.locator('.answer:disabled').count()===4,'locked');await fit();await click('[data-action=next]');
   }
   check(await pg.locator('.result-score').innerText()==='4 / 5','score');await fit();
   await click('[data-action=review]');await fit();await click('[data-nav=tables]');await fit();check(await pg.locator('.fact-row').count()===10,'times table facts');
   await click('[data-nav=exit]');await fit();
  }
  await pg.setViewportSize({width:320,height:480});await click('[data-nav=home]');
  check(await pg.locator('[data-answer-mode=choices]').getAttribute('aria-pressed')==='true','choices default');
  const typedValue=async()=>{
   const [a,op,b]=(await pg.locator('.equation').innerText()).split(' ');
   return op==='+'?+a+ +b:op==='−'?+a- +b:op==='×'?+a*+b:+a/ +b;
  };
  await click('[data-answer-mode=typed]');await fit();
  for(const [w,h,op] of [[320,480,'multiplication'],[360,568,'addition'],[390,650,'subtraction'],[360,800,'division'],[390,844,'multiplication'],[768,1024,'division'],[640,360,'multiplication'],[844,390,'addition']]){
   await pg.setViewportSize({width:w,height:h});await click('[data-nav=home]');await click('[data-op='+op+']');await fit();await click('[data-action=start]');await fit();
   check(await pg.locator('.answer').count()===0,'no answer options in typed mode');
   check(await pg.locator('#typed-answer').getAttribute('inputmode')==='numeric','numeric keyboard');

   if(w===390&&h===844){
    // Simulate Android's resized layout viewport, and Safari's visual-only resize/pan.
    await pg.locator('#typed-answer').focus();await pg.setViewportSize({width:390,height:340});
    await pg.waitForFunction(()=>document.documentElement.classList.contains('answer-keyboard'));
    const visible=async(top,bottom)=>pg.evaluate(([top,bottom,q])=>['.top','.quiz-meta',q,'#answer-form input','#answer-form button'].every(s=>Array.from(document.querySelectorAll(s)).every(e=>{const r=e.getBoundingClientRect();return r.top>=top-1&&r.bottom<=bottom+1&&r.height>0;})),[top,bottom,'.equation']);
    check(await visible(0,340),'question, header and submit remain above resized keyboard');
    await pg.setViewportSize({width:390,height:844});
    await pg.evaluate(()=>{const v=window.visualViewport;Object.defineProperty(v,'height',{configurable:true,value:340});Object.defineProperty(v,'offsetTop',{configurable:true,value:160});v.dispatchEvent(new Event('resize'));v.dispatchEvent(new Event('scroll'));});
    await pg.waitForFunction(()=>document.querySelector('.shell').getBoundingClientRect().top===160);
    check(await visible(160,500),'question, header and submit remain in panned visual viewport');
    await pg.evaluate(()=>{const v=window.visualViewport;delete v.height;delete v.offsetTop;v.dispatchEvent(new Event('resize'));document.activeElement.blur();});
    await pg.waitForFunction(()=>!document.documentElement.classList.contains('answer-keyboard'));
    check(await pg.locator('.footer').isVisible(),'normal layout restores after keyboard');
   }
   await click('#answer-form button');check(await pg.locator('#typed-answer').getAttribute('aria-invalid')==='true','empty input rejected');await fit();
   await pg.locator('#typed-answer').fill('abc');await click('#answer-form button');check((await pg.locator('#answer-error').innerText()).includes('whole number'),'non-number rejected');
   check((await pg.locator('.score').innerText())==='Score: 0','invalid input does not score');
   await pg.locator('#typed-answer').fill('999999');await click('#answer-form button');
   check((await pg.locator('#feedback').innerText()).includes('The answer is '+await typedValue()),'wrong typed answer explained');
   check(await pg.locator('#typed-answer').isDisabled(),'submitted input locked');await fit();await click('[data-action=next]');
   for(let i=1;i<5;i++){
    check(await pg.locator('#typed-answer').inputValue()==='','next input cleared');
    await pg.locator('#typed-answer').fill(String(await typedValue()));await pg.locator('#typed-answer').press('Enter');
    check((await pg.locator('#feedback').innerText()).includes('Brilliant'),'correct typed answer scored');await fit();await click('[data-action=next]');
   }
   check(await pg.locator('.result-score').innerText()==='4 / 5','typed result score');
   await click('[data-action=review]');check((await pg.locator('.incorrect').innerText())==='Your answer: 999999','typed answer in mistake review');
   await click('[data-action=retry]');check(await pg.locator('#typed-answer').count()===1,'retry preserves typed mode');
   check(await pg.locator('#quiz-timer').count()===0,'typed mistake practice untimed');await pg.locator('#typed-answer').fill(String(await typedValue()));await click('#answer-form button');await click('[data-action=next]');
   await click('[data-action=again]');check(await pg.locator('#typed-answer').count()===1,'play again preserves typed mode');await click('[data-nav=home]');await click('#leave');
  }
  await pg.setViewportSize({width:320,height:480});await click('[data-op=multiplication]');await click('[data-answer-mode=choices]');await fit();
  await click('#install-info');check(await pg.locator('#install-dialog').isVisible(),'installation guide opens');
  for(const platform of ['android','ios']){await click('[data-platform='+platform+']');check(await pg.locator('#install-steps li').count()===3,'three visual steps '+platform);check(await pg.locator('#install-dialog').evaluate(e=>e.scrollHeight<=e.clientHeight+2),'guide fits viewport');}
  await pg.setViewportSize({width:640,height:360});check(await pg.locator('#install-dialog').evaluate(e=>e.scrollHeight<=e.clientHeight+2),'guide fits landscape');await click('#install-dismiss');await pg.setViewportSize({width:320,height:480});await pg.clock.install();
  await click('[data-level=medium]');check((await pg.locator('.timer-option').innerText()).includes('30s'),'medium timer preview');await fit();await click('[data-action=start]');check((await pg.locator('#quiz-timer').innerText())==='30s','medium starts at 30');await fit();
  await pg.clock.fastForward(2000);check((await pg.locator('#quiz-timer').innerText())==='28s','timer counts down');
  await click('[data-nav=home]');await pg.clock.fastForward(40000);check(await pg.locator('.answer:disabled').count()===0,'leave dialog pauses countdown');await click('#stay');await pg.clock.runFor(150);
  await pg.clock.fastForward(29000);check((await pg.locator('#feedback').innerText()).includes('Time’s up!'),'medium timeout feedback');check(await pg.locator('.answer.correct').count()===1,'timeout shows correct answer');check(await pg.locator('.answer:disabled').count()===4,'timeout locks answers');check((await pg.locator('.score').innerText())==='Score: 0','timeout no point');
  await click('[data-action=next]');check((await pg.locator('#quiz-timer').innerText())==='30s','next question resets timer');
  await click('[data-nav=home]');await click('#leave');await click('[data-level=challenge]');await click('[data-action=start]');check((await pg.locator('#quiz-timer').innerText())==='10s','challenge starts at 10');await pg.clock.fastForward(11000);check((await pg.locator('#feedback').innerText()).includes('Time’s up!'),'challenge expires');await fit();
  for(let i=1;i<5;i++){await click('[data-action=next]');await pg.clock.fastForward(11000);}
  await click('[data-action=next]');check((await pg.locator('.result-score').innerText())==='0 / 5','timeouts count in score');await click('[data-action=review]');check((await pg.locator('.incorrect').innerText())==='Time ran out','review timeout');await click('[data-action=retry]');check(await pg.locator('#quiz-timer').count()===0,'mistake practice untimed');await click('[data-nav=home]');await click('#leave');
  await click('[data-answer-mode=typed]');await click('[data-action=start]');await pg.locator('#typed-answer').fill('5');await pg.clock.fastForward(11000);
  check((await pg.locator('#feedback').innerText()).includes('Time’s up!'),'typed timeout feedback');
  check(await pg.locator('#typed-answer').isDisabled(),'typed timeout locks input');check((await pg.locator('.score').innerText())==='Score: 0','typed timeout does not score');
  await click('[data-nav=home]');await click('#leave');await click('[data-answer-mode=choices]');
  await click('[data-action=toggle-timer]');await click('[data-action=start]');check(await pg.locator('#quiz-timer').count()===0,'timer opt out');await pg.clock.fastForward(40000);check(await pg.locator('.answer:disabled').count()===0,'untimed answers remain active');
  if(!remote){
   simulateUpdate=true;await pg.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
   await pg.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting);
   check(await pg.locator('.answer').count()===4,'update waits during quiz');check(await pg.locator('.answer:disabled').count()===0,'quiz preserved during update');
   await click('[data-nav=home]');await click('#leave');await pg.waitForFunction(async()=> (await caches.keys()).some(k=>k.endsWith('1.5.2-test'))&&!(await caches.keys()).some(k=>k.endsWith('::1.5.1')));
   await pg.waitForFunction(()=>document.querySelector('#home-greeting')?.textContent==='Hi, Maths Star!');
   check(await pg.locator('#profile-avatar').getAttribute('src')==='./avatar-girl.svg','auto update preserves profile');
   check(await pg.evaluate(async()=> (await caches.keys()).includes('math-club-other-app')),'update preserves sibling cache');
  }else{await click('[data-nav=home]');await click('#leave');}
  check((await pg.evaluate(()=>window.__csp)).length===0,'no normal-use CSP violations');
  check(errors.length===0,'runtime errors '+errors.join(';'));
  check(external.length===0,'unexpected requests '+external.join(','));
  await context.setOffline(true);await pg.close();const offline=await context.newPage();await offline.goto(url);check((await offline.locator('h1').innerText())==='Hi, Maths Star!','cold offline relaunch with saved profile');await offline.locator('[data-action=start]').click();check(await offline.locator('.answer').count()===4,'offline quiz');check((await offline.locator('#profile-avatar').getAttribute('src'))==='./avatar-girl.svg','offline avatar');await offline.locator('[data-nav=tables]').click();await offline.locator('#leave').click();check(await offline.locator('.fact-row').count()===10,'offline tables');
  await offline.locator('[data-nav=home]').click();await offline.locator('[data-answer-mode=typed]').click();await offline.locator('[data-action=start]').click();check(await offline.locator('#typed-answer').count()===1,'offline typed quiz');
  const [a,,b]=(await offline.locator('.equation').innerText()).split(' ');await offline.locator('#typed-answer').fill(String(+a*+b));await offline.locator('#answer-form button').click();check((await offline.locator('#feedback').innerText()).includes('Brilliant'),'offline typed scoring');
  console.log(JSON.stringify({checks,assets:cacheState.assets.length,installabilityErrors:install.installabilityErrors,errors,status:'PASS',target:remote?'HTTPS deployment':'local Pages subpath'}));
 }finally{await context.close();await browser.close();if(server)server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
