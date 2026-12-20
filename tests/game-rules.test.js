const assert=require('assert');
require('../app/src/main/assets/cards.js');
require('../app/src/main/assets/strategy.js');
require('../app/src/main/assets/mahjong-strategy.js');
require('../app/src/main/assets/mahjong.js');
const {classify,beats,Landlord}=global.CardGame, {Mahjong,isWin,chiChoices}=global.MahjongGame;
let id=0;function cards(...rs){return rs.map(r=>({r,s:0,id:String(id++)}));}
function type(expected,...rs){assert.strictEqual(classify(cards(...rs)).type,expected);}
type('rocket',16,17);type('bomb',8,8,8,8);type('three1',5,5,5,6);type('three2',5,5,5,6,6);type('straight',3,4,5,6,7);type('pairs',3,3,4,4,5,5);type('plane',3,3,3,4,4,4);type('plane1',3,3,3,4,4,4,5,6);type('plane2',3,3,3,4,4,4,5,5,6,6);type('four2',7,7,7,7,3,4);type('four22',7,7,7,7,3,3,4,4);
assert(!classify(cards(11,12,13,14,15)));assert(beats(classify(cards(8,8,8,8)),classify(cards(14,14))));assert(beats(classify(cards(16,17)),classify(cards(8,8,8,8))));
assert(isWin([0,1,2,3,4,5,6,7,8,9,9,9,27,27]));assert(isWin([0,0,1,1,2,2,9,9,10,10,27,27,28,28]));assert(!isWin([0,1,2,3,4,5,6,7,8,9,10,11,27,28]));assert.deepStrictEqual(chiChoices([0,2,3,4],1),[[0,1,2],[1,2,3]]);
{
  const g=new Mahjong();g.turn=3;g.phase='discard';g.hands[3]=[0];g.hands[0]=[0,0,1,2,3,4,5,6,7,8,9,10,27];g.hands[1]=[0,0];g.hands[2]=[];g.melds=[[],[],[],[]];
  g.discard(3,0);assert.strictEqual(g.phase,'claim');assert(g.options().some(x=>x.type==='peng'));assert(!g.options().some(x=>x.type==='chi'));const rand=Math.random;Math.random=()=>0.9;g.respond(-1);Math.random=rand;assert(g.options().some(x=>x.type==='chi'));g.respond(g.options().findIndex(x=>x.type==='chi'));assert.strictEqual(g.turn,0);assert.strictEqual(g.melds[0][0].type,'chi');
}
{
  const g=new Mahjong();g.lastFrom=3;g.win(0,false);assert.deepStrictEqual(g.scores,[3,0,0,-3]);
  const self=new Mahjong();self.win(2,true);assert.deepStrictEqual(self.scores,[-1,-1,3,-1]);
}
for(let round=0;round<30;round++){
  const g=new Landlord(round%3);while(g.phase==='bid')g.autoBid(g.bidTurn);if(g.phase==='redeal')continue;
  let turns=0;while(!g.done&&turns++<300){const before=g.hands.flat().length;const p=g.turn;g.auto(p);assert(g.hands.flat().length<=before);assert(g.turn!==p||g.done);}
  assert(g.done,'landlord game did not finish');assert(g.hands[g.winner].length===0);
}
for(let round=0;round<200;round++){
  const g=new Mahjong(round%5);let turns=0;
  while(!g.done&&turns++<500){
    if(g.phase==='claim'){const opts=g.options();const win=opts.findIndex(x=>x.type==='hu');g.respond(win>=0?win:-1);}
    else if(g.turn===0){if(isWin(g.hands[0],g.melds[0].length))g.selfWin();else g.discard(0,g.hands[0][Math.floor(Math.random()*g.hands[0].length)]);}
    else g.auto();
    let count=g.wall.length+g.hands.flat().length+g.discards.flat().length+g.melds.flat().reduce((s,m)=>s+m.tiles.length,0);
    assert.strictEqual(count,136,'tile count');
  }
  assert(g.done,'mahjong game did not finish');
}
console.log('PASS: card combinations and comparison, Mahjong winning hands and chi, 30 landlord and 200 Mahjong (five levels) simulated games, tile conservation');

for(let p=1;p<=3;p++){
  const g=new Mahjong(); g.lastFrom=0;g.win(p,false);
  assert(g.message.includes(['我','小晴','阿杰','老周'][p])&&!g.message.includes('电脑'));
}
const expert=new Mahjong(2);
expert.hands[1]=[0,1,2,3,4,5,6,7,8,9,10,11,28,33];
expert.discards=[[33,33],[],[],[]];
assert.equal(expert.chooseDiscard(1),33);

for(let seat=0;seat<4;seat++){
 const g=new Mahjong(1,undefined,seat);
 assert.equal(g.turn,seat);assert.equal(g.dealer,seat);assert.equal(g.wall.length,83);
 for(let i=0;i<4;i++){assert.equal(g.hands[(seat+i)%4].length,i?13:14);assert.equal(g.wind((seat+i)%4),'东南西北'[i]);}
 g.win(seat,true);assert.equal(g.nextDealer(),seat);
 for(let i=1;i<=3;i++){g.lastFrom=seat;g.win((seat+i)%4,false);assert.equal(g.nextDealer(),(seat+1)%4);}
 const drawn=new Mahjong(1,undefined,seat);drawn.wall=[];drawn.draw();assert.equal(drawn.nextDealer(),seat);
}
console.log('PASS: 4 dealers, seat winds, 14/13 hands, repeat on dealer win/draw and rotation on non-dealer win');

for(let first=0;first<3;first++)for(let winner=0;winner<3;winner++){
 const g=new Landlord();g.bidTurn=g.bidStart=first;
 while(g.phase==='bid')assert(g.bid(g.bidTurn,g.bidTurn===winner?3:0));
 assert.strictEqual(g.landlord,winner);assert.strictEqual(g.turn,winner);
 assert.deepStrictEqual(g.hands.map(h=>h.length),[0,1,2].map(p=>p===winner?20:17));
}
console.log('PASS: all 9 first bidder / landlord seat combinations');
