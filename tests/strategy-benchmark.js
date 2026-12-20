// Paired trials. Same shuffled deal, same landlord, opposite strategies.
const assert=require('assert');
require('../app/src/main/assets/cards.js');
require('../app/src/main/assets/strategy.js');
const {Landlord}=global.CardGame;
const n=Number(process.argv[2]||300), base=Number(process.argv[3]||2), challenger=Number(process.argv[4]||4);
let seed=20261220;
Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
const t=[],results=[0,0],pairs=[0,0,0];
for(let i=0;i<n;i++){
  const original=new Landlord(),lord=i%3;
  while(original.phase==='bid')original.bid(original.bidTurn,original.bidTurn===lord?3:0);
  let won=0;
  for(let side=0;side<2;side++){
    const g=Object.assign(Object.create(Landlord.prototype),JSON.parse(JSON.stringify(original)));
    for(let j=0;!g.done&&j<160;j++){
      const p=g.turn;
      g.level=(p===lord)===(side===0)?challenger:base;
      const start=performance.now();
      assert.strictEqual(g.auto(p),null);
      if(g.level===challenger)t.push(performance.now()-start);
      assert(g.done||g.turn!==p);
      assert.equal(g.played.length+g.hands.reduce((n,h)=>n+h.length,0),54);
    }
    assert(g.done);
    if((g.winner===lord)===(side===0)){results[side]++;won++;}
  }
  pairs[won]++;
}
t.sort((a,b)=>a-b);
console.log({n,base,challenger,landlordWins:results[0],farmerWins:results[1],winPercent:results.reduce((a,b)=>a+b)*50/n,pairs,ms99:t[Math.floor(.99*t.length)],msMax:t[t.length-1]});
