const assert=require('assert');
for(const script of ['cards','mahjong-strategy','mahjong','sichuan'])require('../app/src/main/assets/'+script);
const {Sichuan}=MahjongGame;
let seed=217409;Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
let repeats=0,triple=0,simultaneous=0;
function verify(g){
 const all=g.wall.concat(...g.hands,...g.discards,...g.melds.flat().map(m=>m.tiles),g.exposed);
 const count=Array(27).fill(0);
 for(const t of all)count[t]++;
 assert(count.length===27&&count.every(n=>n===4));
 assert.equal(g.scores.reduce((a,b)=>a+b),0);
 assert(g.melds.every((set,p)=>set.every(m=>m.type!=='chi'&&m.tiles.every(t=>Math.floor(t/9)!==g.bans[p]))));
}
for(const variant of ['battle','flow'])for(let i=0;i<100;i++){
 const g=new Sichuan(i%5,undefined,i%4,variant,i%3!==0);
 verify(g);
 if(g.phase==='exchange'){
   assert(!g.exchange([0,0,0]));assert(g.exchange(g.suggest(0),1+(i%3)));
   assert.equal(g.received.length,3);verify(g);
 }
 assert.equal(g.phase,'missing');
 assert(g.declare(g.weak(0)));
 let steps=0;
 while(!g.done&&steps++<200){
   const n=g.events.length;
   if(g.phase==='claim'){
     const choices=g.options();assert(choices.length);assert(!choices.some(m=>m.type==='chi'));
     g.respond(choices[0].type==='hu'||i%2===0?0:-1);
   }else if(g.turn===0&&g.phase==='discard'){
     assert(!g.absent(0));
     if(!g.selfWin()){
       if(g.forced(0)){
         const bad=g.hands[0].find(t=>!g.allowed(0,t));
         if(bad!==undefined)assert(!g.discard(0,bad));
       }
       const t=g.chooseDiscard(0);assert(g.discard(0,t));
     }
   }else g.auto();
   if(g.events.length>n+1)simultaneous++;
   verify(g);
 }
 assert(g.done);assert(g.nextDealer()>=0&&g.nextDealer()<4);
 if(g.flow){assert.equal(g.wall.length,0);if(g.wins.some(n=>n>=2))repeats++;}
 else {assert(g.wins.every(n=>n<=1));if(g.events.length===3)triple++;else assert(!g.wall.length);}
}
assert(repeats&&triple);
console.log('PASS 200 Sichuan games, all 108 tiles, five levels, zero-sum', {repeats,triple,simultaneous});

// One discard, two winners. The nearest winning claimant can be a bot.
// Passing must not cancel the other winner or offer a lower-priority peng.
for(const accept of [false,true]){
 const g=new Sichuan(3,undefined,3,'battle',false);
 g.bans=[2,2,2,2];g.phase='discard';g.turn=3;
 g.hands[0]=[0,0,0,1,2,3,4,5,6,9,9,9,11];
 g.hands[1]=[0,1,2,3,4,5,6,7,8,12,13,14,11];
 g.hands[2]=[1,1,2,2,3,4,5,5,6,6,7,8,8];
 g.hands[3]=[11];
 const voices=[];g.onSound=(p,type)=>{if(type==='hu')voices.push(p);};
 assert(g.discard(3,11));assert.equal(g.phase,'claim');
 assert.deepEqual(g.options().map(c=>c.type),['hu']);
 g.respond(accept?0:-1);
 assert.deepStrictEqual(voices,accept?[0,1]:[1]);
 assert.deepEqual(g.scores,accept?[1,1,0,-2]:[0,1,0,-1]);
 assert.equal(g.nextDealer(),accept?3:1);
 assert.equal(g.turn,2);
 assert.equal(g.absent(0),accept);
 if(accept){
   g.hands[2]=[0,0,0,1,2,3,4,5,6,9,9,9,11,11];g.drawn=11;
   g.win(2,true);assert(g.done);assert.deepEqual(g.scores,[1,1,1,-3]);
 }
}
{
 const g=new Sichuan(4,undefined,0,'flow',false);
 g.bans=[2,2,2,2];g.phase='discard';
 g.hands[0]=[0,0,0,0,3,3,6,6,9,9,12,12,16,16];g.drawn=16;
 assert(g.selfWin());const locked=g.hands[0].slice();
 assert.equal(locked.length,13);assert(!g.canMeld(0,0));
 assert(g.canWin(0,16));assert(!g.canWin(0,18));
 g.wall=[16,18];g.turn=0;g.draw();assert.equal(g.phase,'forced');
 for(let p=1;p<4;p++)g.hands[p]=[4];
 g.auto();assert.deepEqual(g.hands[0],locked);assert.deepEqual(g.discards[0],[18]);
 assert.deepStrictEqual(g.lockedDiscards[0],[18]);
 g.turn=0;g.wall=[16];g.draw();assert.deepEqual(g.hands[0],locked);
 assert.equal(g.wins[0],2);assert.deepEqual(g.scores,[6,-2,-2,-2]);
 assert.deepEqual(g.exposed,[16,16]);assert.equal(g.view(0).live[16],1);
}
console.log('PASS: simultaneous win, decline, payer dealer, active payers, locked seven pairs, forced discard, repeat self-draw');

