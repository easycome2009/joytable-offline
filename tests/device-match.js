// Optional last argument: previous strategy.js. Both sides then use the same actors.
// Usage: node tests/device-match.js path/to/adb SERIAL /data/local/tmp/path [deals] [previous]
const {spawn}=require('child_process'),assert=require('assert'),readline=require('readline');
require('../app/src/main/assets/cards.js');
require('../app/src/main/assets/strategy.js');
const [adb,serial,path,n='60',previous]=process.argv.slice(2);
const current=global.CardStrategy;
if(previous)require(require('path').resolve(previous));
const prior=global.CardStrategy;
global.CardStrategy=current;
const proc=spawn(adb,['-s',serial,'shell','-T',
 'cd '+path+' && CLASSPATH='+path+'/check.jar:'+path+'/game.apk app_process -Djava.library.path='+path+' /system/bin com.joytable.offline.PolicyCheck '+path+'/game.apk '+path+'/actors stream'],{stdio:['pipe','pipe','inherit']});
const rows=readline.createInterface({input:proc.stdout})[Symbol.asyncIterator]();
let seed=231617;
Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
(async()=>{
 const ready=(await rows.next()).value;
 assert(ready.includes('APK loaded'),ready);
 const wins=[0,0],actors=[0,0,0];
 for(let i=0;i<Number(n);i++){
   const orig=new CardGame.Landlord(previous?4:3);
   orig.bidTurn=i%3;orig.bid(orig.bidTurn,3);
   for(let side=0;side<2;side++){
     const g=Object.assign(Object.create(CardGame.Landlord.prototype),JSON.parse(JSON.stringify(orig)));
     for(let turn=0;!g.done&&turn<165;turn++){
       const p=g.turn;
       global.NativeGame=null;
       const challenger=(p===g.landlord)===(side===0);
       global.CardStrategy=challenger?current:prior;
       if(challenger||previous){
         const s={player:p,landlord:g.landlord,hand:g.hands[p],sizes:g.hands.map(h=>h.length),
           history:g.history,played:g.played,owner:g.lastPlayer,target:g.last,bottom:g.bottom,
           singleCeiling:g.singleCeiling,level:g.level};
         if(CardStrategy.cooperate(s)===undefined){
           const legal=CardGame.candidates(s.hand,s.target);
           if(legal.length){
             if(s.target)legal.push(null);
             const packet=CardStrategy.packet(s,legal);
             proc.stdin.write(packet+'\n');
             const i=Number((await rows.next()).value);
             assert(Number.isInteger(i)&&i>=0&&i<legal.length,'unexpected model output: '+i);
             let invoked=false;
             global.NativeGame={policyMove(value){
               assert.strictEqual(value,packet);
               invoked=true;actors[(p-g.landlord+3)%3]++;
               return i;
             }};
             if(previous&&challenger){
               const primary=CardStrategy.hints(s)[0];
               const choice=CardStrategy.choose(s);
               assert.deepEqual(primary.cards,choice);
             }
             assert.strictEqual(g.auto(p),null);
             assert(invoked);
             continue;
           }
         }
       }
       assert.strictEqual(g.auto(p),null);
     }
     assert(g.done);if((g.winner===g.landlord)===(side===0))wins[side]++;
   }
   if(i%25===0)console.log({deals:i+1,wins,actors});
 }
 console.log({deals:Number(n),wins,actors});
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>proc.stdin.end('quit\n'));
