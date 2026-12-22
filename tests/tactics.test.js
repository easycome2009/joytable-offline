const assert=require('assert');
require('../app/src/main/assets/cards');
require('../app/src/main/assets/strategy');
const {Landlord,classify}=CardGame;
// A fixture specifies the unseen pool using two lists. Only their combined
// complement, the two lengths and publicly exposed bottom cards reach the AI.
function state(hand,a,b,lord=0,fixed=[],target=[],owner=2){
  const stock=[];
  for(let r=3;r<=17;r++)for(let i=0;i<(r<16?4:1);i++)stock.push({r,id:r+'-'+i});
  const take=rs=>rs.map(r=>{
    const i=stock.findIndex(c=>c.r===r);assert(i>=0);return stock.splice(i,1)[0];
  });
  const hands=[take(hand),take(a),take(b)],table=take(target);
  return {hand:hands[0],sizes:hands.map(h=>h.length),landlord:lord,player:0,
    owner:target.length?owner:null,target:classify(table),bottom:fixed.map(i=>hands[lord][i]),
    played:stock.concat(table),history:[],level:4};
}
const key=cs=>cs?cs.map(c=>c.r).join(','):'pass';
function first(s){
  const before=JSON.stringify(s);
  const m=CardStrategy.hints(s)[0];
  assert.equal(key(m.cards),key(CardStrategy.choose(s)));
  assert.equal(JSON.stringify(s),before);
  return m;
}
function expect(s,want,reason){
  const m=first(s);assert.equal(key(m.cards),want);
  if(reason)assert.equal(m.reason,reason);
}

// Even if a model suggests another action, an A-high straight can only
// draw a bomb. If called, retain the rocket (or the highest bomb) and 33.
const rocket=[3,3,10,11,12,13,14,16,17],rear=[5,5,6,6,7,7,9];
const twos=[3,3,10,11,12,13,14,15,15,15,15];
let calls=0;
global.NativeGame={policyMove(){calls++;return 1;}};
expect(state(rocket,[4,4,4,4,8,8,9],rear),'10,11,12,13,14','诱炸留后手');
expect(state(twos,[4,4,4,4,9],[8,8,9,6,6]),'10,11,12,13,14','诱炸留后手');
assert(calls>=4);
delete global.NativeGame;
for(const s of [
  state(rocket,[4,4,4,4],rear), // an opponent can bomb out
  state(rocket,[4,4,4,8,8,9],rear), // no bombs left
  state(twos,[4,4,4,4,9],[8,8,9,16,17]), // might face a rocket
  state(rocket,[4,4,8,8,9],[4,4,5,6,7],1,[2,3,4]) // fixed cards leave only two free slots
])assert.notEqual(first(s).reason,'诱炸留后手');

// Exact deductions: go through the landlord's known 7 with an 8 to a 9,
// lead a matching pair or triple, or pass to let the next farmer finish.
expect(state([3,8,10,10,11,12,14],[7],[9],1,[0]),'8','送队友收尾');
expect(state([3,3,7,8,10,12],[9,9],[5,11,15],2,[0,1,2]),'3,3','送队友收尾');
expect(state([3,3,3,5,6,9,12],[7,7,7],[5,11,15],2,[0,1,2]),'3,3,3','送队友收尾');
expect(state([4,5,8,10,14,14],[9,9],[4,6,7],2,[0,1,2],[8,8],2),'pass','让队友接');

// Same public pool, different pass evidence. Two cards left and a pass
// on 66 reduces the weight of deals with a high pair in that seat.
const decline=state([4,8,9,9,14],[10,13],[3,5,6,10]);
expect(decline,'4');
const pair=decline.played.filter(c=>c.r===6).slice(0,2);
decline.history=[{cards:pair,rule:classify(pair)},null,null];
expect(decline,'9,9');

// 15-card team search can overturn the seemingly obvious ace over Q.
const end=state([3,5,6,6,7,7,8,9,10,10,12,14],[9,10],[12],1,[0],[12],1);
expect(end,'pass','残局推演');
for(const swap of [false,true]){
  const g=new Landlord(4);
  Object.assign(g,{landlord:1,phase:'play',turn:0,last:end.target,lastPlayer:1,
    played:end.played,bottom:end.bottom});
  g.hands=[end.hand,...[swap?[9,12]:[9,10],swap?[10]:[12]].map(ranks=>
    new Proxy(ranks,{get(h,k){if(k==='length')return h.length;throw Error('hidden card read');}}))];
  expect(g.strategyState(0),'pass','残局推演');
  assert.equal(g.auto(0),null);assert.equal(g.messages[0],'不出');
}
console.log('PASS: protected baits, exposed bottom, teammate exits, soft pair evidence, 15-card search, hint parity');
