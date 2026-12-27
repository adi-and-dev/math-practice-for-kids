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
 let server;
 if(!remote){
  server=http.createServer((req,res)=>{
   const u=new URL(req.url,'http://localhost');
   if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<!doctype html><title>Test origin</title>');}
   if(u.pathname==='/sibling/test.txt'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('network sibling');}
   const f=u.pathname===prefix?'index.html':u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
   if(!f||f.includes('/')||!fs.existsSync(path.join(site,f))||!fs.statSync(path.join(site,f)).isFile()){res.writeHead(404);return res.end('not found');}
   res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(fs.readFileSync(path.join(site,f)));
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
  const cacheState=await pg.evaluate(async()=>{const keys=await caches.keys();const scope=(await navigator.serviceWorker.getRegistration()).scope;const name='math-club::'+encodeURIComponent(scope)+'::1.3.0';const c=await caches.open(name);return{keys,scope,assets:(await c.keys()).map(r=>r.url)};});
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
  const fit=async()=>{const problems=await pg.evaluate(()=>{const b=document.querySelector('main').getBoundingClientRect();return [...document.querySelectorAll('main, main section, main button,main select,main .field,main .table-list,main .feedback,main .actions')].filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect();return r.bottom>b.bottom+1||r.top<b.top-1||r.right>innerWidth+1||r.left< -1||e.scrollHeight>e.clientHeight+3||e.scrollWidth>e.clientWidth+3;}).map(e=>e.className);});check(problems.length===0,'screen overflow: '+problems.join(', '));};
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
  check((await pg.evaluate(()=>window.__csp)).length===0,'no normal-use CSP violations');
  check(errors.length===0,'runtime errors '+errors.join(';'));
  check(external.length===0,'unexpected requests '+external.join(','));
  await context.setOffline(true);await pg.close();const offline=await context.newPage();await offline.goto(url);check((await offline.locator('h1').innerText())==='Hi, Maths Star!','cold offline relaunch with saved profile');await offline.locator('[data-action=start]').click();check(await offline.locator('.answer').count()===4,'offline quiz');check((await offline.locator('#profile-avatar').getAttribute('src'))==='./avatar-girl.svg','offline avatar');await offline.locator('[data-nav=tables]').click();await offline.locator('#leave').click();check(await offline.locator('.fact-row').count()===10,'offline tables');
  console.log(JSON.stringify({checks,assets:cacheState.assets.length,installabilityErrors:install.installabilityErrors,errors,status:'PASS',target:remote?'HTTPS deployment':'local Pages subpath'}));
 }finally{await context.close();await browser.close();if(server)server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
