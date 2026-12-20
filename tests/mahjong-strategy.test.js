const assert=require('assert');
require('../app/src/main/assets/cards.js');
require('../app/src/main/assets/mahjong-strategy.js');
require('../app/src/main/assets/mahjong.js');
const {Mahjong,isWin}=MahjongGame;
const {distance,observe,claim}=MahjongStrategy;
const hand=[0,1,2,3,4,6,12,13,14,18,19,20,31,31];
let seed=10301;
Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
const hidden=new Proxy([],{get(a,key){
  if(key==='length')return 38;
  throw new Error('Hidden tile read: '+String(key));
}});
for(const level of [3,4]){
  const g=new Mahjong(level,undefined,1);
  g.hands=[hidden,hand,hidden,hidden];g.wall=hidden;
  g.discards=[[2,5],[],[2],[]];
  g.melds[2]=[{type:'gang',tiles:[30,30,30,30]}];
  g.melds[3]=[{type:'chi',tiles:[3,4,5]}];
  const report=g.advise(1,6);
  assert.deepStrictEqual(report.picked.draws,[2,5]);
  assert.equal(report.picked.outs,3);
  assert.equal(report.live[30],0);assert.equal(report.live[6],3);
  assert(hand.includes(g.chooseDiscard(1)));
  g.discards[0].push(2);
  assert.deepStrictEqual(g.advise(1,6).picked.draws,[5]);
  assert.deepStrictEqual(hand,[0,1,2,3,4,6,12,13,14,18,19,20,31,31]);
  const pairs=[0,0,2,2,5,5,12,12,15,15,27,27,28];
  assert.equal(distance(pairs),0);assert.equal(distance(pairs.concat(28)),-1);
  const view=observe(pairs,[[27],[],[],[]],[[],[],[],[]],1,39,level);
  assert.equal(claim(pairs,view,27,[{type:'peng'}]),null);
}
assert.equal(distance([27,27],4),-1);
assert.equal(distance([0,1,2,3,4,5,6,7,8,9,9],1),-1);
assert.equal(distance([7,8,9,27,27],3),0);
const times=[];
for(let i=0;i<500;i++){
  const g=new Mahjong(4,undefined,0);
  const open=i%5,h=g.hands[0].slice(0,14-open*3);
  g.melds[0]=Array.from({length:open},(_,j)=>({tiles:g.hands[0].slice(h.length+3*j,h.length+3*j+3)}));
  g.hands[0]=h;
  const start=performance.now(),advice=g.advise(0);times.push(performance.now()-start);
  const left=h.slice();left.splice(left.indexOf(advice.best.t),1);
  const waits=[];
  for(let t=0;t<34;t++)if(advice.live[t]){
    const test=left.concat(t);
    const win=isWin(test,open);
    assert.equal(distance(test,open)===-1,win);
    if(win)waits.push(t);
  }
  if(advice.best.d===0)assert.deepStrictEqual(advice.best.draws,waits);
  if(waits.length)assert.equal(advice.best.d,0);
}
times.sort((a,b)=>a-b);
console.log('PASS: public tile count, no hidden reads, seven pairs, exposed melds, 500 hand comparisons with win rules; 99th percentile ms',times[495]);

// Two-step draw weights must not consume hypothetical tiles from public counts.
{
 const h=[2,5,7,11,12,13,13,15,18,19,20,24,25,28],empty=[[],[],[],[]];
 const view=observe(h,empty,empty,0,60,4);
 const stock=view.live.slice(),a=MahjongStrategy.advice(h,view).best;
 assert.equal(a.d,2);assert.equal(a.t,28);assert.equal(a.outs,40);
 assert(Math.abs(a.nextOuts-16.3)<1e-6);
 assert.deepEqual(stock,view.live);
 view.danger[a.t]=7;view.wallSize=2;
 const safer=MahjongStrategy.advice(h,view).best;
 assert.notEqual(safer.t,a.t);assert(safer.risk<a.risk+7);
}
// After four exposed sets only a pair wait remains. A fully accounted rank
// cannot be that opponent's singleton, even between two live middle ranks.
{
 const melds=[[],[0,9,18,27].map(t=>({type:'peng',tiles:[t,t,t]})),[],[]];
 const view=observe([4,4,4,4],[[],[],[],[]],melds,0,60,4);
 assert.equal(view.danger[4],0);assert(view.danger[5]>0);
}
console.log('PASS: two-step draw quality, late defense and four-meld single wait');

