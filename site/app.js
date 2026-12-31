(() => {
'use strict';
const $=s=>document.querySelector(s), main=$('#main'), live=$('#offline-status');
const version='v1.5.1';
function status(message){live.textContent=version+' · '+message;}
const labels={addition:'Addition',subtraction:'Subtraction',multiplication:'Multiplication',division:'Division'};
const levelLabels={easy:'Easy',medium:'Medium',challenge:'Challenge'};
const config={op:'multiplication',level:'easy',count:10,table:'mixed',timed:true,answerMode:'choices'};
let profile=MathProfile.load(), draftAvatar='boy';
let timerId=null,deadline=0,remaining=0,updateRegistration=null,reloadPending=false;
const limits={easy:0,medium:30,challenge:10};
let screen='home',tableN=1,session=null,pending=null,installPrompt=null,reviewIndex=0,appInstalled=false;
const html=(s)=>{main.innerHTML=s;queueAnswerViewport();};
function displayProfile(){const name=profile?.nickname;const greeting=$('#home-greeting');if(greeting)greeting.textContent=name?'Hi, '+name+'!':'Hi, maths star!';$('#profile-avatar').src=profile?.avatar==='girl'?'./avatar-girl.svg':'./avatar-boy.svg';}
const focus=()=>{main.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});};
// Chrome can resize the layout viewport; Safari and older browsers may only
// resize/pan the visual viewport. Keep the quiz shell inside the visible area.
const viewport=window.visualViewport, root=document.documentElement;
function syncAnswerViewport(){
 const field=document.activeElement;
 // A submit button must not move on pointer-down before the click fires.
 const editing=screen==='quiz'&&field?.closest('#answer-form')&&!field.disabled&&(field.matches('input')||root.classList.contains('answer-keyboard'));
 const h=viewport?.height||window.innerHeight;
 const compact=!!editing&&(!viewport||Math.abs(viewport.scale-1)<.02)&&h<=600;
 const entering=compact&&!root.classList.contains('answer-keyboard');
 root.classList.toggle('answer-keyboard',compact);
 if(entering)main.scrollTop=0;
 if(compact){
  root.style.setProperty('--keyboard-height',Math.floor(h)+'px');
  root.style.setProperty('--keyboard-top',Math.max(0,viewport?.offsetTop||0)+'px');
 }else{
  root.style.removeProperty('--keyboard-height');root.style.removeProperty('--keyboard-top');
 }
}
function queueAnswerViewport(){requestAnimationFrame(syncAnswerViewport);}
document.addEventListener('focusin',syncAnswerViewport);
document.addEventListener('focusout',queueAnswerViewport);
window.addEventListener('resize',syncAnswerViewport);
viewport?.addEventListener('resize',syncAnswerViewport);
viewport?.addEventListener('scroll',syncAnswerViewport);
function navState(){for(const el of document.querySelectorAll('[data-nav]')){if(el.dataset.nav===screen)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');}}
function setScreen(s){stopTimer();screen=s;main.dataset.screen=s;navState();if(s==='home')home();if(s==='quiz'){quiz();startTimer();}if(s==='tables')tables();if(s==='result')result();if(s==='review')review();if(s==='exit')exitScreen();focus();maybeUpdate();}
function btn(text,action,cls='primary'){return '<button class="'+cls+'" data-action="'+action+'">'+text+'</button>';}
function tableOptions(current,mixed){return (mixed?'<option value="mixed" '+(current==='mixed'?'selected':'')+'>Mixed tables</option>':'')+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'" '+(String(current)===String(i+1)?'selected':'')+'>Table of '+(i+1)+'</option>').join('');}
function home(){
 html('<section class="hero"><h1 id="home-greeting">Hi, maths star!</h1><p>Ready for a little maths?</p></section>'+
 '<section class="field activity"><h2>Activity</h2><div class="choices">'+MathClub.operations.map(op=>'<button class="operation" data-op="'+op+'" aria-pressed="'+(config.op===op)+'"><span class="symbol" aria-hidden="true">'+MathClub.symbol[op]+'</span><span class="label">'+labels[op]+'</span></button>').join('')+'</div></section>'+
 '<section class="field difficulty"><div class="difficulty-heading"><h2>Difficulty</h2>'+(config.level==='easy'?'<span class="timer-option">No timer</span>':'<button class="timer-option" data-action="toggle-timer" aria-pressed="'+config.timed+'">'+(config.timed?limits[config.level]+'s · Timer on':'Timer off')+'</button>')+'</div><div class="pills">'+MathClub.levels.map(l=>'<button class="pill" data-level="'+l+'" aria-pressed="'+(config.level===l)+'">'+levelLabels[l]+'</button>').join('')+'</div></section>'+
 (config.op==='multiplication'?'<section class="field table-field"><div class="select-wrap"><h2><label for="table-choice">Table</label></h2><select id="table-choice" aria-label="Choose multiplication table">'+tableOptions(config.table,true)+'</select></div></section>':'')+
 '<section class="field number-field"><h2>Questions</h2><div class="pills count">'+[5,10,20,30].map(n=>'<button class="pill" data-count="'+n+'" aria-pressed="'+(config.count===n)+'">'+n+'</button>').join('')+'</div></section>'+
 '<section class="field answer-mode-field"><h2>Answer mode</h2><div class="pills" role="group" aria-label="Answer mode">'+['choices','typed'].map(mode=>'<button class="pill" data-answer-mode="'+mode+'" aria-pressed="'+(config.answerMode===mode)+'">'+(mode==='choices'?'Choose answer':'Type answer')+'</button>').join('')+'</div></section>'+
 '<div class="actions start-actions">'+btn("Let's Start",'start')+'</div>');displayProfile();
}
function start(questions=null,meta=null){
 const q=questions||MathClub.generate(config.op,config.level,config.count,config.table);
 session={questions:q,index:0,answers:[],score:0,meta:meta||{...config},selected:null,practice:!!questions};
 setScreen('quiz');
}
function answerControls(s,q,done,timedOut){
 if(s.meta.answerMode==='typed'){
  const value=done&&!timedOut?String(s.selected):'';
  const state=done&&!timedOut?(s.selected===q.answer?' correct':' wrong'):'';
  return '<form class="typed-answer'+state+'" id="answer-form" novalidate><label for="typed-answer">Your answer</label><div class="typed-row"><input id="typed-answer" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" spellcheck="false" maxlength="6" placeholder="?" value="'+value+'" '+(done?'disabled':'')+' aria-describedby="answer-error"><button type="submit" class="primary" '+(done?'disabled':'')+'>Submit</button></div><p id="answer-error" class="answer-error" role="alert"></p></form>';
 }
 return '<div class="answer-grid" aria-label="Answer choices">'+q.choices.map(n=>{const c=done&&n===q.answer?'correct':done&&n===s.selected?'wrong':'',mark=c==='correct'?'✓':c==='wrong'?'✕':'';return '<button class="answer '+c+'" data-answer="'+n+'" '+(done?'disabled':'')+' aria-label="'+n+(c==='correct'?', correct answer':c==='wrong'?', incorrect answer':'')+'">'+n+(mark?'<span class="mark" aria-hidden="true">'+mark+'</span>':'')+'</button>';}).join('')+'</div>';
}
function quiz(){
 const s=session,q=s.questions[s.index],done=s.selected!==null;
 const correct=done&&s.selected===q.answer, timedOut=s.selected==='timeout', seconds=timerLimit();
 html('<section aria-label="Quiz"><div class="quiz-meta"><span>'+labels[q.op]+' · '+(s.practice?'Mistakes':levelLabels[s.meta.level])+'</span>'+ (seconds?'<span class="timer" id="quiz-timer" role="timer" aria-label="Time remaining">'+(timedOut?'Time up':done?'Done':seconds+'s')+'</span>':'') +'<span class="score" aria-label="Score '+s.score+'">Score: '+s.score+'</span></div>'+
 '<div class="progress-label"><span>Question '+(s.index+1)+' of '+s.questions.length+'</span><span>'+s.answers.length+' answered</span></div><div class="progress" role="progressbar" aria-label="Quiz progress" aria-valuemin="0" aria-valuemax="'+s.questions.length+'" aria-valuenow="'+s.answers.length+'"><progress max="'+s.questions.length+'" value="'+s.answers.length+'" aria-label="Quiz progress"></progress></div>'+
 '<div class="question"><p>Find the answer</p><h1 class="equation">'+q.a+' '+MathClub.symbol[q.op]+' '+q.b+' = ?</h1></div>'+
 answerControls(s,q,done,timedOut)+
 '<div id="feedback" class="feedback '+(done?(correct?'good':'try'):'')+'" role="status" aria-live="polite">'+(done?(correct?'<strong>Brilliant!</strong><p>That’s correct.</p>':'<strong>'+(timedOut?'Time’s up!':'Good try!')+' The answer is '+q.answer+'.</strong><p>'+q.explanation+'</p>'):(s.meta.answerMode==='typed'?'Type your answer, then tap Submit.':'Choose one answer.'))+'</div>'+
 '<div class="quiz-next">'+(done?btn(s.index===s.questions.length-1?'See My Results →':'Next Question →','next'):'<button class="primary" disabled>Next Question →</button>')+'</div></section>');
}
function timerLimit(){return session&&!session.practice&&session.meta.timed?limits[session.meta.level]||0:0;}
function stopTimer(){if(timerId!==null)clearInterval(timerId);timerId=null;deadline=0;}
function isPaused(){return document.hidden||!!document.querySelector('dialog[open]');}
function drawTimer(){const el=$('#quiz-timer');if(!el)return;el.textContent=Math.ceil(remaining/1000)+'s';el.classList.toggle('urgent',remaining<=5000);}
function finishTimeout(){if(screen!=='quiz'||!session||session.selected!==null)return;stopTimer();const q=session.questions[session.index];session.selected='timeout';session.answers.push({question:q,chosen:null,correct:false});quiz();$('#feedback').setAttribute('tabindex','-1');$('#feedback').focus({preventScroll:true});}
function tick(){if(screen!=='quiz'||!session||session.selected!==null){stopTimer();return;}if(isPaused()){if(deadline){remaining=Math.max(0,deadline-performance.now());deadline=0;}return;}if(!deadline)deadline=performance.now()+remaining;remaining=Math.max(0,deadline-performance.now());drawTimer();if(remaining<=0)finishTimeout();}
function startTimer(){stopTimer();remaining=timerLimit()*1000;if(!remaining||session.selected!==null)return;drawTimer();if(!isPaused())deadline=performance.now()+remaining;timerId=setInterval(tick,100);}
function pauseTimer(){if(deadline){remaining=Math.max(0,deadline-performance.now());deadline=0;}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseTimer();else if(timerId!==null)tick();});
function answer(n){
 const s=session;if(screen!=='quiz'||s.selected!==null)return;
 const q=s.questions[s.index];if(!Number.isSafeInteger(n)||n<0||(s.meta.answerMode!=='typed'&&!q.choices.includes(n)))return;if(timerId!==null&&deadline&&performance.now()>=deadline){finishTimeout();return;}stopTimer();
 s.selected=n;s.answers.push({question:q,chosen:n,correct:n===q.answer});if(n===q.answer)s.score++;
 quiz();$('#feedback').setAttribute('tabindex','-1');$('#feedback').focus({preventScroll:true});
}
function next(){const s=session;if(s.selected===null)return;if(s.index+1===s.questions.length)setScreen('result');else{s.index++;s.selected=null;setScreen('quiz');}}
function tables(){
 html('<section class="hero"><h1>Times Tables</h1></section>'+
 '<section class="table-card" id="table-swipe" aria-label="Table of '+tableN+'"><div class="table-head"><button class="arrow" aria-label="Previous table" data-action="prev-table" '+(tableN===1?'disabled':'')+'>‹</button><div><h2>'+tableN+'</h2><p>Times table</p></div><button class="arrow" aria-label="Next table" data-action="next-table" '+(tableN===12?'disabled':'')+'>›</button></div>'+
 '<div class="table-list">'+Array.from({length:10},(_,i)=>'<div class="fact-row"><span>'+tableN+' × '+(i+1)+'</span><span>=</span><strong>'+tableN*(i+1)+'</strong></div>').join('')+'</div></section>'+
 '<div class="table-select"><label for="table-browse">Choose a table</label><select id="table-browse">'+tableOptions(tableN,false)+'</select></div>'+
 '<div class="actions">'+btn('Practise this table →','practice-table')+'</div>');
 const card=$('#table-swipe');let x=null,y=null;
 card.addEventListener('touchstart',e=>{x=e.changedTouches[0].clientX;y=e.changedTouches[0].clientY;},{passive:true});
 card.addEventListener('touchend',e=>{if(x===null)return;const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;x=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3)changeTable(dx<0?1:-1);},{passive:true});
}
function changeTable(d){let n=Math.min(12,Math.max(1,tableN+d));if(n!==tableN){tableN=n;tables();}}
function misses(){return session.answers.filter(a=>!a.correct);}
function result(){
 const s=session,n=s.questions.length,m=misses().length,pct=Math.round(s.score/n*100);
 html('<section class="results"><div class="big-icon" aria-hidden="true">'+(pct===100?'🌟':pct>=50?'🏅':'🌱')+'</div><h1>'+(pct===100?'Amazing!':'Well done!')+'</h1><div class="result-score">'+s.score+' / '+n+'</div><p>'+(pct===100?'You got every answer right!':'Every practice makes you stronger.')+'</p><div class="stats"><div class="stat"><b>'+s.score+'</b>Correct</div><div class="stat"><b>'+m+'</b>To practise</div><div class="stat"><b>'+pct+'%</b>Accuracy</div></div></section><div class="actions">'+(m?btn('Practise My Mistakes','retry')+btn('Review My Mistakes','review','secondary'):'')+btn('Play Again','again',m?'secondary':'primary')+btn('Back to Home','home','secondary')+'</div>');
}
function review(){
 const items=misses();reviewIndex=Math.max(0,Math.min(reviewIndex,items.length-1));const {question:q,chosen}=items[reviewIndex];
 html('<section class="hero"><h1>Review Mistakes</h1><p>Mistake '+(reviewIndex+1)+' of '+items.length+'</p></section>'+
 '<div class="mistake-list"><div class="mistake"><strong>'+q.a+' '+MathClub.symbol[q.op]+' '+q.b+' = <span class="right">'+q.answer+'</span></strong><p class="incorrect">'+(chosen===null?'Time ran out':'Your answer: '+chosen)+'</p><p>'+q.explanation+'</p></div></div>'+
 '<div class="review-nav"><button class="secondary" data-action="review-prev" '+(reviewIndex===0?'disabled':'')+'>‹ Previous</button><button class="secondary" data-action="review-next" '+(reviewIndex===items.length-1?'disabled':'')+'>Next ›</button></div>'+
 '<div class="actions">'+btn('Practise My Mistakes','retry')+btn('Back to Results','result','secondary')+'</div>');
}
function exitScreen(){html('<section class="exit"><div class="big-icon">🌷</div><h1>See you soon!</h1><p>Great work practising today. You can close the app or start again.</p>'+btn('Back to Home','home')+'</section>');}
function navigate(target){
 if(screen==='quiz'&&session&&target!=='quiz'){pending=target;pauseTimer();$('#leave-dialog').showModal();return;}
 applyNav(target);
}
function applyNav(target){if(['home','exit','tables'].includes(target))session=null;setScreen(target);}
function updateFocus(selector){const el=main.querySelector(selector);if(el)el.focus({preventScroll:true});}
main.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(MathClub.operations.includes(b.dataset.op)){config.op=b.dataset.op;home();updateFocus('[data-op="'+config.op+'"]');return;}
 if(MathClub.levels.includes(b.dataset.level)){config.level=b.dataset.level;home();updateFocus('[data-level="'+config.level+'"]');return;}
 if([5,10,20,30].includes(Number(b.dataset.count))){config.count=Number(b.dataset.count);home();updateFocus('[data-count="'+config.count+'"]');return;}
 if(['choices','typed'].includes(b.dataset.answerMode)){config.answerMode=b.dataset.answerMode;home();updateFocus('[data-answer-mode="'+config.answerMode+'"]');return;}
 if(b.dataset.answer!==undefined){answer(Number(b.dataset.answer));return;}
 switch(b.dataset.action){
 case 'toggle-timer':config.timed=!config.timed;home();updateFocus('[data-action=toggle-timer]');break;case 'start':start();break;case 'next':next();break;
 case 'prev-table':changeTable(-1);updateFocus('[data-action="prev-table"]');break;
 case 'next-table':changeTable(1);updateFocus('[data-action="next-table"]');break;
 case 'practice-table':config.op='multiplication';config.table=String(tableN);start();break;
 case 'retry':{const s=session;start(MathClub.retry(misses().map(a=>a.question)),s.meta);break;}
 case 'again':{const s=session; if(s.practice)start(MathClub.retry(s.questions),s.meta);else start(MathClub.generate(s.meta.op,s.meta.level,s.meta.count,s.meta.table),s.meta);break;}
 case 'review':reviewIndex=0;setScreen('review');break;case 'review-prev':reviewIndex--;review();break;case 'review-next':reviewIndex++;review();break;case 'result':setScreen('result');break;case 'home':navigate('home');break;
 
 }
});
main.addEventListener('submit',e=>{
 if(e.target.id!=='answer-form')return;
 e.preventDefault();
 const input=$('#typed-answer'), raw=input.value.trim();
 if(!/^[0-9]{1,6}$/.test(raw)){
  input.setAttribute('aria-invalid','true');$('#answer-error').textContent='Enter a whole number.';input.focus();return;
 }
 answer(Number(raw));
});
main.addEventListener('input',e=>{
 if(e.target.id==='typed-answer'){
  e.target.removeAttribute('aria-invalid');$('#answer-error').textContent='';
 }
});
main.addEventListener('change',e=>{if(e.target.id==='table-choice'){const v=e.target.value;if(v!=='mixed'&&!/^(?:[1-9]|1[0-2])$/.test(v))return;config.table=v;home();updateFocus('#table-choice');}if(e.target.id==='table-browse'){const v=Number(e.target.value);if(!Number.isInteger(v)||v<1||v>12)return;tableN=v;tables();updateFocus('#table-browse');}});
document.querySelector('.top').addEventListener('click',e=>{const b=e.target.closest('[data-nav]');if(b&&['home','tables','exit'].includes(b.dataset.nav))navigate(b.dataset.nav);});
$('#stay').addEventListener('click',()=>{pending=null;$('#leave-dialog').close();if(timerId!==null)tick();});
$('#leave').addEventListener('click',()=>{const target=pending;pending=null;$('#leave-dialog').close();if(target)applyNav(target);});
$('#leave-dialog').addEventListener('cancel',()=>{pending=null;});
const installButton=$('#install-info'), installDlg=$('#install-dialog');
const installed=()=>appInstalled||window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function updateInstall(){installButton.hidden=installed();installButton.textContent=installPrompt?'Install app':'Install';$('#install-native').hidden=!installPrompt;}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;updateInstall();});
window.addEventListener('appinstalled',()=>{appInstalled=true;installPrompt=null;updateInstall();});
const guide={
 android:[['1','Open in Chrome','Use Chrome, not the browser inside a messaging app.'],['⋮','Open the menu','Tap the three dots and choose Install app, Install and create shortcut, or Add to Home screen.'],['✓','Confirm','Tap Install or Add. Open Math Club from your home screen.']],
 ios:[['1','Open in Safari','Open the link in Safari on your iPhone.'],['↑','Tap Share','Tap Share (or Page Menu → Share), then Add to Home Screen.'],['✓','Tap Add','Turn on Open as Web App if shown, then tap Add.']]
};
function showGuide(platform){const valid=platform==='ios'?'ios':'android';for(const b of installDlg.querySelectorAll('[data-platform]'))b.setAttribute('aria-pressed',String(b.dataset.platform===valid));const local=location.protocol==='file:'||location.protocol==='content:'||!window.isSecureContext;$('#install-text').textContent=local?'Open the hosted HTTPS app before installing.':'Wait for Offline ready before closing the browser.';const list=$('#install-steps');list.replaceChildren();for(const [icon,title,detail] of guide[valid]){const li=document.createElement('li'), badge=document.createElement('span'),desc=document.createElement('div'),strong=document.createElement('strong'),p=document.createElement('p');badge.className='guide-icon';badge.textContent=icon;badge.setAttribute('aria-hidden','true');strong.textContent=title;p.textContent=detail;desc.append(strong,p);li.append(badge,desc);list.append(li);}}
installButton.addEventListener('click',()=>{pauseTimer();showGuide(/iPhone|iPad|iPod/.test(navigator.userAgent)?'ios':'android');installDlg.showModal();});
installDlg.addEventListener('click',e=>{const b=e.target.closest('[data-platform]');if(b)showGuide(b.dataset.platform);});
$('#install-native').addEventListener('click',async()=>{if(!installPrompt)return;const p=installPrompt;installPrompt=null;try{await p.prompt();await p.userChoice;}catch{}updateInstall();});
$('#install-dismiss').addEventListener('click',()=>installDlg.close());
updateInstall();
const profileDialog=$('#profile-dialog');
let firstProfile=false;
function pickAvatar(v){draftAvatar=v==='girl'?'girl':'boy';for(const b of profileDialog.querySelectorAll('[data-avatar]'))b.setAttribute('aria-pressed',String(b.dataset.avatar===draftAvatar));}
function openProfile(first=false){
 pauseTimer();firstProfile=first;$('#profile-title').textContent=first?'Welcome to Math Club!':'Your profile';
 $('#profile-name').value=profile?.nickname||'';pickAvatar(profile?.avatar||'boy');$('#profile-message').textContent='';
 $('#profile-skip').textContent=first?'Skip for now':'Cancel';$('#profile-clear').hidden=first;
 profileDialog.showModal();
}
function finishProfile(value){
 const r=MathProfile.save(value);profile=r.profile;displayProfile();
 if(r.persisted){profileDialog.close();}else{$('#profile-message').textContent='Profile is available for this session only. This browser could not save it.';$('#profile-skip').textContent='Continue';firstProfile=false;}
}
profileDialog.addEventListener('click',e=>{const b=e.target.closest('[data-avatar]');if(b)pickAvatar(b.dataset.avatar);});
$('#profile-open').addEventListener('click',()=>openProfile(false));
$('#profile-save').addEventListener('click',()=>finishProfile({nickname:$('#profile-name').value,avatar:draftAvatar}));
$('#profile-skip').addEventListener('click',()=>{if(firstProfile)finishProfile({nickname:'',avatar:'boy'});else profileDialog.close();});
$('#profile-clear').addEventListener('click',()=>{if(MathProfile.clear()){profile=null;displayProfile();profileDialog.close();}else{$('#profile-message').textContent='This browser could not remove the saved profile.';}});
profileDialog.addEventListener('cancel',e=>{if(firstProfile){e.preventDefault();finishProfile({nickname:'',avatar:'boy'});}});
function maybeUpdate(){if(screen!=='home'||document.hidden||document.querySelector('dialog[open]'))return;if(reloadPending){location.reload();return;}if(updateRegistration?.waiting)updateRegistration.waiting.postMessage({type:'ACTIVATE_WHEN_IDLE'});}
for(const dlg of document.querySelectorAll('dialog'))dlg.addEventListener('close',()=>{if(timerId!==null)tick();maybeUpdate();});
setScreen('home');displayProfile();if(profile===null)openProfile(true);
if(document.documentElement.dataset.mode==='standalone'||location.protocol==='file:'||location.protocol==='content:'){status('Offline ready · File');}
else if('serviceWorker' in navigator){
 const sw=navigator.serviceWorker;let hadController=!!sw.controller;
 sw.addEventListener('controllerchange',()=>{if(hadController){if(screen==='home'&&!document.querySelector('dialog[open]'))location.reload();else{reloadPending=true;status('Update ready · finishes after practice');}}else{hadController=!!sw.controller;status('Offline ready');}});
 function checkUpdate(){if(!updateRegistration||!navigator.onLine)return;updateRegistration.update().catch(()=>{});maybeUpdate();}
 sw.register('./sw.js',{updateViaCache:'none'}).then(reg=>{updateRegistration=reg;const watch=()=>{const worker=reg.installing;if(worker)worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&sw.controller){status('Update ready · finishes after practice');maybeUpdate();}});};reg.addEventListener('updatefound',watch);watch();maybeUpdate();return sw.ready;}).then(()=>{if(sw.controller)status('Offline ready');}).catch(()=>{status('Offline setup unavailable. Reload online to retry.');});
 window.addEventListener('online',checkUpdate);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdate();});setInterval(checkUpdate,300000);
}else{status('Offline setup unavailable in this browser.');}
})();
