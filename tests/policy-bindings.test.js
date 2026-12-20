const assert=require('assert');
require('../app/src/main/assets/cards.js');
require('../app/src/main/assets/strategy.js');
const {Landlord}=CardGame;
for(const level of [3,4])for(const lord of [0,1,2]){
  const g=new Landlord(level);g.bidTurn=lord;g.bid(lord,3);
  const own=g.hands[lord];
  let used=false;
  global.NativeGame={policyMove(packet){
    const a=packet.split(' ');
    assert.equal(a[0],lord);assert.equal(a[1],lord);
    assert.equal(a[2].length,20);assert.equal(a[3].length,3);
    assert.equal(a[4],0);
    used=true;return a.length-6;
  }};
  assert.equal(g.auto(lord),null);assert(used);
  assert.equal(g.history.length,1);assert(g.hands[lord].length<own.length);
  g.pass(g.turn);g.pass(g.turn);
  assert.equal(g.history.length,3);assert.equal(g.history[2],null);
  global.NativeGame={policyMove(){return -1;}};
  assert.equal(g.auto(lord),null);
}
console.log('PASS: three seats, two levels, model invocation, history and rules fallback');
