const assert=require('assert');
require('../app/src/main/assets/cards.js');
require('../app/src/main/assets/strategy.js');
const {classify,Landlord,candidates,beats}=global.CardGame;
function choose(level,ranks,player,landlord,sizes,prev=[],owner=null,spent=[]){
  const counts=Array(18).fill(0);
  const cards=rs=>rs.map(r=>({r,id:r+'-'+counts[r]++}));
  const hand=cards(ranks),table=cards(prev),played=table.concat(cards(spent));
  const m=CardStrategy.choose({level,hand,sizes,player,landlord,owner,target:classify(table),played,bottom:[]});
  return m?m.map(c=>c.r):null;
}
for(const level of [3,4]){
  // Go out even when a partner led. Pass on a partner's high winning pair.
  assert.deepEqual(choose(level,[11,11],1,0,[9,2,4],[10,10],2),[11,11]);
  assert.equal(choose(level,[4,6,8,15,15],1,0,[10,5,1],[14,14],2),null);
  // Feed the partner sitting immediately after us.
  assert.deepEqual(choose(level,[3,5,7,7,9,11,14],1,0,[8,7,1]),[3]);
  assert.deepEqual(choose(level,[3,3,7,7,11,14],1,0,[8,6,2]),[3,3]);
  // The next player is an opponent with one card.
  assert.deepEqual(choose(level,[3,6,10,14,17],0,0,[5,1,9]),[17]);
  assert.deepEqual(choose(level,[3,6,10,14,17],0,0,[5,1,9],[9],2),[17]);
  assert.deepEqual(choose(level,[3,3,6,9,17],0,0,[5,1,9],[16],1),[17]);
  // Lead rocket then run out, or force out a bomb to avoid immediate defeat.
  assert.deepEqual(choose(level,[3,4,5,6,7,16,17],0,0,[7,6,9]),[16,17]);
  assert.deepEqual(choose(level,[5,5,5,5,6,9,11],0,0,[7,1,9],[17],1),[5,5,5,5]);
  // Reading any opposing card, even for a tiebreaker, fails this test.
  const g=new Landlord(level);g.bidTurn=1;g.bid(1,3);
  for(const p of [0,2])g.hands[p]=new Proxy(g.hands[p],{get(arr,k){if(k==='length')return arr.length;throw Error('peek at hand '+p);}});
  assert.equal(g.auto(1),null);
}
console.log('PASS: master and peak finishes, passes, partner feeds, blocks, rocket, bombs and hidden cards');

// Verify the shape generator against exhaustive rank-subset enumeration.
function key(h){return h.map(c=>c.r).join(',');}
for(const ranks of [[3,3,3,3,4,4,4,5,5,6,6,16,17],[4,4,5,5,6,6,7,7,8,8,9,10,11],[8,8,8,9,9,9,10,10,10,11,11,11,12]]){
  const hand=ranks.map((r,id)=>({r,id})),want=new Map();
  for(let i=1;i<1<<hand.length;i++){
    const h=hand.filter((_,j)=>i&(1<<j)),rule=classify(h);
    if(rule)want.set(key(h),rule);
  }
  for(const target of [null,...want.values()]){
    assert.deepStrictEqual(new Set(candidates(hand,target).map(m=>key(m.cards))),new Set([...want].filter(([k,v])=>beats(v,target)).map(([k])=>k)));
  }
}
console.log('PASS: candidate sets match exhaustive classification, leads and all replies');
