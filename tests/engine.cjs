const assert=require('node:assert/strict');
const M=require('../site/engine.js');
let facts=0,generated=0,configurations=0;
const check=q=>{
 const expected={addition:()=>q.a+q.b,subtraction:()=>q.a-q.b,multiplication:()=>q.a*q.b,division:()=>q.a/q.b}[q.op]();
 assert.equal(q.answer,expected);assert(Number.isInteger(q.answer)&&q.answer>=0);if(q.op==='division')assert(q.b>0);
};
for(const op of M.operations)for(const level of M.levels){
 const tables=op==='multiplication'?['mixed',...Array.from({length:12},(_,i)=>String(i+1))]:['mixed'];
 for(const table of tables){
  configurations++; const pool=M.pool(op,level,table);assert(pool.length>0);
  for(const q of pool){check(q);facts++;
   if(op==='subtraction'){assert(q.a>=q.b);if(level==='medium')assert(q.a%10>=q.b%10);if(level==='challenge')assert(q.a%10<q.b%10);}
   if(op==='addition'){if(level==='medium')assert(q.a%10+q.b%10<10);if(level==='challenge')assert(q.a%10+q.b%10>=10);assert(q.answer<=999);}
   if(op==='multiplication'&&table!=='mixed')assert.equal(q.a,Number(table));
   if(op==='multiplication'&&table==='mixed')assert(M.groups[level].includes(q.a));
   if(op==='division')assert(M.groups[level].includes(q.b));
  }
  const positions=new Set();
  for(const count of [5,10,20,30])for(let run=0;run<12;run++){
    const qs=M.generate(op,level,count,table);assert.equal(qs.length,count);
    for(let i=0;i<qs.length;i++){const q=qs[i];check(q);assert.equal(q.choices.length,4);assert.equal(new Set(q.choices).size,4);assert(q.choices.every(n=>Number.isInteger(n)&&n>=0));assert(q.choices.includes(q.answer));positions.add(q.choices.indexOf(q.answer));if(i)assert.notEqual(q.key,qs[i-1].key);generated++;}
    for(let i=0;i<count;i+=pool.length){const chunk=qs.slice(i,i+pool.length);assert.equal(new Set(chunk.map(q=>q.key)).size,chunk.length);}
    const retries=M.retry(qs.slice(0,3));assert.equal(retries.length,3);assert.deepEqual(retries.map(q=>q.key).sort(),qs.slice(0,3).map(q=>q.key).sort());
  }
  assert.equal(positions.size,4);
 }
}
console.log(JSON.stringify({configurations,facts,generated,status:'PASS'}));
