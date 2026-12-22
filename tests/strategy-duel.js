// Node-only paired comparison with an earlier strategy.js (no Android actors).
// node tests/strategy-duel.js path/to/previous/strategy.js [deals] [seed]
const assert=require('assert'),path=require('path');
require('../app/src/main/assets/cards.js');
require(path.resolve(process.argv[2]));
const prior=global.CardStrategy;
require('../app/src/main/assets/strategy.js');
const current=global.CardStrategy;
assert.notEqual(prior,current);
const deals=Number(process.argv[3]||500),seed=Number(process.argv[4]||79341);
let rng=seed;
Math.random=()=> (rng=rng*16807%2147483647)/2147483647;
const outcomes=[0,0,0],wins=[0,0],latency=[];
for(let i=0;i<deals;i++){
  const deal=new CardGame.Landlord(4),lord=i%3;
  deal.bidTurn=lord;deal.bid(lord,3);
  let count=0;
  for(const side of [0,1]){
    const g=Object.assign(Object.create(CardGame.Landlord.prototype),JSON.parse(JSON.stringify(deal)));
    for(let j=0;!g.done&&j<165;j++){
      const test=(g.turn===lord)===(side===0);
      global.CardStrategy=test?current:prior;
      const start=performance.now();
      assert.strictEqual(g.auto(g.turn),null);
      if(test)latency.push(performance.now()-start);
    }
    assert(g.done);
    if((g.winner===lord)===(side===0)){wins[side]++;count++;}
  }
  outcomes[count]++;
}
latency.sort((a,b)=>a-b);
console.log({deals,seed,landlord:wins[0],farmers:wins[1],outcomes,
  pct:(wins[0]+wins[1])*50/deals,p99ms:latency[Math.floor(.99*latency.length)],max:latency.at(-1)});
