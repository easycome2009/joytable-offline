const assert=require('assert');
for(const script of ['cards','mahjong-strategy','mahjong','sichuan'])require('../app/src/main/assets/'+script);
const {Mahjong,Sichuan}=MahjongGame;
for(const variant of ['battle','flow']){
  const g=new Sichuan(4,undefined,0,variant,false);
  g.bans=[2,2,2,1];g.phase='discard';
  g.hands[0]=[0,1,2,3,4,5,9,10,11,12,13,15,15,17];
  g.wins=[0,variant==='flow'?2:1,1,0];
  g.events=[{p:1,tile:17},{p:2,tile:17}];
  if(g.flow)g.events.push({p:1,tile:17});
  g.discards[3]=g.events.map(()=>17);
  const hidden=new Proxy([],{get(_,key){
    if(key==='length')return 13;
    throw Error('Read a hidden tile');
  }});
  g.hands.fill(hidden,1);g.wall=hidden;
  const s=g.advise(0,17,true);
  assert.equal(s.picked.loss,g.flow?2:0);
  assert.equal(s.hits[17],g.flow?6:0);
  assert.equal(g.chooseDiscard(0),s.best.t);
  if(!g.flow)continue;
  assert.equal(s.choices.length,3);
  assert.equal(new Set(s.choices.map(m=>m.t)).size,3);
  assert(s.choices.every(m=>m.t!==17&&!m.loss));
  g.hands[0].splice(0,2,18,19);
  g.wins[3]=1;g.events.push({p:3,tile:18});g.discards[0].push(18);
  assert.deepStrictEqual(g.advise(0,18,true).choices.map(m=>m.t),[19]);
  assert.equal(g.chooseDiscard(0),19);
  g.lockedDiscards[3].push(19);
  assert.equal(g.view(0).danger[19],0);
}
{
  const hand=[0,1,2,9,12,14,17,18,19,20,21,22,23],copy=hand.slice();
  assert.equal(MahjongStrategy.missingSuit(hand),1);
  const offered=MahjongStrategy.exchangeThree(hand);
  assert.equal(new Set(offered).size,3);
  assert(offered.every(i=>Math.floor(hand[i]/9)===1));
  assert.deepStrictEqual(hand,copy);
}
{
  const g=new Mahjong(4,undefined,0);
  g.hands[0]=[0,0,0,0,1,2,3,4,5,9,10,11,27,28];
  assert.equal(g.advise(0).best.d,0);
  assert.equal(g.selfGangs(0).length,1);
  assert.equal(MahjongStrategy.selfGang(g.hands[0],g.view(0),g.selfGangs(0)),null);
}
for(let p=0;p<4;p++)for(const voice of ['minggang','angang','bugang']){
  const g=new Mahjong(4,undefined,p),calls=[];
  g.onSound=(seat,type,t,key)=>calls.push([seat,type,key]);
  g.wall=[12];g.hands[p]=[3,3,3];
  if(voice==='minggang'){
    g.lastFrom=(p+3)%4;g.lastTile=3;g.discards[g.lastFrom].push(3);
    g.applyClaim({p,type:'gang'});
  }else{
    if(voice==='angang')g.hands[p].push(3);
    else {g.hands[p]=[3];g.melds[p].push({type:'peng',tiles:[3,3,3]});}
    assert(g.selfGang(p,g.selfGangs(p)[0]));
  }
  assert.deepStrictEqual(calls,[[p,'gang',voice]]);
}
console.log('PASS public waits, multi-winner risk, forced suit, exchange, ready hand and 12 kong calls');
