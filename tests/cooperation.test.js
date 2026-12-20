const assert=require('assert');
require('../app/src/main/assets/cards');
require('../app/src/main/assets/strategy');
const {Landlord}=CardGame;
let runs=0;
for(let level=0;level<5;level++)for(let lord=0;lord<3;lord++){
  const first=(lord+1)%3,second=(lord+2)%3;
  function setup(a,b,c,turn=first){
    const g=new Landlord(level),used=Array(18).fill(0);
    const make=rs=>rs.map(r=>({r,s:used[r],id:r+'-'+used[r]++}));
    g.hands[lord]=make(a);g.hands[first]=make(b);g.hands[second]=make(c);
    g.landlord=lord;g.highBid=2;g.phase='play';g.bottom=[];
    g.turn=turn;
    return g;
  }
  const pack=[8,9,10,11,12,13,14,15];
  function step(g){assert.strictEqual(g.auto(g.turn),null);}
  function finish(g,p){step(g);assert(g.done);assert.equal(g.winner,p);runs++;}
  // Direct: the lowest single must be allowed to break up a pair/straight.
  for(const hand of [[3,3,6,6,10,11],[3,4,5,6,7,12,15],[3,3,3,8,9,10,10],[3,5,7,9,11,14]]){
    const g=setup(pack,hand,[4]);step(g);
    assert.deepEqual(g.lastCards.map(c=>c.r),[3]);finish(g,second);
  }
  // Landlord leads small, let partner cover and go out.
  {
    const g=setup([4,...pack],[3,5,7,10,14,15],[5],lord);
    g.play(lord,g.hands[lord].slice(0,1));step(g);
    assert.equal(g.lastPlayer,lord);finish(g,second);
  }
  // Win back the lead with a pair, then lead a low single.
  {
    const g=setup([6,6,...pack],[3,9,11,15,15],[4],lord);
    g.play(lord,g.hands[lord].slice(0,2));step(g);
    assert.equal(g.last.rank,15);assert.equal(g.last.type,'pair');
    g.pass(second);g.pass(lord);step(g);assert.equal(g.last.rank,3);finish(g,second);
  }
  // Feed across the landlord only when they cannot end the round first.
  {
    const g=setup(pack,[4],[3,3,6,7,11],second);step(g);
    assert.equal(g.last.rank,3);assert.equal(g.last.type,'single');g.pass(lord);finish(g,first);
    const h=setup([14],[4],[3,3,6,7,11],second);step(h);
    assert.equal(h.last.type,'pair');runs++;
  }
  // Last single must go out even if another farmer owns the trick.
  {
    const g=setup(pack,[3,4,8],[5]);g.play(first,g.hands[first].slice(0,1));finish(g,second);
  }
  // A passed single gives a public clue used across trick boundaries.
  {
    const g=setup(pack,[3,6,11,17],[4]);g.play(first,g.hands[first].slice(1,2));
    g.pass(second);g.pass(lord);assert.equal(g.singleCeiling[second],6);
    step(g);assert.equal(g.last.rank,3);finish(g,second);
  }
  // Never inspect another player's hidden hand.
  {
    const g=setup(pack,[3,3,4,7,8],[4]);
    for(const p of [lord,second])g.hands[p]=new Proxy(g.hands[p],{get(a,k){if(k==='length')return a.length;throw Error('read opponent '+k);}});
    step(g);assert.equal(g.last.rank,3);runs++;
  }
}
console.log('PASS:',runs,'cooperation cases across five levels and all landlord positions');
