/* Pure, offline arithmetic engine. */
const MathClub = (() => {
  const levels = ['easy','medium','challenge'];
  const operations = ['addition','subtraction','multiplication','division'];
  const symbol = {addition:'+',subtraction:'−',multiplication:'×',division:'÷'};
  const groups = {easy:[1,2,5,10],medium:[3,4,6,7],challenge:[8,9,11,12]};
  const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
  function shuffle(a,rng=Math.random){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
  function fact(op,a,b){
    let answer, explanation;
    if(op==='addition'){answer=a+b;explanation=a+' plus '+b+' makes '+answer+'.';if(a%10+b%10>=10)explanation+=' The ones add to '+(a%10+b%10)+'; regroup 10 ones into 1 ten.';}
    if(op==='subtraction'){answer=a-b;explanation=answer+' + '+b+' = '+a+'.';if(a%10<b%10) explanation+=' Borrow 1 ten to help subtract the ones.';}
    if(op==='multiplication'){answer=a*b;explanation=b+' group'+(b===1?'':'s')+' of '+a+' make '+answer+'.'; if(b<=5&&b>1)explanation+=' '+Array(b).fill(a).join(' + ')+' = '+answer+'.';}
    if(op==='division'){answer=a/b;explanation=b+' × '+answer+' = '+a+'.';}
    return {op,a,b,answer,explanation,key:op+':'+a+':'+b};
  }
  function pool(op,level,table='mixed'){
    if(!operations.includes(op)||!levels.includes(level))throw Error('Invalid quiz configuration');
    let out=[];const add=(a,b)=>out.push(fact(op,a,b));
    if(op==='multiplication'||op==='division'){
      let ts=op==='multiplication'&&table!=='mixed'?[Number(table)]:groups[level];
      if(ts.some(t=>!Number.isInteger(t)||t<1||t>12))throw Error('Invalid table');
      for(const t of ts)for(const n of range(1,10))op==='multiplication'?add(t,n):add(t*n,t);
    }else if(op==='addition'){
      if(level==='easy'){for(const a of range(0,9))for(const b of range(0,9))add(a,b);}
      if(level==='medium'){for(const a of range(10,89))for(const b of range(10,99-a))if(a%10+b%10<10)add(a,b);}
      if(level==='challenge'){for(const a of range(12,499))for(const b of range(12,Math.min(399,999-a)))if(a%10+b%10>=10&&(a+b<=999))add(a,b);}
    }else{
      if(level==='easy'){for(const a of range(0,9))for(const b of range(0,a))add(a,b);}
      if(level==='medium'){for(const a of range(20,99))for(const b of range(10,a))if(a%10>=b%10)add(a,b);}
      if(level==='challenge'){for(const a of range(21,399))for(const b of range(2,a-1))if(a%10<b%10)add(a,b);}
    }
    return out;
  }
  const cache=new Map();
  function getPool(op,level,table){const k=[op,level,table].join('|');if(!cache.has(k))cache.set(k,pool(op,level,table));return cache.get(k);}
  function options(q,rng=Math.random){
    const {answer:x,a,b,op}=q;
    const near=op==='multiplication'?[x-a,x+a,x-b,x+b,a+b,x-1,x+1]:op==='division'?[x-1,x+1,x-2,x+2,b,a]:[x-1,x+1,x-2,x+2,x-10,x+10,a,b];
    const possible=shuffle([...new Set(near.filter(v=>Number.isInteger(v)&&v>=0&&v!==x))],rng);
    for(let d=1;possible.length<3;d++){if(x+d!==x&&!possible.includes(x+d))possible.push(x+d);}
    return shuffle([x,...possible.slice(0,3)],rng);
  }
  function generate(op,level,count,table='mixed',rng=Math.random){
    if(!Number.isInteger(count)||count<1||count>30)throw Error('Invalid question count');
    const p=getPool(op,level,table),out=[];
    while(out.length<count){
      let deck=shuffle(p,rng);
      if(out.length&&deck.length>1&&deck[0].key===out.at(-1).key)[deck[0],deck[1]]=[deck[1],deck[0]];
      for(const q of deck){out.push({...q,choices:options(q,rng)});if(out.length===count)break;}
    }
    return out;
  }
  function retry(questions,rng=Math.random){return shuffle(questions,rng).map(q=>({...q,choices:options(q,rng)}));}
  return {generate,pool,options,retry,symbol,groups,operations,levels};
})();
if(typeof module!=='undefined')module.exports=MathClub;
