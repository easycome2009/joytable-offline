// Generate observations through the production JS serializer. Rotate the
// physical seats to test mapping of the three actors. Private hands never enter
// the observation. Output columns: expected option index and packet.
const assert=require('assert');
const text=require('zlib').gunzipSync(require('fs').readFileSync(__dirname+'/golden24.txt.gz')).toString();
require('../app/src/main/assets/cards.js');
require('../app/src/main/assets/strategy.js');
const symbols='3456789TJQKA2BR';
const cards=str=>str==='-'?[]:[...str].map(x=>({r:symbols.indexOf(x)+3}));
const key=cs=>cs.map(c=>symbols[c.r-3]).join('')||'-';
const move=str=>str==='-'?null:{cards:cards(str),rule:CardGame.classify(cards(str))};
let state,hands,opts,rotate,lines=[],different=0,total=0,missing=0;
for(const line of text.split(/\r?\n/)){
 const [type,x,y,z]=line.split(' ');
 if(type==='GAME'){rotate=Number(x)%3;hands=[];state={landlord:rotate,history:[]};}
 if(type==='DEAL')hands[x]=cards(y);
 if(type==='BOTTOM')state.bottom=cards(x);
 if(type==='DEC'){state.player=(Number(z)+rotate)%3;state.hand=hands[z];opts=[];}
 if(type==='OPTLINE')opts.push(x);
 if(type==='CHOSEN'){
   const prev=state.history.slice(-2).reverse().find(Boolean);
   const legal=CardGame.candidates(state.hand,prev&&prev.rule);
   if(prev)legal.push(null);
   const keys=legal.map(m=>m?key(m.cards):'-');
   if(opts.length!==keys.length||opts.some(o=>!keys.includes(o)))different++;
   const answer=keys.indexOf(y);
   if(answer<0)missing++;
   total++;
   lines.push(answer+' '+CardStrategy.packet(state,legal));
 }
 if(type==='ACT'){
   const m=move(y);state.history.push(m);
   if(m)for(const c of m.cards){const i=hands[x].findIndex(k=>k.r===c.r);assert(i>=0);hands[x].splice(i,1);}
 }
}
assert.equal(total,712);console.error({total,different,missing});
require('fs').writeFileSync(process.argv[2],lines.join('\n')+'\n');
